const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const { after, before, test } = require('node:test');
const { createContext, runInContext } = require('node:vm');
const { chromium } = require('playwright-core');

const extension = resolve(__dirname, '../extension');
const studentOrigin = 'https://student.iclicker.com';
const studentPage = `${studentOrigin}/test-class`;
const token = 'test-monitoring-token';
const tabId = 12;
const windowId = 7;
const manifest = JSON.parse(readFileSync(resolve(extension, 'manifest.json'), 'utf8'));

let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.AUTOCLICKER_TEST_BROWSER_CHANNEL });
});
after(async () => {
  await browser?.close();
});

function fixture(name) {
  const html = readFileSync(resolve(__dirname, '../fixtures/iclicker', `${name}.html`), 'utf8');
  // Give captured questions stable test image paths for the worker's persisted identity.
  const withImagePaths = html.replace(
    /src="\[redacted\]" alt="Question (\d+)"/g,
    'src="/test-images/question-$1.png" alt="Question $1"'
  );
  // The Multiple Choice captures start at <main>. Supply the omitted ancestor.
  return name.startsWith('poll-mc-') ? `<app-poll>${withImagePaths}</app-poll>` : withImagePaths;
}

async function loadStudentPage(t, name, { enabled = true, worker } = {}) {
  const context = await browser.newContext();
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });

  // Serve the capture locally under the student origin without contacting iClicker.
  await context.route('**/*', route => {
    if (route.request().isNavigationRequest() && route.request().url() === studentPage) {
      return route.fulfill({ contentType: 'text/html', body: `<!doctype html><body>${fixture(name)}</body>` });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'warning' && message.text().startsWith('AutoClicker')) {
      errors.push(message.text());
    }
  });
  if (worker) {
    await page.exposeFunction('deliverActivity', worker.receive);
  }
  await page.addInitScript(initialToken => {
    let monitoringToken = initialToken;
    let onStorageChanged;
    const requests = [];
    const pending = [];
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = (...args) => {
      const result = digest(...args);
      pending.push(result);
      return result;
    };
    window.chrome ??= {};
    window.chrome.storage = {
      local: { get: async () => ({ monitoringToken }) },
      onChanged: { addListener: listener => { onStorageChanged = listener; } }
    };
    window.setTestMonitoringToken = newValue => {
      const oldValue = monitoringToken;
      monitoringToken = newValue;
      onStorageChanged({ monitoringToken: { oldValue, newValue } }, 'local');
    };
    window.chrome.runtime = {
      onMessage: { addListener() {} },
      async sendMessage(message) {
        requests.push(message);
        const response = window.deliverActivity?.(message) ?? Promise.resolve({ ok: true });
        pending.push(response);
        return response;
      }
    };
    window.readAlertRequests = async () => {
      // Let the MutationObserver run, then wait for hashing and any resulting worker reply.
      await new Promise(resolve => setTimeout(resolve, 0));
      while (pending.length) {
        await Promise.all(pending.splice(0));
      }
      return requests;
    };
  }, enabled ? token : null);

  async function navigate(reload = false) {
    if (reload) {
      await page.reload();
    } else {
      await page.goto(studentPage);
    }
    // Load production scripts in the same order Chrome uses.
    for (const file of manifest.content_scripts[0].js) {
      await page.addScriptTag({ path: resolve(extension, file) });
    }
  }
  await navigate();

  return {
    page,
    show: name => page.evaluate(html => { document.body.innerHTML = html; }, fixture(name)),
    reload: () => navigate(true),
    setMonitoringToken: value => {
      worker.setMonitoringToken(value);
      return page.evaluate(value => window.setTestMonitoringToken(value), value);
    },
    requests: () => page.evaluate(() => window.readAlertRequests())
  };
}

async function assertRequests(student, ...expected) {
  const messages = await student.requests();
  assert.ok(messages.every(request => ['activity-opened', 'monitoring-active'].includes(request.type)));
  const requests = messages.filter(request => request.type === 'activity-opened');
  assert.deepEqual(
    requests.map(({ kind, questionNumber, token }) => [kind, questionNumber, token]),
    expected.map(([kind, questionNumber, monitoringToken = token]) => [kind, questionNumber, monitoringToken])
  );
  for (const request of requests) {
    assert.equal(request.type, 'activity-opened');
    assert.match(request.questionId, /^[a-f0-9]{64}$/);
  }
  return requests;
}

