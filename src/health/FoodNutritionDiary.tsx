import type { SupabaseClient } from '@supabase/supabase-js';
import React, { useEffect, useMemo, useState } from 'react';

export interface FoodLogEntry {
  id: string;
  date: string;
  meal: string;
  food: string;
  calories: number; // kcal
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  source: 'manual' | 'myfitnesspal_csv';
}

const STORAGE_KEY = 'mv_health_food_diary_v1';

function loadEntries(): FoodLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseMfpCsv(text: string): FoodLogEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxDate = headers.findIndex((h) => h === 'date');
  const idxMeal = headers.findIndex((h) => h === 'meal');
  const idxFood = headers.findIndex((h) => ['food', 'name', 'item'].includes(h));
  const idxCal = headers.findIndex((h) => h.includes('calorie') || h.includes('energy'));
  const idxProtein = headers.findIndex((h) => h.includes('protein'));
  const idxCarbs = headers.findIndex((h) => h.includes('carb'));
  const idxFat = headers.findIndex((h) => h === 'fat' || h.includes('total fat'));

  const parsed: FoodLogEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const date = (cols[idxDate] ?? '').slice(0, 10);
    const food = cols[idxFood] ?? '';
    const rawCal = Number((cols[idxCal] ?? '0').replace(/[^0-9.-]/g, ''));
    if (!date || !food || Number.isNaN(rawCal)) continue;

    parsed.push({
      id: `mfp-${date}-${cols[idxMeal] ?? 'meal'}-${food}-${rawCal}`.toLowerCase(),
      date,
      meal: cols[idxMeal] || 'Meal',
      food,
      calories: Math.round(rawCal),
      proteinG: idxProtein >= 0 ? Number(cols[idxProtein]) || undefined : undefined,
      carbsG: idxCarbs >= 0 ? Number(cols[idxCarbs]) || undefined : undefined,
      fatG: idxFat >= 0 ? Number(cols[idxFat]) || undefined : undefined,
      source: 'myfitnesspal_csv',
    });
  }
  return parsed;
}

