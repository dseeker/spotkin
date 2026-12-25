// Skips AI requests while the picture has not changed. Frames are compared with
// the last ANALYZED one, so slow movement adds up instead of going unnoticed.
const FRAME_WIDTH = 64;
const FRAME_HEIGHT = 48;
const PIXEL_TOLERANCE = 25;        // brightness steps (0-255) that count as camera noise
const CHANGED_THRESHOLD = 0.01;    // share of pixels that must differ: 1%
const MAX_REUSE_MS = 60 * 1000;    // always look again after this long

// Small greyscale copy of the frame
function frameSignature(sourceCanvas) {
    const canvas = document.createElement('canvas');
    canvas.width = FRAME_WIDTH;
    canvas.height = FRAME_HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(sourceCanvas, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    const { data } = context.getImageData(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    const grey = new Uint8Array(FRAME_WIDTH * FRAME_HEIGHT);
    for (let i = 0; i < grey.length; i++) {
        grey[i] = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000;
    }
    return grey;
}

function changedShare(a, b) {
    let changed = 0;
    for (let i = 0; i < a.length; i++) {
        if (Math.abs(a[i] - b[i]) > PIXEL_TOLERANCE) changed++;
    }
    return changed / a.length;
}

function createFrameCache() {
    let analyzed = null;
    return {
        skipped: 0,
        // True if the last analysis still describes this frame
        canReuse(signature) {
            const reuse = analyzed !== null &&
                Date.now() - analyzed.time < MAX_REUSE_MS &&
                changedShare(analyzed.signature, signature) < CHANGED_THRESHOLD;
            if (reuse) this.skipped++;
            return reuse;
        },
        // Only a "safe" answer is reused. Warnings and dangers are checked again.
        store(signature, alertType) {
            analyzed = alertType === 'safe' ? { signature, time: Date.now() } : null;
        },
        clear() {
            analyzed = null;
        }
    };
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createFrameCache, changedShare };
}
