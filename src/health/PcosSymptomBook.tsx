import React, { useEffect, useMemo, useState } from 'react';

export interface PcosEntry {
  id: string;
  date: string;
  cycleNotes: string;
  symptoms: string;
  triggers: string;
}

const STORAGE_KEY = 'mv_health_pcos_journal_v1';

function loadEntries(): PcosEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((e) => e?.id !== 'seed-pcos-1') : [];
  } catch {
    return [];
  }
}

export function PcosSymptomBook() {
  const [entries, setEntries] = useState<PcosEntry[]>(loadEntries);
  const [isOpen, setIsOpen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cycleNotes, setCycleNotes] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [triggers, setTriggers] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage quota errors
    }
  }, [entries]);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => b.date.localeCompare(a.date)),
    [entries]
  );

  const activeEntry = sortedEntries[pageIndex];

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!cycleNotes.trim() && !symptoms.trim() && !triggers.trim()) return;

    const newEntry: PcosEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      cycleNotes: cycleNotes.trim(),
      symptoms: symptoms.trim(),
      triggers: triggers.trim(),
    };

    setEntries((prev) => [newEntry, ...prev]);
    setPageIndex(0);
    setCycleNotes('');
    setSymptoms('');
    setTriggers('');
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  return (
    <section
      aria-label="PCOS Symptom Journal Book"
      style={{
        marginTop: '20px',
        perspective: '1600px',
      }}
    >
      <style>{`
        .pcos-book-cover {
          transform-origin: left center;
          transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.4s ease;
        }
        .pcos-book-cover:hover {
          transform: rotateY(-12deg) translateY(-2px);
        }
        .pcos-book-spread {
          animation: pcosPageReveal 0.45s cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes pcosPageReveal {
          from {
            opacity: 0;
            transform: rotateY(-18deg) scale(0.985);
          }
          to {
            opacity: 1;
            transform: rotateY(0deg) scale(1);
          }
        }
      `}</style>

      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="pcos-book-cover"
          style={{
            width: '100%',
            maxWidth: '420px',
            textAlign: 'left',
            background: 'linear-gradient(135deg, #701939 0%, #3d1121 100%)',
            color: '#FDDCBF',
            border: '1px solid rgba(246, 241, 231, 0.25)',
            borderLeft: '14px solid #290915',
            borderRadius: '6px 16px 16px 6px',
            padding: '28px 26px',
            cursor: 'pointer',
            boxShadow: '0 14px 30px rgba(41, 9, 21, 0.24)',
          }}
        >
          <div style={{ fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.8 }}>
            PCOS Symptom Journal · #69
          </div>
          <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '26px', fontWeight: 500, margin: '10px 0 8px' }}>
            The Cycle &amp; Symptom Book
          </h3>
          <p style={{ margin: 0, fontSize: '13px', opacity: 0.88, lineHeight: 1.5 }}>
            Click to unlatch and open · {entries.length} saved {entries.length === 1 ? 'entry' : 'entries'}
          </p>
        </button>
      ) : (
        <div
          className="pcos-book-spread"
          style={{
            backgroundColor: 'var(--health-surface, #FDDCBF)',
            border: '1px solid rgba(92, 29, 51, 0.28)',
            borderRadius: '14px',
            padding: '20px',
            boxShadow: '0 14px 32px rgba(28, 25, 23, 0.12)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '16px',
              paddingBottom: '10px',
              borderBottom: '1px solid rgba(92, 29, 51, 0.16)',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#701939', fontWeight: 600 }}>
                Open Journal · #69
              </div>
              <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '21px', margin: '2px 0 0' }}>
                PCOS Symptom Book
              </h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {savedNotice && (
                <span style={{ fontSize: '12px', color: '#701939', fontWeight: 600 }}>Saved to book</span>
              )}
              <button
                type="button"
                className="text-btn"
                onClick={() => setIsOpen(false)}
              >
                Close Book
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '18px',
            }}
          >
            {/* Left Page: New Entry */}
            <form
              onSubmit={handleSave}
              style={{
                backgroundColor: 'var(--health-inset, #FFF3E6)',
                border: '1px solid rgba(92, 29, 51, 0.16)',
                borderRadius: '10px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#701939' }}>
                Left Page · Write New Entry
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
                Date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  style={{ backgroundColor: 'var(--health-surface, #FDDCBF)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '7px 10px', fontSize: '13px' }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
                Cycle Notes
                <textarea
                  rows={2}
                  placeholder="Cycle day, flow, ovulation signs, energy..."
                  value={cycleNotes}
                  onChange={(e) => setCycleNotes(e.target.value)}
                  style={{ backgroundColor: 'var(--health-surface, #FDDCBF)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px', resize: 'vertical' }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
                Symptoms
                <textarea
                  rows={2}
                  placeholder="Bloating, cramps, fatigue, acne, cravings..."
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  style={{ backgroundColor: 'var(--health-surface, #FDDCBF)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px', resize: 'vertical' }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
                Triggers (Food, Stress, Sleep)
                <textarea
                  rows={2}
                  placeholder="Meals, caffeine, stress, late night..."
                  value={triggers}
                  onChange={(e) => setTriggers(e.target.value)}
                  style={{ backgroundColor: 'var(--health-surface, #FDDCBF)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px', resize: 'vertical' }}
                />
              </label>

              <button
                type="submit"
                style={{
                  backgroundColor: '#701939',
                  color: '#FFF3E6',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 14px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Save to Journal
              </button>
            </form>

            {/* Right Page: Saved Pages */}
            <div
              style={{
                backgroundColor: 'var(--health-inset, #FFF3E6)',
                border: '1px solid rgba(92, 29, 51, 0.16)',
                borderRadius: '10px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#701939' }}>
                    Right Page · Saved Entries
                  </span>
                  <span style={{ fontSize: '12px', color: '#5D4E17', fontFamily: 'monospace' }}>
                    Page {pageIndex + 1} / {sortedEntries.length}
                  </span>
                </div>

                {!activeEntry ? (
                  <p style={{ margin: 0, color: '#847530', fontSize: '13px' }}>No saved entries yet. Write your first entry on the left page.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                    <div style={{ fontFamily: 'monospace', fontWeight: 600, color: '#701939' }}>
                      {activeEntry.date}
                    </div>
                    <div>
                      <strong style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', color: '#5D4E17' }}>
                        Cycle Notes
                      </strong>
                      <p style={{ margin: '2px 0 0' }}>{activeEntry.cycleNotes || '—'}</p>
                    </div>
                    <div>
                      <strong style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', color: '#5D4E17' }}>
                        Symptoms
                      </strong>
                      <p style={{ margin: '2px 0 0' }}>{activeEntry.symptoms || '—'}</p>
                    </div>
                    <div>
                      <strong style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', color: '#5D4E17' }}>
                        Triggers
                      </strong>
                      <p style={{ margin: '2px 0 0' }}>{activeEntry.triggers || '—'}</p>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid rgba(92, 29, 51, 0.12)' }}>
                <button
                  type="button"
                  className="text-btn"
                  disabled={pageIndex >= sortedEntries.length - 1}
                  onClick={() => setPageIndex((i) => Math.min(sortedEntries.length - 1, i + 1))}
                >
                  ← Older Entry
                </button>
                <button
                  type="button"
                  className="text-btn"
                  disabled={pageIndex <= 0}
                  onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
                >
                  Newer Entry →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default PcosSymptomBook;
