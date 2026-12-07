'use strict';

const ALLOWED_OPERATIONS = new Set(['read', 'inspect', 'analyze', 'report', 'simulate', 'validate', 'plan']);
const RESTRICTED_OPERATIONS = new Set([
  'write', 'create_external', 'update_external', 'delete', 'deploy', 'publish',
  'grant_permission', 'revoke_permission', 'send_message', 'purchase', 'transfer',
  'merge', 'execute_external', 'change_configuration'
]);

function evaluateAction(request = {}) {
  const operation = String(request.operation || '').toLowerCase();
  const mode = String(request.mode || '').toLowerCase();
  const network = request.network === true;
  const environment = String(request.environment || 'local').toLowerCase();

  if (RESTRICTED_OPERATIONS.has(operation)) {
    return { decision: 'HOLD', allowed: false, reason: 'Restricted action requires a separately authorized workflow and human approval.' };
  }
  if (!ALLOWED_OPERATIONS.has(operation)) {
    return { decision: 'HOLD', allowed: false, reason: 'Unknown operation; default-deny policy applies.' };
  }
  if (network) {
    return { decision: 'HOLD', allowed: false, reason: 'This prototype is offline-only; network access is not permitted.' };
  }
  if (!['read_only', 'simulation'].includes(mode)) {
    return { decision: 'HOLD', allowed: false, reason: 'Only read_only and simulation modes are permitted.' };
  }
  if (environment !== 'local') {
    return { decision: 'HOLD', allowed: false, reason: 'This prototype may operate only on local, non-production inputs.' };
  }

  return {
    decision: 'PASS',
    allowed: true,
    reason: 'Request fits the local offline read-only/simulation boundary; this is not external authorization.'
  };
}

module.exports = { evaluateAction, ALLOWED_OPERATIONS, RESTRICTED_OPERATIONS };
