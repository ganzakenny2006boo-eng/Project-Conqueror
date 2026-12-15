import { Link } from '../routes/RouterContext';

export function EmptyState({
  title,
  description,
  primaryAction,
  secondaryAction,
}: {
  title: string;
  description: string;
  primaryAction?: { label: string; to: string };
  secondaryAction?: { label: string; to: string };
}) {
  return (
    <div className="rounded-lg border border-border bg-card px-6 py-12 text-center">
      <h2 className="font-serif text-xl font-medium text-ink">{title}</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">{description}</p>
      {(primaryAction || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {primaryAction && (
            <Link
              to={primaryAction.to}
              className="inline-flex h-10 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover transition-colors whitespace-nowrap"
            >
              {primaryAction.label}
            </Link>
          )}
          {secondaryAction && (
            <Link
              to={secondaryAction.to}
              className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-surface px-5 text-sm font-medium text-ink hover:border-brand transition-colors whitespace-nowrap"
            >
              {secondaryAction.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
