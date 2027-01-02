import React from 'react';

interface Props {
  lastUploadIso: string | null;
  sourcesSeen: string[];
  loadedCount: number;
  loading: boolean;
  hasSession: boolean;
  onRefresh: () => void;
}

function formatUploadTimestamp(iso: string | null): { primary: string; title?: string } {
  if (!iso) return { primary: 'No completed upload yet' };
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { primary: iso };
  return {
    primary: date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }),
    title: date.toISOString(),
  };
}

export function AppleHealthSyncStatusCard({
  lastUploadIso,
  sourcesSeen,
  loadedCount,
  loading,
  hasSession,
  onRefresh,
}: Props) {
  const upload = formatUploadTimestamp(lastUploadIso);
  const statusLabel = !hasSession
    ? 'Signed out'
    : lastUploadIso
      ? 'Foreground sync verified'
      : 'Awaiting first upload';

  return (
    <section
      className="panel mv-health-sync-card"
      aria-label="Apple Health connection and sync status"
    >
      <div className="mv-health-sync-head">
        <div>
          <div className="eyebrow">APPLE HEALTH · COMPANION SYNC</div>
          <h2 style={{ margin: 0 }}>Connection &amp; last upload</h2>
          <p className="mv-health-sync-note">
            Reads from Supabase only. Unattended background delivery is not inferred from a single
            batch; run <strong>Check now</strong> on your iPhone to trigger a foreground check.
          </p>
        </div>

        <div className="mv-health-sync-actions">
          <span className="mv-health-sync-pill">{statusLabel}</span>
          <button
            type="button"
            className="btn"
            onClick={onRefresh}
            disabled={!hasSession || loading}
          >
            {loading ? 'Refreshing…' : 'Refresh dashboard'}
          </button>
        </div>
      </div>

      <div className="mv-health-sync-meta">
        <div className="mv-health-sync-stat">
          <div className="mv-health-sync-label">Last upload</div>
          <div className="mv-health-sync-value" title={upload.title}>
            {upload.primary}
          </div>
        </div>

        <div className="mv-health-sync-stat">
          <div className="mv-health-sync-label">Observed sources</div>
          <div className="mv-health-sync-value">
            {sourcesSeen.length > 0 ? sourcesSeen.join(', ') : 'None recorded yet'}
          </div>
        </div>

        <div className="mv-health-sync-stat">
          <div className="mv-health-sync-label">Recent events loaded</div>
          <div className="mv-health-sync-value">{loadedCount}</div>
        </div>
      </div>
    </section>
  );
}

export default AppleHealthSyncStatusCard;
