import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ingestToken = process.env.HEALTH_INGEST_TOKEN;

interface IncomingMetric {
  metric_type: string;
  kind?: string;
  label?: string;
  amount: number;
  unit: string;
  starts_at: string;
  ends_at?: string;
  utc_offset_minutes?: number;
  source_name?: string;
  source_id?: string;
}

function toLocalDay(iso: string, offsetMinutes: number): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso.slice(0, 10);
  const shifted = new Date(ms + offsetMinutes * 60_000);
  return shifted.toISOString().slice(0, 10);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = req.headers.authorization || '';
  if (!ingestToken || auth !== `Bearer ${ingestToken}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({ error: 'Missing Supabase server credentials' });
  }

  const { user_id, source_id: bodySourceId, metrics } = (req.body || {}) as {
    user_id?: string;
    source_id?: string;
    metrics?: IncomingMetric[];
  };

  if (!user_id || !Array.isArray(metrics) || metrics.length === 0) {
    return res.status(400).json({ error: 'user_id and non-empty metrics[] are required' });
  }

  const db = createClient(supabaseUrl, serviceRoleKey);

  // Resolve source_id from payload or existing health_sources row for this user
  let resolvedSourceId = bodySourceId;
  if (!resolvedSourceId) {
    const { data: sourceRow } = await db
      .from('health_sources')
      .select('id')
      .eq('user_id', user_id)
      .limit(1)
      .maybeSingle();
    resolvedSourceId = sourceRow?.id;
  }

  if (!resolvedSourceId) {
    return res.status(400).json({
      error: 'Could not resolve source_id. Pass source_id in the request body or create a row in health_sources.',
    });
  }

  const rows = metrics.map((m) => {
    const offset = typeof m.utc_offset_minutes === 'number' ? m.utc_offset_minutes : -300; // EST default
    const localDay = toLocalDay(m.starts_at, offset);
    const recordKey = `shortcut:${m.metric_type}:${localDay}`;
    const dedupKey = `shortcut:${m.metric_type}:${localDay}:${m.amount}`;

    return {
      id: crypto.randomUUID(),
      user_id,
      source_id: m.source_id || resolvedSourceId,
      record_key: recordKey,
      kind: m.kind || (m.metric_type.includes('sleep') ? 'sleep' : 'quantity'),
      label: m.label || m.metric_type,
      starts_at: m.starts_at,
      ends_at: m.ends_at || m.starts_at,
      local_day: localDay,
      utc_offset_minutes: offset,
      raw_value: m.amount,
      raw_unit: m.unit,
      amount: m.amount,
      unit: m.unit,
      dedup_key: dedupKey,
      alternate_sources: m.source_name ? [m.source_name] : ['apple_health_shortcut'],
    };
  });

  const { error, count } = await db
    .from('health_events')
    .upsert(rows, { onConflict: 'user_id,dedup_key', ignoreDuplicates: false, count: 'exact' });

  if (error) {
    return res.status(500).json({ error: error.message, details: error.details, hint: error.hint });
  }

  return res.status(200).json({ ok: true, upserted: count ?? rows.length });
}
