import dotenv from 'dotenv';
dotenv.config();
function requireEnv(name, fallback) {
    const value = process.env[name] ?? fallback;
    if (!value) {
        throw new Error(`Missing required environment variable ${name}`);
    }
    return value;
}
export const config = {
    port: Number(process.env.API_PORT ?? 8080),
    host: process.env.API_HOST ?? '0.0.0.0',
    sqlitePath: requireEnv('SQLITE_PATH', './db/vocaai.db'),
    sttUrl: process.env.STT_URL ?? 'http://stt:9000',
    sttWsUrl: process.env.STT_WS_URL ?? 'ws://stt:9000/stream',
    ttsUrl: process.env.TTS_URL ?? 'http://tts:9010',
    llmUrl: process.env.LLM_URL ?? 'http://llm:8080/completion',
    embUrl: process.env.EMB_URL ?? 'http://emb:9020',
    ragTopK: Number(process.env.RAG_TOP_K ?? 4),
    websocketPath: process.env.WS_PATH ?? '/rt',
    socketIoPath: process.env.SIGNALING_PATH ?? '/signal'
};
