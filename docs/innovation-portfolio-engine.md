# QQQ Innovation Portfolio Engine

**Status:** Sandbox/library prototype — not deployed  
**Version:** 0.1.0

## Purpose

Turn the innovation backlog into a deterministic, side-effect-free evaluation library. It validates catalogue structure and governance invariants, scores opportunities using the declared weights, applies hard gates, and checks project-to-module references.

## Functions

- `validateBacklog(backlog)`: structural and policy invariant validation; returns errors rather than silently normalizing malformed data.
- `scoreOpportunity(ratings, weights)`: accepts integer ratings from 0–5 and integer weights totaling 100; returns a deterministic score from 0–100.
- `triageOpportunity(score, gateResults, requiredGates)`: requires an exact one-to-one set of gate results for the canonical required gate list, with explicit PASS for every gate. Missing, extra, FAIL or UNKNOWN evidence returns HOLD regardless of score.
- `auditModuleAlignment(subprojects, modules)`: finds unresolved references between the existing subproject and module catalogues.

## Decision semantics

- 80–100: PROTOTYPE_CANDIDATE, only after all hard gates pass.
- 65–79.99: TIME_BOXED_RESEARCH.
- 45–64.99: MONITOR.
- Below 45: DEFER.
- Any missing, failed or unknown hard gate: HOLD.

A candidate result is not an approval to execute, connect, spend, deploy or release. Human authorization and independent review remain separate.

## Safety

Pure computation only. No network access, filesystem writes, cloud calls, scheduling, credentials, external spending or production authority.
