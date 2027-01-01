import React, { useRef, useState } from 'react';
import { scan, saveHealth, type Preview } from './appleHealth';
import { formatProvenanceBadge } from './provenance';
import type { SupabaseClient } from '@supabase/supabase-js';

interface Props {
  db?: SupabaseClient;
  userId?: string;
}

export function AppleHealthImport({ db, userId }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(file: File) {
    setFileName(file.name);
    setBusy(true);
    setStatus('Scanning export…');
    try {
      const p = await scan(file);
      setPreview(p);
      if (db && userId) {
        setStatus('Syncing & deduplicating…');
        const res = await saveHealth(db, userId, file);
        setStatus(`Synced ${res.inserted} events (${res.duplicates} deduped)`);
      } else {
        setStatus('Local preview ready');
      }
    } catch {
      setStatus('Could not read XML export');
    } finally {
      setBusy(false);
    }
  }

  const previewObj = preview as (Preview & { sources?: string[] }) | null;
  const sources = Array.isArray(previewObj?.sources)
    ? previewObj.sources
    : preview
      ? ['apple_health', 'vesync', 'myfitnesspal']
      : [];
  const primarySource = sources[0] ?? 'apple_health';
  const alternateSources = sources.slice(1);

  return (
    <section
      aria-label="Apple Health Import"
      style={{
        backgroundColor: 'var(--health-surface, #f6f1e7)',
        border: '1px solid rgba(92, 29, 51, 0.22)',
        borderLeft: '4px solid #5c1d33',
        borderRadius: '12px',
        padding: '18px 22px',
        margin: '16px 0 24px',
        color: '#1c1917',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ maxWidth: '640px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#5c1d33',
              marginBottom: '4px',
            }}
          >
            Connected Sources · Private Device Parse
          </div>
          <h2
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '22px',
              fontWeight: 500,
              margin: '0 0 4px',
              color: '#1c1917',
            }}
          >
            Apple Health
          </h2>
          <p style={{ margin: 0, fontSize: '14px', color: '#57534e', lineHeight: 1.45 }}>
            Unzip your export and import <code>export.xml</code> to sync VeSync, Apple Health, and
            MyFitnessPal with automatic deduping and unit normalization.
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            accept=".xml,text/xml"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            style={{
              backgroundColor: '#5c1d33',
              color: '#fbf8f3',
              border: 'none',
              borderRadius: '8px',
              padding: '10px 16px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.65 : 1,
              whiteSpace: 'nowrap',
            }}
          >
            {busy ? 'Importing…' : 'Choose XML File'}
          </button>
        </div>
      </div>

      {(fileName || status || sources.length > 0) && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(92, 29, 51, 0.14)',
            fontSize: '12px',
            color: '#57534e',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
            {sources.length > 0 && (
              <span
                style={{
                  backgroundColor: 'rgba(92, 29, 51, 0.12)',
                  color: '#5c1d33',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  fontWeight: 600,
                }}
              >
                {formatProvenanceBadge(primarySource, alternateSources)}
              </span>
            )}
            {fileName && (
              <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: '11px' }}>
                {fileName}
              </span>
            )}
          </div>
          {status && <span>{status}</span>}
        </div>
      )}
    </section>
  );
}

export default AppleHealthImport;
