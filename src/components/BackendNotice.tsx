import { Info } from 'lucide-react';

export function BackendNotice({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <section
      aria-label={title}
      className="rounded-lg border border-border bg-brand-pale/60 dark:bg-card p-5 text-ink"
    >
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
        <div className="space-y-1.5">
          <h3 className="font-serif text-base font-semibold text-ink">{title}</h3>
          <p className="text-sm leading-relaxed text-ink-muted">{body}</p>
        </div>
      </div>
    </section>
  );
}
