"use client";

import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import { fetchScenarios, startCall } from "../lib/api";
import { useCallStore } from "../store/useCallStore";
import { useRealtime } from "../hooks/useRealtime";
import { TranscriptView } from "./TranscriptView";

const WS_BASE = process.env.NEXT_PUBLIC_REALTIME_BASE ?? "ws://localhost:8080";

type Scenario = {
  id: string;
  name: string;
  description: string;
  persona: string;
  isDefault?: boolean;
};

export function CallPanel() {
  const [customerName, setCustomerName] = useState<string>("");
  const [outgoing, setOutgoing] = useState<string>("");
  const [scenarioId, setScenarioId] = useState<string | undefined>(undefined);
  const { data: scenarios } = useSWR("scenarios", fetchScenarios);
  const realtime = useRealtime(WS_BASE);
  const store = useCallStore();

  const handleStart = useCallback(async () => {
    if (!scenarioId) {
      alert("Select a scenario first");
      return;
    }
    try {
      const response = await startCall({
        scenarioId,
        customerName: customerName || undefined
      });
      await realtime.start({ callId: response.callId, wsUrl: response.wsUrl });
    } catch (error) {
      console.error(error);
      alert("Unable to start the call. Check that the API is running.");
    }
  }, [scenarioId, customerName, realtime]);

  useEffect(() => {
    if (!scenarioId && scenarios && scenarios.length > 0) {
      const defaultScenario =
        scenarios.find((item: Scenario) => item.isDefault) ?? scenarios[0];
      setScenarioId(defaultScenario.id);
    }
  }, [scenarioId, scenarios]);

  const handleSendText = useCallback(() => {
    if (!outgoing.trim()) return;
    realtime.sendText(outgoing.trim());
    useCallStore.getState().addTranscript({
      id: `${Date.now()}-manual`,
      role: "customer",
      text: outgoing.trim(),
      timestamp: new Date().toISOString()
    });
    setOutgoing("");
  }, [outgoing, realtime]);

  return (
    <div className="call-panel">
      <header>
        <div>
          <h1>EchoCart Care</h1>
          <p>Realtime AI support agent with speech and RAG grounding.</p>
        </div>
        <div className="controls">
          <select
            value={scenarioId}
            onChange={(event) => setScenarioId(event.target.value)}
          >
            <option value="">Select scenario</option>
            {scenarios?.map((scenario: Scenario) => (
              <option key={scenario.id} value={scenario.id}>
                {scenario.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Customer name (optional)"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
          />
          {store.status !== "live" ? (
            <button className="primary" onClick={handleStart}>
              Start Call
            </button>
          ) : (
            <button className="danger" onClick={() => realtime.stop()}>
              End Call
            </button>
          )}
        </div>
      </header>
      <section className="conversation">
        <TranscriptView />
      </section>
      <footer>
        <div className="manual-input">
          <input
            type="text"
            placeholder="Type a message to send"
            value={outgoing}
            onChange={(event) => setOutgoing(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSendText();
              }
            }}
          />
          <button onClick={handleSendText}>Send</button>
        </div>
        <div className="status-line">
          <span>Status: {store.status}</span>
          {store.partial && <span className="partial">{store.partial}</span>}
        </div>
      </footer>
    </div>
  );
}
