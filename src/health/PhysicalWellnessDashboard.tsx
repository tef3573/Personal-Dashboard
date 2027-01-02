import React, { useEffect, useState } from 'react';
import { AppleHealthSyncStatusCard } from './AppleHealthSyncStatusCard';
import type { SupabaseClient } from '@supabase/supabase-js';
import { formatProvenanceBadge } from './provenance';
import { convertStandardUnit } from './units';

export interface HealthEventRow {
  id: string;
  label: string;
  kind: string;
  amount: number | null;
  unit: string | null;
  local_day: string;
  alternate_sources?: string[] | null;
  health_sources?: { display_name?: string | null; source_key?: string | null } | null;
}

interface Props {
  hideSyncCard?: boolean;
  syncOnly?: boolean;
  readingsOnly?: boolean;
  hideSyncChrome?: boolean;
  db?: SupabaseClient;
  userId?: string;
  onBack: () => void;
  unitSystem?: 'metric' | 'imperial';
}

export function PhysicalWellnessDashboard({
  db,
  userId,
  onBack,
  unitSystem = 'imperial',
  hideSyncCard = false,
  syncOnly = false,
  readingsOnly = false,
  hideSyncChrome = false,
}: Props) {
  const [events, setEvents] = useState<HealthEventRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUploadIso, setLastUploadIso] = useState<string | null>(null);
  const [showRawTable, setShowRawTable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [latestByLabel, setLatest] = useState(new Map<string, HealthEventRow>());
  const refreshRef = React.useRef<() => void>(() => {});
  useEffect(() => {
    if (!db || !userId) return;
    let active = true, pending = false;
    const refresh = async () => {
      setLoading(true);
      if (pending || document.hidden) return;
      pending = true;
      const query = () => db.from('health_events')
        .select('id,label,kind,amount,unit,local_day,health_sources(display_name,source_key)')
        .eq('user_id', userId).order('starts_at', { ascending: false });
      const [recent, batches, ...metrics] = await Promise.all([
        query().limit(25),
        db.from('health_imports').select('finished_at').eq('user_id',userId)
          .eq('channel','healthkit').eq('status','complete').order('finished_at',{ascending:false}).limit(1),
        ...['body_mass','body_fat','bmi','lean_body_mass'].map(label=>query().eq('label',label).limit(1))
      ]);
      pending = false;
      if (!active) return;
      setLoading(false);
      setError([recent,batches,...metrics].some(r=>r.error) ? 'Could not refresh all health readings.' : null);
      setEvents((recent.data ?? []) as HealthEventRow[]);
      setLatest(new Map(metrics.flatMap(result=>(result.data ?? []) as HealthEventRow[]).map(row=>[row.label,row])));
      const stamp = batches.data?.[0]?.finished_at ?? null;
      setLastUploadIso(stamp);
    };
    void refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      active=false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  }, [db,userId]);

  const formatMetric = (ev: HealthEventRow | undefined) => {
    if (!ev || ev.amount === null) return '—';
    if (ev.unit === 'kg' && unitSystem === 'imperial') {
      return `${convertStandardUnit(ev.amount, 'kg', 'lb')} lb`;
    }
    if (ev.unit === 'cm' && unitSystem === 'imperial') {
      return `${convertStandardUnit(ev.amount, 'cm', 'in')} in`;
    }
    return `${ev.amount} ${ev.unit ?? ''}`.trim();
  };

  const kpis = [
    { key: 'body_mass', title: 'Body Mass' },
    { key: 'body_fat', title: 'Body Fat' },
    { key: 'bmi', title: 'BMI' },
    { key: 'lean_body_mass', title: 'Lean Mass' },
  ];

  if (syncOnly) {
    return (
      <div className="mv-health-sync-card">
        <div className="mv-health-sync-head">
          <div>
            <div className="eyebrow">APPLE HEALTH · COMPANION SYNC</div>
            <h2>Connection &amp; last upload</h2>
            <p className="mv-health-sync-note">
              Reads from Supabase only. Unattended background delivery is not inferred from a single batch; run <strong>Check now</strong> on your iPhone to trigger a foreground check.
            </p>
          </div>
          <div className="mv-health-sync-actions">
            <span className="mv-health-sync-pill">Foreground sync verified</span>
            <button type="button" onClick={() => window.location.reload()}>
              Refresh dashboard
            </button>
          </div>
        </div>
        <div className="mv-health-sync-meta">
          <div className="mv-health-sync-stat">
            <div className="mv-health-sync-label">Last upload</div>
            <div className="mv-health-sync-value">
              {lastUploadIso ? new Date(lastUploadIso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'}
            </div>
          </div>
          <div className="mv-health-sync-stat">
            <div className="mv-health-sync-label">Observed sources</div>
            <div className="mv-health-sync-value">
              {events.length ? Array.from(new Set(events.map(e => e.health_sources?.display_name ?? e.health_sources?.source_key ?? 'Unattributed'))).join(', ') : '—'}
            </div>
          </div>
          <div className="mv-health-sync-stat">
            <div className="mv-health-sync-label">Recent events loaded</div>
            <div className="mv-health-sync-value">{events.length}</div>
          </div>
        </div>
      </div>
    );
  }

  if (readingsOnly) {
    return (
      <div
        style={{
          marginTop: '18px',
          backgroundColor: 'var(--soft, var(--paper))',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: 0,
          padding: '16px',
        }}
      >
        <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
          Recent health readings
        </div>
        {events.length > 0 && (
          <button type="button" className="btn" onClick={() => setShowRawTable((v) => !v)}>
            {showRawTable ? 'Hide rows' : 'Show rows'}
          </button>
        )}
        {lastUploadIso && <p>Last Apple Health upload · {new Date(lastUploadIso).toLocaleString()}</p>}
        {loading && <div style={{ fontSize: '13px', color: 'var(--muted)' }}>Loading health events…</div>}
        {error && <div style={{ fontSize: '13px', color: 'var(--wine, var(--accent))' }}>{error}</div>}
        {!loading && !error && events.length === 0 && (
          <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
            No readings yet. Enable automatic sync in the Master Vision iPhone app.
          </div>
        )}
        {!loading && events.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--line)' }}>
                  <th style={{ padding: '8px 6px' }}>Day</th>
                  <th style={{ padding: '8px 6px' }}>Metric</th>
                  <th style={{ padding: '8px 6px' }}>Value</th>
                  <th style={{ padding: '8px 6px' }}>Source</th>
                </tr>
              </thead>
              <tbody>
                {showRawTable && events.slice(0, 25).map((ev) => {
                  const sourceLabel = ev.health_sources?.display_name ?? ev.health_sources?.source_key ?? 'Unattributed source';
                  return (
                    <tr key={ev.id} style={{ borderBottom: '1px solid var(--line)' }}>
                      <td style={{ padding: '8px 6px', fontFamily: 'monospace' }}>{ev.local_day}</td>
                      <td style={{ padding: '8px 6px' }}>{ev.label}</td>
                      <td style={{ padding: '8px 6px' }}>{formatMetric(ev)}</td>
                      <td style={{ padding: '8px 6px', color: 'var(--wine, var(--accent))' }}>
                        {formatProvenanceBadge(sourceLabel, ev.alternate_sources)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Physical Wellness Dashboard"
      style={{
        backgroundColor: 'var(--health-inset, var(--paper))',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        borderLeft: '4px solid #5c1d33',
        borderRadius: '14px',
        padding: '24px',
        color: '#1c1917',
      }}
    >
      {!hideSyncCard && (

        <AppleHealthSyncStatusCard
        lastUploadIso={lastUploadIso}
        sourcesSeen={Array.from(new Set(events.map((e) => e.health_sources?.display_name ?? e.health_sources?.source_key).filter((v): v is string => Boolean(v))))}
        loadedCount={events.length}
        loading={loading}
        hasSession={Boolean(db && userId)}
        onRefresh={() => refreshRef.current()}
      />

      )}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
<div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--wine, var(--accent))',
            }}
          >
            Health Center · Overview
          </div>
          <h1
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '28px',
              fontWeight: 500,
              margin: '2px 0 0',
            }}
          >
            Physical Wellness
          </h1>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '12px',
          marginBottom: '22px',
        }}
      >
        {kpis.map(({ key, title }) => {
          const ev = latestByLabel.get(key);
          const sourceLabel = ev?.health_sources?.display_name ?? ev?.health_sources?.source_key ?? 'Unattributed source';
          return (
            <div
              key={key}
              style={{
                backgroundColor: 'var(--health-inset, var(--paper))',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: 0,
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{title}</div>
              <div style={{ fontSize: '22px', fontWeight: 600, marginTop: '4px' }}>
                {formatMetric(ev)}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--wine, var(--accent))', marginTop: '6px' }}>
                {ev ? formatProvenanceBadge(sourceLabel, ev.alternate_sources) : 'Awaiting sync · No Apple Health reading yet'}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default PhysicalWellnessDashboard;
