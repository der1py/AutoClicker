const audioPath = 'offscreen/offscreen.html';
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
    justification: 'Play the bundled alarm when an iClicker poll opens.'
  }).finally(() => {
    creatingAudioDocument = undefined;
  });
  await creatingAudioDocument;
}

async function isMonitoring(token) {
  const { monitoringToken } = await chrome.storage.local.get('monitoringToken');
  return monitoringToken === token;
}

async function playAlarm(token) {
  await ensureAudioDocument();
  if (await isMonitoring(token)) {
    const response = await chrome.runtime.sendMessage({ target: 'audio', type: 'play', token });
    if (!response?.ok) {
      throw new Error(response?.error ?? 'The audio document did not confirm playback.');
    }
  }
}

async function focusStudentTab(tabId, token) {
  if (!await isMonitoring(token)) {
    return;
  }

  const tab = await chrome.tabs.update(tabId, { active: true });
  if (!tab || !await isMonitoring(token)) {
    return;
  }

  const window = await chrome.windows.get(tab.windowId);
  if (!await isMonitoring(token)) {
    return;
  }
  if (window.state === 'minimized') {
    await chrome.windows.update(tab.windowId, { state: 'normal' });
  }
  if (await isMonitoring(token)) {
    await chrome.windows.update(tab.windowId, { focused: true });
  }
}

async function claimQuestion(questionId, token) {
  const { monitoringToken, alertedQuestions = [] } = await chrome.storage.local.get([
    'monitoringToken', 'alertedQuestions'
  ]);
  if (monitoringToken !== token || alertedQuestions.includes(questionId)) {
    return false;
  }

  await chrome.storage.local.set({
    alertedQuestions: [...alertedQuestions.slice(1 - historyLimit), questionId]
  });
  return true;
}

async function alertForQuestion(tabId, questionId, token) {
  const claim = claimQueue.then(() => claimQuestion(questionId, token));
  // Serialize the history write so two tabs cannot claim the same question.
  claimQueue = claim.catch(() => {});
  if (!await claim) {
    return;
  }

  const results = await Promise.allSettled([
    playAlarm(token),
    focusStudentTab(tabId, token)
  ]);
  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('AutoClicker alert action failed.', result.reason);
    }
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'poll-opened' || sender.frameId !== 0 || sender.origin !== studentOrigin ||
      !Number.isInteger(sender.tab?.id) || typeof message.token !== 'string' ||
      typeof message.questionId !== 'string' || !/^[a-f0-9]{64}$/.test(message.questionId)) {
    return;
  }

  alertForQuestion(sender.tab.id, message.questionId, message.token).then(
    () => respond({ ok: true }),
    (error) => respond({ error: String(error) })
  );
  return true;
});

chrome.storage.onChanged.addListener((changes, area) => {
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
