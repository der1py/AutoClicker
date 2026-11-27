(() => {
  let monitoringToken;
  let lastQuestion;

  const observer = new MutationObserver(checkForQuestion);

  async function checkForQuestion() {
    const question = readOpenPoll(document);
    if (question === lastQuestion || !monitoringToken) {
      return;
    }

    lastQuestion = question;
    if (!question) {
      return;
    }

    const token = monitoringToken;
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(question));
      if (token !== monitoringToken) {
        return;
      }

      const questionId = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      const response = await chrome.runtime.sendMessage({ type: 'poll-opened', token, questionId });
      if (response?.error) {
        throw new Error(response.error);
      }
    } catch (error) {
      if (lastQuestion === question && monitoringToken === token) {
        lastQuestion = undefined;
      }
      console.warn('AutoClicker could not report the open poll.', error);
    }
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
