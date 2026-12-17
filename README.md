# Helio (Alpha)

Current build: `0.2.1-lab`.

> **Alpha release.** Filtering and site compatibility may be unstable. Use a dedicated test profile.

Released under the [MIT License](LICENSE).

An unpacked Chromium 145+ extension for local third-party filtering. Trial an exception for a single site, destination and resource type in the current tab, keep it if it fixes the site, inspect recent matches by resource type, or preview a bounded local filter pack before applying it.

Build with `npm run build` using Node.js 24. Open `chrome://extensions` in a dedicated Chromium test profile, enable developer mode and select the unpacked `dist/` directory. Disable the previous HELIO instance during testing. Refresh pages after switching filtering or trying an exception. Use the extension manager to disable or remove HELIO.

See [Russian instructions](README_RU.md), [known limitations](LIMITATIONS.md) and [test report](TEST_REPORT.md).
