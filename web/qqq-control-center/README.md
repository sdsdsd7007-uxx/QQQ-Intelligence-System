# QQQ Control Center — Offline Prototype

Open `index.html` in a modern browser. No build step, dependencies, server, API, credentials or network access are required.

## Purpose
A visual control-center shell for the governed Q / Z / QZ / QQQ / SIN architecture, tool families, evidence state and release gates.

## Controls
- Filter the seven tool cards.
- Clear the local filter.
- Jump to the release-gate panel.
- Refresh the local view.

All controls operate only in the browser. There are no network requests, write APIs, login flows or external service integrations.

## Status semantics
This UI is a static snapshot and explicitly labels unverified connections and incomplete release gates. It must not be represented as a live dashboard. In particular, SIN's existing relationship to QQQ is preserved as an architectural relationship while its live operational state remains unverified.

## Security and release boundary
LOCAL / OFFLINE / READ_ONLY / NOT_CONNECTED. No production deployment or authorization. Do not add secrets or personal data. A future connected dashboard requires a separately reviewed identity model, least-privilege service boundary, audited APIs, threat model, integration tests, staging acceptance and explicit approval.
