import type { AssetId, Scenario, ScenarioId } from "./types";
import { ResearchEmptyState } from "./ResearchEmptyState";

interface AssetTrendModelProps {
  scenarios: Scenario[];
  assetLabels: Record<AssetId, { label: string; shortLabel: string }>;
}

export function projectAssetValue(annualReturnPercent: number, years: number) {
  if (!Number.isFinite(annualReturnPercent) || !Number.isFinite(years) || years < 0) {
    throw new Error("Expected a finite return and a non-negative time horizon.");
  }
  return 100 * Math.pow(1 + annualReturnPercent / 100, years);
}

export function AssetTrendModel({ scenarios }: AssetTrendModelProps) {
  return (
    <section className="research-section" aria-labelledby="asset-model-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">04 / Asset trend model</p>
          <h2 id="asset-model-heading" className="research-title">A framework for cross-asset behavior.</h2>
        </div>
        <p className="research-section-intro">
          The final model will compare how different trade paths could shape asset performance across multiple time horizons.
        </p>
      </div>
      <div className="mt-10">
        <ResearchEmptyState
          label="Model forthcoming · 07 Jan 2027"
          title="Scenario assumptions and interactive asset paths will be published with the full report."
          description="No market forecasts or model outputs are presented before the underlying assumptions are finalized."
          visual="chart"
        />
      </div>
    </section>
  );
}

export type { ScenarioId };
