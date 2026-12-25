// Image analysis through Relay. No API key: Relay identifies this browser app
// by its Origin. Never add a key to this file.
const VISION_URL = 'https://llm.endemicmedia.com/v1/messages';
const VISION_MODEL = 'deepseek-v4.1-flash';

let visionPausedUntil = 0;

function visionError(message, rateLimited = false) {
    const error = new Error(message);
    error.rateLimited = rateLimited;
    return error;
}

// Sends one image and a prompt, returns the model's text
async function analyzeImage(dataUrl, prompt) {
    // The quota is shared, so do not keep calling after a rate limit
    if (Date.now() < visionPausedUntil) throw visionError('Rate limit reached', true);

    const image = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl);
    if (!image) throw visionError('Unsupported image');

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

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { analyzeImage };
}
