# Threat model

Assets include site continuity, settings integrity and browsing privacy. Trust boundaries are the untrusted document, isolated content script, privileged extension UI/service worker and browser rule engine.

| Threat | Control and residual risk |
| --- | --- |
| Invalid filters block essential traffic | Bounded hostname-only lists, third-party resource filters, no main-frame block, exceptions and global pause. A valid domain can still supply legitimate resources. |
| Page changes privileged state | Only exact extension UI URLs can write settings. Content scripts receive a cosmetic boolean. No external message listener. |
| Script injection from input | Serialized settings with schema validation, fixed selectors, textContent and MV3 CSP. |
| Exposure of browsing activity | Only configuration data, saved exceptions and the aggregate count persist. Trial rules contain site and destination in browser session memory. Recent diagnostic matches are read on demand and grouped in the popup without URLs. Debug permission is laboratory-only. |
| Partial commit | DNR replacement atomic within Chromium. Core rolls back on write failure and reconciles on worker start. The storage and DNR APIs do not share a transaction. |
| Supply chain | No runtime packages, external code or rule downloads. An imported pack contains a version and bounded domain strings; previews require explicit confirmation before applying filters. CI Actions are pinned. CI supply chain remains a separate trust boundary. |
