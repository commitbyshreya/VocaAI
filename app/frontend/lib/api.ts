const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

function resolveUrl(path: string) {
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}

export type StartCallResponse = {
  callId: string;
  rtcConfig: RTCConfiguration;
  wsUrl: string;
};

export async function startCall(payload: {
  scenarioId?: string;
  customerName?: string;
}): Promise<StartCallResponse> {
  const res = await fetch(resolveUrl("/api/calls/start"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    throw new Error("Failed to start call");
  }
  return res.json();
}

export async function fetchScenarios() {
  const res = await fetch(resolveUrl("/api/scenarios"));
  if (!res.ok) {
    throw new Error("Failed to fetch scenarios");
  }
  const data = await res.json();
  return data.scenarios ?? [];
}

export async function fetchCalls(limit = 20) {
  const res = await fetch(resolveUrl(`/api/calls?limit=${limit}`));
  if (!res.ok) {
    throw new Error("Failed to fetch calls");
  }
  const data = await res.json();
  return data.calls ?? [];
}

export async function fetchTranscript(callId: string) {
  const res = await fetch(resolveUrl(`/api/calls/${callId}/transcript`));
  if (!res.ok) {
    throw new Error("Failed to fetch transcript");
  }
  return res.json();
}
