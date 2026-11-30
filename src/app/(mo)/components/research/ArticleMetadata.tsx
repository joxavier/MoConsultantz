import { CalendarDays, Clock3, UserRound } from "lucide-react";

interface ArticleMetadataProps {
  author: string;
  published: string;
  readTime: string;
  dateLabel?: string;
}

export function ArticleMetadata({ author, published, readTime, dateLabel = "Published" }: ArticleMetadataProps) {
  const items = [
    { icon: UserRound, label: "Prepared by", value: author },
    { icon: CalendarDays, label: dateLabel, value: published },
    { icon: Clock3, label: "Reading time", value: readTime },
  ];

  return (
    <dl className="grid gap-5 border-t border-hero-line pt-5 sm:grid-cols-3">
      {items.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-center gap-3">
          <Icon className="size-4 shrink-0 text-hero-muted" aria-hidden="true" />
          <div>
            <dt className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-hero-muted">
              {label}
            </dt>
            <dd className="mt-1 text-sm text-hero-foreground">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