function startWorker({ missingTab = false, settings = {}, networkFailure = false } = {}) {
  const storage = { monitoringToken: token, ...settings };
  const activations = [];
  const windowUpdates = [];
  const audioDocuments = [];
  const audioMessages = [];
  const warnings = [];
  const captures = [];
  let onMessage;
  let onInstalled;
  let onStorageChanged;
  const workerPath = resolve(extension, manifest.background.service_worker);
  const context = createContext({
    console: { warn: (message, error) => warnings.push([message, error.message]) },
    crypto, AbortSignal,
    fetch: async (url, options) => {
      const { api_key: _projectToken, ...event } = JSON.parse(options.body);
      captures.push({ url, ...event });
      if (networkFailure) {
        throw new Error('Network unavailable');
      }
      return { ok: true };
    },
    importScripts: path => runInContext(readFileSync(resolve(dirname(workerPath), path), 'utf8'), context),
    chrome: {
      runtime: {
        id: 'test',
        onMessage: { addListener: listener => { onMessage = listener; } },
        onInstalled: { addListener: listener => { onInstalled = listener; } },
        getURL: path => `chrome-extension://test/${path}`,
        getContexts: async () => audioDocuments,
        sendMessage: async ({ target, type, token, volume }) => {
          audioMessages.push({ target, type, token, volume });
          return { ok: true };
        }
      },
      storage: {
        local: {
          get: async keys => ({ ...(keys && !Array.isArray(keys) && typeof keys === 'object' ? keys : {}), ...storage }),
          set: async values => { Object.assign(storage, values); }
        },
        onChanged: { addListener: listener => { onStorageChanged = listener; } }
      },
      offscreen: {
        createDocument: async ({ url }) => { audioDocuments.push(url); }
      },
      tabs: {
        async update(id, { active }) {
          activations.push({ id, active });
          if (missingTab) {
            throw new Error(`No tab with id: ${id}.`);
          }
          return { active, windowId };
        }
      },
      windows: {
        get: async () => ({ state: 'normal' }),
        update: async (id, { focused }) => {
          windowUpdates.push({ id, focused });
          return { focused };
        }
      }
    }
  });
  runInContext(readFileSync(workerPath, 'utf8'), context, { filename: workerPath });

  return {
    activations, windowUpdates, audioDocuments, audioMessages, warnings, captures,
    install: () => onInstalled({ reason: 'install' }),
    popupOpened: () => new Promise(resolve => onMessage({ type: 'popup-opened' }, {
      id: 'test', url: 'chrome-extension://test/src/popup/popup.html'
    }, resolve)),
    setAnalyticsEnabled: value => {
      const oldValue = storage.analyticsEnabled;
      storage.analyticsEnabled = value;
      onStorageChanged({ analyticsEnabled: { oldValue, newValue: value } }, 'local');
    },
    setMonitoringToken: value => { storage.monitoringToken = value; },
    receive: (message, senderTabId = tabId) => new Promise((resolve, reject) => {
      const sender = { frameId: 0, origin: studentOrigin, tab: { id: senderTabId } };
      if (onMessage(message, sender, resolve) !== true) {
        reject(new Error('The background worker did not accept the alert request.'));
      }
    })
  };
}

test('pre-join, waiting, and the activity list send zero alert requests', async t => {
  const student = await loadStudentPage(t, 'pre-join');
  await assertRequests(student);
  await student.show('waiting');
  await assertRequests(student);
  await student.show('post-join-activity-list');
  await assertRequests(student);
});

test('joined monitoring reports activity without an open poll, once per day across tabs', async t => {
  const worker = startWorker();
  const student = await loadStudentPage(t, 'pre-join', { worker });
  assert.deepEqual(await student.requests(), []);
  await student.show('waiting');
  const requests = await student.requests();
  assert.deepEqual(requests, [{ type: 'monitoring-active', token }]);
  await student.show('post-join-activity-list');
  assert.deepEqual(await student.requests(), requests);
  const anotherTab = await loadStudentPage(t, 'waiting', { worker });
  await anotherTab.requests();
  assert.deepEqual(worker.captures.map(event => event.event), ['installation_registered', 'monitoring_active']);
  assert.deepEqual(worker.activations, []);
});

