import { v4 as uuidv4 } from 'uuid';
import { sttClient } from './sttClient.js';
import { streamTTS } from './ttsClient.js';
import { respond } from './orchestrator.js';
import { ConversationState, Scenario } from './types.js';
import { createCall, endCall, fetchCall, insertMessage } from './callStore.js';
import { getScenarioById, getDefaultScenario } from './scenarioStore.js';
import { logger } from './logger.js';
import { TypedEmitter } from './utils/typedEmitter.js';

type PipelineEvents = {
  stt_partial: (payload: { text: string; isFinal: boolean }) => void;
  agent_text: (payload: { text: string }) => void;
  tts_chunk: (chunk: Buffer) => void;
};

type Session = {
  id: string;
  callId: string;
  scenario: Scenario;
  state: ConversationState;
  emitter: TypedEmitter<PipelineEvents>;
  sttStream: ReturnType<typeof sttClient.createStream>;
  ttsAbort?: AbortController;
};

class Pipeline {
  private sessions = new Map<string, Session>();

  createSession(
    options: { scenarioId?: string; customerName?: string; callId?: string } = {}
  ) {
    const callId = options.callId ?? uuidv4();
    const sttSessionId = uuidv4();

    let scenario =
      (options.scenarioId && getScenarioById(options.scenarioId)) ||
      getDefaultScenario();

    const existingCall = fetchCall(callId);
    if (existingCall && existingCall.scenario_id) {
      const matchedScenario = getScenarioById(existingCall.scenario_id);
      if (matchedScenario) {
        scenario = matchedScenario;
      }
    }

    if (!scenario) {
      throw new Error('No scenario available; seed data is missing');
    }

    if (!existingCall) {
      createCall({
        id: callId,
        scenarioId: scenario.id,
        customerName: options.customerName
      });
    }

    const state: ConversationState = {
      callId,
      scenarioId: scenario.id,
      customerName: options.customerName,
      slots: {},
      history: []
    };

    const emitter = new TypedEmitter<PipelineEvents>();
    const sttStream = sttClient.createStream(sttSessionId);
    const session: Session = {
      id: sttSessionId,
      callId,
      scenario,
      state,
      emitter,
      sttStream
    };

    sttStream.on('partial', async (event) => {
      emitter.emit('stt_partial', event);
      if (event.isFinal && event.text.trim().length > 0) {
        await this.handleTranscriptText(session, event.text);
      }
    });

    sttStream.on('error', (error) => {
      logger.error({ err: error, session: session.id }, 'STT stream error');
    });

    sttStream.on('close', () => {
      logger.info({ session: session.id }, 'STT stream closed');
    });

    this.sessions.set(session.id, session);
    return { sessionId: session.id, callId };
  }

  async ingestAudio(sessionId: string, audio: Buffer) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    await session.sttStream.send(audio);
  }

  async handleUserText(sessionId: string, text: string) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    await this.handleTranscriptText(session, text);
  }

  onPartial(sessionId: string, cb: PipelineEvents['stt_partial']) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    session.emitter.on('stt_partial', cb);
  }

  onAgentText(sessionId: string, cb: PipelineEvents['agent_text']) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    session.emitter.on('agent_text', cb);
  }

  onTTSChunk(sessionId: string, cb: PipelineEvents['tts_chunk']) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }
    session.emitter.on('tts_chunk', cb);
  }

  close(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }
    session.sttStream.close();
    session.ttsAbort?.abort();
    try {
      endCall(session.callId);
    } catch (error) {
      logger.error({ err: error, callId: session.callId }, 'Failed to end call record');
    }
    this.sessions.delete(sessionId);
  }

  private async handleTranscriptText(session: Session, text: string) {
    logger.info({ callId: session.callId, text }, 'Handling customer text');
    if (!text || text.trim().length === 0) {
      session.ttsAbort?.abort();
      return;
    }
    const timestamp = new Date().toISOString();
    insertMessage({
      call_id: session.callId,
      role: 'customer',
      text,
      timestamp
    });

    const result = await respond(text, session.state, session.scenario);
    insertMessage({
      call_id: session.callId,
      role: 'agent',
      text: result.reply,
      timestamp: new Date().toISOString()
    });

    session.emitter.emit('agent_text', { text: result.reply });

    if (result.shouldSpeak) {
      session.ttsAbort?.abort();
      const abortController = new AbortController();
      session.ttsAbort = abortController;
      try {
        await streamTTS(result.reply, (chunk) => {
          session.emitter.emit('tts_chunk', chunk);
        }, { signal: abortController.signal });
      } catch (error) {
        if (abortController.signal.aborted) {
          logger.info({ callId: session.callId }, 'TTS stream aborted (likely due to barge-in)');
        } else {
          logger.error({ err: error }, 'TTS streaming failed');
        }
      }
    }
  }
}

export const pipeline = new Pipeline();
