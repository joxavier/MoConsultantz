import { CircleAlert } from "lucide-react";

interface ResearchDisclosureProps {
  publicationDate: string;
}

export function ResearchDisclosure({ publicationDate }: ResearchDisclosureProps) {
  return (
    <aside className="research-disclosure" aria-labelledby="disclosure-heading">
      <CircleAlert className="mt-1 size-5 shrink-0 text-signal" aria-hidden="true" />
      <div>
        <h2 id="disclosure-heading" className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.18em]">Research disclosure</h2>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          This is a pre-publication page for the report scheduled for {publicationDate}. Its outline and source collections may develop before release. No scenario outputs, market forecasts, or empirical estimates are currently presented.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Northstar Research is an editorial publication identity used for this report. Material is provided for general information only and is not investment, legal, or policy advice.
        </p>
      </div>
    </aside>
  );
}
