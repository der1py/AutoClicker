const toggle = document.querySelector('#enabled');
const alertState = document.querySelector('#alert-state');
const errorMessage = document.querySelector('#error');
const pollStatus = document.querySelector('#poll-status');
let statusRevision = 0;

chrome.runtime.sendMessage({ type: 'popup-opened' }).catch(() => {});

document.querySelector('#open-settings').addEventListener('click', async () => {
  try {
    await chrome.runtime.openOptionsPage();
  } catch {
    errorMessage.textContent = 'Could not open Settings.';
    errorMessage.hidden = false;
  }
});

async function refreshPollStatus() {
  const revision = ++statusRevision;
  alertState.textContent = toggle.checked ? 'Enabled' : 'Disabled';
  pollStatus.hidden = !toggle.checked;
  if (pollStatus.hidden) {
    return;
  }

  pollStatus.textContent = 'Checking iClicker…';
  let text;
  try {
    const status = await chrome.runtime.sendMessage({ type: 'connection-status' });
    if (typeof status?.tabFound !== 'boolean') {
      throw new Error('Connection status unavailable.');
    }
    if (!status.tabFound) {
      text = 'Disconnected. Open iClicker.';
    } else if (!status.monitoring) {
      text = 'Disconnected. Reload iClicker.';
    } else if (status.classJoined === true) {
      text = 'Listening for activities';
    } else {
      text = 'iClicker detected — join your class';
    }
  } catch {
    text = 'Disconnected. Reload AutoClicker.';
  }
  if (revision === statusRevision) {
    pollStatus.textContent = text;
  }
}

toggle.addEventListener('change', async () => {
  const enabled = toggle.checked;
  toggle.disabled = true;
  alertState.textContent = 'Saving…';
  ++statusRevision;
  pollStatus.hidden = true;
  errorMessage.hidden = true;

  try {
    await chrome.storage.local.set({ monitoringToken: enabled ? crypto.randomUUID() : null });
  } catch {
    toggle.checked = !enabled;
    errorMessage.textContent = 'Could not save the alert setting.';
    errorMessage.hidden = false;
  } finally {
    toggle.disabled = false;
    void refreshPollStatus();
  }
});

chrome.storage.local.get('monitoringToken').then(({ monitoringToken }) => {
  toggle.checked = Boolean(monitoringToken);
  toggle.disabled = false;
  void refreshPollStatus();
}).catch(() => {
  alertState.textContent = 'Status unavailable';
  errorMessage.textContent = 'Could not load the alert setting.';
  errorMessage.hidden = false;
});
