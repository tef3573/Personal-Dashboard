import React, { useState } from 'react';
import {
  NsvCategory,
  useNonScaleVictories,
} from '../../hooks/useNonScaleVictories';

const CATEGORIES: NsvCategory[] = [
  'Energy',
  'Strength',
  'Clothes',
  'Sleep',
  'Habits',
  'Mindset',
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function NonScaleVictoriesCard() {
  const { entries, count, addVictory, deleteVictory } = useNonScaleVictories();
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(todayIso);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NsvCategory>('Energy');
  const [notes, setNotes] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    addVictory({
      date: date || todayIso(),
      title: trimmed,
      category,
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setNotes('');
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          width: '100%',
          height: '100%',
          minHeight: '154px',
          borderRadius: '18px',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          background:
            'linear-gradient(135deg, #561129 0%, #360919 56%, #220510 100%)',
          padding: '26px 28px',
          textAlign: 'left',
          color: '#f7efe6',
          cursor: 'pointer',
          boxShadow: '0 8px 22px rgba(24, 4, 11, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#e5a9bc',
          }}
        >
          Non-Scale Victories · #72
        </div>
        <div
          style={{
            marginTop: '10px',
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: '26px',
            fontWeight: 500,
            lineHeight: 1.2,
            color: '#fff8f0',
          }}
        >
          The Wins &amp; Milestones Log
        </div>
        <div
          style={{
            marginTop: '10px',
            fontSize: '13px',
            color: '#e6d5dc',
          }}
        >
          Click to unlatch and open · {count}{' '}
          {count === 1 ? 'saved victory' : 'saved victories'}
        </div>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Non-Scale Victories Log"
          onClick={() => setIsOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(12, 4, 8, 0.72)',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '580px',
              maxHeight: '85vh',
              overflowY: 'auto',
              borderRadius: '18px',
              border: '1px solid rgba(229, 193, 88, 0.35)',
              backgroundColor: '#240811',
              padding: '24px',
              color: '#f7efe6',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    color: '#e5c158',
                  }}
                >
                  Non-Scale Victories · #72
                </div>
                <h2
                  style={{
                    margin: '6px 0 0',
                    fontFamily: 'Georgia, "Times New Roman", serif',
                    fontSize: '26px',
                    fontWeight: 500,
                    color: '#fff8f0',
                  }}
                >
                  The Wins &amp; Milestones Log
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  backgroundColor: 'transparent',
                  color: '#f7efe6',
                  padding: '6px 12px',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{
                marginTop: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                }}
              >
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#e6d5dc' }}>
                  Date
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    style={{
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      backgroundColor: '#16050a',
                      color: '#ffffff',
                      padding: '8px 10px',
                      fontSize: '14px',
                    }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#e6d5dc' }}>
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NsvCategory)}
                    style={{
                      borderRadius: '8px',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      backgroundColor: '#16050a',
                      color: '#ffffff',
                      padding: '8px 10px',
                      fontSize: '14px',
                    }}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#e6d5dc' }}>
                Victory
                <input
                  type="text"
                  required
                  placeholder="e.g., Jeans buttoned comfortably, steady afternoon energy"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.18)',
                    backgroundColor: '#16050a',
                    color: '#ffffff',
                    padding: '8px 10px',
                    fontSize: '14px',
                  }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: '#e6d5dc' }}>
                Notes (optional)
                <textarea
                  rows={3}
                  placeholder="Context, how it felt, or what supported it..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.18)',
                    backgroundColor: '#16050a',
                    color: '#ffffff',
                    padding: '8px 10px',
                    fontSize: '14px',
                    resize: 'vertical',
                  }}
                />
              </label>

              <div>
                <button
                  type="submit"
                  style={{
                    border: 'none',
                    borderRadius: '8px',
                    backgroundColor: '#e5c158',
                    color: '#240811',
                    padding: '9px 16px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  + Save Victory
                </button>
              </div>
            </form>

            <div
              style={{
                marginTop: '22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {entries.length === 0 ? (
                <p
                  style={{
                    margin: 0,
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    backgroundColor: 'rgba(0, 0, 0, 0.2)',
                    padding: '14px',
                    fontSize: '13px',
                    color: '#d8c4cc',
                  }}
                >
                  No victories logged yet. Add your first non-scale win above.
                </p>
              ) : (
                entries.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '12px',
                      borderRadius: '10px',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      backgroundColor: 'rgba(0, 0, 0, 0.24)',
                      padding: '12px 14px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '12px', color: '#e5c158' }}>
                        {entry.date} · {entry.category}
                      </div>
                      <div style={{ marginTop: '4px', fontSize: '15px', fontWeight: 600, color: '#fff8f0' }}>
                        {entry.title}
                      </div>
                      {entry.notes && (
                        <div style={{ marginTop: '4px', fontSize: '13px', color: '#d8c4cc' }}>
                          {entry.notes}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteVictory(entry.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#f2b8c6',
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: '2px 4px',
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
