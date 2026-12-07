'use strict';

const EVIDENCE_STATES = new Set(['VERIFIED', 'REPORTED', 'ESTIMATED', 'STALE', 'UNKNOWN', 'NOT_CONNECTED']);
const ACTION_STATES = new Set(['PROPOSED', 'NOT_RUN', 'PASS', 'FAIL', 'HOLD', 'BLOCKED', 'ADOPTED']);
const REVIEW_STATES = new Set(['NOT_REQUESTED', 'PENDING', 'ACCEPTED', 'REJECTED']);
const DECISIONS = new Set(['NO_DECISION', 'HOLD', 'APPROVED_FOR_NEXT_STAGE', 'REJECTED']);

function validateEvidenceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a JSON object.'] };
  }
  for (const field of ['record_id', 'subject', 'owner', 'observed_at']) {
    if (typeof record[field] !== 'string' || record[field].trim() === '') errors.push(field + ' must be a non-empty string.');
  }
  if (record.schema_version !== '1.0') errors.push('schema_version must equal 1.0.');
  if (!EVIDENCE_STATES.has(record.evidence_status)) errors.push('evidence_status is not recognized.');
  if (!ACTION_STATES.has(record.action_state)) errors.push('action_state is not recognized.');
  if (!DECISIONS.has(record.decision)) errors.push('decision is not recognized.');
  if (!record.source || typeof record.source.system !== 'string' || typeof record.source.reference !== 'string') {
    errors.push('source.system and source.reference are required.');
  }
  if (!record.review || !REVIEW_STATES.has(record.review.status) || !('reviewer' in record.review)) {
    errors.push('review.status and review.reviewer are required.');
  }
  if (typeof record.observed_at === 'string' && Number.isNaN(Date.parse(record.observed_at))) {
    errors.push('observed_at must be a parseable date-time.');
  }
  return { valid: errors.length === 0, errors };
}

module.exports = { validateEvidenceRecord };
