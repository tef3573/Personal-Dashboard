import React, { useEffect, useMemo, useState } from 'react';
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
}: Props) {
  const [events, setEvents] = useState<HealthEventRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db || !userId) return;
    let active = true;
    setLoading(true);
    setError(null);

    db.from('health_events')
      .select('id,label,kind,amount,unit,local_day,alternate_sources,health_sources(display_name,source_key)')
      .eq('user_id', userId)
      .order('local_day', { ascending: false })
      .limit(120)
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) {
          setError('Could not load health events.');
        } else {
          setEvents((data as HealthEventRow[]) ?? []);
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [db, userId]);

  const latestByLabel = useMemo(() => {
    const map = new Map<string, HealthEventRow>();
    for (const ev of events) {
      if (!map.has(ev.label)) map.set(ev.label, ev);
    }
    return map;
  }, [events]);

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
    { key: 'BodyMass', title: 'Body Mass' },
    { key: 'BodyFatPercentage', title: 'Body Fat' },
    { key: 'BodyMassIndex', title: 'BMI' },
    { key: 'LeanBodyMass', title: 'Lean Mass' },
  ];

  return (
    <section
      aria-label="Physical Wellness Dashboard"
      style={{
        backgroundColor: '#f6f1e7',
        border: '1px solid rgba(92, 29, 51, 0.22)',
        borderLeft: '4px solid #5c1d33',
        borderRadius: '14px',
        padding: '24px',
        color: '#1c1917',
      }}
    >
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
          <button
            type="button"
            onClick={onBack}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: '#5c1d33',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              marginBottom: '6px',
            }}
          >
            ← Back to Habits &amp; Wellness
          </button>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#5c1d33',
            }}
          >
            Habits &amp; Wellness · Subpage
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
          const sourceLabel = ev?.health_sources?.display_name ?? ev?.health_sources?.source_key ?? 'vesync';
          return (
            <div
              key={key}
              style={{
                backgroundColor: '#fbf8f3',
                border: '1px solid rgba(92, 29, 51, 0.14)',
                borderRadius: '10px',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '12px', color: '#57534e' }}>{title}</div>
              <div style={{ fontSize: '22px', fontWeight: 600, marginTop: '4px' }}>
                {formatMetric(ev)}
              </div>
              <div style={{ fontSize: '11px', color: '#5c1d33', marginTop: '6px' }}>
                {ev ? formatProvenanceBadge(sourceLabel, ev.alternate_sources) : 'Awaiting sync'}
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          backgroundColor: '#fbf8f3',
          border: '1px solid rgba(92, 29, 51, 0.14)',
          borderRadius: '10px',
          padding: '16px',
        }}
      >
        <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '10px' }}>
          Recent Consolidated Events
        </div>
        {loading && <div style={{ fontSize: '13px', color: '#57534e' }}>Loading health events…</div>}
        {error && <div style={{ fontSize: '13px', color: '#5c1d33' }}>{error}</div>}
        {!loading && !error && events.length === 0 && (
          <div style={{ fontSize: '13px', color: '#57534e' }}>
            No synced health events yet. Import an Apple Health XML export on Habits &amp; Wellness to populate this view.
          </div>
        )}
        {!loading && events.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(92,29,51,0.16)' }}>
                  <th style={{ padding: '8px 6px' }}>Day</th>
                  <th style={{ padding: '8px 6px' }}>Metric</th>
                  <th style={{ padding: '8px 6px' }}>Value</th>
                  <th style={{ padding: '8px 6px' }}>Provenance</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 25).map((ev) => {
                  const sourceLabel = ev.health_sources?.display_name ?? ev.health_sources?.source_key ?? 'apple_health';
                  return (
                    <tr key={ev.id} style={{ borderBottom: '1px solid rgba(92,29,51,0.08)' }}>
                      <td style={{ padding: '8px 6px', fontFamily: 'monospace' }}>{ev.local_day}</td>
                      <td style={{ padding: '8px 6px' }}>{ev.label}</td>
                      <td style={{ padding: '8px 6px' }}>{formatMetric(ev)}</td>
                      <td style={{ padding: '8px 6px', color: '#5c1d33' }}>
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
    </section>
  );
}

export default PhysicalWellnessDashboard;
