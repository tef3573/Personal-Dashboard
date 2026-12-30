import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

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
  source_name?: string;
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

  const { user_id, metrics } = (req.body || {}) as {
    user_id?: string;
    metrics?: IncomingMetric[];
  };

  if (!user_id || !Array.isArray(metrics) || metrics.length === 0) {
    return res.status(400).json({ error: 'user_id and non-empty metrics[] are required' });
  }

  const db = createClient(supabaseUrl, serviceRoleKey);

  const rows = metrics.map((m) => {
    const dayBucket = m.starts_at.slice(0, 10);
    const sourceName = m.source_name || 'apple_health_shortcut';
    const dedupKey = `shortcut:${m.metric_type}:${dayBucket}:${m.amount}`;
    return {
      user_id,
      kind: m.kind || (m.metric_type.includes('sleep') ? 'sleep' : 'quantity'),
      metric_type: m.metric_type,
      label: m.label || m.metric_type,
      amount: m.amount,
      unit: m.unit,
      starts_at: m.starts_at,
      ends_at: m.ends_at || m.starts_at,
      source_name: sourceName,
      dedup_key: dedupKey,
    };
  });

  const { error, count } = await db
    .from('health_events')
    .upsert(rows, { onConflict: 'user_id,dedup_key', ignoreDuplicates: false, count: 'exact' });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(200).json({ ok: true, upserted: count ?? rows.length });
}
