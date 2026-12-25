// Escape untrusted text (URL, AI output, paired device) before it goes into innerHTML.
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { escapeHtml };
}
