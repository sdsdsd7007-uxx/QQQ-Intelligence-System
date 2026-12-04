"""Versioned, immutable event contracts and an append-only reference ledger.

The in-memory ledger is a test/reference adapter only. A trusted deployment must
replace it with a transactional append-only store and independently anchor hashes.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from enum import StrEnum
from typing import Any, Protocol
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator


GENESIS_HASH = "0" * 64


class EventType(StrEnum):
    EVIDENCE_CREATED = "evidence.created"
    FINDING_CREATED = "finding.created"
    DECISION_CREATED = "decision.created"
    JOB_SCHEDULED = "job.scheduled"
    JOB_CLAIMED = "job.claimed"
    JOB_DISPATCHED = "job.dispatch_requested"
    JOB_HELD = "job.held"
    JOB_COMPLETED = "job.completed"
    JOB_FAILED = "job.failed"
    RECOVERY_REQUESTED = "recovery.requested"
    POLICY_VIOLATED = "policy.violated"
    IMPROVEMENT_PROPOSED = "improvement.proposed"


def canonical_json(value: Any) -> str:
    """Stable JSON encoding; rejects NaN/Infinity and non-JSON values."""
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


class EventEnvelope(BaseModel):
    """Frozen event. Payload is canonical JSON text to prevent nested mutation."""

    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    event_id: UUID = Field(default_factory=uuid4)
    event_type: EventType
    schema_version: str = "1.0.0"
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    producer: str = Field(min_length=1, max_length=120)
    aggregate_id: str = Field(min_length=1, max_length=200)
    correlation_id: UUID
    causation_id: UUID | None = None
    idempotency_key: str = Field(min_length=8, max_length=200)
    payload_json: str
    previous_hash: str = GENESIS_HASH

    @field_validator("occurred_at")
    @classmethod
    def require_aware_timestamp(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("occurred_at must be timezone-aware")
        return value.astimezone(timezone.utc)

    @field_validator("payload_json")
    @classmethod
    def require_canonical_payload(cls, value: str) -> str:
        parsed = json.loads(value)
        if canonical_json(parsed) != value:
            raise ValueError("payload_json must use canonical JSON encoding")
        return value

    @field_validator("previous_hash")
    @classmethod
    def require_sha256_or_genesis(cls, value: str) -> str:
        if value != GENESIS_HASH and (len(value) != 64 or any(c not in "0123456789abcdef" for c in value)):
            raise ValueError("previous_hash must be a lowercase SHA-256 hex digest")
        return value

    @classmethod
    def from_payload(
        cls,
        *,
        event_type: EventType,
        producer: str,
        aggregate_id: str,
        correlation_id: UUID,
        idempotency_key: str,
        payload: dict[str, Any],
        causation_id: UUID | None = None,
        previous_hash: str = GENESIS_HASH,
    ) -> "EventEnvelope":
        return cls(
            event_type=event_type,
            producer=producer,
            aggregate_id=aggregate_id,
            correlation_id=correlation_id,
            causation_id=causation_id,
            idempotency_key=idempotency_key,
            payload_json=canonical_json(payload),
            previous_hash=previous_hash,
        )

    @property
    def payload(self) -> dict[str, Any]:
        return json.loads(self.payload_json)

    def content_hash(self) -> str:
        material = self.model_dump(mode="json")
        material.pop("previous_hash")
        encoded = canonical_json(material).encode("utf-8")
        return hashlib.sha256(encoded).hexdigest()

    def chain_hash(self) -> str:
        return hashlib.sha256((self.previous_hash + self.content_hash()).encode("ascii")).hexdigest()


class EventLedger(Protocol):
    async def append(self, event: EventEnvelope) -> str: ...
    async def verify(self) -> bool: ...
    async def head_hash(self) -> str: ...


class InMemoryAppendOnlyLedger:
    """Deterministic test adapter; process memory is NOT durable or tamper-proof."""

    def __init__(self) -> None:
        self._events: list[EventEnvelope] = []
        self._idempotency: set[str] = set()

    @property
    def events(self) -> tuple[EventEnvelope, ...]:
        return tuple(self._events)

    async def head_hash(self) -> str:
        return self._events[-1].chain_hash() if self._events else GENESIS_HASH

    async def append(self, event: EventEnvelope) -> str:
        if event.idempotency_key in self._idempotency:
            raise ValueError("duplicate event idempotency_key")
        if event.previous_hash != await self.head_hash():
            raise ValueError("event does not extend the current ledger head")
        self._events.append(event)
        self._idempotency.add(event.idempotency_key)
        return event.chain_hash()

    async def verify(self) -> bool:
        previous = GENESIS_HASH
        seen: set[str] = set()
        for event in self._events:
            if event.previous_hash != previous or event.idempotency_key in seen:
                return False
            previous = event.chain_hash()
            seen.add(event.idempotency_key)
        return True
