import type { SupabaseClient } from '@supabase/supabase-js';
import './foodSummary.css';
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

function grams(value?: string) {
  if (!value?.trim()) return undefined;
  const n = Number(value.trim().replace(/g$/i, ''));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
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
  const idxFat = headers.findIndex((h) => h === 'fat' || h.startsWith('fat (') || h.includes('total fat'));

  const parsed: FoodLogEntry[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const date = (cols[idxDate] ?? '').slice(0, 10);
    const food = cols[idxFood] ?? '';
    const energy = cols[idxCal]?.replace(/[^0-9.-]/g, '');
    if (!energy) continue;
    const rawCal = Number(energy);
    if (!date || !food || Number.isNaN(rawCal)) continue;

    parsed.push({
      id: `mfp-${date}-${cols[idxMeal] ?? 'meal'}-${food}-${rawCal}`.toLowerCase(),
      date,
      meal: cols[idxMeal] || 'Meal',
      food,
      calories: Math.round(rawCal),
      proteinG: grams(cols[idxProtein]),
      carbsG: grams(cols[idxCarbs]),
      fatG: grams(cols[idxFat]),
      source: 'myfitnesspal_csv',
    });
  }
  return parsed;
}

type Summary = {producer:string; kcal:number|null; protein:number|null; carbs:number|null; fat:number|null};
const calorieFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const gramFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

const macros = { proteinG: 'Protein', carbsG: 'Carbs', fatG: 'Fat' };
const macroKeys = Object.keys(macros) as (keyof typeof macros)[];

type Nutrition = {
  calories: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
};

function DailyTotals({ rows }: { rows: Nutrition[] }) {
  if (!rows.length) return <p>No diary entries for this day.</p>;
  const energy = rows.every(row => row.calories != null)
    ? rows.reduce((sum, row) => sum + (row.calories ?? 0), 0)
    : null;
  return <dl className="food-totals">
    <div><dt>Calories</dt><dd>{energy == null ? '—' : <>{calorieFormat.format(energy)} <small>Cal</small></>}</dd></div>
    {macroKeys.map(key => {
      const values = rows.map(row => row[key]).filter((n): n is number => n != null && Number.isFinite(n));
      const total = values.reduce((sum, n) => sum + n, 0);
      return <div key={key}>
        <dt>{macros[key]}</dt>
        <dd>{values.length ? <>{gramFormat.format(total)} <small>g</small></> : '—'}</dd>
        {values.length < rows.length && <dd className="food-coverage">{values.length ? `Logged for ${values.length} of ${rows.length} entries` : 'Not logged'}</dd>}
      </div>;
    })}
  </dl>;
}

const nutrientGroups = [
  { title: 'Carbohydrates', items: [['fiber', 'Fiber', 'g'], ['sugar', 'Total sugars', 'g']] },
  { title: 'Fats & cholesterol', items: [
    ['fat_saturated', 'Saturated fat', 'g'], ['fat_monounsaturated', 'Monounsaturated fat', 'g'],
    ['fat_polyunsaturated', 'Polyunsaturated fat', 'g'], ['cholesterol', 'Cholesterol', 'mg'],
  ] },
  { title: 'Vitamins & minerals', items: [
    ['sodium', 'Sodium', 'mg'], ['potassium', 'Potassium', 'mg'], ['calcium', 'Calcium', 'mg'],
    ['iron', 'Iron', 'mg'], ['vitamin_c', 'Vitamin C', 'mg'],
  ] },
] as const;
const nutrientUnits = new Map<string, string>(nutrientGroups.flatMap(group =>
  group.items.map(([key, , unit]) => ['dietary_' + key, unit] as const)
));
type NutrientRow = {
  source_id: string; label: string; amount: number | null; unit: string;
  health_sources: {display_name: string} | null;
};

