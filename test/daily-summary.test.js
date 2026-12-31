const test = require('node:test');
const assert = require('node:assert');
const { summarizeDay } = require('../modules/daily-summary.js');

const now = new Date(2026, 11, 31, 18, 0);
const entry = (hour, type, message, day = 31) => ({
    timestamp: new Date(2026, 11, day, hour, 0).toISOString(),
    alert: { type, message },
    objects: [{ type: 'Baby' }]
});

test('counts only today, and picks the latest concern', () => {
    const summary = summarizeDay([
        entry(17, 'safe', 'fine'),
        entry(15, 'danger', 'climbing'),
        entry(9, 'warning', 'near a cable'),
        entry(12, 'danger', 'yesterday', 30)
    ], now);
    assert.equal(summary.checks, 3);
    assert.deepEqual(summary.levels, { safe: 1, warning: 1, danger: 1 });
    assert.deepEqual(summary.subjects, ['Baby']);
    assert.equal(summary.lastConcern.alert.message, 'climbing');
});

test('nothing to say without checks today', () => {
    assert.equal(summarizeDay([], now), null);
    assert.equal(summarizeDay([entry(9, 'safe', 'x', 30)], now), null);
});

test('an unknown level is counted as a check only', () => {
    const summary = summarizeDay([entry(9, 'info', 'x')], now);
    assert.equal(summary.checks, 1);
    assert.deepEqual(summary.levels, { safe: 0, warning: 0, danger: 0 });
    assert.equal(summary.lastConcern, null);
});
