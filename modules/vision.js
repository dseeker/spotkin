// Image analysis through Relay. No API key: Relay identifies this browser app
// by its Origin. Never add a key to this file.
const VISION_URL = 'https://llm.endemicmedia.com/v1/messages';
const VISION_MODEL = 'glm-5.3-flash';
// Two, so that one slow answer does not halve the monitoring frequency
const MAX_IN_FLIGHT = 2;
const USAGE_KEY = 'spotkin-ai-usage';

let visionPausedUntil = 0;
let visionInFlight = 0;

function visionBusy() {
    return visionInFlight >= MAX_IN_FLIGHT;
}

// Requests sent from this browser today, shown on the page
function visionUsage() {
    const day = new Date().toISOString().slice(0, 10);
    try {
        const saved = JSON.parse(localStorage.getItem(USAGE_KEY));
        if (saved && saved.day === day) return saved;
    } catch { /* no storage or bad value: start again */ }
    return { day, count: 0 };
}

function showVisionUsage(usage = visionUsage()) {
    const element = typeof document !== 'undefined' && document.getElementById('ai-usage');
    if (element) element.textContent = `AI requests today: ${usage.count}`;
}

function countVisionRequest() {
    const usage = visionUsage();
    usage.count += 1;
    try { localStorage.setItem(USAGE_KEY, JSON.stringify(usage)); } catch { /* counter only */ }
    showVisionUsage(usage);
}

function visionError(message, rateLimited = false) {
    const error = new Error(message);
    error.rateLimited = rateLimited;
    return error;
}

// Sends one image and a prompt, returns the model's text
async function analyzeImage(dataUrl, prompt) {
    // Relay rejects localhost, so local development keeps using Puter or its mock
    if (['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)) {
        await window.loadPuterJS?.().catch(() => {});
        return window.puter.ai.chat(prompt, dataUrl, false, { model: 'gpt-4o-mini', stream: false });
    }

    // The quota is shared, so do not keep calling after a rate limit
    if (Date.now() < visionPausedUntil) throw visionError('Rate limit reached', true);

    const image = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl);
    if (!image) throw visionError('Unsupported image');

    countVisionRequest();
    visionInFlight += 1;
    try {
        return await requestAnalysis(image, prompt);
    } finally {
        visionInFlight -= 1;
    }
}

async function requestAnalysis(image, prompt) {
    const response = await fetch(VISION_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01' },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
            model: VISION_MODEL,
            max_tokens: 3000,
            thinking: { type: 'disabled' },
            messages: [{
                role: 'user',
                content: [
                    { type: 'image', source: { type: 'base64', media_type: image[1], data: image[2] } },
                    { type: 'text', text: `${prompt}\nReply with the JSON object only, no other text.` }
                ]
            }]
        })
    });

    if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After')) || 300;
        visionPausedUntil = Date.now() + seconds * 1000;
        throw visionError('Rate limit reached', true);
    }
    if (!response.ok) throw visionError(`AI service error: HTTP ${response.status}`);

    const data = await response.json();
    if (data.stop_reason === 'max_tokens') throw visionError('AI answer was cut off');
    return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => showVisionUsage());
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { analyzeImage, visionBusy, visionUsage };
}
