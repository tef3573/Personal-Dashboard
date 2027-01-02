import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};


function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

class SyncError extends Error {}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json().catch(() => ({}));
    const action = body.action as 'create_link_token' | 'exchange_token' | 'sync';

    const client_id = Deno.env.get('PLAID_CLIENT_ID')?.trim();
    const secret = Deno.env.get('PLAID_SECRET')?.trim();
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const environment = Deno.env.get('PLAID_ENV')?.trim().toLowerCase();
    const missing = [!client_id && 'PLAID_CLIENT_ID', !secret && 'PLAID_SECRET', !environment && 'PLAID_ENV'].filter(Boolean);
    if (missing.length) {
      return json({ error: 'Missing or empty Supabase secrets: ' + missing.join(', ') }, 503);
    }
    if (environment !== 'production' && environment !== 'sandbox') {
      return json({ error: 'Invalid PLAID_ENV. For real accounts enter only production in the Supabase Value field, without quotes.' }, 503);
    }
    const PLAID_BASE = environment === 'production' ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';

    async function plaid(path: string, payload: Record<string, unknown>) {
      const r = await fetch(PLAID_BASE + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id, secret, ...payload }),
      });
      const data = await r.json();
      if (!r.ok) {
        const code = String(data.error_code || 'REQUEST_FAILED').replace(/[^A-Z_]/g,'');
        throw new SyncError('Plaid ' + code + (code === 'ITEM_LOGIN_REQUIRED'
          ? '. Your bank requires reauthorization.' : '. Try again or check the Plaid configuration.'));
      }
      return data;
    }

    async function rpc(name: string, params: Record<string, unknown>) {
      const { data, error } = await admin.rpc(name, { ...params, u: user!.id });
      if (error) {
        console.error(name, error.code);
        throw new SyncError(error.code === 'P1001'
          ? 'Sync paused. Only USD accounts with available balances are supported.'
          : 'Database operation failed (' + name + '). Check the connection before retrying.');
      }
      return data;
    }

    if (action === 'create_link_token') {
      const data = await plaid('/link/token/create', {
        user: { client_user_id: user.id }, client_name: 'Master Vision OS',
        products: ['transactions'], country_codes: ['US'], language: 'en',
      });
      return json({ link_token: data.link_token, environment });
    }

    if (action === 'exchange_token') {
      if (typeof body.public_token !== 'string' || !body.public_token) return json({ error: 'Missing link token' },400);
      const data = await plaid('/item/public_token/exchange', { public_token: body.public_token });
      const connection_id = await rpc('mv_plaid_link', {
        bank: String(body.institution_name || 'Plaid'), item: data.item_id, token: data.access_token,
      });
      return json({ ok: true, connection_id });
    }

    if (action === 'sync') {
      const items = await rpc('mv_plaid_items', {});
      if (!items.length) return json({ error: 'No active bank connection. Choose Connect Bank first.' },409);
      let syncedAccounts = 0, addedTxns = 0, modifiedTxns = 0, removedTxns = 0;
      for (const item of items) {
        const access_token = item.access_token;
        const { accounts } = await plaid('/accounts/get', { access_token });
        const changes: unknown[] = [], removals: string[] = [];
        let cursor = item.cursor ?? undefined;
        // No writes until the final page. Retry begins at the original cursor.
        while (true) {
          const page = await plaid('/transactions/sync', { access_token, cursor, count: 500 });
          changes.push(...page.added, ...page.modified);
          for (const row of page.removed) removals.push(row.transaction_id);
          addedTxns += page.added.length;
          modifiedTxns += page.modified.length;
          removedTxns += page.removed.length;
          if (typeof page.next_cursor !== 'string' || (page.has_more && cursor === page.next_cursor))
            throw new SyncError('Invalid Plaid cursor. Retry sync.');
          cursor = page.next_cursor;
          if (!page.has_more) break;
        }
        await rpc('mv_plaid_apply', {
          item: item.id, previous: item.cursor, next_pos: cursor, accounts, changes, removals,
        });
        syncedAccounts += accounts.length;
      }
      return json({ ok: true, syncedAccounts, addedTxns, modifiedTxns, removedTxns });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (err) {
    return json({ error: err instanceof SyncError ? err.message : 'Could not complete Plaid request. Retry sync.' }, 502);
  }
});
