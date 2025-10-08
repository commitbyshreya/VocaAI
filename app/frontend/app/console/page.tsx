"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetchCalls, fetchScenarios, fetchTranscript } from "../../lib/api";

type Call = {
  id: string;
  started_at: string;
  ended_at?: string;
  customer_name?: string;
  scenario?: string;
  sentiment?: string;
};

export default function AdminConsole() {
  const { data: calls } = useSWR("calls", () => fetchCalls(50));
  const { data: scenarios } = useSWR("scenarios", fetchScenarios);
  const [selectedCall, setSelectedCall] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<any>(null);

  const handleRefreshTranscript = async (callId: string) => {
    const data = await fetchTranscript(callId);
    setTranscript(data);
    setSelectedCall(callId);
  };

  return (
    <div className="admin-console">
      <header>
        <h1>Admin Console</h1>
        <p>Manage scenarios, inspect transcripts, and monitor analytics.</p>
      </header>
      <section className="dashboard">
        <div className="card">
          <h2>Scenarios</h2>
          <ul>
            {scenarios?.map((scenario: any) => (
              <li key={scenario.id}>
                <strong>{scenario.name}</strong>
                <p>{scenario.description}</p>
              </li>
            )) ?? <li>No scenarios</li>}
          </ul>
        </div>
        <div className="card">
          <h2>Recent Calls</h2>
          <table>
            <thead>
              <tr>
                <th>Call ID</th>
                <th>Scenario</th>
                <th>Customer</th>
                <th>Started</th>
                <th>Ended</th>
              </tr>
            </thead>
            <tbody>
              {calls?.map((call: Call) => (
                <tr
                  key={call.id}
                  className={call.id === selectedCall ? "selected" : ""}
                  onClick={() => handleRefreshTranscript(call.id)}
                >
                  <td>{call.id.slice(0, 8)}</td>
                  <td>{call.scenario ?? ""}</td>
                  <td>{call.customer_name ?? "-"}</td>
                  <td>{new Date(call.started_at).toLocaleString()}</td>
                  <td>{call.ended_at ? new Date(call.ended_at).toLocaleString() : "-"}</td>
                </tr>
              )) ?? (
                <tr>
                  <td colSpan={5}>No calls yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {transcript && (
        <section className="transcript-viewer">
          <h2>Transcript: {transcript.call.id}</h2>
          <pre>{JSON.stringify(transcript.messages, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
