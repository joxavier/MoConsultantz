export type ScenarioId = "managed" | "escalation" | "accommodation";

export type AssetId = "equities" | "industrials" | "gold" | "dollar";

export interface Highlight {
  value: string;
  label: string;
  description: string;
}

export interface TimelineEvent {
  year: string;
  date: string;
  title: string;
  description: string;
  sourceNumber: number;
}

export interface PerformanceMetric {
  id: string;
  label: string;
  unit: string;
  description: string;
  managed: number[];
  escalation: number[];
}

export interface Scenario {
  id: ScenarioId;
  name: string;
  shortName: string;
  probability: number;
  summary: string;
  outputImpulse: string;
  priceImpulse: string;
  signpost: string;
  annualAssetReturns: Record<AssetId, number>;
}

export interface Reserve {
  number: string;
  title: string;
  category: string;
  description: string;
  priority: "Foundational" | "Critical" | "Strategic";
}

export interface ResearchSource {
  publisher: string;
  title: string;
  date: string;
  url: string;
}