test('installation, popup and deduplicated detection send only the intended events', async t => {
  const worker = startWorker();
  await worker.install();
  await worker.popupOpened();
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker });
  await assertRequests(student, ['poll', '4']);
  await student.reload();
  await assertRequests(student, ['poll', '4']);
  assert.deepEqual(worker.captures.map(event => event.event), [
    'installation_registered', 'popup_opened', 'monitoring_active', 'activity_detected'
  ]);
  assert.equal(worker.captures.at(-1).properties.activity_type, 'poll');
  assert.equal(new Set(worker.captures.map(event => event.distinct_id)).size, 1);
});

test('opting out and analytics network failures leave alert delivery working', async t => {
  const optedOut = startWorker({ settings: { analyticsEnabled: false } });
  await optedOut.install();
  await optedOut.popupOpened();
  const inactiveAnalytics = await loadStudentPage(t, 'poll-mc-question-4-open', { worker: optedOut });
  await assertRequests(inactiveAnalytics, ['poll', '4']);
  assert.equal(optedOut.captures.length, 0);
  assert.equal(optedOut.audioMessages.length, 1);
  assert.equal(optedOut.activations.length, 1);
  optedOut.setAnalyticsEnabled(true);
  await optedOut.popupOpened();
  assert.deepEqual(optedOut.captures.map(event => event.event), ['installation_registered', 'popup_opened']);
  optedOut.setAnalyticsEnabled(false);
  await inactiveAnalytics.show('poll-mc-question-5-open');
  await assertRequests(inactiveAnalytics, ['poll', '4'], ['poll', '5']);
  assert.equal(optedOut.captures.length, 2);
  assert.equal(optedOut.audioMessages.length, 2);

  const offline = startWorker({ networkFailure: true });
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker: offline });
  await assertRequests(student, ['poll', '4']);
  assert.equal(offline.audioMessages.length, 1);
  assert.equal(offline.activations.length, 1);
  assert.equal(offline.warnings.length, 0);
  assert.ok(offline.captures.some(event => event.event === 'activity_detected'));
});

test('Multiple Choice requests one alert per question and none on results', async t => {
  const student = await loadStudentPage(t, 'waiting');
  await student.show('poll-mc-question-4-open');
  const [first] = await assertRequests(student, ['poll', '4']);
  await student.show('poll-mc-question-4-closed');
  await assertRequests(student, ['poll', '4']);
  await student.show('poll-mc-question-5-open');
  const [, second] = await assertRequests(student, ['poll', '4'], ['poll', '5']);
  assert.notEqual(first.questionId, second.questionId);
});

for (const [format, name, number] of [
  ['Multiple Answer', 'poll-ma-question-3-open', '3'],
  ['Short Answer', 'poll-sa-question-4-open', '4'],
  ['Target', 'poll-target-question-5-open', '5']
]) {
  test(`${format} opening requests one alert`, async t => {
    const student = await loadStudentPage(t, 'waiting');
    await student.show(name);
    await assertRequests(student, ['poll', number]);
  });
}

test('changing the selected answer on the same open poll sends no additional request', async t => {
  const student = await loadStudentPage(t, 'poll-mc-question-4-open');
  await assertRequests(student, ['poll', '4']);
  await student.page.locator('button[id^="multiple-choice-"]').first()
    .evaluate(button => button.classList.add('selected'));
  await assertRequests(student, ['poll', '4']);
});

test('quiz navigation sends one request per visit', async t => {
  const student = await loadStudentPage(t, 'waiting');
  await student.show('question-1-open');
  const [first] = await assertRequests(student, ['quiz', '1']);
  for (const screen of ['question-2-open', 'question-3-open', 'question-1-open', 'quiz-ended']) {
    await student.show(screen);
    await assertRequests(student, ['quiz', '1']);
  }
  await student.show('question-1-open');
  const [, second] = await assertRequests(student, ['quiz', '1'], ['quiz', '1']);
  assert.notEqual(first.questionId, second.questionId);
});

test('a question opening while alerts are disabled sends zero requests', async t => {
  const student = await loadStudentPage(t, 'waiting', { enabled: false });
  await student.show('poll-mc-question-4-open');
  await assertRequests(student);
});

