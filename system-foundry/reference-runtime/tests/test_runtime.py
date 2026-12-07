from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from aios_runtime.events import EventEnvelope, EventType, InMemoryAppendOnlyLedger
from aios_runtime.fitness import FitnessEvaluator, FitnessInput, GateState, WisdomAssessment
from aios_runtime.scheduler import (
    JobRecord, PolicyDecision, PolicyOutcome, SchedulerService, SchedulerSettings,
)


NOW = datetime(2026, 12, 4, 10, 0, tzinfo=timezone.utc)


def sample_job(**overrides):
    values = dict(
        objective_id="OBJ-1", owner="runtime-owner", capability="report.generate",
        payload_ref="synthetic://payload/1", scheduled_at=NOW - timedelta(minutes=1),
        deadline_at=NOW + timedelta(minutes=10), idempotency_key="job-key-0001",
    )
    values.update(overrides)
    return JobRecord(**values)


def sample_fitness(**overrides):
    values = dict(
        correctness=95, security_privacy=95, policy_compliance=100,
        reliability=90, resilience=92, observability=91, evidence_provenance=95,
        learning_validity=90, maintainability=85, cost_efficiency=80, measured_value=90,
        confidence=95, sample_size=30, measurement_window="last-30-days",
        baseline_version="b1", evidence_refs=("sha256:abc",),
        critical_gates={"security": GateState.PASS, "policy": GateState.PASS},
    )
    values.update(overrides)
    return FitnessInput(**values)


def test_event_payload_is_canonical_and_model_is_frozen():
    event = EventEnvelope.from_payload(
        event_type=EventType.FINDING_CREATED, producer="test", aggregate_id="finding-1",
        correlation_id=uuid4(), idempotency_key="event-key-0001", payload={"z": 2, "a": 1},
    )
    assert event.payload_json == '{"a":1,"z":2}'
    with pytest.raises(ValidationError):
        event.producer = "changed"


@pytest.mark.asyncio
async def test_event_ledger_is_append_only_and_detects_duplicate_keys():
    ledger = InMemoryAppendOnlyLedger()
    first = EventEnvelope.from_payload(
        event_type=EventType.JOB_SCHEDULED, producer="test", aggregate_id="job-1",
        correlation_id=uuid4(), idempotency_key="event-key-0001", payload={"state": "SCHEDULED"},
    )
    await ledger.append(first)
    assert await ledger.verify()
    duplicate = EventEnvelope.from_payload(
        event_type=EventType.JOB_SCHEDULED, producer="test", aggregate_id="job-2",
        correlation_id=uuid4(), idempotency_key="event-key-0001", payload={"state": "SCHEDULED"},
        previous_hash=first.chain_hash(),
    )
    with pytest.raises(ValueError, match="duplicate"):
        await ledger.append(duplicate)


def test_event_requires_canonical_payload():
    with pytest.raises(ValidationError):
        EventEnvelope(
            event_type=EventType.JOB_SCHEDULED, producer="test", aggregate_id="job",
            correlation_id=uuid4(), idempotency_key="event-key-0001",
            payload_json='{"b": 1, "a": 2}',
        )


def test_fitness_critical_failure_cannot_be_averaged_away():
    data = sample_fitness(critical_gates={"security": GateState.FAIL, "policy": GateState.PASS})
    result = FitnessEvaluator().evaluate(data)
    assert result.fitness_index > 80
    assert result.disposition == "QUARANTINE"
    assert result.gate_state is GateState.FAIL
    assert "observability" in result.dimension_scores
    assert "resilience" in result.dimension_scores
    assert "cost_efficiency" in result.dimension_scores


def test_fitness_unknown_or_missing_evidence_yields_hold():
    result = FitnessEvaluator().evaluate(sample_fitness(critical_gates={"security": GateState.UNKNOWN}))
    assert result.disposition == "HOLD"
    result2 = FitnessEvaluator().evaluate(sample_fitness(evidence_refs=()))
    assert result2.disposition == "HOLD"


