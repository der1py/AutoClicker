const toggle = document.querySelector('#enabled');
const errorMessage = document.querySelector('#error');
const pollStatus = document.querySelector('#poll-status');
let statusRevision = 0;

async function refreshPollStatus() {
  const revision = ++statusRevision;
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
      text = 'Disconnected — Open iClicker tab';
    } else if (!status.monitoring) {
      text = 'Disconnected — Reload iClicker tab';
    } else {
      text = 'Listening for questions';
    }
  } catch {
    text = 'Disconnected — Reload AutoClicker';
  }
  if (revision === statusRevision) {
    pollStatus.textContent = text;
  }
}

toggle.addEventListener('change', async () => {
  const enabled = toggle.checked;
  toggle.disabled = true;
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
  errorMessage.textContent = 'Could not load the alert setting.';
  errorMessage.hidden = false;
});
