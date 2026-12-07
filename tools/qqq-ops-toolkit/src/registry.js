'use strict';

const tools = [
  { id: 'research', name: 'Intelligent Research', layer: 'conceptual', mode: 'read_only', purpose: 'Analyze user-supplied or locally available source material and record provenance gaps.', network: false },
  { id: 'project-planner', name: 'Project Planner', layer: 'strategic_tactical', mode: 'simulation', purpose: 'Decompose approved objectives into projects, milestones, dependencies and KPIs.', network: false },
  { id: 'integration-monitor', name: 'Integration Monitor', layer: 'tactical', mode: 'read_only', purpose: 'Assess supplied connector-health snapshots without making connection changes.', network: false },
  { id: 'relationship-reconciler', name: 'Relationship and Sync Reconciler', layer: 'conceptual_tactical', mode: 'read_only', purpose: 'Compare supplied local and remote entity/relationship snapshots, detect conflicts and identity drift, and produce merge/sync proposals without writes.', network: false },
  { id: 'evidence-auditor', name: 'Evidence Auditor', layer: 'conceptual_tactical', mode: 'read_only', purpose: 'Validate evidence metadata, provenance fields, freshness and review state.', network: false },
  { id: 'strategic-scenarios', name: 'Strategic Scenario Analyst', layer: 'strategic', mode: 'simulation', purpose: 'Compare scenarios, assumptions, risks and measurable outcomes.', network: false },
  { id: 'continuous-improvement', name: 'Continuous Improvement', layer: 'strategic_conceptual_tactical', mode: 'simulation', purpose: 'Propose testable improvements with baselines, thresholds and rollback notes.', network: false },
  { id: 'approval-controller', name: 'Approval Controller', layer: 'governance', mode: 'deny_by_default', purpose: 'Identify missing approvals and keep restricted actions on HOLD.', network: false }
];
function listTools() { return tools.map((tool) => ({ ...tool })); }
module.exports = { listTools };
