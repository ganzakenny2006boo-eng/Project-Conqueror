import { AlertCircle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

export type SemanticTone = 'neutral' | 'success' | 'warning' | 'danger';

export function StatusText({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: SemanticTone;
}) {
  const icon =
    tone === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
    ) : tone === 'warning' ? (
      <Clock className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
    ) : tone === 'danger' ? (
      <XCircle className="h-4 w-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
    ) : (
      <Info className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
    );

  const textClass =
    tone === 'success'
      ? 'text-brand font-medium'
      : tone === 'warning'
        ? 'text-amber-800 dark:text-amber-300 font-medium'
        : tone === 'danger'
          ? 'text-red-800 dark:text-red-300 font-medium'
          : 'text-ink-muted font-medium';

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${textClass}`}>
      {icon}
      <span>{label}</span>
    </span>
  );
}

export function appointmentStatusTone(status: string): SemanticTone {
  if (status === 'Confirmed' || status === 'Completed' || status === 'Approved' || status === 'Accepted') {
    return 'success';
  }
  if (status === 'Declined by organization' || status === 'Declined by citizen' || status === 'Cancelled' || status === 'Rejected' || status === 'Declined') {
    return 'danger';
  }
  if (status.includes('Awaiting') || status === 'Reschedule requested' || status === 'Pending') {
    return 'warning';
  }
  return 'neutral';
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-900 dark:text-red-200"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
