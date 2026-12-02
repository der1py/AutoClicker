# AutoClicker

AutoClicker switches to the iClicker Student tab and plays an alarm when a Multiple Choice, Multiple Answer, Short Answer, or Target web poll question opens, or when an in-class quiz appears.

## Load in Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select this project's `extension/` folder.
3. Open or refresh iClicker Student, join your class, and turn on **Poll and quiz alerts** in the AutoClicker popup. Keep the iClicker tab open during class.

If you previously loaded the project root, disable that copy and load `extension/` as a new unpacked extension. Turn on **Poll and quiz alerts** in the new copy.

For local changes, click **Reload** on the AutoClicker card at `chrome://extensions`, then refresh any open iClicker Student tabs.

## Run tests

With Node.js 20 or newer, run `npm ci`, `npx playwright-core install chromium`, then `npm test` from the repository root. Set `AUTOCLICKER_TEST_BROWSER_CHANNEL=chrome` to use an existing Google Chrome installation.

The tests replay iClicker captures in headless Chromium and check extension requests with stubbed Chrome APIs. Use the popup diagnostics to check tab focus and audible playback in Chrome.

## Development diagnostics

Diagnostics are disabled by default. To use them during development, set `DIAGNOSTICS_ENABLED` to `true` in [`extension/src/diagnostics-config.js`](extension/src/diagnostics-config.js), reload the extension, and refresh the iClicker tab. Set it back to `false` for release.

Expand **Diagnostics** in the popup to check the iClicker connection and current screen, see the last detection and alert, or test sound and tab switching independently. The tests also work with alerts off. Results are kept for the current browser session.

Use **Copy diagnostics** to share a JSON report after a failed check or test. The popup can build it even when the background worker does not answer. It includes the browser and extension versions, tab count, access and alert settings, and recent diagnostic results. It leaves out page contents and addresses.

## Project layout

- [`extension/`](extension/manifest.json) is the loadable Chrome extension. It contains `manifest.json`, the extension source in [`src/`](extension/src), and the icons, design tokens, and alarm sound in [`assets/`](extension/assets).
- [`docs/`](docs/PRD.md) contains the MVP requirements.
- [`fixtures/iclicker/`](fixtures/iclicker/README.md) contains sanitized captures from the real iClicker student page and capture instructions.
- [`tools/`](tools/capture-iclicker.js) contains the DevTools recorder.
