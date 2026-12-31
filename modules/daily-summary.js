// Today's summary, worked out in the browser from the saved history.
// Nothing is sent anywhere.
function summarizeDay(history, now = new Date()) {
    const day = now.toDateString();
    const today = history.filter((entry) => new Date(entry.timestamp).toDateString() === day);
    if (today.length === 0) return null;

    const levels = { safe: 0, warning: 0, danger: 0 };
    const subjects = new Set();
    let lastConcern = null;
    for (const entry of today) {
        const level = entry.alert?.type;
        if (level in levels) levels[level] += 1;
        for (const object of entry.objects || []) subjects.add(object.type);
        const concern = level === 'warning' || level === 'danger';
        if (concern && (!lastConcern || new Date(entry.timestamp) > new Date(lastConcern.timestamp))) {
            lastConcern = entry;
        }
    }
    return { checks: today.length, levels, subjects: [...subjects], lastConcern };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { summarizeDay };
}
