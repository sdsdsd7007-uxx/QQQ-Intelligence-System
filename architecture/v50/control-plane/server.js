'use strict';

const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { evaluateControlRequest } = require('./policy');
const { createJobProposal } = require('./engine');
const { buildAutopilotPlan, STRATEGIC_LAYER, ROADMAP } = require('./autopilot-planner');

const ROOT = path.resolve(__dirname, '..');
const KPI_PATH = path.join(ROOT, 'catalogues', 'v50-kpi-catalogue.json');
const SCORECARD_PATH = path.join(ROOT, 'catalogues', 'operating-fitness-scorecard.json');
const DASHBOARD_PATH = path.join(ROOT, 'dashboards', 'v50-dashboard-spec.json');
const OPENAPI_PATH = path.join(ROOT, 'openapi', 'v50-control-plane.openapi.json');
const ROLES_PATH = path.join(__dirname, 'agent-constitution.json');
const DASHBOARD_HTML_PATH = path.join(ROOT, 'dashboard.html');
const AUTOPILOT_DASHBOARD_PATH = path.join(ROOT, 'autopilots', 'autopilot-dashboard.html');
const NOTES_PATH = path.join(ROOT, 'autopilots', 'strategic-autopilot-speaker-notes.md');
const MAX_BODY_BYTES = 32 * 1024;

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'none'; base-uri 'none'; form-action 'none'"
  });
  res.end(html);
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function send(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(JSON.stringify(value));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body exceeds 32 KiB.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(Object.assign(new Error('Request body must be valid JSON.'), { statusCode: 400 })); }
    });
    req.on('error', reject);
  });
}

function createApiServer({ jobs = new Map(), plans = new Map() } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/dashboard') {
        return sendHtml(res, 200, fs.readFileSync(DASHBOARD_HTML_PATH, 'utf8'));
      }
      if (req.method === 'GET' && url.pathname === '/autopilots') {
        return sendHtml(res, 200, fs.readFileSync(AUTOPILOT_DASHBOARD_PATH, 'utf8'));
      }
      if (req.method === 'GET' && url.pathname === '/v1/autopilot-speaker-notes') {
        return send(res, 200, { notes_markdown: fs.readFileSync(NOTES_PATH, 'utf8'), strategic_autopilot_count: STRATEGIC_LAYER.autopilots.length });
      }
      if (req.method === 'GET' && url.pathname === '/health') {
        return send(res, 200, {
          service: 'qqq-v50-control-plane-reference',
          status: 'LOCAL_PROTOTYPE',
          network_enabled: false,
          execution_enabled: false,
          production_enabled: false
        });
      }
      if (req.method === 'GET' && url.pathname === '/v1/architecture') {
        return send(res, 200, {
          version: '50.0.0',
          canonical_systems: ['Q', 'Z', 'QZ', 'QQQ', 'SIN'],
          integration_relationships: ['SAADA'],
          authoritative_store: 'PostgreSQL relational model',
          graph_mode: 'relational_edges_and_projections',
          autonomy_ceiling: 'A3_ISOLATED_SANDBOX',
          production_enabled: false
        });
      }
      if (req.method === 'GET' && url.pathname === '/v1/roles') {
        return send(res, 200, readJson(ROLES_PATH));
      }
      if (req.method === 'GET' && url.pathname === '/v1/scorecard') {
        return send(res, 200, readJson(SCORECARD_PATH));
      }
      if (req.method === 'GET' && url.pathname === '/v1/kpis') {
        return send(res, 200, readJson(KPI_PATH));
      }
      if (req.method === 'GET' && url.pathname === '/v1/dashboards') {
        return send(res, 200, readJson(DASHBOARD_PATH));
      }
      if (req.method === 'GET' && url.pathname === '/v1/autopilots') {
        return send(res, 200, {
          version: '1.0.0',
          status: 'PROPOSED',
          strategic_autopilots: STRATEGIC_LAYER.autopilots.map((item) => ({
            autopilot_id: item.autopilot_id,
            name: item.name,
            mission: item.mission,
            maps_to: item.maps_to,
            dashboard_state: item.dashboard_state,
            monitors: item.monitors,
            outputs: item.outputs,
            proposed_metrics: item.proposed_metrics,
            stop_conditions: item.stop_conditions
          })),
          execution_enabled: false,
          network_enabled: false
        });
      }
      if (req.method === 'GET' && url.pathname === '/v1/autopilot-maturity') {
        return send(res, 200, {
          roadmap: ROADMAP,
          assessments: STRATEGIC_LAYER.autopilots.map((item) => {
            const path = ROADMAP.individual_sequences.find((entry) => entry.autopilot_id === item.autopilot_id);
            return {
              autopilot_id: item.autopilot_id,
              current_level: 'UNASSESSED',
              target_level: 'M1',
              evidence_status: 'UNKNOWN',
              owner: 'UNASSIGNED',
              independent_reviewer: 'REQUIRED',
              last_assessed_at: null,
              blockers: ['Assessment evidence, accountable owner and independent reviewer have not been registered.'],
              next_acceptance_criteria: path?.sequence?.length ? [path.sequence[0]] : [],
              decision: 'HOLD'
            };
          })
        });
      }
      if (req.method === 'GET' && url.pathname === '/v1/autopilot-plans') {
        return send(res, 200, {
          items: Array.from(plans.values()),
          storage: 'process_memory_only',
          worker_started: false,
          execution_enabled: false
        });
      }
      if (req.method === 'GET' && url.pathname === '/openapi.json') {
        return send(res, 200, readJson(OPENAPI_PATH));
      }
      if (req.method === 'POST' && url.pathname === '/v1/autopilots/plan') {
        const body = await readBody(req);
        const result = buildAutopilotPlan(body, plans);
        const status = result.decision === 'PROPOSED_NOT_EXECUTED' ? 202 :
          result.decision === 'IDEMPOTENT_REPLAY' ? 200 : 409;
        return send(res, status, result);
      }
      if (req.method === 'POST' && url.pathname === '/v1/control/evaluate') {
        const body = await readBody(req);
        const result = evaluateControlRequest(body);
        return send(res, result.allowed ? 200 : 403, result);
      }
      if (req.method === 'POST' && url.pathname === '/v1/agent-jobs') {
        const body = await readBody(req);
        const result = createJobProposal(body, jobs);
        return send(res, result.decision === 'PROPOSAL_CREATED' ? 202 : result.decision === 'IDEMPOTENT_REPLAY' ? 200 : 403, result);
      }
      if (req.method === 'GET' && url.pathname === '/v1/agent-jobs') {
        return send(res, 200, {
          items: Array.from(jobs.values()),
          storage: 'process_memory_only',
          worker_started: false,
          execution_enabled: false
        });
      }
      if (req.method !== 'GET' && req.method !== 'POST') {
        res.setHeader('allow', 'GET, POST');
        return send(res, 405, { error: 'Method not allowed.' });
      }
      return send(res, 404, { error: 'Route not found.' });
    } catch (error) {
      if (!res.headersSent) send(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'Internal server error.' });
      else res.destroy();
    }
  });
}

function startLocalServer({ port = Number(process.env.PORT || 8787) } = {}) {
  const server = createApiServer();
  server.listen(port, '127.0.0.1');
  return server;
}

if (require.main === module) {
  const server = startLocalServer();
  server.on('listening', () => {
    process.stdout.write('QQQ V50 local reference API listening on 127.0.0.1:' + server.address().port + '\n');
  });
}

module.exports = { createApiServer, startLocalServer, MAX_BODY_BYTES };
