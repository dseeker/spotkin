const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { escapeHtml } = require('../utils/escape-html.js');
const bridge = require('../modules/device-bridge.js');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

class Emitter {
  handlers = {};
  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, value) { [...(this.handlers[name] || [])].forEach((fn) => fn(value)); }
}
class Conn extends Emitter {
  closed = false;
  sent = [];
  send(data) { this.sent.push(data); }
  close() { this.closed = true; }
}
function host() {
  const manager = new bridge.DBConnectionManager();
  manager.peer = new Emitter();
  manager.sessionToken = 'right';
  manager.received = [];
  manager.onMessage = (m) => manager.received.push(m.type);
  manager._setupHostListeners();
  const conn = new Conn();
  manager.peer.emit('connection', conn);
  conn.emit('open');
  return { manager, conn, send: (m) => conn.emit('data', JSON.stringify(m)) };
}

test('escapeHtml neutralises markup and attribute breakouts', () => {
  assert.strictEqual(escapeHtml(`<img src=x onerror="a('&')">`),
    '&lt;img src=x onerror=&quot;a(&#39;&amp;&#39;)&quot;&gt;');
  assert.strictEqual(escapeHtml(undefined), '');
  assert.strictEqual(escapeHtml(0), '0');
});

test('the page loads escapeHtml before the scripts that use it', () => {
  const html = read('index.html');
  assert.ok(html.indexOf('utils/escape-html.js') > 0);
  assert.ok(html.indexOf('utils/escape-html.js') < html.indexOf('modules/device-bridge-ui.js'));
  assert.ok(html.indexOf('utils/escape-html.js') < html.indexOf('src="app.js'));
});

test('host ignores messages from a peer that has not authenticated', () => {
  const { manager, send } = host();
  send({ type: 'snapshot_request' });
  assert.deepStrictEqual(manager.received, []);
  assert.strictEqual(manager.connection, null);
});

test('host closes a connection with a wrong token', () => {
  const { manager, conn, send } = host();
  send({ type: 'auth', token: 'wrong' });
  send({ type: 'snapshot_request' });
  assert.ok(conn.closed);
  assert.deepStrictEqual(manager.received, []);
});

test('host handles each message once after authentication', () => {
  const { manager, conn, send } = host();
  send({ type: 'auth', token: 'right' });
  send({ type: 'snapshot_request' });
  assert.strictEqual(manager.connection, conn);
  assert.deepStrictEqual(manager.received, ['snapshot_request']);
});

test('host sends video only to the paired viewer', () => {
  const stream = new bridge.DBVideoStreamManager();
  const peer = new Emitter();
  stream.listenForCall(peer, () => {}, (call) => call.peer === 'viewer');
  const call = (id) => Object.assign(new Emitter(), {
    peer: id, answered: false, closed: false,
    answer() { this.answered = true; }, close() { this.closed = true; }
  });
  const stranger = call('stranger');
  const viewer = call('viewer');
  peer.emit('call', stranger);
  peer.emit('call', viewer);
  assert.deepStrictEqual([stranger.answered, stranger.closed], [false, true]);
  assert.strictEqual(viewer.answered, true);
});
