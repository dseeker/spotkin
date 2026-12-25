// Unit tests for TURN credential handling. fetch is stubbed: no live calls.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const bridgePath = path.join(root, 'modules/device-bridge.js');
const ICE = { iceServers: [{ urls: ['turn:example.test'], username: 'u', credential: 'c' }] };

const realFetch = global.fetch;
let calls;
function stubFetch(body = ICE, status = 200) {
  calls = [];
  global.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    return new Response(JSON.stringify(body), { status });
  };
}
function loadBridge() {
  delete require.cache[bridgePath];
  return require(bridgePath);
}
beforeEach(() => stubFetch());
afterEach(() => { global.fetch = realFetch; });

test('browser code holds no Cloudflare token and never calls the TURN API', () => {
  const source = read('modules/device-bridge.js');
  assert.doesNotMatch(source, /apiToken|Authorization|rtc\.live\.cloudflare\.com\/v1\/turn\/keys\/[0-9a-f]{8}/);
  assert.doesNotMatch(source, /\b[0-9a-f]{64}\b/);
});

test('a configured Worker URL is allowed by the page CSP', () => {
  const url = loadBridge().TURN_CREDENTIALS_URL;
  if (!url) return;
  const connectSrc = read('index.html').match(/connect-src ([^;"]*)/)[1].split(' ');
  assert.ok(connectSrc.includes(new URL(url).origin));
});

test('client: no URL means STUN only and no request', async () => {
  const config = await loadBridge().initIceConfig('');
  assert.ok(config.iceServers.every((s) => s.urls.startsWith('stun:')));
  assert.strictEqual(calls.length, 0);
});

test('client: asks the Worker without credentials and caches the answer', async () => {
  const bridge = loadBridge();
  assert.deepStrictEqual(await bridge.initIceConfig('https://worker.test/turn'), ICE);
  await bridge.initIceConfig('https://worker.test/turn');
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].options.headers, undefined);
});

test('client: fetches again after the cache expires', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const bridge = loadBridge();
  await bridge.initIceConfig('https://worker.test/turn');
  t.mock.timers.tick(61 * 60 * 1000);
  await bridge.initIceConfig('https://worker.test/turn');
  assert.strictEqual(calls.length, 2);
});

test('client: a failure falls back to STUN and is retried', async (t) => {
  t.mock.method(console, 'warn', () => {});
  stubFetch({}, 500);
  const bridge = loadBridge();
  const config = await bridge.initIceConfig('https://worker.test/turn');
  assert.ok(config.iceServers[0].urls.startsWith('stun:'));
  await bridge.initIceConfig('https://worker.test/turn');
  assert.strictEqual(calls.length, 2);
});

