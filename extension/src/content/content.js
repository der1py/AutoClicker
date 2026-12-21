(() => {
  let monitoringToken;
  let lastAlertKey;
  let currentPoll;
  let quizKey;
  let monitoringReportedDay;
  let monitoringTimer;

  const observer = new MutationObserver(() => {
    reportMonitoringActivity();
    void checkForActivity();
  });

  function reportMonitoringActivity() {
    const day = new Date().toDateString();
    if (!monitoringToken || monitoringReportedDay === day || readClassJoined(document) !== true) {
      return;
    }
    monitoringReportedDay = day;
    chrome.runtime.sendMessage({ type: 'monitoring-active', token: monitoringToken }).catch(() => {});
  }

  function readActivity() {
    const poll = readOpenPoll(document);
    if (poll) {
      quizKey = undefined;
      // A question image can arrive after the controls. Keep the alert key for that question.
      const samePoll = currentPoll && (
        (poll.key && poll.key === currentPoll.key) ||
        (poll.question === currentPoll.question &&
          !(poll.number && currentPoll.number && poll.number !== currentPoll.number) &&
          !(poll.key && currentPoll.key && poll.key !== currentPoll.key))
      );
      currentPoll = samePoll ? {
        question: poll.question,
        number: poll.number ?? currentPoll.number,
        key: poll.key ?? currentPoll.key,
        alertKey: currentPoll.alertKey
      } : { ...poll, alertKey: poll.key ?? `poll ${crypto.randomUUID()}` };
      return { kind: 'poll', key: currentPoll.alertKey, number: currentPoll.number };
    }

    const quiz = readOpenQuiz(document);
    if (quiz) {
      currentPoll = undefined;
      quizKey ??= `quiz ${crypto.randomUUID()}`;
      return { kind: 'quiz', key: quizKey, number: quiz.number };
    }

    if (findVisible(document, `${pollResults}, ${waitingScreen}, .course-join-container`)) {
      currentPoll = undefined;
    }
    // The quiz header can disappear during navigation or review.
    if (findVisible(document, `${quizEndedScreen}, ${waitingScreen}, .course-join-container, app-poll main`)) {
      quizKey = undefined;
    }
    return null;
  }

  async function checkForActivity() {
    if (!monitoringToken) {
      return;
    }

    const activity = readActivity();
    if (!activity || activity.key === lastAlertKey) {
      return;
    }

    lastAlertKey = activity.key;
    const token = monitoringToken;
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(activity.key));
      if (token !== monitoringToken) {
        return;
      }

      const questionId = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      const response = await chrome.runtime.sendMessage({
        type: 'activity-opened', token, questionId, kind: activity.kind, questionNumber: activity.number
      });
      if (response?.error) {
        throw new Error(response.error);
      }
    } catch (error) {
      if (lastAlertKey === activity.key && monitoringToken === token) {
        lastAlertKey = undefined;
      }
      console.warn('AutoClicker could not report the open activity.', error);
    }
  }

  function setMonitoring(token) {
    if (monitoringToken === token) {
      return;
    }

    monitoringToken = token;
    lastAlertKey = undefined;
    observer.disconnect();
    clearInterval(monitoringTimer);

    if (monitoringToken) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          'alt', 'src', 'disabled', 'aria-disabled', 'hidden', 'aria-hidden',
          'class', 'id', 'readonly', 'role', 'tabindex'
        ]
      });
      reportMonitoringActivity();
      monitoringTimer = setInterval(reportMonitoringActivity, 60_000);
      void checkForActivity();
    }
  }

  let settingRevision = 0;
  async function syncMonitoring() {
    const revision = settingRevision;
    const { monitoringToken: token } = await chrome.storage.local.get('monitoringToken');
    if (revision === settingRevision) {
      setMonitoring(token);
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.monitoringToken) {
      settingRevision += 1;
      setMonitoring(changes.monitoringToken.newValue);
    }
    if (area === 'local' && changes.analyticsEnabled?.newValue === true) {
      monitoringReportedDay = undefined;
      reportMonitoringActivity();
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'monitor-status' || sender.id !== chrome.runtime.id || sender.tab) {
      return;
    }
    syncMonitoring().then(() => {
      const status = { monitoring: Boolean(monitoringToken), classJoined: readClassJoined(document) };
      if (DIAGNOSTICS_ENABLED && message.includeScreen) {
        status.screen = describeStudentScreen(document);
      }
      respond(status);
    }, () => respond({ monitoring: false }));
    return true;
  });

  syncMonitoring().catch((error) => console.warn('AutoClicker could not read its setting.', error));
})();
