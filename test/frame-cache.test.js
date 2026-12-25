const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createFrameCache, changedShare } = require('../modules/frame-cache.js');

const frame = (changed = 0, shift = 0) =>
  Uint8Array.from({ length: 3072 }, (_, i) => (i < changed ? 200 : 100 + shift));

test('measures the share of changed pixels and ignores noise', () => {
  assert.strictEqual(changedShare(frame(), frame(0, 20)), 0);
  assert.strictEqual(changedShare(frame(), frame(1536)), 0.5);
});

test('reuses a safe result only while the picture is unchanged', () => {
  const cache = createFrameCache();
  assert.strictEqual(cache.canReuse(frame()), false);
  cache.store(frame(), 'safe');
  assert.strictEqual(cache.canReuse(frame(10)), true);
  assert.strictEqual(cache.canReuse(frame(40)), false);
  assert.strictEqual(cache.skipped, 1);
});

test('never reuses a warning, danger or unknown result', () => {
  const cache = createFrameCache();
  for (const type of ['warning', 'danger', 'info', undefined]) {
    cache.store(frame(), type);
    assert.strictEqual(cache.canReuse(frame()), false, String(type));
  }
});

test('looks again after a minute, and after clear()', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const cache = createFrameCache();
  cache.store(frame(), 'safe');
  t.mock.timers.tick(59000);
  assert.strictEqual(cache.canReuse(frame()), true);
  t.mock.timers.tick(2000);
  assert.strictEqual(cache.canReuse(frame()), false);
  cache.store(frame(), 'safe');
  cache.clear();
  assert.strictEqual(cache.canReuse(frame()), false);
});

test('the page loads the cache before the app', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.ok(html.indexOf('modules/frame-cache.js') > 0);
  assert.ok(html.indexOf('modules/frame-cache.js') < html.indexOf('src="app.js'));
});
