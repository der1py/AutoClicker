importScripts('../diagnostics-config.js');
importScripts('../alert-settings.js');
importScripts('../analytics-config.js');
importScripts('analytics.js');

const audioPath = 'src/offscreen/offscreen.html';
const studentOrigin = 'https://student.iclicker.com';
const historyLimit = 256;
let claimQueue = Promise.resolve();
let creatingAudioDocument;

async function audioDocumentExists() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [chrome.runtime.getURL(audioPath)]
  });
  return contexts.length > 0;
}

async function ensureAudioDocument() {
  if (await audioDocumentExists()) {
    return;
  }

  creatingAudioDocument ??= chrome.offscreen.createDocument({
    url: audioPath,
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Play the bundled alarm when an iClicker poll or quiz opens.'
  }).finally(() => {
    creatingAudioDocument = undefined;
  });
  await creatingAudioDocument;
}

async function isMonitoring(token) {
  const { monitoringToken } = await chrome.storage.local.get('monitoringToken');
  return monitoringToken === token;
}

async function playAlarm(token, volume) {
  await ensureAudioDocument();
  if (token && !await isMonitoring(token)) {
    return 'Cancelled because alerts were turned off.';
  }
  const response = await chrome.runtime.sendMessage({ target: 'audio', type: 'play', token, volume });
  if (!response?.ok) {
    throw new Error(response?.error ?? 'The audio document did not confirm playback.');
  }
  return 'Playback started.';
}

async function focusStudentTab(tabId, token) {
  if (token && !await isMonitoring(token)) {
    return 'Cancelled because alerts were turned off.';
  }

  const tab = await chrome.tabs.update(tabId, { active: true });
  if (!tab?.active) {
    throw new Error('Chrome did not confirm the tab was selected.');
  }

  try {
    const window = await chrome.windows.get(tab.windowId);
    if (token && !await isMonitoring(token)) {
      return 'Tab selected. Window focus cancelled because alerts were turned off.';
    }
    if (window.state === 'minimized') {
      await chrome.windows.update(tab.windowId, { state: 'normal' });
    }
    if (token && !await isMonitoring(token)) {
      return 'Tab selected. Window focus cancelled because alerts were turned off.';
    }

    const focused = await chrome.windows.update(tab.windowId, { focused: true });
    return focused?.focused ? 'Tab selected and Chrome window focused.'
      : 'Tab selected. Chrome did not confirm window focus.';
  } catch (error) {
    return `Tab selected. Window focus failed. ${error.message}`;
  }
}

async function claimQuestion(questionId, token) {
  const { monitoringToken, alertedQuestions = [] } = await chrome.storage.local.get([
    'monitoringToken', 'alertedQuestions'
  ]);
  if (monitoringToken !== token) {
    return 'Skipped because alerts were turned off.';
  }
  if (alertedQuestions.includes(questionId)) {
    return 'Skipped because this activity already triggered an alert.';
  }

  await chrome.storage.local.set({
    alertedQuestions: [...alertedQuestions.slice(1 - historyLimit), questionId]
  });
  return null;
}

async function recordDiagnostic(record) {
  if (!DIAGNOSTICS_ENABLED) {
    return;
  }
  try {
    await chrome.storage.session.set(record);
  } catch (error) {
    console.warn('AutoClicker could not save diagnostics.', error);
  }
}

async function describeAction(action) {
  try {
    return await action();
  } catch (error) {
    console.warn('AutoClicker alert action failed.', error);
    return `Failed. ${error.message ?? error}`;
  }
}

async function alertForActivity(tabId, { questionId, questionNumber, kind, token }) {
  const time = Date.now();
  const claim = claimQueue.then(async () => {
    let skipped;
    try {
      skipped = await claimQuestion(questionId, token);
    } catch (error) {
      await recordDiagnostic({ lastDetection: {
        time, kind, questionNumber, outcome: 'Failed to check or save alert history.'
      } });
      throw error;
    }
    await recordDiagnostic({ lastDetection: {
      time, kind, questionNumber, outcome: skipped ?? 'Started alert.'
    } });
    return skipped;
  });
  // Serialize the history write so two tabs cannot claim the same question.
  claimQueue = claim.catch(() => {});
  if (await claim) {
    return;
  }

  const analytics = recordAnalytics('activity_detected', kind);
  const { playSound, switchToIclicker, alarmVolume } = await readAlertSettings();
  const [sound, tabSwitch] = await Promise.all([
    playSound ? describeAction(() => playAlarm(token, alarmVolume)) : 'Disabled in settings.',
    switchToIclicker ? describeAction(() => focusStudentTab(tabId, token)) : 'Disabled in settings.'
  ]);
  await recordDiagnostic({ lastAlert: { time, kind, questionNumber, sound, tabSwitch } });
  await analytics;
}

