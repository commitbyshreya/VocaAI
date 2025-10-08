import axios from 'axios';
import { config } from './config.js';
import { logger } from './logger.js';
export async function callLLM({ prompt, maxTokens = 120, temperature = 0.2 }) {
    try {
        const { data } = await axios.post(config.llmUrl, {
            prompt,
            temperature,
            // llama.cpp server expects `n_predict` rather than `max_tokens`
            n_predict: maxTokens,
            stream: false
        }, { timeout: 60_000 });
        let text = '';
        if (Array.isArray(data.content)) {
            text = data.content
                .map((chunk) => chunk.text)
                .join('');
        }
        else if (typeof data.content === 'string') {
            text = data.content;
        }
        const parsed = safeParseJSON(text);
        return parsed ?? { reply: text.trim(), shouldSpeak: true };
    }
    catch (error) {
        logger.error({ err: error }, 'Failed to call LLM');
        return {
            reply: 'I am having trouble responding right now. Let me check with a supervisor.',
            shouldSpeak: true
        };
    }
}
function safeParseJSON(text) {
    // Try direct JSON first
    try {
        const parsed = JSON.parse(text);
        if (typeof parsed.reply === 'string') {
            return {
                reply: parsed.reply,
                shouldSpeak: Boolean(parsed.shouldSpeak ?? true)
            };
        }
    }
    catch { /* fallthrough */ }
    // Try to extract a JSON object from surrounding text/code fences
    try {
        const jsonMatch = text.match(/\{[\s\S]*?\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (typeof parsed.reply === 'string') {
                return {
                    reply: parsed.reply,
                    shouldSpeak: Boolean(parsed.shouldSpeak ?? true)
                };
            }
        }
    }
    catch { /* fallthrough */ }
    // Coerce to a concise reply from free-form text: strip system-y tokens
    const cleaned = text
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/\b(SYSTEM|TOOLS|CONTEXT|HISTORY|FAQ|POLICY|CALL|RESPONSE|EXAMPLE|JSON|ASSISTANT|AGENT)\b:?/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (cleaned) {
        const short = cleaned.split(/(?<=[.!?])\s+/)[0]?.slice(0, 400) || cleaned.slice(0, 400);
        return { reply: short, shouldSpeak: true };
    }
    logger.warn({ text }, 'LLM response could not be parsed');
    return { reply: 'I am here and listening. How can I help you today?', shouldSpeak: true };
}
