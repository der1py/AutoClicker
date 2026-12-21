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

## Use PostHog for product analytics

Send explicit events from the extension service worker to PostHog Cloud via its HTTP Capture API. PostHog handles ingestion, storage and reporting, eliminating the need for a custom backend or global counters. Generate a random UUID per installation, persist it in Chrome local storage, and send it as `distinct_id`. Reinstallations can receive a new UUID.

| Event | Trigger |
| --- | --- |
| `installation_registered` | First analytics registration, including an existing installation that updates. |
| `popup_opened` | Each popup opening. |
| `monitoring_active` | Monitoring an iClicker session with alerts enabled, at most once per day per installation. |
| `activity_detected` | Each new poll question or quiz visit after alert deduplication. Include the activity type. |

Send the installation UUID, event name and timestamp with each event. Disable automatic capture, person profiles and geolocation enrichment. Store the analytics preference locally and exclude question content, answers, URLs and student or course identifiers from telemetry. Send events immediately on a best-effort basis without a persistent queue or retries. Delivery must never prevent alert actions.

Analytics default to on, with an opt-out in Settings > Privacy and prominent pre-install disclosure. Chrome Web Store guidance is inconsistent about whether listing disclosure satisfies affirmative consent requirements, so approval of this approach remains uncertain.

The public PostHog project token may be embedded in the extension. Keep personal API keys private. Direct ingestion accepts the possibility of fabricated events from someone with the project token.

[Capture API](https://posthog.com/docs/api/capture) · [Product analytics requirements](PRD.md#product-analytics)