async function findStudentTab(includeScreen = false) {
  const tabs = (await chrome.tabs.query({ url: `${studentOrigin}/*` }))
    .filter(tab => tab.url?.startsWith(`${studentOrigin}/`));
  if (!tabs.length) {
    return {};
  }

  tabs.sort((a, b) => Number(b.active) - Number(a.active) ||
    (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));
  let connected;
  let activeMonitor;
  for (const tab of tabs) {
    if (tab.discarded || tab.frozen) {
      continue;
    }
    try {
      const status = await chrome.tabs.sendMessage(tab.id, { type: 'monitor-status', includeScreen }, { frameId: 0 });
      if (typeof status?.monitoring === 'boolean') {
        const candidate = { tab, status };
        connected ??= candidate;
        const recognized = status.screen && !['Unrecognized screen', 'Course overview'].includes(status.screen);
        if (includeScreen ? recognized : status.monitoring && status.classJoined === true) {
          return candidate;
        }
        if (!includeScreen && status.monitoring &&
            (!activeMonitor || (activeMonitor.status.classJoined == null && status.classJoined === false))) {
          activeMonitor = candidate;
        }
      }
    } catch {
      // A tab may need reloading after the extension has been installed or updated.
    }
  }
  return activeMonitor ?? connected ?? { tab: tabs[0] };
}

async function connectionStatus() {
  const { tab, status } = await findStudentTab();
  return {
    tabFound: Boolean(tab),
    monitoring: status?.monitoring === true,
    classJoined: status?.classJoined ?? null
  };
}

async function diagnose(type) {
  if (type === 'test-sound') {
    const { alarmVolume } = await readAlertSettings();
    const outcome = await describeAction(() => playAlarm(undefined, alarmVolume));
    await recordDiagnostic({ lastSoundTest: { time: Date.now(), outcome } });
    return { outcome };
  }

  const { tab, status } = await findStudentTab(true);
  if (type === 'test-switch') {
    const outcome = tab ? await describeAction(() => focusStudentTab(tab.id)) : 'No iClicker Student tab found.';
    await recordDiagnostic({ lastSwitchTest: { time: Date.now(), outcome } });
    return { outcome };
  }
  return { tabFound: Boolean(tab), status };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  let task;
  const fromPopup = sender.id === chrome.runtime.id &&
    (!sender.tab || sender.url === chrome.runtime.getURL('src/popup/popup.html'));
  const fromStudent = sender.frameId === 0 && sender.origin === studentOrigin &&
    Number.isInteger(sender.tab?.id) && typeof message?.token === 'string';
  if (fromPopup && message?.type === 'popup-opened' && sender.url === chrome.runtime.getURL('src/popup/popup.html')) {
    task = recordAnalytics('popup_opened');
  } else if (fromStudent && message?.type === 'monitoring-active') {
    task = isMonitoring(message.token).then(active => active ? recordAnalytics('monitoring_active') : undefined);
  } else if (fromPopup && message?.type === 'connection-status') {
    task = connectionStatus();
  } else if (DIAGNOSTICS_ENABLED && fromPopup &&
      ['diagnostics-status', 'test-sound', 'test-switch'].includes(message?.type)) {
    task = diagnose(message.type);
  } else if (fromStudent && message?.type === 'activity-opened' &&
      (message.kind === 'poll' || message.kind === 'quiz') &&
      typeof message.questionId === 'string' && /^[a-f0-9]{64}$/.test(message.questionId) &&
      (message.questionNumber == null ||
        (typeof message.questionNumber === 'string' && /^\d{1,10}$/.test(message.questionNumber)))) {
    task = alertForActivity(sender.tab.id, message);
  } else {
    return;
  }

  task.then(
    (result) => respond(result ?? { ok: true }),
    (error) => respond({ error: String(error) })
  );
  return true;
});

chrome.runtime.onInstalled.addListener(() => recordAnalytics('installation_registered'));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.analyticsEnabled?.newValue === true) {
    void recordAnalytics('installation_registered');
  }
  const oldToken = changes.monitoringToken?.oldValue;
  if (area !== 'local' || !oldToken || changes.monitoringToken.newValue === oldToken) {
    return;
  }

  audioDocumentExists().then((exists) => {
    if (exists) {
      return chrome.runtime.sendMessage({ target: 'audio', type: 'stop', token: oldToken });
    }
  }).catch((error) => console.warn('AutoClicker could not stop the alarm.', error));
});
