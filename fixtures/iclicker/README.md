# iClicker DOM captures

## Record a session

1. Open the signed-in [iClicker Student web app](https://student.iclicker.com/) and join your test class.
2. Open Chrome DevTools → **Sources → Snippets**. Create a snippet, paste the contents of [`capture-iclicker.js`](../../tools/capture-iclicker.js), and run it. Start it on the student tab while waiting for an activity.
3. From your instructor window, run the activity. On the student tab, answer manually and wait for results. For a new question type, collect two open questions with a closed or results screen in between. Include an image-free question if the instructor UI supports it.
4. On the student tab, open the DevTools Console and run `autoClickerCapture.stop()`. Review and share the downloaded `iclicker-captures.json`. Stop before refreshing or leaving the page, since captures are held in memory. Run the snippet again after a full reload.

The recorder saves changed snapshots from the activity area. It keeps element names, classes, control states, a short list of UI labels, and stable per-recording placeholders for image URLs. It drops form values, page URLs, scripts, and free-form text. It sends no data and performs no iClicker actions. Record each new activity type you want to verify using the real student page.

## Manual captures

Save sanitized snippets from the live student page in the order the screens appear. Record the activity type (poll or quiz) and the redacted hostname and URL path alongside the captures. If two states share a screen, one capture with both labels is enough.

| File | When to capture |
| --- | --- |
| `waiting.html` | After clicking Join, while waiting for the instructor to start an activity. |
| `activity-start.html` | When the activity first appears, if it has a separate intro, Start button, or countdown. |
| `question-1-open.html` | While the first question is accepting answers. |
| `question-1-submitted.html` | After a manual submission, if the student view changes while the question is still open. |
| `question-1-done.html` | After the first question closes or the student sees results or feedback. |
| `question-2-open.html` | While the next question is accepting answers. |

In Chrome DevTools, use **Elements → Copy → Copy outerHTML** on the container around the activity. Preserve tag and attribute names. If you redact ID values, use consistent placeholders so changes between questions are visible. Leave out credentials, tokens, names, scripts, and unrelated page content.

[`pre-join.html`](pre-join.html) contains the relevant excerpt from the supplied course overview. The join container was marked `aria-hidden` and its button was disabled in that capture.
