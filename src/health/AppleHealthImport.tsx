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
      className="rounded-xl border border-[#5c1d33]/15 bg-[#fbf8f3] px-5 py-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#5c1d33]" />
            <span className="text-[11px] font-medium tracking-[0.14em] text-[#5c1d33] uppercase">
              Connected Sources · Private Device Parse
            </span>
          </div>
          <h2 className="font-serif text-xl text-[#1c1917]">Apple Health</h2>
          <p className="text-sm text-[#57534e]">
            Import an unzipped export to sync VeSync, Apple Health, and MyFitnessPal with automatic deduping and unit normalization.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={inputRef}
            type="file"
            accept=".xml,text/xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="rounded-lg bg-[#5c1d33] px-3.5 py-2 text-xs font-medium text-[#fbf8f3] transition hover:bg-[#471527] disabled:opacity-50"
          >
            {busy ? 'Importing…' : 'Import XML'}
          </button>
        </div>
      </div>

      {(fileName || status || sources.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#5c1d33]/10 pt-3 text-xs text-[#57534e]">
          <div className="flex flex-wrap items-center gap-2">
            {sources.length > 0 && (
              <span className="rounded-full bg-[#5c1d33]/10 px-2.5 py-0.5 font-medium text-[#5c1d33]">
                {formatProvenanceBadge(primarySource, alternateSources)}
              </span>
            )}
            {fileName && <span className="font-mono text-[11px] text-[#78716c]">{fileName}</span>}
          </div>
          {status && <span>{status}</span>}
        </div>
      )}
    </section>
  );
}

export default AppleHealthImport;