type Summary = {producer:string; kcal:number|null; protein:number|null; carbs:number|null; fat:number|null};
export function FoodNutritionDiary({db,userId}:{db?:SupabaseClient;userId?:string}) {
  const [summaries,setSummaries] = useState<Summary[]>([]);
  const [syncError,setSyncError] = useState(false);
  const [entries, setEntries] = useState<FoodLogEntry[]>(loadEntries);
  const [status, setStatus] = useState<string>('');
  const [date, setDate] = useState(() => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10); });
  useEffect(()=>{
    setSummaries([]);
    if (!db || !userId) return;
    let active=true;
    const refresh=async()=>{
      if(document.hidden) return;
      const {data,error}=await db.rpc('healthkit_food',{day_key:date});
      if(active) {
        setSyncError(!!error);
        setSummaries(data ?? []);
      }
    };
    void refresh();
    const timer=window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{active=false;window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[date,db,userId]);

  const [meal, setMeal] = useState('Lunch');
  const [food, setFood] = useState('');
  const [calories, setCalories] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage quota errors
    }
  }, [entries]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const imported = parseMfpCsv(text);
    if (!imported.length) {
      setStatus('No recognizable MyFitnessPal food rows found in CSV.');
      return;
    }

    setEntries((prev) => {
      const seen = new Set(prev.map((x) => x.id));
      const fresh = imported.filter((x) => !seen.has(x.id));
      setStatus(`Imported ${fresh.length} new rows (${imported.length - fresh.length} duplicates skipped).`);
      return [...fresh, ...prev];
    });
    e.target.value = '';
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cal = Number(calories);
    if (!food.trim() || Number.isNaN(cal)) return;
    setEntries((prev) => [
      {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date,
        meal,
        food: food.trim(),
        calories: Math.round(cal),
        source: 'manual',
      },
      ...prev,
    ]);
    setFood('');
    setCalories('');
  }

  const totalsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of entries) {
      map.set(row.date, (map.get(row.date) ?? 0) + row.calories);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
  }, [entries]);

  return (
    <section
      aria-label="Food Diary and MyFitnessPal Import"
      style={{
        backgroundColor: 'var(--health-surface, #FDDCBF)',
        border: '1px solid rgba(92, 29, 51, 0.22)',
        borderLeft: '4px solid #701939',
        borderRadius: '14px',
        padding: '20px',
        marginTop: '16px',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#701939' }}>
            Food &amp; Nutrition · #70
          </div>
          <h3 style={{ fontFamily: 'Georgia, serif', fontSize: '21px', margin: '2px 0 0' }}>
            Food Diary &amp; MyFitnessPal CSV Import
          </h3>
        </div>
        <label
          style={{
            backgroundColor: 'var(--health-inset, #FFF3E6)',
            border: '1px solid rgba(92, 29, 51, 0.28)',
            borderRadius: '8px',
            padding: '7px 12px',
            fontSize: '12px',
            fontWeight: 600,
            color: '#701939',
            cursor: 'pointer',
          }}
        >
          Import MFP CSV
          <input type="file" accept=".csv,text/csv" onChange={handleFile} style={{ display: 'none' }} />
        </label>
      </div>

      {status && (
        <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#701939', fontWeight: 600 }}>{status}</p>
      )}

      {userId && <div style={{marginBottom:16,color:'#542036'}}>
        <strong>Apple Health · {date}</strong>
        {syncError ? <p>Could not load Apple Health nutrition.</p> : summaries.length===0 ?
          <p>No synced nutrition for this date.</p> : summaries.map((row,i)=>
          <p key={i}>{row.producer} · {row.kcal?.toFixed(0) ?? '—'} kcal · Protein {row.protein?.toFixed(1) ?? '—'} g · Carbs {row.carbs?.toFixed(1) ?? '—'} g · Fat {row.fat?.toFixed(1) ?? '—'} g</p>)}
        <small>Shown separately from diary entries to avoid counting the same meals twice.</small>
      </div>}
      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '8px',
          marginBottom: '14px',
        }}
      >
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }} />
        <select value={meal} onChange={(e) => setMeal(e.target.value)} style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}>
          <option>Breakfast</option>
          <option>Lunch</option>
          <option>Dinner</option>
          <option>Snacks</option>
        </select>
        <input type="text" placeholder="Food / meal" value={food} onChange={(e) => setFood(e.target.value)} required style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }} />
        <input type="number" placeholder="Calories (kcal)" value={calories} onChange={(e) => setCalories(e.target.value)} required style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }} />
        <button type="submit" style={{ backgroundColor: '#701939', color: '#FFF3E6', border: 'none', borderRadius: '8px', padding: '8px 12px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
          + Add Food
        </button>
      </form>

      {totalsByDay.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
          {totalsByDay.map(([d, kcal]) => (
            <span key={d} style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.14)', borderRadius: '999px', padding: '4px 10px', fontSize: '12px' }}>
              <strong>{d}</strong>: {kcal.toLocaleString()} kcal
            </span>
          ))}
        </div>
      )}

      <div style={{ maxHeight: '220px', overflowY: 'auto', fontSize: '13px' }}>
        {entries.slice(0, 25).map((row) => (
          <div
            key={row.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 8px',
              borderBottom: '1px solid rgba(92, 29, 51, 0.1)',
            }}
          >
            <div>
              <span style={{ fontFamily: 'monospace', marginRight: '8px' }}>{row.date}</span>
              <span style={{ color: '#701939', marginRight: '8px' }}>{row.meal}</span>
              <strong>{row.food}</strong>
            </div>
            <div style={{ color: '#5D4E17' }}>
              {row.calories} kcal · {row.source === 'myfitnesspal_csv' ? 'MFP CSV' : 'Manual'}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default FoodNutritionDiary;
