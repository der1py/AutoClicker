# AutoClicker

AutoClicker switches to the iClicker Student tab and plays an alarm when a supported live poll question opens.

## Load in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this project's `extension/` folder.
3. Reload any open iClicker Student tab, join your class, and turn on **Poll alerts** in the AutoClicker popup.

If you previously loaded the project root, disable that copy and load `extension/` as a new unpacked extension. Turn on **Poll alerts** in the new copy.

## Project layout

- [`extension/`](extension/manifest.json) contains the Chrome extension manifest, service worker, content scripts, popup, offscreen audio player, and MP3.
- [`docs/`](docs/PRD.md) contains the MVP requirements.
- [`fixtures/iclicker/`](fixtures/iclicker/README.md) contains sanitized captures from the real iClicker student page and capture instructions.
- [`tools/`](tools/capture-iclicker.js) contains the DevTools recorder.
