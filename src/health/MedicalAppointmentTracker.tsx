import React, { useEffect, useMemo, useState } from 'react';

export interface MedicalAppointment {
  id: string;
  date: string;
  time?: string;
  provider: string;
  specialty: string;
  kind: 'Visit' | 'Labs' | 'Follow-up' | 'Imaging';
  location?: string;
  notes?: string;
  completed?: boolean;
}

const STORAGE_KEY = 'mv_health_appointments_v1';

function loadAppointments(): MedicalAppointment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function MedicalAppointmentTracker() {
  const [appointments, setAppointments] = useState<MedicalAppointment[]>(loadAppointments);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('09:30');
  const [provider, setProvider] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [kind, setKind] = useState<MedicalAppointment['kind']>('Visit');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
    } catch {
      // ignore storage quota errors
    }
  }, [appointments]);

  const visible = useMemo(() => {
    return appointments
      .filter((a) => (showCompleted ? true : !a.completed))
      .sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`));
  }, [appointments, showCompleted]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!provider.trim()) return;
    const item: MedicalAppointment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      time: time || undefined,
      provider: provider.trim(),
      specialty: specialty.trim() || 'Primary / Care',
      kind,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      completed: false,
    };
    setAppointments((prev) => [item, ...prev]);
    setProvider('');
    setSpecialty('');
    setLocation('');
    setNotes('');
  }

  function toggleDone(id: string) {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, completed: !a.completed } : a))
    );
  }

  function removeItem(id: string) {
    setAppointments((prev) => prev.filter((a) => a.id !== id));
  }

  return (
    <section
      aria-label="Medical Appointment Tracker"
      style={{
        backgroundColor: 'var(--health-surface, #FDDCBF)',
        border: '1px solid rgba(92, 29, 51, 0.22)',
        borderLeft: '4px solid #701939',
        borderRadius: '14px',
        padding: '22px',
        marginTop: '20px',
        color: '#1c1917',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: '12px',
          marginBottom: '14px',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#701939',
            }}
          >
            Care &amp; Labs · #71
          </div>
          <h2
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '22px',
              fontWeight: 500,
              margin: '2px 0 0',
            }}
          >
            Medical Appointment Tracker
          </h2>
        </div>

        <button
          type="button"
          className="text-btn"
          onClick={() => setShowCompleted((v) => !v)}
        >
          {showCompleted ? 'Hide completed' : 'Show completed'}
        </button>
      </div>

      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: '10px',
          alignItems: 'end',
          marginBottom: '16px',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Time
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Provider
          <input
            type="text"
            placeholder="e.g. Dr. Patel"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            required
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Specialty
          <input
            type="text"
            placeholder="Endocrinology, Lab..."
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Type
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as MedicalAppointment['kind'])}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          >
            <option value="Visit">Visit</option>
            <option value="Labs">Labs</option>
            <option value="Follow-up">Follow-up</option>
            <option value="Imaging">Imaging</option>
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Prep / Notes
          <input
            type="text"
            placeholder="Fasting labs, questions..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <button
          type="submit"
          style={{
            backgroundColor: '#701939',
            color: '#FFF3E6',
            border: 'none',
            borderRadius: '8px',
            padding: '9px 14px',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + Add Visit
        </button>
      </form>

      {visible.length === 0 ? (
        <p style={{ margin: 0, fontSize: '13px', color: '#847530' }}>
          No upcoming visits or labs logged yet.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {visible.map((appt) => (
            <div
              key={appt.id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                backgroundColor: 'var(--health-inset, #FFF3E6)',
                border: '1px solid rgba(92, 29, 51, 0.14)',
                borderRadius: '10px',
                padding: '10px 14px',
                fontSize: '13px',
                opacity: appt.completed ? 0.6 : 1,
              }}
            >
              <div>
                <span style={{ fontFamily: 'monospace', marginRight: '10px' }}>
                  {appt.date} {appt.time ? `· ${appt.time}` : ''}
                </span>
                <strong style={{ textDecoration: appt.completed ? 'line-through' : 'none' }}>
                  {appt.provider}
                </strong>
                <span style={{ color: '#701939', marginLeft: '8px', fontSize: '12px' }}>
                  {appt.kind} · {appt.specialty}
                </span>
                {appt.notes && (
                  <div style={{ color: '#847530', fontSize: '12px', marginTop: '2px' }}>
                    {appt.notes}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => toggleDone(appt.id)}
                >
                  {appt.completed ? 'Reopen' : 'Done'}
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(appt.id)}
                  style={{ background: 'none', border: 'none', color: '#847530', cursor: 'pointer', fontSize: '12px' }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default MedicalAppointmentTracker;
