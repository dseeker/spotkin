// fetch is stubbed: no live calls.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const modulePath = path.join(__dirname, '../modules/vision.js');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const IMAGE = 'data:image/jpeg;base64,QUJD';

const realFetch = global.fetch;
let calls;
let analyzeImage;
function stubFetch(body, status = 200, headers = {}) {
  calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify(body), { status, headers });
  };
}
beforeEach(() => {
  delete require.cache[modulePath];
  ({ analyzeImage } = require(modulePath));
});
afterEach(() => { global.fetch = realFetch; });

test('sends the image without any key and returns the text', async () => {
  stubFetch({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"a":1}' }] });
  assert.strictEqual(await analyzeImage(IMAGE, 'look'), '{"a":1}');
  const { headers, body } = calls[0].options;
  assert.deepStrictEqual(Object.keys(headers).sort(), ['anthropic-version', 'content-type']);
  assert.deepStrictEqual(JSON.parse(body).messages[0].content[0].source,
    { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' });
});

test('stops calling after a rate limit', async () => {
  stubFetch({}, 429, { 'Retry-After': '60' });
  await assert.rejects(analyzeImage(IMAGE, 'x'), { rateLimited: true });
  await assert.rejects(analyzeImage(IMAGE, 'x'), { rateLimited: true });
  assert.strictEqual(calls.length, 1);
});

test('rejects cut-off answers and server errors', async () => {
  stubFetch({ stop_reason: 'max_tokens', content: [] });
  await assert.rejects(analyzeImage(IMAGE, 'x'), /cut off/);
  stubFetch({}, 502);
  await assert.rejects(analyzeImage(IMAGE, 'x'), /HTTP 502/);
});

test('page allows Relay, loads the module, and holds no key', () => {
  const html = read('index.html');
  assert.match(html, /connect-src [^;]*https:\/\/llm\.endemicmedia\.com/);
  assert.ok(html.indexOf('modules/vision.js') < html.indexOf('src="app.js'));
  assert.doesNotMatch(read('modules/vision.js'), /authorization|x-api-key|RELAY_/i);
});

test('uses the Synthetic flash model', async () => {
  stubFetch({ content: [] });
  await analyzeImage(IMAGE, 'x');
  assert.strictEqual(JSON.parse(calls[0].options.body).model, 'glm-5.3-flash');
});

test('allows two requests in flight, then reports busy', async () => {
  const { visionBusy } = require(modulePath);
  const release = [];
  global.fetch = () => new Promise((resolve) => release.push(
    () => resolve(new Response('{"content":[]}'))));
  const first = analyzeImage(IMAGE, 'x');
  assert.strictEqual(visionBusy(), false);
  const second = analyzeImage(IMAGE, 'x');
  assert.strictEqual(visionBusy(), true);
  release.forEach((done) => done());
  await Promise.all([first, second]);
  assert.strictEqual(visionBusy(), false);
});

test('counts each request sent', async (t) => {
  const store = {};
  global.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  t.after(() => { delete global.localStorage; });
  const { visionUsage } = require(modulePath);
  stubFetch({ content: [] });
  await analyzeImage(IMAGE, 'x');
  await analyzeImage(IMAGE, 'x');
  assert.strictEqual(visionUsage().count, 2);
});

test('localhost uses the local AI, never Relay', async (t) => {
  global.location = { hostname: 'localhost' };
  global.window = { puter: { ai: { chat: async () => 'local answer' } } };
  t.after(() => { delete global.location; delete global.window; });
  stubFetch({});
  assert.strictEqual(await analyzeImage(IMAGE, 'x'), 'local answer');
  assert.strictEqual(calls.length, 0);
});
