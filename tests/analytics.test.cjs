const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { createContext, runInContext } = require('node:vm');

function startAnalytics(storage = {}, initialTime = new Date(2026, 11, 21, 10)) {
  const requests = [];
  let time = initialTime;
  const context = createContext({
    crypto, AbortSignal,
    Date: class extends Date {
      constructor() { super(time); }
    },
    chrome: {
      storage: {
        local: {
          get: async defaults => ({ ...defaults, ...storage }),
          set: async values => Object.assign(storage, values)
        }
      }
    },
    fetch: async (url, options) => {
      requests.push({ url, options, body: JSON.parse(options.body) });
      return { ok: true };
    }
  });
  runInContext('const posthogProjectToken = "test-project-token"; const posthogCaptureUrl = "https://us.i.posthog.com/i/v0/e/";', context);
  runInContext(readFileSync(resolve(__dirname, '../extension/src/background/analytics.js'), 'utf8'), context);
  const record = runInContext('recordAnalytics', context);
  return { requests, storage, record, setTime: value => { time = value; } };
}

test('analytics registers one installation even when multiple events arrive concurrently', async () => {
  const client = startAnalytics();
  await Promise.all([
    client.record('installation_registered'), client.record('popup_opened'),
    client.record('monitoring_active'), client.record('activity_detected', 'quiz')
  ]);
  assert.equal(client.requests.length, 4);
  assert.equal(client.requests.filter(({ body }) => body.event === 'installation_registered').length, 1);
  const id = client.storage.analyticsInstallationId;
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  for (const { url, options, body } of client.requests) {
    assert.equal(url, 'https://us.i.posthog.com/i/v0/e/');
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.equal(body.api_key, 'test-project-token');
    assert.equal(body.distinct_id, id);
    assert.deepEqual(Object.keys(body).sort(), ['api_key', 'distinct_id', 'event', 'properties', 'timestamp']);
    assert.deepEqual(body.properties, body.event === 'activity_detected'
      ? { $process_person_profile: false, $geoip_disable: true, activity_type: 'quiz' }
      : { $process_person_profile: false, $geoip_disable: true });
  }
  const restarted = startAnalytics(client.storage);
  await restarted.record('popup_opened');
  assert.equal(restarted.requests.length, 1);
  assert.equal(restarted.requests[0].body.distinct_id, id);
});

test('monitoring is recorded once per local calendar day, across restarts', async () => {
  const client = startAnalytics();
  await Promise.all([client.record('monitoring_active'), client.record('monitoring_active')]);
  assert.equal(client.requests.filter(({ body }) => body.event === 'monitoring_active').length, 1);
  const restarted = startAnalytics(client.storage);
  await restarted.record('monitoring_active');
  assert.equal(restarted.requests.length, 0);
  restarted.setTime(new Date(2026, 11, 22, 10));
  await restarted.record('monitoring_active');
  assert.equal(restarted.requests[0].body.event, 'monitoring_active');
});

test('opting out prevents collection, and opting back in reuses the installation ID', async () => {
  const client = startAnalytics({ analyticsEnabled: false });
  await client.record('popup_opened');
  assert.equal(client.requests.length, 0);
  assert.equal(client.storage.analyticsInstallationId, undefined);
  client.storage.analyticsEnabled = true;
  await client.record('popup_opened');
  const id = client.storage.analyticsInstallationId;
  assert.equal(client.requests.length, 2);
  client.storage.analyticsEnabled = false;
  await client.record('activity_detected', 'poll');
  assert.equal(client.requests.length, 2);
  client.storage.analyticsEnabled = true;
  await client.record('popup_opened');
  assert.equal(client.requests.length, 3);
  assert.equal(client.requests[2].body.distinct_id, id);
});
