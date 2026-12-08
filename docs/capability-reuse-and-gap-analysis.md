# Capability Reuse and Gap Analysis

**Status:** DESIGN_ONLY — requires domain-owner validation  
**Date:** 2026-12-08

## Finding

The current QQQ module catalogue already defines 26 logical modules across governance, evidence, intelligence, learning, runtime and operations. The enterprise registry already defines Q, Z, QZ, QQQ, SIN and SAADA as system boundaries, with SIN linkage and SAADA integration explicitly requiring verification.

Therefore the 22 innovation opportunities should not be interpreted as 16 new engines. Most are capability extensions to existing modules. Education, health-access and university work are programmes/partnerships, not engines.

## Reuse-first decisions

| Opportunity | Reuse existing modules | Recommended disposition |
|---|---|---|
| MCP adapter | runtime.gateway, governance.identity, quality.integrity | Extend |
| A2A handoff | intelligence.router, intelligence.coordinator, governance.audit | Extend |
| Agent Skills | intelligence.specialists, learning.registry | Extend |
| Open Responses | runtime.gateway, intelligence.coordinator, learning.evaluation | Extend |
| OpenSandbox | runtime.sandbox, runtime.gateway, operations.capacity | Extend |
| OPA/Conftest | governance.policy, governance.audit, runtime.release | Extend |
| CI supply-chain | governance.identity, governance.audit, runtime.release | Extend |
| Event-driven telemetry | operations.telemetry, quality.integrity, runtime.gateway | Extend |
| SI/UTC contract | quality.integrity, operations.telemetry, evidence.ingestion | Extend |
| Gemini adapter | runtime.gateway, learning.evaluation, governance.identity | Extend, not connected |
| Open education | no direct engine | Governed programme |
| Health-access logistics | operations.telemetry, quality.integrity, operations.recovery | Extend with licensed partners |
| Energy/water analytics | operations.telemetry, learning.drift, quality.integrity | Extend |
| Strategic evidence radar | evidence.sources, evidence.ingestion, intelligence.forecast, intelligence.hypothesis | Extend; verify SIN |
| University partnerships | no direct engine | Partnership programme |
| Capability/duplication graph | governance.audit, knowledge.context, learning.registry | Extend existing registries |
| Relationship intelligence | knowledge.context, intelligence.specialists, evidence.sources | Extend; preserve provenance and graph confidence |
| Finance/resource allocation | operations.capacity, intelligence.decision, governance.audit | Extend; isolate personal financial data |
| Sustainability/impact measurement | operations.telemetry, quality.integrity, intelligence.forecast, learning.evaluation | Extend; define units, baselines and uncertainty |
| Communication/reporting | evidence.sources, intelligence.coordinator, governance.audit | Extend; evidence-linked reports and correction controls |
| OpenEnv task environments | runtime.sandbox, learning.evaluation, operations.capacity | Extend; isolated, reproducible agent training/evaluation environments |
| GenAI/MCP observability | operations.telemetry, governance.audit, runtime.gateway, learning.evaluation | Extend with privacy filtering and low-cardinality telemetry |

The machine-readable mapping is in [qqq-capability-reuse-map.json](../catalogues/qqq-capability-reuse-map.json). OpenEnv is an AAIF project for interoperable agent training/evaluation environments; OpenTelemetry's GenAI semantic conventions include dedicated MCP spans and metrics. Evaluate both as extensions to existing sandbox, evaluation and telemetry modules rather than standalone engines.

## Additional primary sources

- [AAIF: OpenEnv project](https://aaif.io/projects/openenv)
- [Linux Foundation: AAIF adds Agent Skills, Open Responses, OpenEnv and OpenSandbox (22 October 2026)](https://www.linuxfoundation.org/press/agentic-ai-foundation-announces-four-new-projects-agent-skills-open-responses-openenv-and-opensandbox)
- [OpenTelemetry GenAI semantic conventions for MCP](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/mcp.md)
- [OpenTelemetry GenAI semantic conventions repository](https://github.com/open-telemetry/semantic-conventions-genai)

## Required inventory process

1. Compare every proposed capability to the 26-module catalogue and current repository files.
2. Confirm module owner, implementation status, evidence status, contract version and test coverage.
3. Classify each finding as reuse, extension, new module, programme, partnership, monitor or reject.
4. Create a new module only when a documented capability gap cannot be addressed cleanly by an existing module.
5. Record dependencies and detect cycles before implementation.
6. Require independent review for cross-domain interfaces and all authority-bearing changes.

## Important distinction

A catalogue entry is a design declaration, not proof of code or a running service. The current module catalogue is design-only; the enterprise registry explicitly marks several external systems as existing-baseline verification-required. Do not report those as live integrations without operational evidence.

## Stop conditions

Hold any proposed implementation if ownership, data classification, identity, budget, threat model, licence, acceptance tests or rollback path is missing. No self-approval, production release or background activation is authorized by this analysis.