def test_fitness_low_confidence_never_becomes_approval():
    result = FitnessEvaluator().evaluate(sample_fitness(confidence=50))
    assert result.disposition == "HOLD"


def test_wisdom_inputs_are_bounded_and_formula_is_capped():
    score = WisdomAssessment(
        truth_score=95, clarity_score=95, benefit=90, confidence=90,
        reversibility=90, risk=10, cost=10,
    )
    assert 0 <= score.wisdom_index <= 100
    with pytest.raises(ValidationError):
        WisdomAssessment(
            truth_score=95, clarity_score=95, benefit=101, confidence=90,
            reversibility=90, risk=10, cost=10,
        )


class FakeRepository:
    def __init__(self, jobs, ledger):
        self.jobs = jobs
        self.ledger = ledger
        self.held = []
        self.outbox = {}

    async def claim_due_jobs(self, *, now, limit, lease_until):
        due = [j for j in self.jobs if j.scheduled_at <= now and j.state.value == "SCHEDULED"]
        return due[:limit]

    async def release_to_hold(self, job_id, *, reason):
        self.held.append((job_id, reason))

    async def commit_dispatch(self, intent, event):
        if intent.idempotency_key in self.outbox:
            return False
        await self.ledger.append(event)
        self.outbox[intent.idempotency_key] = intent
        return True


class FakePolicy:
    def __init__(self, outcome=PolicyOutcome.ALLOW, expires=NOW + timedelta(minutes=1)):
        self.outcome = outcome
        self.expires = expires

    async def evaluate(self, job, *, now):
        return PolicyDecision(
            outcome=self.outcome, policy_version="policy-v1",
            reason_code="TEST_POLICY", expires_at=self.expires,
        )


@pytest.mark.asyncio
async def test_scheduler_dispatches_only_policy_allowed_jobs_and_emits_event():
    job = sample_job()
    ledger = InMemoryAppendOnlyLedger()
    repo = FakeRepository([job], ledger)
    service = SchedulerService(repo, FakePolicy(), ledger, SchedulerSettings(batch_size=5))
    intents = await service.tick(now=NOW)
    assert len(intents) == 1
    assert intents[0].job_id == job.job_id
    assert len(repo.outbox) == 1
    assert ledger.events[-1].event_type is EventType.JOB_DISPATCHED
    assert await ledger.verify()


@pytest.mark.asyncio
async def test_scheduler_holds_on_policy_uncertainty_or_denial():
    job = sample_job()
    ledger = InMemoryAppendOnlyLedger()
    repo = FakeRepository([job], ledger)
    service = SchedulerService(repo, FakePolicy(PolicyOutcome.REVIEW_REQUIRED), ledger)
    assert await service.tick(now=NOW) == []
    assert repo.held[0][1] == "TEST_POLICY"
    assert repo.outbox == {}


@pytest.mark.asyncio
async def test_scheduler_holds_expired_jobs():
    job = sample_job(deadline_at=NOW - timedelta(seconds=1))
    ledger = InMemoryAppendOnlyLedger()
    repo = FakeRepository([job], ledger)
    service = SchedulerService(repo, FakePolicy(), ledger)
    assert await service.tick(now=NOW) == []
    assert repo.held[0][1] == "DEADLINE_EXPIRED"


@pytest.mark.asyncio
async def test_scheduler_does_not_dispatch_when_policy_service_fails():
    class BrokenPolicy:
        async def evaluate(self, job, *, now):
            raise RuntimeError("policy unavailable")

    job = sample_job()
    ledger = InMemoryAppendOnlyLedger()
    repo = FakeRepository([job], ledger)
    service = SchedulerService(repo, BrokenPolicy(), ledger)
    assert await service.tick(now=NOW) == []
    assert repo.held[0][1] == "POLICY_UNAVAILABLE"
