import { create } from "zustand";

export type TranscriptEntry = {
  id: string;
  role: "customer" | "agent" | "system" | "partial";
  text: string;
  timestamp: string;
};

type CallStatus = "idle" | "connecting" | "live" | "ended";

type CallState = {
  callId?: string;
  sessionId?: string;
  scenarioId?: string;
  status: CallStatus;
  partial?: string;
  transcripts: TranscriptEntry[];
  setMetadata: (meta: Partial<Pick<CallState, "callId" | "sessionId" | "scenarioId" | "status">>) => void;
  addTranscript: (entry: TranscriptEntry) => void;
  setPartial: (text: string | undefined) => void;
  reset: () => void;
};

export const useCallStore = create<CallState>((set) => ({
  status: "idle",
  transcripts: [],
  setMetadata: (meta) => set((state) => ({ ...state, ...meta })),
  addTranscript: (entry) =>
    set((state) => ({
      transcripts: [...state.transcripts, entry].slice(-200)
    })),
  setPartial: (partial) => set(() => ({ partial })),
  reset: () =>
    set({
      callId: undefined,
      sessionId: undefined,
      scenarioId: undefined,
      status: "idle",
      partial: undefined,
      transcripts: []
    })
}));
