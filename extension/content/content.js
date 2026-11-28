(() => {
  let monitoringToken;
  let lastQuestion;

  const observer = new MutationObserver(checkForQuestion);

  async function checkForQuestion() {
    if (!monitoringToken) {
      return;
    }

    const question = readOpenPoll(document);
    if (question?.key === lastQuestion) {
      return;
    }

    lastQuestion = question?.key;
    if (!question) {
      return;
    }

    const token = monitoringToken;
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(question.key));
      if (token !== monitoringToken) {
        return;
      }

      const questionId = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      const response = await chrome.runtime.sendMessage({
        type: 'poll-opened', token, questionId, questionNumber: question.number
      });
      if (response?.error) {
        throw new Error(response.error);
      }
    } catch (error) {
      if (lastQuestion === question.key && monitoringToken === token) {
        lastQuestion = undefined;
      }
      console.warn('AutoClicker could not report the open poll.', error);
    }
  }

  if (DIAGNOSTICS_ENABLED) {
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
      if (message?.type === 'describe-student-screen' && sender.id === chrome.runtime.id && !sender.tab) {
        respond({ screen: describeStudentScreen(document), monitoring: Boolean(monitoringToken) });
      }
    });
  }

  function setMonitoring(token) {
    if (monitoringToken === token) {
      return;
    }

    monitoringToken = token;
    lastQuestion = undefined;
    observer.disconnect();

    if (monitoringToken) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['alt', 'src', 'disabled', 'aria-disabled', 'hidden', 'aria-hidden']
      });
      void checkForQuestion();
    }
  }

  let receivedSettingChange = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.monitoringToken) {
      receivedSettingChange = true;
      setMonitoring(changes.monitoringToken.newValue);
    }
  });

  chrome.storage.local.get('monitoringToken').then(({ monitoringToken: token }) => {
    if (!receivedSettingChange) {
      setMonitoring(token);
    }
  }).catch((error) => console.warn('AutoClicker could not read its setting.', error));
})();
