import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePlaidLink, type PlaidLinkOnSuccessMetadata } from 'react-plaid-link';
import { supabase } from '../supabase/supabase';

function summary(result: { syncedAccounts: number; addedTxns: number; modifiedTxns: number; removedTxns: number }) {
  return `Synced ${result.syncedAccounts} accounts. Transactions added ${result.addedTxns}, updated ${result.modifiedTxns}, removed ${result.removedTxns}.`;
}

export const PlaidConnectBar: React.FC<{ onSynced?: () => void }> = ({ onSynced }) => {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const invokePlaid = useCallback(async (payload: Record<string, unknown>) => {
    if (!supabase) throw new Error('Supabase client not configured');
    const { data, error } = await supabase.functions.invoke('super-endpoint', {
      body: payload,
    });
    if (error) {
      const details = await error.context?.json?.().catch(() => null);
      throw new Error(details?.error || details?.message || error.message);
    }
    return data;
  }, []);

  const prepareLink = useCallback(async () => {
    setBusy(true);
    setStatus('');
    try {
      const data = await invokePlaid({ action: 'create_link_token' });
      if (data?.link_token) {
        setStatus(data.environment === 'sandbox' ? 'Plaid sandbox · Test accounts only' : 'Opening Plaid…');
        setLinkToken(data.link_token);
      }
      else setStatus(data?.error || 'Could not create Plaid link token');
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }, [invokePlaid]);

  const onSuccess = useCallback(
    async (public_token: string | null, metadata: PlaidLinkOnSuccessMetadata) => {
      if (!public_token) {
        setStatus('Missing public_token from Plaid Link');
        return;
      }
      setLinkToken(null);
      setBusy(true);
      setStatus('Linking bank…');
      try {
        await invokePlaid({
          action: 'exchange_token',
          public_token,
          institution_name: metadata?.institution?.name ?? 'Plaid Bank',
        });
        setStatus('Bank linked! Syncing transactions…');
        const result = await invokePlaid({ action: 'sync' });
        setStatus(summary(result));
        onSynced?.();
      } catch (e) {
        setStatus(String(e));
        onSynced?.();
      } finally {
        setBusy(false);
      }
    },
    [invokePlaid, onSynced]
  );

  const opened = useRef<string | null>(null);
  const { open, ready, error } = usePlaidLink({
    token: linkToken,
    onSuccess,
    onExit: (err) => { setLinkToken(null); setStatus(err ? 'Plaid Link failed. Try again.' : ''); },
  });

  useEffect(() => {
    if (linkToken && error) {
      setStatus('Could not load Plaid Link. Try again.');
      setLinkToken(null);
    } else if (linkToken && ready && opened.current !== linkToken) {
      opened.current = linkToken;
      open();
    }
  }, [linkToken, ready, open, error]);

  async function handleSyncNow() {
    setBusy(true);
    setStatus('Syncing…');
    try {
      const res = await invokePlaid({ action: 'sync' });
      setStatus(summary(res));
      onSynced?.();
    } catch (e) {
      setStatus(String(e));
      onSynced?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mv-row">
      <button type="button" className="mv-btn-primary" onClick={prepareLink} disabled={busy || !!linkToken}>
        Connect Bank (Plaid)
      </button>
      <button type="button" onClick={handleSyncNow} disabled={busy || !!linkToken}>
        Sync Plaid Now
      </button>
      {status ? <span role="status" className="mv-muted">{status}</span> : null}
    </div>
  );
};
