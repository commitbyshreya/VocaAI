import { useCallback, useEffect, useRef } from "react";
import { useCallStore } from "../store/useCallStore";

const SAMPLE_RATE = 16000;
const CHUNK_SIZE = 4096;

function convertFloat32ToInt16(buffer: Float32Array): Int16Array {
  const output = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i += 1) {
    const s = Math.max(-1, Math.min(1, buffer[i]));
    output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return output;
}

function downsample(buffer: Float32Array, inSampleRate: number, outSampleRate: number) {
  if (outSampleRate === inSampleRate) {
    return buffer;
  }
  const sampleRateRatio = inSampleRate / outSampleRate;
  const newLength = Math.round(buffer.length / sampleRateRatio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i += 1) {
      accum += buffer[i];
      count += 1;
    }
    result[offsetResult] = accum / count;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function pcm16ToFloat32(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const output = new Float32Array(buffer.byteLength / 2);
  for (let i = 0; i < output.length; i += 1) {
    const sample = view.getInt16(i * 2, true);
    output[i] = sample / 0x8000;
  }
  return output;
}

export function useRealtime(wsBase: string) {
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const websocketRef = useRef<WebSocket | null>(null);
  const playbackTimeRef = useRef<number>(0);
  const store = useCallStore();

  useEffect(() => {
    return () => {
      stop();
    };
  }, []);

  const playAudioChunk = useCallback((chunk: ArrayBuffer) => {
    const audioContext = audioContextRef.current;
    if (!audioContext) return;
    const pcm = pcm16ToFloat32(chunk);
    const buffer = audioContext.createBuffer(1, pcm.length, SAMPLE_RATE);
    buffer.copyToChannel(pcm, 0);
    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    const startAt = Math.max(audioContext.currentTime, playbackTimeRef.current);
    source.start(startAt);
    playbackTimeRef.current = startAt + buffer.duration;
  }, []);

  const stop = useCallback(() => {
    websocketRef.current?.close();
    websocketRef.current = null;
    processorRef.current?.disconnect();
    processorRef.current = null;
    sourceNodeRef.current?.disconnect();
    sourceNodeRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    audioContextRef.current?.close();
    audioContextRef.current = null;
    store.reset();
  }, [store]);

  const start = useCallback(
    async ({ callId, wsUrl }: { callId: string; wsUrl: string }) => {
      if (websocketRef.current) {
        stop();
      }
      store.setMetadata({ status: "connecting", callId });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext({ sampleRate: 48000 });
      audioContextRef.current = audioContext;
      mediaStreamRef.current = stream;
      playbackTimeRef.current = audioContext.currentTime;

      const sourceNode = audioContext.createMediaStreamSource(stream);
      sourceNodeRef.current = sourceNode;
      const processor = audioContext.createScriptProcessor(CHUNK_SIZE, 1, 1);
      processorRef.current = processor;

      const ws = new WebSocket(`${wsBase}${wsUrl}`);
      websocketRef.current = ws;

      ws.binaryType = "arraybuffer";

      ws.onmessage = (event) => {
        if (typeof event.data === "string") {
          try {
            const payload = JSON.parse(event.data);
            if (payload.type === "session_ready") {
              store.setMetadata({
                sessionId: payload.sessionId,
                status: "live"
              });
            } else if (payload.type === "stt_partial") {
              store.setPartial(payload.text);
              if (payload.final && payload.text) {
                store.addTranscript({
                  id: `${Date.now()}-user`,
                  role: "customer",
                  text: payload.text,
                  timestamp: new Date().toISOString()
                });
                store.setPartial(undefined);
              }
            } else if (payload.type === "agent_text") {
              store.addTranscript({
                id: `${Date.now()}-agent`,
                role: "agent",
                text: payload.text,
                timestamp: new Date().toISOString()
              });
            }
          } catch (err) {
            console.error("Failed to parse realtime payload", err);
          }
        } else if (event.data instanceof ArrayBuffer) {
          playAudioChunk(event.data);
        }
      };

      ws.onclose = () => {
        store.setMetadata({ status: "ended" });
      };

      processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        const downsampled = downsample(inputData, audioContext.sampleRate, SAMPLE_RATE);
        const pcm16 = convertFloat32ToInt16(downsampled);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(pcm16.buffer);
        }
      };

      sourceNode.connect(processor);
      processor.connect(audioContext.destination);
    },
    [playAudioChunk, stop, store, wsBase]
  );

  const sendText = useCallback((text: string) => {
    const ws = websocketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "user_text", text }));
  }, []);

  return { start, stop, sendText };
}
