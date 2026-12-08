# Conversation Intelligence & Archive — design baseline

**Status:** design/implementation foundation; no account-level connection is claimed.  
**Version:** 1.0.0

## Objective

Import user-authorized conversation exports, preserve every original message, segment text into sentence-level records, attach reliable chronology and provenance, and make the resulting archive searchable and analyzable without overwriting source material.

## Pipeline

1. **Input gateway**
   - Accept only user-supplied exports or explicitly authorized connector data.
   - Initial adapter contract: normalized JSON with conversation_id, source, exported_at and messages.
   - Record source platform, export time, import batch and adapter version.
   - Reject malformed records; quarantine invalid items instead of silently dropping them.

2. **Integrity and normalization**
   - Preserve the exact original message text.
   - Normalize valid timestamps to UTC ISO-8601 while retaining timestamp status.
   - Mark absent or invalid source timestamps UNKNOWN; never fabricate message time from export time.
   - Generate deterministic SHA-256 fingerprints and stable sentence identifiers.
   - Segment Arabic and English sentence punctuation while retaining source offsets.
   - Keep message sequence separate from wall-clock chronology.

3. **Sentence archive**
   - Store both immutable message records and sentence records.
   - Every sentence links to its parent message and conversation.
   - Sentence text must equal the corresponding source-text slice.
   - Store JSONL for append-friendly interchange; a later database adapter may index conversation, message, sentence, source, role, time and hashes.

4. **Intelligence enrichment (separate derived layer)**
   - Topics, entities, projects, decisions, requirements, commitments, questions, risks and action items.
   - Every derived item must point to one or more sentence IDs.
   - Label extraction confidence and model/version; never modify original records.
   - Distinguish user-approved decisions from suggestions, hypotheses and assistant-generated text.
   - Support corrections and supersession as new audit events, not destructive edits.

5. **Output and retrieval**
   - Chronological timeline with timezone display.
   - Search by exact phrase, sentence, project, topic, date, speaker and source.
   - Conversation summaries with sentence-level citations.
   - Decision ledger, project history, open questions, duplicate detection and export.
   - Provide JSONL/JSON/CSV export; protect raw content by default.

## Canonical normalized input

```json
{
  "conversation_id": "source-conversation-id",
  "source": "chatgpt-export",
  "exported_at": "2026-12-08T10:00:00Z",
  "messages": [
    {
      "message_id": "message-id",
      "role": "user",
      "created_at": "2026-12-08T09:58:00Z",
      "text": "Original sentence. Another sentence؟"
    }
  ]
}
```

The importer may generate a message ID when absent, but must preserve the original order and record the generated-ID rule. A missing source timestamp remains UNKNOWN.

## Logical components

| Component | Responsibility | Initial status |
|---|---|---|
| Import Gateway | Validate authorized exports | Contract/design |
| Platform Adapters | Map ChatGPT/Gemini exports to canonical input | Not connected |
| Archive Engine | Preserve messages and segment sentences | Implemented as pure local module |
| Integrity Ledger | Hashes, offsets and provenance | Implemented in module |
| Enrichment Engine | Topics, entities, decisions and tasks | Planned |
| Search/Index Engine | Full-text and metadata retrieval | Planned |
| Timeline & Reporting | Chronology and project histories | Planned |
| Privacy & Retention Guard | Access, minimization, retention and deletion workflow | Policy required |
| Review & Correction | Human review of extracted decisions and entities | Planned |

## Governance and privacy

- No automatic access to private ChatGPT or Gemini accounts is implied.
- No background polling, hidden synchronization or continuous operation is enabled.
- Import occurs only when a user provides an export or authorizes a supported connector.
- Keep raw archives private and encrypted at rest when a storage backend is introduced.
- Apply data minimization, retention periods, export controls and verified deletion procedures.
- Do not ingest passwords, API keys, authentication tokens or other secrets; redact them in a derived safe copy while preserving the original only when the user explicitly requires and securely stores it.
- No external spend, production deployment or self-approval.
- Current project guardrails remain: sandbox, manual_tick_only, cloud_spend_usd=0.0, physical_actuation=false, self_approve=false, rollback=true, production_release=HOLD.

## Acceptance criteria

- Every imported message has exactly one preserved source record.
- Every sentence record points to an existing parent message.
- Every sentence's offsets reproduce its exact text from the source message.
- Sentence IDs and hashes are deterministic for identical inputs.
- Unknown timestamps remain unknown.
- Duplicate message IDs are rejected within a conversation.
- Invalid records fail closed with actionable errors.
- Derived summaries and decisions remain separate from source records and cite sentence IDs.

## Limitations

This baseline does not connect to Gemini or ChatGPT accounts, does not fetch conversation histories, and does not provide a deployed database, background scheduler or user interface. Platform-specific export adapters and secure storage are separate milestones.
