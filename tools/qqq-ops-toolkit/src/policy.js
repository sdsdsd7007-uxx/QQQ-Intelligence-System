'use strict';

const ALLOWED_OPERATIONS = new Set(['read', 'inspect', 'analyze', 'report', 'simulate', 'validate', 'plan']);
const RESTRICTED_OPERATIONS = new Set([
  'write', 'create_external', 'update_external', 'delete', 'deploy', 'publish',
  'grant_permission', 'revoke_permission', 'send_message', 'purchase', 'transfer',
  'merge', 'execute_external', 'change_configuration'
]);
const ALLOWED_FIELDS = new Set(['operation', 'mode', 'network', 'environment']);

function hold(reason) {
  return { decision: 'HOLD', allowed: false, reason };
}

function evaluateAction(request) {
  if (request === null || typeof request !== 'object' || Array.isArray(request)) {
    return hold('Invalid request structure; default-deny policy applies.');
  }
  const prototype = Object.getPrototypeOf(request);
  if (prototype !== Object.prototype && prototype !== null) {
    return hold('Request must be a plain data object.');
  }
  if (Object.keys(request).some((key) => !ALLOWED_FIELDS.has(key))) {
    return hold('Unknown request field; strict boundary validation applies.');
  }
  if (typeof request.operation !== 'string' || typeof request.mode !== 'string') {
    return hold('Operation and mode must be explicit strings.');
  }
  if (request.network !== false) {
    return hold('Network must be explicitly disabled with boolean false.');
  }
  if (request.environment !== undefined && typeof request.environment !== 'string') {
    return hold('Environment must be a string.');
  }

  const operation = request.operation.toLowerCase();
  const mode = request.mode.toLowerCase();
  const environment = (request.environment === undefined ? 'local' : request.environment).toLowerCase();

  if (RESTRICTED_OPERATIONS.has(operation)) {
    return hold('Restricted action requires a separately authorized workflow and human approval.');
  }
  if (!ALLOWED_OPERATIONS.has(operation)) {
    return hold('Unknown operation; default-deny policy applies.');
  }
  if (!['read_only', 'simulation'].includes(mode)) {
    return hold('Only read_only and simulation modes are permitted.');
  }
  if (environment !== 'local') {
    return hold('This prototype may operate only on local, non-production inputs.');
  }

  return {
    decision: 'PASS',
    allowed: true,
    reason: 'Request fits the local offline read-only/simulation boundary; this is not external authorization.'
  };
}

module.exports = { evaluateAction, ALLOWED_OPERATIONS, RESTRICTED_OPERATIONS };
