# Architecture

- Core serializes messages and settings commits. Valid settings reconcile dynamic rules whenever the service worker starts. Failed storage writes trigger an attempt to restore the previous rules. Counter writes are batched.
- Engine validates bounded domain data, then atomically replaces the owned DNR rules. Filtering uses the top-frame domain for full site exclusions. A targeted allow matches the site, resource domain and resource type. A trial uses a session rule also scoped to a tab ID.
- Filters supplies the bundled versioned domain list, hostname validation and matching. Browser DNR matches are grouped by resource type on demand in the popup.
- Cosmetic adds a fixed stylesheet for the top-level document after Core approves the site.
- Storage migrates schema 1 settings to schema 2. Invalid state pauses filtering and can be reset. Extension storage belongs to its browser ID, so a separate installation can start with fresh settings.
- Client provides popup and settings views, with string-only insertion of user data.
- Update checks local JSON data, calculates added and removed domains and overlaps with targeted exceptions, and keeps one previous set. It makes no network requests.

References: [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest), [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies).