test('enabling alerts on an open poll alerts once across toggles', async t => {
  const worker = startWorker();
  worker.setMonitoringToken(null);
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { enabled: false, worker });
  await assertRequests(student);

  await student.setMonitoringToken(token);
  const [first] = await assertRequests(student, ['poll', '4']);
  assert.deepEqual(worker.activations, [{ id: tabId, active: true }]);
  assert.deepEqual(worker.audioMessages, [{ target: 'audio', type: 'play', token, volume: 100 }]);

  await student.setMonitoringToken(null);
  await assertRequests(student, ['poll', '4']);
  const nextToken = 'new-monitoring-token';
  await student.setMonitoringToken(nextToken);
  const [, second] = await assertRequests(student, ['poll', '4'], ['poll', '4', nextToken]);
  assert.equal(second.questionId, first.questionId);
  assert.equal(worker.activations.length, 1);
  assert.equal(worker.audioMessages.length, 1);
});

test('unrelated DOM mutations while waiting send zero requests', async t => {
  const student = await loadStudentPage(t, 'waiting');
  await student.page.evaluate(() => {
    const notice = document.createElement('aside');
    document.body.append(notice);
    notice.textContent = 'Connection restored';
    notice.classList.add('visible');
  });
  await assertRequests(student);
});

test('a valid activity request activates the student tab and requests alarm playback', async t => {
  const worker = startWorker();
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker });

  await assertRequests(student, ['poll', '4']);
  assert.deepEqual(worker.activations, [{ id: tabId, active: true }]);
  assert.deepEqual(worker.windowUpdates, [{ id: windowId, focused: true }]);
  assert.deepEqual(worker.audioDocuments, ['src/offscreen/offscreen.html']);
  assert.deepEqual(worker.audioMessages, [{ target: 'audio', type: 'play', token, volume: 100 }]);
  assert.deepEqual(worker.warnings, []);
});

test('reloading a poll with a stable identity does not replay the alert', async t => {
  const worker = startWorker();
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker });
  const [first] = await assertRequests(student, ['poll', '4']);

  await student.reload();
  const [afterReload] = await assertRequests(student, ['poll', '4']);
  assert.equal(afterReload.questionId, first.questionId);
  assert.equal(worker.activations.length, 1);
  assert.equal(worker.audioMessages.length, 1);
});

test('two tabs reporting the same poll concurrently trigger one alert', async t => {
  const worker = startWorker();
  const firstTab = await loadStudentPage(t, 'poll-mc-question-4-open');
  const secondTab = await loadStudentPage(t, 'poll-mc-question-4-open');
  const [first] = await assertRequests(firstTab, ['poll', '4']);
  const [second] = await assertRequests(secondTab, ['poll', '4']);
  assert.equal(first.questionId, second.questionId);

  // Deliver both reports before either storage claim can finish.
  const replies = await Promise.all([worker.receive(first, tabId), worker.receive(second, tabId + 1)]);
  assert.ok(replies.every(reply => reply.ok === true));
  assert.deepEqual(worker.activations, [{ id: tabId, active: true }]);
  assert.deepEqual(worker.audioMessages, [{ target: 'audio', type: 'play', token, volume: 100 }]);
});

test('a closed target tab is handled gracefully and playback is still requested', async t => {
  const worker = startWorker({ missingTab: true });
  const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker });

  await assertRequests(student, ['poll', '4']);
  assert.deepEqual(worker.activations, [{ id: tabId, active: true }]);
  assert.deepEqual(worker.windowUpdates, []);
  assert.deepEqual(worker.audioMessages, [{ target: 'audio', type: 'play', token, volume: 100 }]);
  assert.deepEqual(worker.warnings, [['AutoClicker alert action failed.', `No tab with id: ${tabId}.`]]);
});

