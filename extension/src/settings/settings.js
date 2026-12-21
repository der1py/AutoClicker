(() => {
  const switchToIclicker = document.querySelector('#switch-to-iclicker');
  const playSound = document.querySelector('#play-sound');
  const volume = document.querySelector('#alarm-volume');
  const volumeValue = document.querySelector('#volume-value');
  const analyticsEnabled = document.querySelector('#analytics-enabled');
  const error = document.querySelector('#settings-error');

  function showPage() {
    const privacy = location.hash === '#privacy';
    document.querySelector('#general').hidden = privacy;
    document.querySelector('#privacy').hidden = !privacy;
    for (const link of document.querySelectorAll('.sidebar nav a')) {
      if (link.hash === (privacy ? '#privacy' : '#general')) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  window.addEventListener('hashchange', showPage);
  showPage();

  function displayVolume() {
    volumeValue.value = `${volume.value}%`;
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
  }

  async function loadSettings() {
    switchToIclicker.disabled = true;
    playSound.disabled = true;
    volume.disabled = true;
    analyticsEnabled.disabled = true;
    try {
      const [settings, privacy] = await Promise.all([
        readAlertSettings(), chrome.storage.local.get({ analyticsEnabled: true })
      ]);
      switchToIclicker.checked = settings.switchToIclicker;
      playSound.checked = settings.playSound;
      volume.value = settings.alarmVolume;
      displayVolume();
      switchToIclicker.disabled = false;
      playSound.disabled = false;
      volume.disabled = !playSound.checked;
      analyticsEnabled.checked = privacy.analyticsEnabled;
      analyticsEnabled.disabled = false;
    } catch {
      showError('Could not load settings. Reload this page to try again.');
    }
  }

  for (const [control, key] of [
    [switchToIclicker, 'switchToIclicker'],
    [playSound, 'playSound'],
    [volume, 'alarmVolume'],
    [analyticsEnabled, 'analyticsEnabled']
  ]) {
    control.addEventListener('change', async () => {
      const value = control === volume ? Number(volume.value) : control.checked;
      control.disabled = true;
      showError('');
      try {
        await chrome.storage.local.set({ [key]: value });
      } catch {
        await loadSettings();
        showError('Could not save the setting. Try again.');
      } finally {
        control.disabled = false;
        volume.disabled = !playSound.checked;
      }
    });
  }

  volume.addEventListener('input', displayVolume);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') {
      return;
    }
    if (changes.switchToIclicker) {
      switchToIclicker.checked = changes.switchToIclicker.newValue ?? defaultAlertSettings.switchToIclicker;
    }
    if (changes.playSound) {
      playSound.checked = changes.playSound.newValue ?? defaultAlertSettings.playSound;
      volume.disabled = !playSound.checked;
    }
    if (changes.alarmVolume) {
      volume.value = changes.alarmVolume.newValue ?? defaultAlertSettings.alarmVolume;
      displayVolume();
    }
    if (changes.analyticsEnabled) {
      analyticsEnabled.checked = changes.analyticsEnabled.newValue ?? true;
    }
  });
  void loadSettings();
})();
