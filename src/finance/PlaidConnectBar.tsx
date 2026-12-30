import React, { useCallback, useEffect, useState } from 'react';
import { usePlaidLink, type PlaidLinkOnSuccessMetadata } from 'react-plaid-link';
import { supabase } from '../supabase/supabase';

export const PlaidConnectBar: React.FC<{ onSynced?: () => void }> = ({ onSynced }) => {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const invokePlaid = useCallback(async (payload: Record<string, unknown>) => {
    if (!supabase) throw new Error('Supabase client not configured');
    const { data, error } = await supabase.functions.invoke('super-endpoint', {
      body: payload,
    });
    if (error) throw error;
    return data;
  }, []);

  const prepareLink = useCallback(async () => {
    setBusy(true);
    setStatus('');
    try {
      const data = await invokePlaid({ action: 'create_link_token' });
      if (data?.link_token) setLinkToken(data.link_token);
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
      setBusy(true);
      setStatus('Linking bank…');
      try {
        await invokePlaid({
          action: 'exchange_token',
          public_token,
          institution_name: metadata?.institution?.name ?? 'Plaid Bank',
        });
        setStatus('Bank linked! Syncing transactions…');
        await invokePlaid({ action: 'sync' });
        setStatus('Synced accounts & transactions.');
        onSynced?.();
      } catch (e) {
        setStatus(String(e));
      } finally {
        setBusy(false);
      }
    },
    [invokePlaid, onSynced]
  );

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess,
  });

  useEffect(() => {
    if (linkToken && ready) {
      open();
      setLinkToken(null);
    }
  }, [linkToken, ready, open]);

  async function handleSyncNow() {
    setBusy(true);
    setStatus('Syncing…');
    try {
      const res = await invokePlaid({ action: 'sync' });
      setStatus(`Synced ${res?.syncedAccounts ?? 0} accounts, ${res?.addedTxns ?? 0} txns.`);
      onSynced?.();
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mv-row">
      <button type="button" className="mv-btn-primary" onClick={prepareLink} disabled={busy}>
        Connect Bank (Plaid)
      </button>
      <button type="button" onClick={handleSyncNow} disabled={busy}>
        Sync Plaid Now
      </button>
      {status ? <span className="mv-muted">{status}</span> : null}
    </div>
  );
};