for (const [settings, expectSwitch, expectSound] of [
  [{ switchToIclicker: false, alarmVolume: 50 }, false, true],
  [{ playSound: false }, true, false],
  [{ switchToIclicker: false, playSound: false }, false, false]
]) {
  test(`alert respects settings ${JSON.stringify(settings)}`, async t => {
    const worker = startWorker({ settings });
    const student = await loadStudentPage(t, 'poll-mc-question-4-open', { worker });
    await assertRequests(student, ['poll', '4']);
    assert.equal(worker.activations.length, Number(expectSwitch));
    assert.equal(worker.audioDocuments.length, Number(expectSound));
    assert.deepEqual(worker.audioMessages, expectSound
      ? [{ target: 'audio', type: 'play', token, volume: settings.alarmVolume ?? 100 }]
      : []);
    assert.deepEqual(worker.warnings, []);
  });
}

test('general settings open in a tab, persist and preserve the default midpoint volume', async t => {
  const context = await browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  const origin = 'https://extension.test';
  await context.route(`${origin}/**`, route => {
    const path = new URL(route.request().url()).pathname.slice(1);
    return route.fulfill({ path: resolve(extension, path) });
  });
  await context.addInitScript(() => {
    const readSaved = () => JSON.parse(localStorage.getItem('settings') ?? '{}');
    window.chrome ??= {};
    window.chrome.storage = {
      local: {
        get: async defaults => typeof defaults === 'string'
          ? readSaved() : { ...defaults, ...readSaved() },
        set: async values => localStorage.setItem('settings', JSON.stringify({ ...readSaved(), ...values }))
      },
      onChanged: { addListener() {} }
    };
    window.optionsPageRequests = 0;
    window.chrome.runtime = {
      openOptionsPage: async () => { window.optionsPageRequests += 1; },
      sendMessage: async () => ({ ok: true })
    };
  });
  assert.equal(manifest.options_ui.open_in_tab, true);
  await page.goto(`${origin}/${manifest.action.default_popup}`);
  await page.locator('#open-settings').click();
  assert.equal(await page.evaluate(() => window.optionsPageRequests), 1);
  const settings = await context.newPage();
  await settings.goto(`${origin}/${manifest.options_ui.page}`);
  await settings.locator('#play-sound:enabled').waitFor();
  assert.equal(await settings.locator('#switch-to-iclicker').isChecked(), true);
  assert.equal(await settings.locator('#play-sound').isChecked(), true);
  assert.equal(await settings.locator('#alarm-volume').inputValue(), '100');
  await settings.locator('#switch-to-iclicker').uncheck();
  await settings.locator('#alarm-volume').fill('150');
  await settings.locator('#play-sound').uncheck();
  assert.equal(await settings.locator('#alarm-volume').isDisabled(), true);
  await settings.reload();
  await settings.locator('#play-sound:enabled').waitFor();
  assert.equal(await settings.locator('#switch-to-iclicker').isChecked(), false);
  assert.equal(await settings.locator('#play-sound').isChecked(), false);
  assert.equal(await settings.locator('#alarm-volume').inputValue(), '150');
  assert.deepEqual(await settings.evaluate(() => JSON.parse(localStorage.getItem('settings'))), {
    switchToIclicker: false, alarmVolume: 150, playSound: false
  });
  await settings.getByRole('link', { name: 'Privacy', exact: true }).click();
  await settings.locator('#analytics-enabled:enabled').waitFor();
  assert.equal(await settings.locator('#analytics-enabled').isChecked(), true);
  await settings.locator('#analytics-enabled').uncheck();
  await settings.reload();
  await settings.locator('#analytics-enabled:enabled').waitFor();
  assert.equal(await settings.locator('#analytics-enabled').isChecked(), false);
});

test('offscreen playback applies the original, lower and amplified alarm gains', async () => {
  const gain = { gain: { value: 1 }, connect() {} };
  let listener;
  const context = createContext({
    document: { querySelector: () => ({ play: async () => {}, pause() {} }) },
    AudioContext: class {
      createGain() { return gain; }
      createMediaElementSource() { return { connect: () => gain }; }
      async resume() {}
    },
    chrome: { runtime: { onMessage: { addListener: callback => { listener = callback; } } } }
  });
  runInContext(readFileSync(resolve(extension, 'src/offscreen/offscreen.js'), 'utf8'), context);
  for (const volume of [100, 30, 200, 0]) {
    const response = await new Promise(resolve => listener({ target: 'audio', type: 'play', volume }, {}, resolve));
    assert.equal(response.ok, true);
    assert.equal(gain.gain.value, volume / 100);
  }
});
