"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { fetchScenarios } from "../lib/api";
import { useCallStore } from "../store/useCallStore";

type Scenario = {
  id: string;
  name: string;
  description: string;
  persona: string;
  isDefault?: boolean;
};

export function ScenarioSwitch({ onChange }: { onChange: (scenarioId?: string) => void }) {
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const { data } = useSWR("scenarios", fetchScenarios);
  const callStore = useCallStore();

  useEffect(() => {
    if (data && data.length > 0 && !selected) {
      const defaultScenario = data.find((item: Scenario) => item.isDefault) ?? data[0];
      setSelected(defaultScenario.id);
      callStore.setMetadata({ scenarioId: defaultScenario.id });
      onChange(defaultScenario.id);
    }
  }, [data, selected, onChange, callStore]);

  if (!data) {
    return (
      <div className="scenario-card">
        <span>Loading scenarios…</span>
      </div>
    );
  }

  return (
    <div className="scenario-card">
      <label htmlFor="scenario">Scenario</label>
      <select
        id="scenario"
        value={selected}
        onChange={(event) => {
          setSelected(event.target.value);
          callStore.setMetadata({ scenarioId: event.target.value });
          onChange(event.target.value);
        }}
      >
        {data.map((scenario: Scenario) => (
          <option key={scenario.id} value={scenario.id}>
            {scenario.name}
          </option>
        ))}
      </select>
      {selected && (
        <p className="scenario-description">
          {data.find((item: Scenario) => item.id === selected)?.description ?? ""}
        </p>
      )}
    </div>
  );
}
