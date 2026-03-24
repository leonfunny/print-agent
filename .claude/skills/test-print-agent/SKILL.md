---
name: test-print-agent
description: Automated E2E smoke test for the Zira AI Print Agent Electron app. Launches the app, clicks through all tabs, tests buttons, and checks logs for errors.
---

# Print Agent E2E Smoke Test

> Automated smoke test that launches the Electron app via Playwright, navigates all tabs, clicks key buttons, and verifies log files for errors.

## Trigger Keywords

- `/test-print-agent`, `/smoke-test`
- "test print agent", "smoke test", "test buttons", "test all tabs"
- "run e2e", "e2e test", "click every button"

## What It Does

1. **Builds** the app (main process via tsc + renderer via Vite)
2. **Launches** Electron via Playwright's `_electron.launch()`
3. **Bypasses auth** by clicking the "Offline Mode" button
4. **Navigates all 8 default tabs** via sidebar clicks
5. **Tests key buttons** in each tab (zoom, refresh, copy diagnostics, etc.)
6. **Reads log files** (`combined.log`, `error.log`) for errors during the run
7. **Reports** pass/fail summary per tab with screenshots on failure

## How to Run

```bash
# Run all E2E tests
npm run test:e2e

# Run with verbose output
npx vitest run tests/e2e/ --reporter=verbose

# Run a specific test
npx vitest run tests/e2e/smoke.test.ts
```

## Test Catalog

| Tab | Test ID | What It Tests | Expected |
|-----|---------|--------------|----------|
| **POS** | `tab: POS` | Tab renders | Main content area visible, no crash |
| **Billiard** | `tab: Billiard` | Zoom In/Out/Reset buttons | Clicks succeed (aria-labels) |
| **Zira AI** | `tab: Zira AI` | Chat renders | Input/textarea present, no crash |
| **Status** | `tab: Status` | Connection panel | "Server connection" heading visible |
| **Check-in** | `tab: Check-in` | Tab renders | No crash |
| **Invoicing** | `tab: Invoicing` | Tab renders | No crash |
| **Settings** | `tab: Settings` | Language dropdown, toggles | Select elements present |
| **Debug** | `tab: Debug` | DevTools, Logs, Copy, Refresh buttons | All 4 buttons present, Copy shows "Copied!" |
| **Sidebar** | `sidebar: toggle` | Collapse/expand | Width changes on toggle |
| **Logs** | `logs: verification` | No unhandled errors | No FATAL/CRASH/uncaught in error.log |
| **Console** | `renderer: errors` | No JS exceptions | Captures pageerror events |

## Reading Results

### Pass Output

```
✓ should load without crashing
✓ should enter offline mode
✓ tab: POS — renders layout
✓ tab: Billiard — zoom controls work
...
✓ logs: no unhandled errors during test run
```

### Common Failures

| Failure | Likely Cause | Fix |
|---------|-------------|-----|
| `launchApp` timeout | Build failed or Electron can't start | Check `npm run build` works |
| Auth screen not found | UI changed, button text mismatch | Update selector in smoke.test.ts |
| Sidebar tab not found | Tab hidden by entitlements or label changed | Check DEFAULT_ENTITLEMENTS in App.tsx |
| Log errors detected | Real app errors during test | Read the logged error lines in output |
| Zoom buttons not found | Billiard component not rendering (no data) | Expected in offline mode — logged but not failed |

### Screenshots

Failed tests save screenshots to `tests/e2e/screenshots/`. Each file is named after the test (e.g., `tab-pos.png`, `tab-debug.png`).

## Files

| File | Purpose |
|------|---------|
| `tests/e2e/smoke.test.ts` | Main smoke test with all tab + button tests |
| `tests/e2e/helpers.ts` | Shared utilities: launchApp, readLogs, safeClick, etc. |
| `tests/e2e/screenshots/` | Screenshot output directory |

## Prerequisites

- `playwright` in devDependencies (already present)
- `vitest` in devDependencies (already present)
- Windows 10/11 (Electron targets Windows only)
- No running instance of the app (port conflicts)

## Adding New Tab Tests

To test a new tab, add a test block following this pattern:

```typescript
it('tab: NewTab — description', async () => {
  const clicked = await navigateToTab(page, 'Tab Label');
  expect(clicked).toBe(true);
  await page.waitForTimeout(1_000);

  // Your assertions here
  const hasElement = await safeWait(page, 'your-selector');
  expect(hasElement).toBe(true);

  await screenshotOnFail(page, 'tab-newtab');
  console.log('[smoke] NewTab: OK');
});
```
