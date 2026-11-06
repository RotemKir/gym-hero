import type { StatusTone } from '../features/garmin/sync-status.ts';

// Plain text followed by a filled circle, so colour is never the only signal.
export function StatusIndicator({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span className="status-indicator">
      <span>{label}</span>
      <span className={`status-dot status-dot-${tone}`} aria-hidden="true" />
    </span>
  );
}
