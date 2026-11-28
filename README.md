# AutoClicker

AutoClicker switches to the iClicker Student tab and plays an alarm when a supported live poll question opens.

## Load in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this project's `extension/` folder.
3. Reload any open iClicker Student tab, join your class, and turn on **Poll alerts** in the AutoClicker popup.

If you previously loaded the project root, disable that copy and load `extension/` as a new unpacked extension. Turn on **Poll alerts** in the new copy.

For local changes, click **Reload** on the AutoClicker card at `chrome://extensions`, then refresh any open iClicker Student tabs.

## Diagnostics

Expand **Diagnostics** in the popup to check the iClicker connection and current screen, see the last detection and alert, or test sound and tab switching independently. The tests also work with Poll alerts off. Results are kept for the current browser session.

Use **Copy diagnostics** to share a JSON report after a failed check or test. The popup can build it even when the background worker does not answer. It includes the browser and extension versions, tab count, access and alert settings, and recent diagnostic results. It leaves out page contents and addresses.

Set `DIAGNOSTICS_ENABLED` to `false` in [`extension/diagnostics-config.js`](extension/diagnostics-config.js) to ship with the panel, diagnostic commands, and diagnostic logging disabled. If you also want to remove the explicit host permission used to find iClicker tabs for Diagnostics, remove the `host_permissions` entry from the manifest and keep the content script's iClicker match.

## Project layout

- [`extension/`](extension/manifest.json) contains the Chrome extension manifest, service worker, content scripts, popup, offscreen audio player, and MP3.
- [`docs/`](docs/PRD.md) contains the MVP requirements.
- [`fixtures/iclicker/`](fixtures/iclicker/README.md) contains sanitized captures from the real iClicker student page and capture instructions.
- [`tools/`](tools/capture-iclicker.js) contains the DevTools recorder.
