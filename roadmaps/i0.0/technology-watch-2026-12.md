# i0.0 — Technology Watch (December 2026)

## Decision summary
- Keep the learning stack deliberately small: TypeScript + Python + SQL; PostgreSQL first; SQLite for local exercises.
- Prefer a modular monolith and explicit contracts before microservices or agent swarms.
- Start with one bounded agent/workflow and an allowlisted tool; add multi-agent coordination only when evaluations show a real need.
- Sandbox coding agents by default, apply least privilege, and require review before dependency, build, deployment, or permission changes.
- Invest early in structured outputs, repeatable evaluations, mutation testing, observability, and traceable source evidence.

## Evidence from current technology watch
- Stack Overflow's 2026 technology survey continues to show JavaScript, SQL, HTML/CSS and Python as widely used, with TypeScript also strongly represented; PostgreSQL leads its database leaderboard. This supports a practical TypeScript/Python/SQL/PostgreSQL foundation rather than learning every language at once.
- Thoughtworks Technology Radar Volume 35 (November 2026) places agent sandboxing and mutation testing in Adopt. It cautions against coding-agent swarms, treating MCP as default for everything, and measuring productivity only by coding throughput.
- ENISA's 2026 draft technical advisory for AI-assisted software development recommends explicit project instructions and security expectations, dependency reputation/vulnerability checks, and review/approval proportionate to risk before accepting agent-produced changes.

## i0.0 technology selection rules
1. Start with the simplest technology that satisfies the measured requirement.
2. Choose supported stable releases and pin versions in lockfiles; verify current vendor support before upgrades.
3. Prefer one primary database; add cache, queue, vector search, or streaming only when measured workload justifies it.
4. Keep AI outputs structured, source-grounded, evaluated, and able to abstain.
5. Separate model reasoning from permissions; tools enforce server-side authorization.
6. Run code-generating agents in isolated, resource-limited environments with no ambient production credentials.
7. Review dependencies, generated code, CI changes, and deployment changes before merge.
8. Maintain test evidence, SBOM, provenance, rollback plan, and exact commit identifiers.

## References
- Stack Overflow Developer Survey 2026: https://survey.stackoverflow.co/2026/technology
- Thoughtworks Technology Radar Volume 35, November 2026: https://www.thoughtworks.com/content/dam/thoughtworks/documents/radar/2026/11/tr_technology_radar_vol_35_en.pdf
- ENISA Technical Advisory on AI-assisted software development, draft v0.4 (2026): https://www.enisa.europa.eu/sites/default/files/2026-09/ENISA%20Technical%20Advisory-AI-assisted-software-development-draft.pdf
- NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
- OWASP Application Security Verification Standard: https://owasp.org/www-project-application-security-verification-standard/
- OpenTelemetry documentation: https://opentelemetry.io/docs/

These sources inform the roadmap; they do not certify a particular implementation or prove that any service is secure.