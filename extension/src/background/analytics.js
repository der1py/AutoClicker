let analyticsQueue = Promise.resolve();

async function sendAnalyticsEvent(event, installationId, timestamp, activityType) {
  const { analyticsEnabled } = await chrome.storage.local.get({ analyticsEnabled: true });
  if (!analyticsEnabled) {
    return;
  }

  await fetch(posthogCaptureUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      api_key: posthogProjectToken,
      distinct_id: installationId,
      event,
      timestamp,
      properties: {
        $process_person_profile: false,
        $geoip_disable: true,
        ...(activityType ? { activity_type: activityType } : {})
      }
    })
  });
}

async function prepareAnalyticsEvents(event, activityType, time) {
  const { analyticsEnabled, analyticsInstallationId, lastMonitoringDay } = await chrome.storage.local.get({
    analyticsEnabled: true,
    analyticsInstallationId: null,
    lastMonitoringDay: null
  });
  if (!analyticsEnabled) {
    return [];
  }

  const installationId = analyticsInstallationId ?? crypto.randomUUID();
  const timestamp = time.toISOString();
  const updates = {};
  const events = [];
  if (!analyticsInstallationId) {
    updates.analyticsInstallationId = installationId;
    events.push(['installation_registered', installationId, timestamp]);
  }
  if (event === 'monitoring_active' && lastMonitoringDay !== time.toDateString()) {
    updates.lastMonitoringDay = time.toDateString();
    events.push([event, installationId, timestamp]);
  } else if (event === 'popup_opened' || event === 'activity_detected') {
    events.push([event, installationId, timestamp, activityType]);
  }
  if (Object.keys(updates).length) {
    await chrome.storage.local.set(updates);
  }
  return events;
}

function recordAnalytics(event, activityType) {
  const time = new Date();
  // Serialize the local registration and daily monitoring claims across tabs.
  const prepared = analyticsQueue.then(() => prepareAnalyticsEvents(event, activityType, time));
  analyticsQueue = prepared.catch(() => {});
  return prepared.then(events => Promise.all(events.map(args => sendAnalyticsEvent(...args))))
    .then(() => undefined)
    .catch(() => {});
}
