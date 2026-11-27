const toggle = document.querySelector('#enabled');
const errorMessage = document.querySelector('#error');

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
  }
});

chrome.storage.local.get('monitoringToken').then(({ monitoringToken }) => {
  toggle.checked = Boolean(monitoringToken);
  toggle.disabled = false;
}).catch(() => {
  errorMessage.textContent = 'Could not load the alert setting.';
  errorMessage.hidden = false;
});
