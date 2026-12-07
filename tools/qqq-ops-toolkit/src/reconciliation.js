'use strict';

const EVIDENCE = new Set(['VERIFIED', 'REPORTED', 'ESTIMATED', 'STALE', 'UNKNOWN', 'NOT_CONNECTED']);
const ROOT_FIELDS = ['local', 'remote', 'as_of'];
const SNAPSHOT_FIELDS = ['entities', 'relationships'];
const ENTITY_FIELDS = ['id', 'tenant_id', 'scope_id', 'version', 'content_hash', 'updated_at', 'evidence_status', 'source_ref'];
const EDGE_FIELDS = ['id', 'source_id', 'target_id', 'type', 'tenant_id', 'version', 'content_hash', 'evidence_status', 'source_ref'];

function plain(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function nonEmpty(value) { return typeof value === 'string' && value.trim().length > 0; }
function hasOnly(value, fields) { return Object.keys(value).every((key) => fields.includes(key)); }
function invalid(errors) {
  return { valid: false, decision: 'HOLD', mode: 'OFFLINE_READ_ONLY', errors,
    controls: { network_access: false, writes_performed: false, merges_performed: false, synchronization_performed: false, external_connections_used: false, recommendations_only: true } };
}
function validateItem(item, fields, required, label, errors) {
  if (!plain(item)) { errors.push(label + ' must be a plain object.'); return false; }
  if (!hasOnly(item, fields)) errors.push(label + ' has unsupported fields.');
  for (const field of required) if (!Object.prototype.hasOwnProperty.call(item, field)) errors.push(label + '.' + field + ' is required.');
  for (const field of required) {
    if (field === 'version') {
      if (!Number.isSafeInteger(item[field]) || item[field] < 1) errors.push(label + '.version must be a positive integer.');
    } else if (!nonEmpty(item[field])) errors.push(label + '.' + field + ' must be a non-empty string.');
  }
  if (!EVIDENCE.has(item.evidence_status)) errors.push(label + '.evidence_status is invalid.');
  if (item.updated_at !== undefined && Number.isNaN(Date.parse(item.updated_at))) errors.push(label + '.updated_at is invalid.');
  return true;
}
function validateSnapshot(snapshot, label, errors) {
  if (!plain(snapshot)) { errors.push(label + ' must be a plain object.'); return { entities: [], relationships: [] }; }
  if (!hasOnly(snapshot, SNAPSHOT_FIELDS)) errors.push(label + ' has unsupported fields.');
  for (const key of SNAPSHOT_FIELDS) if (snapshot[key] !== undefined && !Array.isArray(snapshot[key])) errors.push(label + '.' + key + ' must be an array.');
  const entities = Array.isArray(snapshot.entities) ? snapshot.entities : [];
  const relationships = Array.isArray(snapshot.relationships) ? snapshot.relationships : [];
  entities.forEach((x, i) => validateItem(x, ENTITY_FIELDS, ENTITY_FIELDS, label + '.entities[' + i + ']', errors));
  relationships.forEach((x, i) => validateItem(x, EDGE_FIELDS, EDGE_FIELDS, label + '.relationships[' + i + ']', errors));
  const ids = new Set();
  for (const x of entities) if (plain(x) && nonEmpty(x.id)) { if (ids.has(x.id)) errors.push(label + ' contains duplicate entity id ' + x.id + '.'); ids.add(x.id); }
  const edgeIds = new Set(), keys = new Set();
  for (const x of relationships) if (plain(x) && nonEmpty(x.id) && nonEmpty(x.source_id) && nonEmpty(x.target_id) && nonEmpty(x.type)) {
    if (edgeIds.has(x.id)) errors.push(label + ' contains duplicate relationship id ' + x.id + '.');
    edgeIds.add(x.id);
    const key = x.source_id + '\u0000' + x.target_id + '\u0000' + x.type;
    if (keys.has(key)) errors.push(label + ' contains duplicate relationship identity.');
    keys.add(key);
  }
  return { entities, relationships };
}
function verified(item) { return item.evidence_status === 'VERIFIED' && nonEmpty(item.source_ref); }
function compare(a, b) {
  if (a.tenant_id !== b.tenant_id) return { status: 'CONFLICT', reason: 'Tenant boundary mismatch.' };
  if (a.scope_id !== undefined && b.scope_id !== undefined && a.scope_id !== b.scope_id) return { status: 'CONFLICT', reason: 'Scope boundary mismatch.' };
  if (!verified(a) || !verified(b)) return { status: 'REVIEW_REQUIRED', reason: 'Evidence provenance is not verified on both sides.' };
  if (a.version === b.version && a.content_hash === b.content_hash) return { status: 'MATCH', reason: 'Version and content hash match.' };
  if (a.version === b.version) return { status: 'CONFLICT', reason: 'Same version has different content hashes.' };
  return { status: 'VERSION_DIVERGENCE', reason: 'Versions differ; source-of-truth review is required.', local_version: a.version, remote_version: b.version };
}
function edgeKey(edge) { return edge.source_id + '\u0000' + edge.target_id + '\u0000' + edge.type; }
function compareEntities(local, remote) {
  const l = new Map(local.entities.map((x) => [x.id, x]));
  const r = new Map(remote.entities.map((x) => [x.id, x]));
  const ids = Array.from(new Set([...l.keys(), ...r.keys()])).sort();
  return ids.map((id) => {
    const a = l.get(id), b = r.get(id);
    if (!a) return { id, status: verified(b) ? 'REMOTE_ONLY' : 'REVIEW_REQUIRED', reason: 'Remote-only entity; proposal only.' };
    if (!b) return { id, status: verified(a) ? 'LOCAL_ONLY' : 'REVIEW_REQUIRED', reason: 'Local-only entity; proposal only.' };
    return { id, ...compare(a, b) };
  });
}
function inspectEdges(snapshot, side) {
  const entities = new Map(snapshot.entities.map((x) => [x.id, x]));
  return snapshot.relationships.map((edge) => {
    const source = entities.get(edge.source_id), target = entities.get(edge.target_id);
    if (!source || !target) return { edge, side, status: 'ORPHAN', reason: 'A relationship endpoint is missing from its snapshot.' };
    if (source.tenant_id !== edge.tenant_id || target.tenant_id !== edge.tenant_id) return { edge, side, status: 'CROSS_TENANT', reason: 'Relationship and endpoint tenant identifiers do not agree.' };
    if (!verified(edge)) return { edge, side, status: 'REVIEW_REQUIRED', reason: 'Relationship provenance is not verified.' };
    return { edge, side, status: 'VALID', reason: 'Relationship endpoints and tenant agree.' };
  });
}
function compareEdges(local, remote) {
  const left = inspectEdges(local, 'local'), right = inspectEdges(remote, 'remote');
  const l = new Map(left.filter((x) => x.status === 'VALID').map((x) => [edgeKey(x.edge), x.edge]));
  const r = new Map(right.filter((x) => x.status === 'VALID').map((x) => [edgeKey(x.edge), x.edge]));
  const keys = Array.from(new Set([...l.keys(), ...r.keys()])).sort();
  const compared = keys.map((key) => {
    const a = l.get(key), b = r.get(key);
    if (!a) return { key, status: 'REMOTE_ONLY', reason: 'Remote-only relationship; proposal only.' };
    if (!b) return { key, status: 'LOCAL_ONLY', reason: 'Local-only relationship; proposal only.' };
    const result = compare(a, b);
    if (a.id !== b.id && result.status === 'MATCH') return { key, status: 'IDENTIFIER_DIVERGENCE', reason: 'Logical relationship matches but identifiers differ; identity mapping is required.' };
    return { key, id_mismatch: a.id !== b.id, ...result };
  });
  return [
    ...left.filter((x) => x.status !== 'VALID').map((x) => ({ id: x.edge.id, side: x.side, status: x.status, reason: x.reason })),
    ...right.filter((x) => x.status !== 'VALID').map((x) => ({ id: x.edge.id, side: x.side, status: x.status, reason: x.reason })),
    ...compared
  ];
}
function analyzeReconciliation(input) {
  const errors = [];
  if (!plain(input)) return invalid(['input must be a plain object.']);
  if (!hasOnly(input, ROOT_FIELDS)) errors.push('input contains unsupported fields.');
  if (!plain(input.local) || !plain(input.remote)) errors.push('local and remote snapshots must be plain objects.');
  if (input.as_of !== undefined && (!nonEmpty(input.as_of) || Number.isNaN(Date.parse(input.as_of)))) errors.push('as_of must be a valid date-time.');
  const local = validateSnapshot(input.local, 'local', errors);
  const remote = validateSnapshot(input.remote, 'remote', errors);
  if (errors.length) return invalid(errors);
  const entityResults = compareEntities(local, remote);
  const relationshipResults = compareEdges(local, remote);
  const all = entityResults.concat(relationshipResults);
  const counts = {
    matched: all.filter((x) => x.status === 'MATCH').length,
    local_only: all.filter((x) => x.status === 'LOCAL_ONLY').length,
    remote_only: all.filter((x) => x.status === 'REMOTE_ONLY').length,
    conflicts: all.filter((x) => x.status === 'CONFLICT').length,
    version_divergence: all.filter((x) => x.status === 'VERSION_DIVERGENCE').length,
    identifier_divergence: all.filter((x) => x.status === 'IDENTIFIER_DIVERGENCE').length,
    review_required: all.filter((x) => x.status === 'REVIEW_REQUIRED').length,
    orphan_relationships: all.filter((x) => x.status === 'ORPHAN').length,
    cross_tenant_relationships: all.filter((x) => x.status === 'CROSS_TENANT').length
  };
  const requiresHold = counts.conflicts + counts.version_divergence + counts.identifier_divergence + counts.review_required + counts.orphan_relationships + counts.cross_tenant_relationships > 0;
  const hasUnmatched = counts.local_only + counts.remote_only > 0;
  const decision = requiresHold ? 'HOLD' : (hasUnmatched ? 'PROPOSAL_REVIEW' : 'NO_CONFLICTS_FOUND');
  return {
    valid: true, decision, mode: 'OFFLINE_READ_ONLY', as_of: input.as_of || null,
    counts, entity_results: entityResults, relationship_results: relationshipResults,
    controls: { network_access: false, writes_performed: false, merges_performed: false, synchronization_performed: false, external_connections_used: false, recommendations_only: true },
    limitations: ['Only supplied snapshots are compared; no endpoint is fetched.', 'No-conflict output is not permission to merge, overwrite or synchronize.', 'Unmatched records require proposal review; version and identity divergence require independent review.']
  };
}
module.exports = { analyzeReconciliation };
