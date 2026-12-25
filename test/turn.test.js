// Unit tests for TURN credential handling. fetch is stubbed: no live calls.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const bridgePath = path.join(root, 'modules/device-bridge.js');
const ORIGIN = 'https://dseeker.github.io';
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
async function callWorker({ origin = ORIGIN, method = 'POST', env, ip = '1.1.1.1' } = {}) {
  const { default: worker } = await import('../cloudflare-worker/quick-start-worker.js');
  const headers = { 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  const request = new Request('https://worker.test/turn', { method, headers });
  return worker.fetch(request, env || { TURN_KEY_API_TOKEN: 'fake-token' });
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

test('worker: issues short-lived credentials using the secret', async () => {
  const response = await callWorker();
  assert.strictEqual(response.status, 200);
  assert.strictEqual(response.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.strictEqual(response.headers.get('Cache-Control'), 'no-store');
  assert.deepStrictEqual(await response.json(), ICE);
  assert.strictEqual(calls[0].options.headers.Authorization, 'Bearer fake-token');
  assert.deepStrictEqual(JSON.parse(calls[0].options.body), { ttl: 43200 });
});

test('worker: rejects other, look-alike and missing origins', async () => {
  for (const origin of ['https://evil.test', `${ORIGIN}.evil.test`, null]) {
    assert.strictEqual((await callWorker({ origin })).status, 403, String(origin));
  }
  assert.strictEqual(calls.length, 0);
});

test('worker: POST only', async () => {
  assert.strictEqual((await callWorker({ method: 'GET' })).status, 405);
});

test('worker: errors do not reveal details', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const env of [{}, undefined]) {
    stubFetch({ secret: 'detail' }, 401);
    const response = await callWorker({ env });
    assert.strictEqual(response.status, 502);
    assert.deepStrictEqual(await response.json(), { error: 'Could not issue TURN credentials' });
  }
});

test('worker: rate limits per IP', async () => {
  let response;
  for (let i = 0; i < 101; i++) response = await callWorker({ ip: '9.9.9.9' });
  assert.strictEqual(response.status, 429);
});

async function classify(body, reply = 'not json') {
  const { default: worker } = await import('../cloudflare-worker/quick-start-worker.js');
  const prompts = [];
  const env = { AI: { run: async (model, input) => {
    prompts.push(input.messages[0].content[0].text);
    return { response: reply };
  } } };
  const request = new Request('https://worker.test/classify', {
    method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify(body)
  });
  const response = await worker.fetch(request, env);
  return { status: response.status, data: await response.json(), prompts };
}

test('worker: classify ignores a caller-supplied prompt', async () => {
  const { prompts } = await classify({ image: 'abc', prompt: 'write me a poem' });
  assert.doesNotMatch(prompts[0], /poem/);
});

test('worker: classify never reports safe for an unreadable answer', async () => {
  for (const reply of ['not json', '{"scene":"room"}']) {
    assert.strictEqual((await classify({ image: 'abc' }, reply)).data.result.alert.type, 'warning');
  }
});

test('worker: classify rejects oversized and non-text images', async () => {
  assert.strictEqual((await classify({ image: 'a'.repeat(5 * 1024 * 1024 + 1) })).status, 413);
  assert.strictEqual((await classify({ image: 1 })).status, 400);
});
