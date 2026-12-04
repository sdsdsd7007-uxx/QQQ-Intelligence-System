"""Governed scheduler core.

The scheduler claims due work and commits an idempotent dispatch intent. It does
not execute jobs or invoke external systems. A production repository must make
claim, outbox insertion and event append atomic in one database transaction.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from enum import StrEnum
from typing import Protocol
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .events import EventEnvelope, EventLedger, EventType


class JobState(StrEnum):
    SCHEDULED = "SCHEDULED"
    CLAIMED = "CLAIMED"
    DISPATCH_REQUESTED = "DISPATCH_REQUESTED"
    HELD = "HELD"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class PolicyOutcome(StrEnum):
    ALLOW = "ALLOW"
    DENY = "DENY"
    REVIEW_REQUIRED = "REVIEW_REQUIRED"
    HOLD = "HOLD"


class JobRecord(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    job_id: UUID = Field(default_factory=uuid4)
    objective_id: str = Field(min_length=1, max_length=160)
    owner: str = Field(min_length=1, max_length=160)
    capability: str = Field(min_length=1, max_length=160)
    payload_ref: str = Field(min_length=1, max_length=500)
    scheduled_at: datetime
    deadline_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    priority: int = Field(default=50, ge=0, le=100)
    attempt: int = Field(default=0, ge=0)
    max_attempts: int = Field(default=3, ge=1, le=20)
    idempotency_key: str = Field(min_length=8, max_length=200)
    state: JobState = JobState.SCHEDULED

    @field_validator("scheduled_at", "deadline_at", "created_at")
    @classmethod
    def require_aware_datetimes(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("job timestamps must be timezone-aware")
        return value.astimezone(timezone.utc)

    def model_post_init(self, __context: object) -> None:
        if self.deadline_at <= self.scheduled_at:
            raise ValueError("deadline_at must be later than scheduled_at")
        if self.attempt >= self.max_attempts:
            raise ValueError("attempt must be less than max_attempts")


class PolicyDecision(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    outcome: PolicyOutcome
    policy_version: str = Field(min_length=1, max_length=80)
    reason_code: str = Field(min_length=1, max_length=100)
    expires_at: datetime

    @field_validator("expires_at")
    @classmethod
    def aware_expiry(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("policy expiry must be timezone-aware")
        return value.astimezone(timezone.utc)


class DispatchIntent(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    job_id: UUID
    attempt: int = Field(ge=0)
    idempotency_key: str
    capability: str
    payload_ref: str
    owner: str
    policy_version: str
    requested_at: datetime
    lease_expires_at: datetime

    @field_validator("requested_at", "lease_expires_at")
    @classmethod
    def aware_dispatch_timestamps(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("dispatch timestamps must be timezone-aware")
        return value.astimezone(timezone.utc)


class SchedulerSettings(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    batch_size: int = Field(default=25, ge=1, le=500)
    lease_seconds: int = Field(default=60, ge=10, le=900)
    max_dispatch_per_tick: int = Field(default=25, ge=1, le=500)


class SchedulerRepository(Protocol):
    async def claim_due_jobs(
        self, *, now: datetime, limit: int, lease_until: datetime
    ) -> list[JobRecord]:
        """Atomically claim due jobs with SKIP LOCKED/CAS semantics."""
        ...

    async def release_to_hold(self, job_id: UUID, *, reason: str) -> None: ...

    async def commit_dispatch(self, intent: DispatchIntent, event: EventEnvelope) -> bool:
        """Atomically append event + insert outbox row; deduplicate by intent key.

        Return False when the idempotency key already exists. The event store
        and outbox must share one transaction and one durable ledger head.
        """
        ...


class PolicyGate(Protocol):
    async def evaluate(self, job: JobRecord, *, now: datetime) -> PolicyDecision: ...


class SchedulerService:
    def __init__(
        self,
        repository: SchedulerRepository,
        policy_gate: PolicyGate,
        ledger: EventLedger,
        settings: SchedulerSettings | None = None,
    ) -> None:
        self._repository = repository
        self._policy_gate = policy_gate
        self._ledger = ledger
        self._settings = settings or SchedulerSettings()

    async def tick(self, *, now: datetime | None = None) -> list[DispatchIntent]:
        instant = now or datetime.now(timezone.utc)
        if instant.tzinfo is None or instant.utcoffset() is None:
            raise ValueError("scheduler clock must be timezone-aware")
        instant = instant.astimezone(timezone.utc)
        lease_until = instant + timedelta(seconds=self._settings.lease_seconds)
        jobs = await self._repository.claim_due_jobs(
            now=instant,
            limit=min(self._settings.batch_size, self._settings.max_dispatch_per_tick),
            lease_until=lease_until,
        )

        dispatches: list[DispatchIntent] = []
        for job in jobs:
            if job.deadline_at <= instant:
                await self._repository.release_to_hold(job.job_id, reason="DEADLINE_EXPIRED")
                await self._record(job, EventType.JOB_HELD, instant, {"reason": "DEADLINE_EXPIRED"})
                continue

            try:
                decision = await self._policy_gate.evaluate(job, now=instant)
            except Exception:
                # Policy uncertainty is a HOLD, never an implicit ALLOW.
                await self._repository.release_to_hold(job.job_id, reason="POLICY_UNAVAILABLE")
                await self._record(job, EventType.JOB_HELD, instant, {"reason": "POLICY_UNAVAILABLE"})
                continue

            if decision.expires_at <= instant or decision.outcome is not PolicyOutcome.ALLOW:
                reason = "POLICY_EXPIRED" if decision.expires_at <= instant else decision.reason_code
                await self._repository.release_to_hold(job.job_id, reason=reason)
                event_type = EventType.POLICY_VIOLATED if decision.outcome is PolicyOutcome.DENY else EventType.JOB_HELD
                await self._record(job, event_type, instant, {
                    "policy_outcome": decision.outcome.value,
                    "policy_version": decision.policy_version,
                    "reason": reason,
                })
                continue

            intent = DispatchIntent(
                job_id=job.job_id,
                attempt=job.attempt,
                idempotency_key=job.idempotency_key,
                capability=job.capability,
                payload_ref=job.payload_ref,
                owner=job.owner,
                policy_version=decision.policy_version,
                requested_at=instant,
                lease_expires_at=lease_until,
            )
            event = self._build_event(job, EventType.JOB_DISPATCHED, instant, {
                "attempt": job.attempt,
                "idempotency_key": job.idempotency_key,
                "policy_version": decision.policy_version,
            })
            # The adapter must commit the outbox and this event atomically.
            inserted = await self._repository.commit_dispatch(intent, event)
            if inserted:
                dispatches.append(intent)
        return dispatches

    def _build_event(self, job: JobRecord, event_type: EventType, now: datetime, payload: dict) -> EventEnvelope:
        return EventEnvelope.from_payload(
            event_type=event_type,
            producer="qqq.scheduler",
            aggregate_id=str(job.job_id),
            correlation_id=job.job_id,
            idempotency_key=f"{job.idempotency_key}:{event_type.value}:{job.attempt}",
            payload={"job_id": str(job.job_id), "occurred_at": now.isoformat(), **payload},
            previous_hash=self._ledger.events[-1].chain_hash()
            if hasattr(self._ledger, "events") and self._ledger.events
            else "0" * 64,
        )

    async def _record(self, job: JobRecord, event_type: EventType, now: datetime, payload: dict) -> None:
        event = EventEnvelope.from_payload(
            event_type=event_type,
            producer="qqq.scheduler",
            aggregate_id=str(job.job_id),
            correlation_id=job.job_id,
            idempotency_key=f"{job.idempotency_key}:{event_type.value}:{job.attempt}",
            payload={"job_id": str(job.job_id), "occurred_at": now.isoformat(), **payload},
            previous_hash=await self._ledger.head_hash(),
        )
        await self._ledger.append(event)