async function readNutrients(db: SupabaseClient, userId: string, date: string) {
  const sources = new Map<string, {name: string; totals: Map<string, number>}>();
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const {data, error} = await db.from('health_events')
      .select('source_id,label,amount,unit,health_sources(display_name)')
      .eq('user_id', userId).eq('local_day', date).like('record_key', 'hk:%')
      .in('label', [...nutrientUnits.keys()]).order('id')
      .range(offset, offset + size - 1).returns<NutrientRow[]>();
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.amount == null || !Number.isFinite(row.amount) || nutrientUnits.get(row.label) !== row.unit) continue;
      const source = sources.get(row.source_id) ?? {
        name: row.health_sources?.display_name || 'Apple Health', totals: new Map<string, number>(),
      };
      source.totals.set(row.label, (source.totals.get(row.label) ?? 0) + row.amount);
      sources.set(row.source_id, source);
    }
    if (!data || data.length < size) return sources;
  }
}

function NutrientBreakdown({sources}: {sources: Awaited<ReturnType<typeof readNutrients>>}) {
  return <details className="food-nutrients" open>
    <summary>Nutrient breakdown</summary>
    {!sources.size && <p>No synced nutrient details for this day.</p>}
    {[...sources].map(([id, source]) => <div key={id}>
      <p>{source.name} · Daily totals</p>
      <div className="food-nutrient-grid">
        {nutrientGroups.map(group => <div key={group.title}>
          <strong>{group.title}</strong>
          <dl>{group.items.map(([key, name, unit]) => {
            const value = source.totals.get('dietary_' + key);
            return <div key={key}><dt>{name}</dt>
              <dd>{value == null ? '—' : (value > 0 && value < 0.05 ? '<0.1' : gramFormat.format(value)) + ' ' + unit}</dd>
            </div>;
          })}</dl>
        </div>)}
      </div>
    </div>)}
    {sources.size > 0 && <small>— means no reading. Each source is shown separately.</small>}
  </details>;
}

const fromMfp = (row: Summary) => /^my\s*fitness\s*pal$/i.test(row.producer.trim());

function weekEnding(date: string) {
  return Array.from({length: 7}, (_, i) => {
    const day = new Date(date + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + i - 6);
    return day.toISOString().slice(0, 10);
  });
}

const trendMetrics = { calories: 'Calories', ...macros };
type TrendMetric = keyof typeof trendMetrics;

function TrendChart({days, rows, metric, title}: {
  days: string[]; rows: (Nutrition & {date: string})[]; metric: TrendMetric; title: string;
}) {
  const totals = days.map(day => {
    const values = rows.filter(row => row.date === day).map(row => row[metric]);
    if (!values.length || values.some(v => v == null)) return null;
    return values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  });
  const known = totals.filter((v): v is number => v !== null);
  const peak = Math.max(1, ...known);
  const format = metric === 'calories' ? calorieFormat : gramFormat;
  const unit = metric === 'calories' ? 'Cal' : 'g';
  return <div style={{marginBlock: 16}}>
    <strong>{title}</strong>
    {!known.length ? <p>No complete daily totals for this metric.</p> : <>
      <p>Average {format.format(known.reduce((a,b) => a+b, 0) / known.length)} {unit} · {known.length} of 7 days</p>
      {days.map((day,i) => {
        const value = totals[i];
        return <div key={day} style={{display:'grid',gridTemplateColumns:'46px 1fr 88px',gap:8,alignItems:'center',fontSize:13,paddingBlock:4,fontVariantNumeric:'tabular-nums'}}>
          <time dateTime={day}>{day.slice(5).replace('-', '/')}</time>
          <div aria-hidden="true" style={{background:'rgba(164,115,104,.2)',borderRadius:6}}>
            <div style={{width:((value ?? 0)/peak*100)+'%',height:9,borderRadius:6,background:'var(--progress-fill)'}} />
          </div>
          <span style={{textAlign:'right'}}>{value == null ? '—' : format.format(value)+' '+unit}</span>
        </div>;
      })}
    </>}
  </div>;
}

