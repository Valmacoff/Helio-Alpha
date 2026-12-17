# Test report · 0.2.1-lab

Node.js 24.14.1 on Windows. The source syntax check and build completed. Eight tests passed, including 2,000 deterministic malformed hostname inputs, manifest and icon checks, format and scope constraints, migration and a mocked browser API integration scenario for trial, persistent exception, conflicting edits, failed settings write, tab cleanup and reset.

An isolated headless Chrome launch of the preceding 0.2.0-lab build returned Windows exit code 2147483651 without page output. This patch changes artwork and version metadata. No live browser scenario was counted as passing. Browser lifecycle, keyboard accessibility/WCAG, CPU/RAM, dependency audit against a live registry and actual CI execution remain unverified.

## Controlled browser fixture

Run `node test/fixture.mjs`. In an isolated Chromium 145+ test environment map helio-page.test and helio-ads.test to 127.0.0.1 using browser launch host resolver rules and open `http://helio-page.test:17639/`. Check third-party image blocked, same-origin image loaded, marked ad hidden and dynamic content visible. Submit the sample form and follow the link. Trial the image exception for helio-ads.test, reload, check that only the image exception applies and that a second tab still blocks the test image. Save the exception, check it in the second tab, then remove it in settings. Verify the count and check recent matches. Preview a local pack that removes helio-ads.test, apply it, reload and verify that the image loads. Restore the previous pack and repeat. Restart, update via extension manager, disable, and remove. Use browser Performance tools with equivalent cold and warm runs to compare a clean profile.
