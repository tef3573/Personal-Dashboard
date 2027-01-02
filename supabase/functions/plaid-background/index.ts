import { createClient } from 'npm:@supabase/supabase-js@2';
import { decodeProtectedHeader, importJWK, jwtVerify } from 'npm:jose@6';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const environment = Deno.env.get('PLAID_ENV')?.trim().toLowerCase();
const webhook = url + '/functions/v1/plaid-background';

async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(name, args);
  if (error) {
    console.error(name, error.code);
    throw new Error('database');
  }
  return data;
}

async function plaid(path: string, params: Record<string, unknown>) {
  if (environment !== 'production' && environment !== 'sandbox') throw new Error('configuration');
  const response = await fetch('https://' + environment + '.plaid.com' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: Deno.env.get('PLAID_CLIENT_ID')?.trim(),
      secret: Deno.env.get('PLAID_SECRET')?.trim(), ...params,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error_code === 'ITEM_LOGIN_REQUIRED' ? 'reauthorize' : 'plaid');
  return result;
}

async function verify(jwt: string, body: Uint8Array) {
  const { alg, kid } = decodeProtectedHeader(jwt);
  if (alg !== 'ES256' || !kid || kid.length > 200) return false;
  const { key } = await plaid('/webhook_verification_key/get', { key_id: kid });
  if (key.expired_at != null || key.kid !== kid) return false;
  const { payload } = await jwtVerify(jwt, await importJWK(key, 'ES256'), {
    algorithms: ['ES256'], maxTokenAge: '5m',
  });
  const hash = payload.request_body_sha256;
  return typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash) &&
    timingSafeEqual(createHash('sha256').update(body).digest(), Buffer.from(hash, 'hex'));
}

// The expiring ticket identifies exactly one item and is consumed before any bank calls.
async function run(ticket: string) {
  const [item] = await rpc('mv_plaid_claim', { ticket });
  if (!item) return new Response(null, { status: 403 });
  const { access_token, user_id: u, id } = item;
  let registered = item.registered;
  let failure: string | null = null;
  try {
    if (!registered) {
      try {
        await plaid('/item/webhook/update', { access_token, webhook });
        registered = true;
      } catch {
        console.warn('Webhook registration deferred');
      }
    }
    const { accounts } = await plaid('/accounts/get', { access_token });
    const changes: unknown[] = [], removals: string[] = [];
    let cursor = item.cursor ?? undefined;
    while (true) {
      const page = await plaid('/transactions/sync', { access_token, cursor, count: 500 });
      changes.push(...page.added, ...page.modified);
      for (const row of page.removed) removals.push(row.transaction_id);
      if (typeof page.next_cursor !== 'string' || (page.has_more && page.next_cursor === cursor))
        throw new Error('cursor');
      cursor = page.next_cursor;
      if (!page.has_more) break;
    }
    await rpc('mv_plaid_apply', {
      u, item: id, previous: item.cursor, next_pos: cursor, accounts, changes, removals,
    });
  } catch (err) {
    failure = err instanceof Error && err.message === 'reauthorize' ? 'reauthorize' : 'retry';
  }
  await rpc('mv_plaid_finish', { item: id, attempt: item.attempt, registered, failure });
  return new Response(null, { status: failure ? 503 : 204 });
}

// Plaid signs the original request bytes. Neither entry point accepts a user-supplied bank token.
Deno.serve(async req => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  try {
    const ticket = req.headers.get('x-sync-ticket');
    if (ticket && /^[0-9a-f-]{36}$/.test(ticket)) return await run(ticket);
    const signature = req.headers.get('Plaid-Verification');
    if (!signature) return new Response(null, { status: 401 });
    const body = new Uint8Array(await req.arrayBuffer());
    if (body.length > 65536) return new Response(null, { status: 413 });
    if (!await verify(signature, body)) return new Response(null, { status: 401 });
    const event = JSON.parse(new TextDecoder().decode(body));
    if (event.environment === environment && event.item_id &&
        ((event.webhook_type === 'TRANSACTIONS' && event.webhook_code === 'SYNC_UPDATES_AVAILABLE') ||
         (event.webhook_type === 'ITEM' && ['ERROR','LOGIN_REPAIRED'].includes(event.webhook_code)))) {
      await rpc('mv_plaid_notify', { external_item: event.item_id });
    }
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
});
