import { describe, expect, it } from "vitest";
import { useCallStore } from "../store/useCallStore";

describe("useCallStore", () => {
  it("tracks transcripts", () => {
    const store = useCallStore.getState();
    store.reset();
    store.addTranscript({
      id: "1",
      role: "agent",
      text: "Hello",
      timestamp: new Date().toISOString()
    });
    expect(useCallStore.getState().transcripts).toHaveLength(1);
  });
});
