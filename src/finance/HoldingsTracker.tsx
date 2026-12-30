import React, { useEffect, useMemo, useState } from 'react';
import { dollarsToCents, formatCents } from './types';
import { useNetWorth } from './useNetWorth';

export interface FinHolding {
  id: string;
  account_id: string;
  symbol: string;
  asset_class: 'equity' | 'etf' | 'mutual_fund' | 'bond' | 'cash' | 'crypto' | 'other';
  shares: number;
  last_price_cents: number;
}

const HOLDINGS_KEY = 'mv_fin_holdings_v1';

function loadHoldings(): FinHolding[] {
  try {
    const raw = localStorage.getItem(HOLDINGS_KEY);
    if (raw) return JSON.parse(raw) as FinHolding[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export const HoldingsTracker: React.FC = () => {
  const { accounts } = useNetWorth();
  const [holdings, setHoldings] = useState<FinHolding[]>(() => loadHoldings());
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? 'local-checking');
  const [symbol, setSymbol] = useState('');
  const [assetClass, setAssetClass] = useState<FinHolding['asset_class']>('etf');
  const [sharesInput, setSharesInput] = useState('');
  const [priceInput, setPriceInput] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(HOLDINGS_KEY, JSON.stringify(holdings));
    } catch {
      // ignore storage errors
    }
  }, [holdings]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const shares = Number(sharesInput);
    const priceCents = dollarsToCents(priceInput);
    if (!symbol.trim() || !Number.isFinite(shares) || shares < 0) return;
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now());
    setHoldings((prev) => [
      ...prev,
      {
        id,
        account_id: accountId || accounts[0]?.id || 'local-checking',
        symbol: symbol.trim().toUpperCase(),
        asset_class: assetClass,
        shares,
        last_price_cents: priceCents,
      },
    ]);
    setSymbol('');
    setSharesInput('');
    setPriceInput('');
  }

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const totalValueCents = useMemo(
    () => holdings.reduce((sum, h) => sum + Math.round(h.shares * h.last_price_cents), 0),
    [holdings]
  );

  return (
    <section className="mv-card" aria-labelledby="fin-holdings-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-holdings-heading">Portfolio Holdings</h2>
          <p className="mv-muted">Track positions across personal &amp; custodial accounts (#114–#115)</p>
        </div>
        <strong>{formatCents(totalValueCents)}</strong>
      </div>

      <form onSubmit={handleAdd} className="mv-form-grid" style={{ marginBottom: '1rem' }}>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Account">
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.ownership})
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Ticker (e.g. VOO)"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          required
        />
        <select
          value={assetClass}
          onChange={(e) => setAssetClass(e.target.value as FinHolding['asset_class'])}
          aria-label="Asset class"
        >
          <option value="etf">ETF</option>
          <option value="equity">Equity</option>
          <option value="mutual_fund">Mutual Fund</option>
          <option value="bond">Bond</option>
          <option value="cash">Cash</option>
          <option value="crypto">Crypto</option>
          <option value="other">Other</option>
        </select>
        <input
          type="text"
          inputMode="decimal"
          placeholder="Shares"
          value={sharesInput}
          onChange={(e) => setSharesInput(e.target.value)}
          required
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Last price ($)"
          value={priceInput}
          onChange={(e) => setPriceInput(e.target.value)}
          required
        />
        <button type="submit" className="mv-btn-primary">
          + Add Holding
        </button>
      </form>

      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Account</th>
              <th>Ownership</th>
              <th style={{ textAlign: 'right' }}>Shares</th>
              <th style={{ textAlign: 'right' }}>Market Value</th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 ? (
              <tr>
                <td colSpan={5} className="mv-muted" style={{ textAlign: 'center', padding: '1rem' }}>
                  No holdings added yet.
                </td>
              </tr>
            ) : (
              holdings.map((h) => {
                const acct = accountMap.get(h.account_id);
                return (
                  <tr key={h.id}>
                    <td>{h.symbol}</td>
                    <td>{acct?.name ?? '—'}</td>
                    <td>{acct?.ownership ?? 'personal'}</td>
                    <td style={{ textAlign: 'right' }}>{h.shares}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCents(Math.round(h.shares * h.last_price_cents))}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
