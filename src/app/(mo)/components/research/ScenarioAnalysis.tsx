import type { Scenario } from "./types";
import { ResearchEmptyState } from "./ResearchEmptyState";

interface ScenarioAnalysisProps {
  scenarios: Scenario[];
}

export function ScenarioAnalysis({ scenarios }: ScenarioAnalysisProps) {
  return (
    <section className="research-section" aria-labelledby="scenario-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">05 / Scenario analysis</p>
          <h2 id="scenario-heading" className="research-title">More than one way forward.</h2>
        </div>
        <p className="research-section-intro">
          The report will organize uncertainty into distinct, observable paths rather than rely on a single-point prediction.
        </p>
      </div>
      <div className="mt-10">
        <ResearchEmptyState
          label={`${scenarios.length || 3} scenarios in development`}
          title="Managed friction, broad escalation, and selective accommodation."
          description="Each scenario will include its assumptions, economic implications, and signposts to watch. Probability weights remain unset."
        />
      </div>
    </section>
  );
}
