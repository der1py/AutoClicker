# iClicker detection

While monitoring is enabled, alert once for each newly answerable live poll question and once per in-class quiz visit. Enabling during an open activity should alert if it has yet to trigger an alert. Each alert attempts the enabled alarm playback and tab/window focus actions independently. Both actions default to enabled. The matrix gives intended outcomes from the [PRD](PRD.md). The rules below describe the current [DOM detector](../extension/src/content/poll-detector.js), [content script](../extension/src/content/content.js), and [alert worker](../extension/src/background/service-worker.js).

## Response controls and poll identity

The main poll rule looks inside `app-poll main .question-type-container` for a supported question component with at least one matching response control.

| Poll format | Component | Response control |
| --- | --- | --- |
| Multiple Choice | `app-multiple-choice-question` | Enabled `button` with ID prefix `multiple-choice-` inside `.answer-controls-container` |
| Multiple Answer | `app-multiple-answer-question` | Enabled `button` with ID prefix `multiple-answer-` inside `.answer-controls-container` |
| Short Answer | `app-short-answer-question` | Enabled `textarea` without `readonly` inside `.answer-controls-container` |
| Target | `app-target-answer-question` | An element under `app-target` with `role="application"`, `tabindex="0"`, and a descendant `canvas` |

The main rule excludes containers, components, and controls under `[hidden]` or `[aria-hidden="true"]`, and excludes controls on or under `[aria-disabled="true"]`. Buttons and textareas use native `:enabled`. Status text, answer selection, and the state of a separate Send button are irrelevant to the match. Target uses the focusable canvas container as a proxy for answerability. There is no closed Target capture to confirm when this marker disappears or becomes disabled.

If the main rule fails, the legacy Multiple Choice fallback looks for the first `app-multiple-choice-question` under `app-poll main`, an enabled `multiple-choice-` button, and a valid image identity. It checks hidden ancestors of the component and `aria-disabled` on the button itself. Its weaker visibility checks can admit a button in a hidden or ARIA-disabled subtree that the main rule rejected. The detector does not check computed CSS visibility.

The main rule can detect an open question without an image. For identity, `.question-image-container img[alt][src]` supplies `alt="Question N"` and a nonblank `src` that resolves to HTTPS. The stable key combines the number with the URL origin and pathname. Query or fragment changes leave it intact. Without a stable key the script uses a tab-local key. It preserves that alert key if image metadata later arrives on the same question element. A changed known number or stable key splits a reused element into a new question. Element replacement without a matching stable key can cause a duplicate, and a reused element with neither a changed number nor a changed key can hide a new question. Poll tracking clears on recognized results, waiting, visible course join, or detection of a quiz.

## Quiz header and visit identity

The current quiz rule uses the first visible `main .quiz-question-header` outside `app-poll` and `.quiz-end-container`. Its trimmed text must begin with `Question N of M` (case-insensitive, with whitespace between words and numbers). The header alone qualifies, regardless of question format, answer controls, or presence of `app-quiz` or `app-quiz-status`. The captures verify this marker on Multiple Choice questions from one in-class quiz. They establish no coverage for other question formats or quiz variants, such as a separately accessed or asynchronous quiz.

The script checks for a poll first. It assigns a tab-local key when it first recognizes a quiz and keeps it through question changes and temporary header loss. It clears the key when it detects a poll or, in the absence of an open activity, sees `.quiz-end-container`, `.unified-home-container`, a visible `.course-join-container`, or `app-poll main`. The joined activity list alone leaves the key intact. A genuine exit through an unrecognized screen can suppress the next quiz alert. A review screen that presents a qualifying header without an existing visit key can alert. The repository has no review or relaunch capture to establish whether these paths occur live.

## Inactive screens and alert delivery

Waiting (`.unified-home-container`), joined activity list (`app-home > main > .unified-home-activity-container`), results (`app-question-result` or `app-multiple-choice-question-result`), and quiz ended (`.quiz-end-container`) are inactive scenarios. The course overview is recognized via `app-course` or `.course-join-container #btnJoin`, including the captured hidden join control. These markers inform popup status. The current detector evaluates activity separately, so an inactive marker is generally insufficient to veto a coexisting stale open marker. The quiz rule explicitly excludes headers inside the ended container.

The content script checks immediately on enable and rechecks on relevant DOM mutations. The worker rejects stale monitoring tokens and serializes claims against the last 256 hashed activity keys in local storage. A claimed key is recorded before either alert action, so an action failure does not replay the alert. Duplicate suppression across tabs or reloads requires a stable poll key. Quiz and fallback poll keys are local to the content script instance. The stable poll key also has no class or activity identifier, so a different question that reuses the same number and image path can collide with a recent claim.

## Behaviour matrix

Alert counts assume a fresh history and enabled monitoring unless stated otherwise. Rows marked **Derived** are proposed fixture variations or sequences. They specify test expectations without establishing live iClicker behaviour.

