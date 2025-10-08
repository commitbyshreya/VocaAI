"use client";

import { useEffect, useRef } from "react";
import { useCallStore } from "../store/useCallStore";

export function TranscriptView() {
  const transcripts = useCallStore((state) => state.transcripts);
  const partial = useCallStore((state) => state.partial);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [transcripts, partial]);

  return (
    <div className="transcript" ref={containerRef}>
      {transcripts.map((entry) => (
        <div key={entry.id} className={`transcript-line ${entry.role}`}>
          <span className="role">{entry.role === "agent" ? "Agent" : "You"}</span>
          <span className="text">{entry.text}</span>
        </div>
      ))}
      {partial && (
        <div className="transcript-line partial">
          <span className="role">You</span>
          <span className="text">{partial}</span>
        </div>
      )}
    </div>
  );
}
