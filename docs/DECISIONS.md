# Engineering decisions

## Detect activity in the Student tab

An iClicker-scoped content script watches DOM changes while alerts are enabled and checks the page immediately on enable. Poll detection uses the response controls for each format, so a question can alert when it becomes answerable even if its image has yet to load. This keeps detection within the existing Student page permission. Changes to iClicker’s markup can break detection, so use the sanitized captures to check both open and inactive screens when changing selectors. The popup’s recognition of an in-class screen is connection feedback. Activity detection runs independently of that status.

[Detector](../extension/src/content/poll-detector.js) · [Content script](../extension/src/content/content.js) · [Capture workflow](../fixtures/iclicker/README.md)

## Give polls and quiz visits different identities

A poll can use its question number and normalized HTTPS image path as an identity across tabs. When that information is missing, use a tab-local identity and keep it if the image arrives later. This lets image-free or slow-loading questions alert promptly, with deduplication limited to the tab when a stable identity is unavailable. A quiz uses one key per visit because the alert is for the quiz opening. Keep that key through transient header loss during navigation or review, and clear it on a recognized exit such as the quiz-ended screen.

[Poll identity and quiz state](../extension/src/content/content.js) · [Poll identity inputs](../extension/src/content/poll-detector.js)

## Claim alerts centrally and invalidate work on disable

The worker serializes claims against a bounded local history of hashed activity IDs. This prevents simultaneous reports from claiming the same activity and preserves recent deduplication across worker restarts. A claim is recorded before playback or focus, so an action failure does not automatically retry the alert. Each enable generates a fresh token. A boolean setting alone would let work queued before a quick off–on cycle see alerts enabled again and proceed. Token checks let the worker reject that stale work and target playback from the previous enable when stopping it.

[Alert claims and cancellation](../extension/src/background/service-worker.js) · [Toggle](../extension/src/popup/popup.js)

## Keep sound independent of window focus

The worker starts the bundled audio in an offscreen document and requests tab and window focus independently. Playback works with the popup closed and can still start if Chrome or the OS declines foreground activation. This requires a separate audio document and message path.

[Alert actions](../extension/src/background/service-worker.js) · [Audio document](../extension/src/offscreen/offscreen.html)

## Keep alert preferences independent of monitoring

The master toggle controls monitoring. The worker reads the locally stored tab-switch and sound preferences for each newly claimed activity, so either action can run independently. Existing installations use both actions when no preferences have been saved. The offscreen audio document uses a gain node to make the original alarm level the midpoint of the volume slider, with attenuation and amplification on either side. Preference changes apply to subsequent alerts, and the diagnostic tests remain available independently of the automatic action switches.

[Alert settings](../extension/src/alert-settings.js) · [Audio playback](../extension/src/offscreen/offscreen.js)

## Build the beta download from the extension source

The website build packages the loadable `extension/` directory and reads the displayed version from the same manifest it ships. This keeps the source tree, ZIP layout, and displayed version aligned without a separately maintained download artifact. The static website build therefore needs access to the sibling `extension/` directory during deployment.

[Website build](../website/build.mjs) · [Deployment setup](../website/README.md)
