// Unit tests for the Worker. fetch is stubbed: no live calls.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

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
async function callWorker({ origin = ORIGIN, method = 'POST', env, ip = '1.1.1.1' } = {}) {
  const { default: worker } = await import('../cloudflare-worker/quick-start-worker.js');
  const headers = { 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  const request = new Request('https://worker.test/turn', { method, headers });
  return worker.fetch(request, env || { TURN_KEY_API_TOKEN: 'fake-token' });
}

beforeEach(() => stubFetch());
afterEach(() => { global.fetch = realFetch; });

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