function WeeklyTrends({date, entries, db, userId}: {
  date:string; entries:FoodLogEntry[]; db?:SupabaseClient; userId?:string;
}) {
  const days = useMemo(() => weekEnding(date), [date]);
  const [metric,setMetric] = useState<TrendMetric>('calories');
  const [meal,setMeal] = useState('');
  const [cloud,setCloud] = useState<(Nutrition & {date:string})[] | null>();
  const local = entries.filter(row => days.includes(row.date));
  const meals = [...new Set(local.map(row => row.meal))].sort();
  useEffect(() => {
    if (!db || !userId) return;
    let active = true;
    async function load(client: SupabaseClient) {
      try {
        const rows = await Promise.all(days.map(async day => {
          const {data,error} = await client.rpc('healthkit_food',{day_key:day});
          if (error) throw error;
          const matches = ((data ?? []) as Summary[]).filter(fromMfp);
          if (matches.length !== 1) return [];
          const {kcal,protein,carbs,fat} = matches[0];
          return [{date:day, calories:kcal, proteinG:protein, carbsG:carbs, fatG:fat}];
        }));
        if (active) setCloud(rows.flat());
      } catch {
        if (active) setCloud(null);
      }
    }
    void load(db);
    return () => { active = false; };
  }, [days, db, userId]);
  return <>
    <p>{days[0]} – {date}</p>
    <label>Metric <select value={metric} onChange={e => setMetric(e.target.value as TrendMetric)}>
      {Object.entries(trendMetrics).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    {db && userId && (cloud === undefined ? <p>Loading MyFitnessPal…</p> : cloud === null ?
      <p>Could not load synced trends. Close and reopen to retry.</p> :
      <TrendChart title="MyFitnessPal via Apple Health" days={days} rows={cloud} metric={metric} />)}
    <label>Diary meal <select value={meal} onChange={e => setMeal(e.target.value)}>
      <option value="">All meals</option>{meals.map(name => <option key={name}>{name}</option>)}
    </select></label>
    <TrendChart title="Diary · Manual & CSV" days={days} rows={local.filter(row => !meal || row.meal === meal)} metric={metric} />
    <small>Each chart uses its own scale. Averages exclude missing or incomplete days and days with multiple MyFitnessPal sources in the synced chart. Reopen to refresh synced totals.</small>
  </>;
}

export function FoodNutritionDiary({db,userId,date}:{db?:SupabaseClient;userId?:string;date:string}) {
  const [nutrients, setNutrients] = useState<{
    userId: string; date: string; sources: Awaited<ReturnType<typeof readNutrients>> | null;
  }>();
  const [snapshot, setSnapshot] = useState<{
    date: string; userId: string; rows: Summary[]; failed: boolean;
  }>();
  const current = snapshot && snapshot.date === date && snapshot.userId === userId ? snapshot : undefined;
  const synced = current?.rows ?? [];
  const [showTrends, setShowTrends] = useState(false);
  const mfp = synced.filter(fromMfp);
  const otherSources = synced.filter(row => !fromMfp(row));
  const [entries, setEntries] = useState<FoodLogEntry[]>(loadEntries);
  const [status, setStatus] = useState<string>('');
  const dayEntries = useMemo(() => entries.filter(row => row.date === date), [entries, date]);

  useEffect(() => {
    if (!db || !userId || !date) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending) return;
      pending = true;
      const details = readNutrients(db, userId, date).catch(() => null);
      try {
        const { data, error } = await db.rpc('healthkit_food', { day_key: date });
        if (error) throw error;
        if (active) setSnapshot({ date, userId, rows: data ?? [], failed: false });
      } catch {
        if (active) setSnapshot(previous => ({
          date, userId, failed: true,
          rows: previous?.date === date && previous.userId === userId ? previous.rows : [],
        }));
      } finally {
        const sources = await details;
        if (active) setNutrients({ date, userId, sources });
        pending = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [date, db, userId]);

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
      const fresh = imported.filter(x => {
        if (seen.has(x.id)) return false;
        seen.add(x.id);
        return true;
      });
      setStatus(`Imported ${fresh.length} new rows (${imported.length - fresh.length} duplicates skipped).`);
      return [...fresh, ...prev];
    });
    e.target.value = '';
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const cal = Number(calories);
    if (!date || !food.trim() || !Number.isFinite(cal) || cal < 0) return;
    setEntries((prev) => [
      {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date,
        meal,
        food: food.trim(),
        calories: Math.round(cal),
        proteinG: grams(String(fields.get('proteinG') ?? '')),
        carbsG: grams(String(fields.get('carbsG') ?? '')),
        fatG: grams(String(fields.get('fatG') ?? '')),
        source: 'manual',
      },
      ...prev,
    ]);
    for (const key of macroKeys) {
      const input = form.elements.namedItem(key);
      if (input instanceof HTMLInputElement) input.value = '';
    }
    setFood('');
    setCalories('');
  }

  return (
    <section
      className="food-diary"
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
            Daily nutrition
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

      {userId && db && date && <section aria-label="MyFitnessPal daily totals" aria-live="polite">
        <strong>MyFitnessPal via Apple Health · <time dateTime={date}>{date}</time></strong>
        {!current ? <p>Checking for synced nutrition…</p> : current.failed ?
          <p>Could not refresh nutrition. {synced.length > 0 && 'Showing the previous readings. '}Retrying automatically.</p> :
          !mfp.length && <p>No MyFitnessPal readings for this day.</p>}
        {mfp.map((row, i) => (
          <React.Fragment key={i}>
            {mfp.length > 1 && <p>MyFitnessPal source {i + 1}</p>}
            <DailyTotals rows={[{ calories: row.kcal, proteinG: row.protein, carbsG: row.carbs, fatG: row.fat }]} />
          </React.Fragment>
        ))}
        {otherSources.map((row, i) => (
          <p key={i}>{row.producer} · {row.kcal == null ? '—' : calorieFormat.format(row.kcal)} Cal · Protein {row.protein == null ? '—' : gramFormat.format(row.protein)} g · Carbs {row.carbs == null ? '—' : gramFormat.format(row.carbs)} g · Fat {row.fat == null ? '—' : gramFormat.format(row.fat)} g</p>
        ))}
        {nutrients?.date !== date || nutrients.userId !== userId ? <p>Loading nutrient details…</p>
          : nutrients.sources ? <NutrientBreakdown sources={nutrients.sources} />
          : <p>Could not load nutrient details. Retrying automatically.</p>}
        <p style={{ marginBottom: 16 }}><small>Checks for uploads every minute while this page is visible. Synced totals stay separate from manual and CSV entries to avoid counting meals twice.</small></p>
      </section>}
      <div aria-live="polite">
        <strong>Diary · Manual &amp; CSV · <time dateTime={date}>{date}</time></strong>
        <DailyTotals rows={dayEntries} />
      </div>
      {date && <details className="food-nutrients" onToggle={e => setShowTrends(e.currentTarget.open)}>
        <summary>Meal &amp; nutrition trends · 7 days</summary>
        {showTrends && <WeeklyTrends key={date} date={date} entries={entries} db={db} userId={userId} />}
      </details>}
      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '8px',
          marginBottom: '14px',
        }}
      >
        <select value={meal} onChange={(e) => setMeal(e.target.value)} style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}>
          <option>Breakfast</option>
          <option>Lunch</option>
          <option>Dinner</option>
          <option>Snacks</option>
        </select>
        <input type="text" placeholder="Food / meal" value={food} onChange={(e) => setFood(e.target.value)} required style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }} />
        <input type="number" min="0" aria-label="Calories (Cal)" placeholder="Calories (Cal)" value={calories} onChange={(e) => setCalories(e.target.value)} required style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }} />
        {macroKeys.map(key => <label key={key} className="food-macro">
          {macros[key]} (g)
          <input name={key} type="number" min="0" step="any" placeholder="Optional" />
        </label>)}
        <button disabled={!date} type="submit" style={{ backgroundColor: '#701939', color: '#FFF3E6', border: 'none', borderRadius: '8px', padding: '8px 12px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
          + Add Food
        </button>
      </form>

      <div style={{ maxHeight: '220px', overflowY: 'auto', fontSize: '13px' }}>
        {dayEntries.map((row) => (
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
              {calorieFormat.format(row.calories)} Cal · {row.source === 'myfitnesspal_csv' ? 'MFP CSV' : 'Manual'}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default FoodNutritionDiary;
