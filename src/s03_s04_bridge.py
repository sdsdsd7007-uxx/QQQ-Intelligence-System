"""S03 -> S04 evidence transfer bridge; standard-library only.

Validates and queues provenance-bearing transfer records. It does not call
models, connect to networks, run S04 analysis, or authorize actions.
"""
from __future__ import annotations
import argparse, hashlib, json, sqlite3, sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SCHEMA_VERSION = "1"
ALLOWED_KINDS = {"OBSERVATION", "FACT", "INFERENCE", "HYPOTHESIS", "SCENARIO", "FORECAST"}
REQUIRED = {"signal_id","source_namespace","source_version","destination_namespace",
            "destination_version","kind","observation","relevance","confidence",
            "time_horizon","provenance_refs","evidence_refs"}

class BridgeError(ValueError):
    pass

def _score(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise BridgeError(f"{name} must be a number in [0, 1]")
    value = float(value)
    if not 0.0 <= value <= 1.0:
        raise BridgeError(f"{name} must be in [0, 1]")
    return value

def validate_event(event: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(event, dict):
        raise BridgeError("event must be a JSON object")
    missing = REQUIRED - set(event)
    if missing:
        raise BridgeError("missing required fields: " + ", ".join(sorted(missing)))
    if event["source_namespace"] != "S03" or event["destination_namespace"] != "S04":
        raise BridgeError("only S03 -> S04 transfers are accepted")
    for key in ("signal_id","source_version","destination_version","observation","time_horizon"):
        if not isinstance(event[key], str) or not event[key].strip():
            raise BridgeError(f"{key} must be a non-empty string")
    if event["kind"] not in ALLOWED_KINDS:
        raise BridgeError("unsupported evidence kind")
    item = dict(event)
    item["relevance"] = _score(item["relevance"], "relevance")
    item["confidence"] = _score(item["confidence"], "confidence")
    for key in ("provenance_refs","evidence_refs"):
        value = item[key]
        if not isinstance(value, list) or not value or not all(isinstance(x,str) and x.strip() for x in value):
            raise BridgeError(f"{key} must be a non-empty list of non-empty strings")
    item.setdefault("limitations", [])
    item.setdefault("review_status", "PENDING")
    item.setdefault("correlation_id", item["signal_id"])
    return item

def initialize_database(connection: sqlite3.Connection, schema_path: Path | None = None) -> None:
    if schema_path is None:
        schema_path = Path(__file__).resolve().parent.parent / "db" / "s03_s04_bridge_v1.sql"
    connection.executescript(schema_path.read_text(encoding="utf-8"))
    row = connection.execute("SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1").fetchone()
    if row is None or row[0] != SCHEMA_VERSION:
        raise BridgeError("database schema version is missing or unsupported")

def queue_transfer(connection: sqlite3.Connection, event: dict[str, Any], *,
                   min_relevance: float = 0.70, min_confidence: float = 0.80) -> dict[str, Any]:
    min_relevance = _score(min_relevance, "min_relevance")
    min_confidence = _score(min_confidence, "min_confidence")
    item = validate_event(event)
    if item["relevance"] < min_relevance or item["confidence"] < min_confidence:
        return {"status":"NOT_QUEUED_THRESHOLD_NOT_MET","s04_state":"SLEEP",
                "signal_id":item["signal_id"],"production_release":"HOLD"}
    created_at = datetime.now(timezone.utc).isoformat()
    payload = json.dumps(item, sort_keys=True, separators=(",",":"), ensure_ascii=False)
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
    try:
        connection.execute(
            """INSERT INTO bridge_transfers
            (signal_id, source_version, destination_version, evidence_kind,
             relevance, confidence, payload_json, payload_sha256, created_at, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'QUEUED_FOR_REVIEW')""",
            (item["signal_id"],item["source_version"],item["destination_version"],
             item["kind"],item["relevance"],item["confidence"],payload,digest,created_at))
        connection.commit()
    except sqlite3.IntegrityError:
        row = connection.execute(
            "SELECT payload_sha256 FROM bridge_transfers WHERE signal_id = ?",
            (item["signal_id"],)).fetchone()
        if row and row[0] == digest:
            return {"status":"ALREADY_QUEUED_IDEMPOTENT","s04_state":"SLEEP",
                    "signal_id":item["signal_id"],"payload_sha256":digest,"production_release":"HOLD"}
        raise BridgeError("signal_id already exists with different content; conflict requires review")
    return {"status":"QUEUED_FOR_REVIEW","s04_state":"WAKE_REQUEST_PENDING",
            "signal_id":item["signal_id"],"payload_sha256":digest,"production_release":"HOLD",
            "note":"Queueing is not S04 execution, factual verification, or production authorization."}

def main() -> int:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db",required=True,help="SQLite database path; created only when invoked")
    parser.add_argument("--event",required=True,help="JSON event file")
    parser.add_argument("--min-relevance",type=float,default=0.70)
    parser.add_argument("--min-confidence",type=float,default=0.80)
    args=parser.parse_args()
    try:
        event=json.loads(Path(args.event).read_text(encoding="utf-8"))
        with sqlite3.connect(args.db) as connection:
            initialize_database(connection)
            result=queue_transfer(connection,event,min_relevance=args.min_relevance,min_confidence=args.min_confidence)
        print(json.dumps(result,indent=2,ensure_ascii=False))
        return 0
    except (OSError,json.JSONDecodeError,BridgeError,sqlite3.Error) as exc:
        print(json.dumps({"status":"FAIL_CLOSED","reason":str(exc)},indent=2))
        return 1

if __name__ == "__main__":
    sys.exit(main())
