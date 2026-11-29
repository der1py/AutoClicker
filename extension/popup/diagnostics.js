if (DIAGNOSTICS_ENABLED) {
  const panel = document.querySelector('#diagnostics');
  const connection = document.querySelector('#connection');
  const screen = document.querySelector('#screen');
  const feedback = document.querySelector('#diagnostic-feedback');
  const refresh = document.querySelector('#refresh-status');
  const copyButton = document.querySelector('#copy-diagnostics');
  const reportField = document.querySelector('#diagnostic-report');
  const studentUrl = 'https://student.iclicker.com/';
  const studentSite = `${studentUrl}*`;
  const messages = {};
  const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' });
  const formatEntry = ({ time, kind, questionNumber, outcome }) =>
    [timeFormat.format(time), kind === 'quiz' ? 'Quiz' : kind === 'poll' ? 'Poll' : undefined,
      questionNumber && `Question ${questionNumber}`, outcome].filter(Boolean).join(' · ');
  const logRows = {
    lastDetection: ['#last-detection', formatEntry],
    lastAlert: ['#last-alert', (entry) =>
      [formatEntry(entry), `Sound: ${entry.sound}`, `Tab: ${entry.tabSwitch}`].join('\n')],
    lastSoundTest: ['#last-sound-test', formatEntry],
    lastSwitchTest: ['#last-switch-test', formatEntry]
  };

  async function request(type) {
    try {
      const result = await chrome.runtime.sendMessage({ type });
      if (!result || result.error) {
        throw new Error(result?.error ?? 'No reply from the background worker. Reload AutoClicker in chrome://extensions.');
      }
      messages[type] = { time: new Date().toISOString(), result };
      return result;
    } catch (error) {
      messages[type] = { time: new Date().toISOString(), error: error.message };
      throw error;
    }
  }

  function showLog(key, entry) {
    const [selector, format] = logRows[key];
    document.querySelector(selector).textContent = entry ? format(entry) : 'None this session.';
  }

  async function refreshStatus() {
    if (refresh.disabled) {
      return;
    }
    refresh.disabled = true;
    connection.textContent = 'Checking iClicker…';
    screen.textContent = '';
    try {
      const { tabFound, status } = await request('diagnostics-status');
      if (status) {
        connection.textContent = status.monitoring ? 'Monitor connected · Alerts on' : 'Monitor connected · Alerts off';
        screen.textContent = status.screen;
      } else if (tabFound) {
        connection.textContent = 'Tab found, monitor not responding';
        screen.textContent = 'Reload the iClicker tab and refresh status.';
      } else {
        connection.textContent = 'No iClicker Student tab found';
      }
    } catch (error) {
      connection.textContent = 'Could not check iClicker';
      screen.textContent = error.message;
    } finally {
      refresh.disabled = false;
    }
  }

  function showFeedback(text) {
    feedback.textContent = text;
    feedback.hidden = !text;
  }

  function redactUrls(_key, value) {
    return typeof value === 'string'
      ? value.replace(/\b(?:https?|file|chrome-extension):\/\/[^\s"'<>]+/gi, '[URL redacted]')
      : value;
  }

  async function buildReport() {
    const checks = {
      iClickerTabCount: chrome.tabs.query({ url: studentSite }).then(tabs =>
        tabs.filter(tab => tab.url?.startsWith(studentUrl)).length),
      iClickerSiteAccess: chrome.permissions.contains({ origins: [studentSite] }),
      pollAlertsEnabled: chrome.storage.local.get('monitoringToken').then(data => Boolean(data.monitoringToken)),
      session: chrome.storage.session.get(Object.keys(logRows))
    };
    const entries = await Promise.all(Object.entries(checks).map(async ([name, check]) => {
      try {
        return [name, await check];
      } catch (error) {
        return [name, { error: error.message }];
      }
    }));
    return JSON.stringify({
      report: 'AutoClicker Diagnostics',
      schemaVersion: 1,
      extensionVersion: chrome.runtime.getManifest().version,
      collectedAt: new Date().toISOString(),
      browserVersion: navigator.userAgent.match(/\b(?:Edg|Chrome|Chromium)\/[\d.]+/g)?.at(-1) ?? 'Unknown',
      platform: navigator.userAgentData?.platform ?? 'Unknown',
      ...Object.fromEntries(entries),
      messages
    }, redactUrls, 2);
  }

  copyButton.addEventListener('click', async () => {
    copyButton.disabled = true;
    reportField.hidden = true;
    try {
      reportField.value = await buildReport();
      try {
        await navigator.clipboard.writeText(reportField.value);
        showFeedback('Diagnostics copied. Paste the report into the chat.');
      } catch {
        reportField.hidden = false;
        reportField.focus();
        reportField.select();
        showFeedback('Clipboard access failed. Press Ctrl+C or ⌘C to copy the selected report.');
      }
    } catch {
      showFeedback('Could not prepare the diagnostic report.');
    } finally {
      copyButton.disabled = false;
    }
  });

  for (const type of ['test-sound', 'test-switch']) {
    const button = document.querySelector(`#${type}`);
    button.addEventListener('click', async () => {
      button.disabled = true;
      showFeedback(type === 'test-sound' ? 'Testing sound…' : 'Switching to iClicker…');
      try {
        await request(type);
        showFeedback('');
      } catch (error) {
        showFeedback(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  panel.addEventListener('toggle', async () => {
    if (!panel.open) {
      return;
    }
    void refreshStatus();
    try {
      const entries = await chrome.storage.session.get(Object.keys(logRows));
      for (const key of Object.keys(logRows)) {
        showLog(key, entries[key]);
      }
    } catch {
      showFeedback('Could not read saved diagnostic results.');
    }
  });
  refresh.addEventListener('click', refreshStatus);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (!panel.open) {
      return;
    }
    if (area === 'session') {
      for (const key of Object.keys(logRows)) {
        if (changes[key]) {
          showLog(key, changes[key].newValue);
        }
      }
    } else if (area === 'local' && changes.monitoringToken) {
      void refreshStatus();
    }
  });
  panel.hidden = false;
}
