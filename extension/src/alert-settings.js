const defaultAlertSettings = {
  switchToIclicker: true,
  playSound: true,
  alarmVolume: 100
};

async function readAlertSettings() {
  return chrome.storage.local.get(defaultAlertSettings);
}