| Scenario | Expected behaviour | Capture or fixture basis |
| --- | --- | --- |
| Course overview with hidden, disabled Join | No alert. Popup reports that the class is not joined. | [Pre-join](../fixtures/iclicker/pre-join.html) |
| Joined, waiting or viewing the activity list | No alert. Both count as joined for popup status. | [Waiting](../fixtures/iclicker/waiting.html), [activity list](../fixtures/iclicker/post-join-activity-list.html) |
| Multiple Choice opens, closes to results, then next question opens | One alert for Question 4, none on results, one for Question 5. | [Q4 open](../fixtures/iclicker/poll-mc-question-4-open.html), [Q4 results](../fixtures/iclicker/poll-mc-question-4-closed.html), [Q5 open](../fixtures/iclicker/poll-mc-question-5-open.html) |
| Multiple Answer, Short Answer, or Target opens | One alert per new question even while Send is disabled. | [Multiple Answer](../fixtures/iclicker/poll-ma-question-3-open.html), [Short Answer](../fixtures/iclicker/poll-sa-question-4-open.html), [Target](../fixtures/iclicker/poll-target-question-5-open.html) |
| Poll has no usable response control | No alert if all choices are disabled, the textarea is disabled or read-only, the Target marker is missing, or the controls are hidden or ARIA-disabled. | **Derived** from the open poll captures. Test the legacy visibility gap separately. |
| Answer selection, submission, or incidental DOM changes on the same poll | No additional alert. Results remain inactive. | **Derived** from the open polls. The Q4 results capture follows an answer, but there is no submitted-while-open snapshot. |
| Poll image absent at opening, appears later, or changes only its URL query/fragment | One alert at opening when controls are usable. No repeat when metadata appears or the URL changes only in query/fragment. | **Derived** from the open poll captures. Keep the question element for the late-image case and use controlled HTTPS URLs for identity checks. |
| Stable poll seen by two tabs or revisited while its key is in history | One total alert for that key. A distinct question key can alert. | **Derived** from Q4/Q5 open. Supply controlled image URLs and exercise worker claims. |
| Quiz host appears without a question header, or a header is hidden, malformed, inside a poll, or inside the ended screen | No quiz alert. A qualifying header can trigger the first alert for the visit. Whether a live quiz has an earlier alert-worthy entry screen remains unverified. | **Derived** from the quiz question and ended captures. No quiz entry capture. |
| Quiz opens, then student navigates between questions | One alert on the first detected question, even when monitoring starts at Question 2 or 3. Zero additional alerts going forward or back within the visit. | [Quiz Q1](../fixtures/iclicker/question-1-open.html), [Quiz Q2](../fixtures/iclicker/question-2-open.html), [Quiz Q3](../fixtures/iclicker/question-3-open.html) |
| Quiz header temporarily disappears during the same visit | No alert during the gap or when the header returns. | **Derived** from quiz question captures. Summary/review has no capture. |
| Instructor closes quiz, then a new quiz begins | No alert at close. One alert when the next quiz is recognized. | [Quiz ended](../fixtures/iclicker/quiz-ended.html). **Derived** relaunch using a quiz question capture after the ended screen. |
| Alerts disabled, enabled during an open activity, or toggled off and back on | No alert while disabled. On enable, alert for an open activity without a prior claim. A still-open activity that already alerted stays deduplicated. Work queued under an obsolete token cannot start a new alert. | **Derived** using any open capture and monitoring/worker state. |

## Fixture boundaries and missing evidence

- The Multiple Choice poll captures start at `<main>`. Supply the `app-poll` ancestor required by the current detector when replaying those excerpts. The other open poll captures already include that wrapper. The quiz question files also start at `<main>` and match the header rule as captured.
- Image sources in the checked-in question captures are `[redacted]`. On an HTTPS page that value can resolve to a shared path. Use controlled image URLs for identity tests, and treat fixture URLs as insufficient evidence of live cross-tab identity or uniqueness.
- Capture additional poll closures/results for Multiple Answer, Short Answer, and Target, as well as pre-start, submitted-while-open, image-free, and slow-image transitions. Generic `app-question-result`, the legacy poll path, and mixed inactive/open markup lack dedicated captures. Other poll formats have no detection rule or capture here.
- Capture quiz entry before the first question, summary/review, student-initiated submission, exits through the activity list, and a second quiz starting. Capture any additional question formats or quiz variants before claiming coverage. The ended fixture shows instructor closure and automatic submission of progress.
- The recorder currently drops Multiple Answer button IDs, `readonly`, and the `btnJoin` ID. Preserve these attributes in sanitized manual excerpts when relevant. See the [capture workflow](../fixtures/iclicker/README.md) and [recorder](../tools/capture-iclicker.js).
