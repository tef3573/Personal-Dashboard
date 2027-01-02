import { completed, toggleDay, withHealthHabits, type HabitSettings } from './health/habitCredit';
import { useHabitCredit } from './health/useHabitCredit';
import { movementTactic, weeklyCount, type WorkoutRule } from './health/workoutCredit';
import { useWorkoutCredit } from './health/useWorkoutCredit';
import { PhysicalWellnessDashboard } from './health/PhysicalWellnessDashboard';
import FitnessRoutine from './health/FitnessRoutine';
import { FinancialHeadquartersPage } from './finance/FinancialHeadquartersPage';
import { WorkoutTracker } from './health/WorkoutTracker';
import { SleepRecoveryTracker } from './health/SleepRecoveryTracker';
import { MedicalAppointmentTracker } from './health/MedicalAppointmentTracker';
import { PcosSymptomBook } from './health/PcosSymptomBook';
import { NonScaleVictoriesCard } from './components/health/NonScaleVictoriesCard';
import { FoodNutritionDiary } from './health/FoodNutritionDiary';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import {
  LayoutDashboard,
  Target,
  CircleCheck,
  BookOpen,
  Compass,
  CalendarDays,
  Settings,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  ArrowUpRight,
  Search,
  Menu,
  Download,
  Upload,
  Check,
  Sun,
  Moon,
  Trash2,
  LogOut,
  RefreshCw, HeartPulse, Dumbbell, Wallet } from 'lucide-react';
import { WineGlassHydration } from "./components/WineGlassHydration";
import { supabase } from './supabase/supabase';
import './styles.css';
import './porcelain.css';

type Task = { id: string; text: string; date: string; done: boolean; priority: boolean; time: string };
type Habit = { skippedHealthDays?: string[]; id: string; text: string; area: string; days: string[] };
type Tactic = { id: string; text: string; target: number; logs: Record<string, number> };
type Goal = { id: string; area: string; title: string; cycle: number; tactics: Tactic[] };
type Quest = { id: string; text: string; category: string; done: boolean };
type SoloDate = { id: string; month: string; title: string; energy: 'Low' | 'Medium' | 'High'; done: boolean };
type Journal = { mood: string; capacity: string; note: string };
type NotionItem = {
  id: string;
  source: string;
  text: string;
  date: string;
  done: boolean;
  priority: string;
  status: string;
  url: string;
};
type Data = {
  tasks: Task[];
  habits: Habit[];
  healthHabits?: HabitSettings;
  goals: Goal[];
  quests: Quest[];
  soloDates: SoloDate[];
  journal: Record<string, Journal>;
  reviews: Record<string, string>;
  name: string;
  theme: string;
  cycleStart: string;
  workoutRules?: Record<number, WorkoutRule>;
}

const KEY = 'master-vision-os-v1';
const uid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromKey = (s: string) => new Date(s + 'T12:00:00');
const shift = (s: string, n: number) => {
  const d = fromKey(s);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
const fmt = (s: string, opts: Intl.DateTimeFormatOptions) => fromKey(s).toLocaleDateString('en-US', opts);
const today = () => dayKey(new Date());
const weekStart = (s: string) => shift(s, -((fromKey(s).getDay() + 6) % 7));

function formatTime(t: string): string {
  if (!t) return '';
  const [hStr, mStr] = t.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h) || mStr === undefined) return t;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${mStr.padStart(2, '0')} ${period}`;
}

function shortPriority(priority?: string): string {
  const p = (priority || '').toLowerCase();
  if (p.includes('high')) return 'HIGH';
  if (p.includes('medium') || p.includes('med')) return 'MED';
  if (p.includes('low')) return 'LOW';
  return '';
}

// Mood-board palette: Wine / Raspberry / Blush + Juniper / Grass / Citron / Pistachio / Deep Green
function pillColors(priority: string | undefined, isDark: boolean): { bg: string; fg: string; border: string } {
  const p = (priority || '').toLowerCase();
  if (p.includes('high')) {
    return isDark
      ? { bg: 'rgba(134, 60, 87, 0.55)', fg: '#f8d7e0', border: 'rgba(220, 150, 175, 0.35)' }
      : { bg: '#f6d8df', fg: '#701939', border: '#e3b4c0' };
  }
  if (p.includes('medium') || p.includes('med')) {
    return isDark
      ? { bg: 'rgba(132, 117, 48, 0.48)', fg: '#eef0c8', border: 'rgba(196, 192, 110, 0.35)' }
      : { bg: '#e5e8c5', fg: '#4c4b14', border: '#cdd29b' };
  }
  if (p.includes('low')) {
    return isDark
      ? { bg: 'rgba(98, 100, 32, 0.42)', fg: '#e2e6b8', border: 'rgba(175, 185, 110, 0.32)' }
      : { bg: '#d8dec0', fg: '#3b4218', border: '#bcc699' };
  }
  return isDark
    ? { bg: 'rgba(119, 116, 63, 0.38)', fg: '#f3f1dc', border: 'rgba(180, 176, 120, 0.28)' }
    : { bg: '#ececdf', fg: '#4a4620', border: '#d8d5be' };
}

const areas = [
  'Physical Health',
  'Mental Health',
  'Emotional Health & Wellness',
  'Academic Development',
  'Career & Professional Development',
  'Social Life & Legacy',
];

const seedQuests = [
  ['Create a silent short film on iPhone', 'Creative'],
  ['Solve a physical puzzle', 'Play'],
  ['Learn about five ethnic cultures in America', 'Culture'],
  ['Start my own recipe diary / cookbook', 'Lifestyle'],
  ['Learn to make a mocktail or cocktail', 'Lifestyle'],
  ['Go on a solo weekend trip', 'Adventure'],
  ['Get a personal color analysis', 'Style'],
  ['Explore glamour magick', 'Self-discovery'],
  ['Publish my research', 'Intellectual'],
  ['Submit an undergraduate journal article', 'Intellectual'],
  ['Watch 27 movies from at least five genres', 'Culture'],
  ['Create and market a video game', 'Creative'],
  ['Complete a 30-day self-love challenge', 'Self-discovery'],
  ['Buy a Switch and games', 'Play'],
  ['Take a burlesque class', 'Adventure'],
];

const seedSoloDates: [string, string, 'Low' | 'Medium' | 'High'][] = [
  ['2027-01', 'Solo at-home movie day', 'Low'],
  ['2027-02', 'Self-love photo diary session', 'Low'],
  ['2027-03', 'Brunch at a spot I want to try', 'Medium'],
  ['2027-04', 'Wine + paint night', 'Medium'],
  ['2027-05', 'Visit the zoo or botanical garden', 'Medium'],
  ['2027-06', 'Comedy show', 'Medium'],
  ['2027-07', 'Concert or summer festival', 'High'],
  ['2027-08', 'Dance class', 'High'],
  ['2027-09', 'Private spa day', 'High'],
  ['2027-10', 'Arcade afternoon', 'Medium'],
  ['2027-11', 'Solo at-home cozy night', 'Low'],
  ['2027-12', 'Day trip to a new city', 'High'],
];

const defaultSoloDates = (): SoloDate[] =>
  seedSoloDates.map(([month, title, energy]) => ({
    id: uid(),
    month,
    title,
    energy,
    done: false,
  }));

const seed = (): Data => ({
  name: 'Tanesha',
  theme: 'light',
  cycleStart: '2027-01-04',
  tasks: [],
  habits: [
    ['Hydration (3× 24oz target / 1 glass floor)', 'Physical Health'],
    ['Movement (walk, stretch, or workout)', 'Physical Health'],
    ['2-min emotional check-in / boundary held', 'Emotional Health & Wellness'],
    ['Academic check-in (open Canvas / deadlines)', 'Academic Development'],
    ['Prioritize sleep & protein/veggies', 'Physical Health'],
  ].map(([text, area]) => ({ id: uid(), text, area, days: [] })),
  goals: [
    {
      id: uid(),
      area: 'Academic Development',
      title: 'Protect 3.0 cumulative GPA floor',
      cycle: 1,
      tactics: [
        { id: uid(), text: 'Weekly academic deadline & grade review', target: 1, logs: {} },
        { id: uid(), text: 'Focused study sessions (accommodations early)', target: 5, logs: {} },
      ],
    },
    {
      id: uid(),
      area: 'Physical Health',
      title: 'Build sustainable PCOS & energy foundations',
      cycle: 1,
      tactics: [
        { id: uid(), text: movementTactic, target: 3, logs: {} },
        { id: uid(), text: 'Hit daily hydration goal (3× 24oz bottles)', target: 5, logs: {} },
      ],
    },
    {
      id: uid(),
      area: 'Emotional Health & Wellness',
      title: 'Self-devotion, boundaries & nervous system care',
      cycle: 1,
      tactics: [
        { id: uid(), text: 'Daily check-in / journaling (2-sentence floor)', target: 5, logs: {} },
        { id: uid(), text: 'Therapy / shadow work or regulation practice', target: 1, logs: {} },
      ],
    },
    {
      id: uid(),
      area: 'Career & Professional Development',
      title: 'Pace Wells Fargo prep & NCNW / DST leadership',
      cycle: 1,
      tactics: [
        { id: uid(), text: 'Planned career, internship, or NCNW action', target: 2, logs: {} },
        { id: uid(), text: 'Budget & financial check-in (monthly / biweekly)', target: 1, logs: {} },
      ],
    },
  ],
  quests: seedQuests.map(([text, category]) => ({ id: uid(), text, category, done: false })),
  soloDates: defaultSoloDates(),
  journal: {},
  reviews: {},
});

function validData(value: unknown): value is Data {
  if (!value || typeof value !== 'object') return false;
  const d = value as Data;
  return (
    typeof d.name === 'string' &&
    ['light', 'dark'].includes(d.theme) &&
    typeof d.cycleStart === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(d.cycleStart) &&
    Number.isFinite(fromKey(d.cycleStart).getTime()) &&
    Array.isArray(d.tasks) &&
    d.tasks.every(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.text === 'string' &&
        typeof t.date === 'string' &&
        typeof t.time === 'string' &&
        typeof t.done === 'boolean' &&
        typeof t.priority === 'boolean'
    ) &&
    Array.isArray(d.habits) &&
    d.habits.every(
      (h) =>
        h &&
        typeof h.id === 'string' &&
        typeof h.text === 'string' &&
        typeof h.area === 'string' &&
        Array.isArray(h.days) &&
        h.days.every((v) => typeof v === 'string') &&
        (h.skippedHealthDays === undefined || (Array.isArray(h.skippedHealthDays) &&
          h.skippedHealthDays.every((v) => typeof v === 'string')))
    ) &&
    Array.isArray(d.goals) &&
    d.goals.every(
      (g) =>
        g &&
        typeof g.id === 'string' &&
        typeof g.title === 'string' &&
        typeof g.area === 'string' &&
        Number.isInteger(g.cycle) &&
        g.cycle >= 1 &&
        g.cycle <= 4 &&
        Array.isArray(g.tactics) &&
        g.tactics.every(
          (t) =>
            t &&
            typeof t.id === 'string' &&
            typeof t.text === 'string' &&
            Number.isFinite(t.target) &&
            t.target >= 1 &&
            t.logs &&
            typeof t.logs === 'object' &&
            Object.values(t.logs).every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
        )
    ) &&
    Array.isArray(d.quests) &&
    d.quests.every(
      (q) =>
        q &&
        typeof q.id === 'string' &&
        typeof q.text === 'string' &&
        typeof q.category === 'string' &&
        typeof q.done === 'boolean'
    ) &&
    !!d.journal &&
    typeof d.journal === 'object' &&
    Object.values(d.journal).every(
      (j) => j && typeof j.note === 'string' && typeof j.mood === 'string' && typeof j.capacity === 'string'
    ) &&
    !!d.reviews &&
    typeof d.reviews === 'object' &&
    Object.values(d.reviews).every((v) => typeof v === 'string')
  );
}

function normalizeData(d: Data): Data {
  return {
    ...d,
    ...withHealthHabits(d.habits, d.healthHabits),
    soloDates: Array.isArray(d.soloDates) ? d.soloDates : defaultSoloDates(),
  };
}

function load(): Data {
  try {
    const s = localStorage.getItem(KEY);
    if (s) {
      const v = JSON.parse(s);
      if (validData(v)) return normalizeData(v);
    }
  } catch {}
  return normalizeData(seed());
}

const nav = [
  { id: 'today', label: 'Command Center', icon: LayoutDashboard },
  { id: 'goals', label: '12 Week Year', icon: Target },
  { id: 'habits', label: 'Habits & Wellness', icon: CircleCheck },
  { id: 'health', label: 'Health Center', icon: HeartPulse },
  { id: 'fitness', label: 'Fitness Routine', icon: Dumbbell },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'journal', label: 'Inner World', icon: BookOpen },
  { id: 'quests', label: 'Side Quest Club', icon: Compass },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const themes = [
  'Restoration & Foundation',
  'Consistency & Cultivation',
  'Expansion & Ascension',
  'Consolidation & Embodiment',
];

const notionSources: { id: 'master-tasks' | 'uni-tasks' | 'exams'; label: string }[] = [
  { id: 'master-tasks', label: 'Master Task' },
  { id: 'uni-tasks', label: 'Uni Tasks' },
  { id: 'exams', label: 'Exams' },
];

const emptyJournal: Journal = { mood: '', capacity: '', note: '' };

function App() {
  const [prefillWorkout, setPrefillWorkout] = useState<{ exercise: string; sets: number; reps: number; weight: number; unit: 'lb' | 'kg' } | null>(null);
  const [data, setData] = useState<Data>(load);
  const [page, setPage] = useState<string>('today');
  const [healthSubpage, setHealthSubpage] = useState<'center' | 'food'>('center');
  const [date, setDate] = useState(today);
  const [cycle, setCycle] = useState(1);
  const [week, setWeek] = useState(1);
  const [mobile, setMobile] = useState(false);
  const [notice, setNotice] = useState('');
  const [saveOk, setSaveOk] = useState(true);
  const [taskText, setTaskText] = useState('');
  const [taskTime, setTaskTime] = useState('');
  const [priority, setPriority] = useState(false);
  const [habitText, setHabitText] = useState('');
  const [habitArea, setHabitArea] = useState(areas[0]);
  const [goalText, setGoalText] = useState('');
  const [goalArea, setGoalArea] = useState(areas[0]);
  const [tacticDraft, setTacticDraft] = useState<Record<string, string>>({});
  const [tacticTargets, setTacticTargets] = useState<Record<string, string>>({});
  const [questText, setQuestText] = useState('');
  const [questCategory, setQuestCategory] = useState('Adventure');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editTask, setEditTask] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editPriority, setEditPriority] = useState(false);

  // Read/write Notion sync state + client-side filters
  const [notionSource, setNotionSource] = useState<'master-tasks' | 'uni-tasks' | 'exams'>('master-tasks');
  const [notionItems, setNotionItems] = useState<NotionItem[]>([]);
  const [notionLoading, setNotionLoading] = useState(false);
  const [notionError, setNotionError] = useState('');
  const [notionText, setNotionText] = useState('');
  const [notionDate, setNotionDate] = useState('');
  const [notionSaving, setNotionSaving] = useState(false);
  const [notionYearFilter, setNotionYearFilter] = useState<'2027+' | '2027' | 'nodate' | 'all'>('2027+');
  const [notionPriorityFilter, setNotionPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [notionQuery, setNotionQuery] = useState('');

  // Supabase Auth & Cloud Sync state
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [cloudReady, setCloudReady] = useState(!supabase);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const skipNextSync = useRef(true);

  const isDark = data.theme === 'dark';

  const fetchNotion = async (source: 'master-tasks' | 'uni-tasks' | 'exams' = notionSource) => {
    setNotionLoading(true);
    setNotionError('');
    try {
      const res = await fetch(`/api/notion?db=${encodeURIComponent(source)}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `Notion sync failed (${res.status})`);
      }
      const openOnly = (Array.isArray(json.items) ? json.items : []).filter((item: NotionItem) => !item.done);
      setNotionItems(openOnly);
    } catch (err: any) {
      setNotionError(err?.message || 'Could not load Notion items.');
      setNotionItems([]);
    } finally {
      setNotionLoading(false);
    }
  };

  const completeNotionItem = async (item: NotionItem) => {
    const previous = notionItems;
    setNotionItems((prev) => prev.filter((x) => x.id !== item.id));
    setNotionError('');
    try {
      const res = await fetch('/api/notion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pageId: item.id, source: notionSource, done: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || json?.error || `Update failed (${res.status})`);
    } catch (err: any) {
      setNotionItems(previous);
      setNotionError(err?.message || 'Could not update Notion item.');
    }
  };

  const addNotionItem = async (e: React.FormEvent, defaultDate?: string) => {
    e.preventDefault();
    if (!notionText.trim() || notionSaving) return;
    setNotionSaving(true);
    setNotionError('');
    const targetDate = notionDate || defaultDate || undefined;
    try {
      const res = await fetch('/api/notion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: notionSource,
          text: notionText.trim(),
          date: targetDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || json?.error || `Create failed (${res.status})`);
      if (json?.item) {
        setNotionItems((prev) => [json.item, ...prev]);
      } else {
        await fetchNotion(notionSource);
      }
      setNotionText('');
      setNotionDate('');
    } catch (err: any) {
      setNotionError(err?.message || 'Could not add Notion item.');
    } finally {
      setNotionSaving(false);
    }
  };

  useEffect(() => {
    fetchNotion(notionSource);
  }, [notionSource]);

  useEffect(() => {
    if (page === 'calendar' || page === 'today') {
      fetchNotion(notionSource);
    }
  }, [page]);

  useEffect(() => {
    const onFocus = () => fetchNotion(notionSource);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [notionSource]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      setSaveOk(true);
    } catch {
      setSaveOk(false);
    }
  }, [data]);

  useEffect(() => {
    document.documentElement.dataset.theme = data.theme;
  }, [data.theme]);

  useEffect(() => {
    if (!mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobile(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobile]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    let cancelled = false;
    (async () => {
      setCloudReady(false);
      const { data: row, error } = await supabase
        .from('master_vision_state')
        .select('data')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        setSyncStatus('error');
        setCloudReady(true);
        return;
      }

      if (row?.data && validData(row.data)) {
        skipNextSync.current = true;
        setData(normalizeData(row.data));
        setSyncStatus('saved');
      } else {
        const localData = load();
        const { error: upsertErr } = await supabase
          .from('master_vision_state')
          .upsert({ user_id: session.user.id, data: localData });
        setSyncStatus(upsertErr ? 'error' : 'saved');
      }
      setCloudReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    const sb = supabase;
    if (!sb || !session?.user || !cloudReady) return;
    if (skipNextSync.current) {
      skipNextSync.current = false;
      return;
    }
    setSyncStatus('saving');
    const timer = setTimeout(async () => {
      const { error } = await sb
        .from('master_vision_state')
        .upsert({ user_id: session.user.id, data });
      setSyncStatus(error ? 'error' : 'saved');
    }, 600);
    return () => clearTimeout(timer);
  }, [data, session?.user?.id, cloudReady]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoginError('');
    setLoginLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    setLoginLoading(false);
    if (error) setLoginError(error.message);
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setCloudReady(false);
    setSyncStatus('idle');
  };

  const cycleDate = shift(data.cycleStart, (cycle - 1) * 91);
  const wk = shift(cycleDate, (week - 1) * 7);
  const activeGoals = data.goals.filter((g) => g.cycle === cycle);
  const tactics = activeGoals.flatMap((g) => g.tactics);
  const links = data.healthHabits;
  const showHabits = page === 'today' || page === 'habits';
  const habitWeek = useHabitCredit(supabase,
    showHabits && cloudReady && (links?.sleep || links?.movement) ? session?.user.id : undefined,
    date ? weekStart(date) : '', shift);
  const rule = data.workoutRules?.[cycle];
  const defaultId = activeGoals.find(g => g.area === 'Physical Health')?.tactics.find(t => t.text === movementTactic)?.id;
  const linkedId = rule?.tacticId ?? defaultId ?? '';
  const linked = tactics.find(t => t.id === linkedId);
  const excluded = new Set<string>(Array.isArray(rule?.excluded) ? rule.excluded : []);
  const healthWeek = useWorkoutCredit(supabase, cloudReady && linked ? session?.user.id : undefined, wk, shift(wk, 7));
  const credits = healthWeek?.rows.filter(w => !excluded.has(w.record_key)).length ?? 0;
  const countFor = (t: Tactic) => weeklyCount(t, wk, linkedId, credits);
  const saveWorkoutRule = (tacticId: string, omitted: Set<string>) => setData(d => ({
    ...d, workoutRules: { ...d.workoutRules, [cycle]: { tacticId, excluded: [...omitted] } },
  }));

  if (supabase && !authReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg)',
          color: 'var(--ink)',
        }}
      >
        <div className="eyebrow">Loading Master Vision OS…</div>
      </div>
    );
  }

  if (supabase && !session) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--bg)',
          padding: 20,
        }}
      >
        <form
          className="panel"
          onSubmit={handleLogin}
          style={{ width: '100%', maxWidth: 400, borderTop: '3px solid #626420' }}
        >
          <div className="eyebrow">PRIVATE WORKSPACE</div>
          <h1 style={{ fontSize: 32, marginBottom: 6 }}>Master Vision OS</h1>
          <p className="muted" style={{ marginBottom: 20 }}>
            Sign in to access your personal operating system.
          </p>
          <label className="field">
            Email
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="you@email.com"
            />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>
          {loginError && (
            <p role="alert" style={{ color: '#b24747', fontSize: 12, marginBottom: 12 }}>
              {loginError}
            </p>
          )}
          <button
            className="primary-btn"
            type="submit"
            disabled={loginLoading}
            style={{ width: '100%', marginTop: 6 }}
          >
            {loginLoading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    );
  }

  const navigate = (p: string) => {
    setPage(p);
    setMobile(false);
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredNotionItems = notionItems.filter((item) => {
    const rawDate = item.date ? item.date.slice(0, 10) : '';
    const year = rawDate ? Number(rawDate.slice(0, 4)) : NaN;

    if (notionYearFilter === '2027+') {
      if (rawDate && year < 2027) return false;
    } else if (notionYearFilter === '2027') {
      if (year !== 2027) return false;
    } else if (notionYearFilter === 'nodate') {
      if (rawDate) return false;
    }

    if (notionPriorityFilter !== 'all') {
      const p = (item.priority || '').toLowerCase();
      if (!p.includes(notionPriorityFilter)) return false;
    }

    if (notionQuery.trim()) {
      const hay = `${item.text} ${item.priority} ${item.status} ${rawDate}`.toLowerCase();
      if (!hay.includes(notionQuery.trim().toLowerCase())) return false;
    }

    return true;
  });

  const dayTasks = data.tasks
    .filter((t) => t.date === date)
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  const dayNotion = filteredNotionItems.filter((item) => item.date && item.date.slice(0, 10) === date);
  const taskDone = dayTasks.filter((t) => t.done).length;
  const automatic = (h: Habit, dt: string) => {
    const reading = habitWeek?.days.get(dt);
    if (!links || !reading || dt > today()) return false;
    if (h.id === links.movement) return reading.workout || reading.steps >= links.steps;
    return h.id === links.sleep && reading.sleepMinutes >= links.hours * 60;
  };
  const isDone = (h: Habit, dt: string) => completed(h, dt, automatic(h, dt));
  const habitDone = data.habits.filter(h => isDone(h, date)).length;
  const updateLinks = (changes: Partial<HabitSettings>) =>
    setData(d => d.healthHabits ? {...d, healthHabits: {...d.healthHabits, ...changes}} : d);
  const reading = habitWeek?.days.get(date);
  const sleepTime = Math.floor(reading?.sleepMinutes ?? 0);
  const journal = data.journal[date] || emptyJournal;
  const doneTactics = tactics.reduce((a, t) => a + Math.min(t.target, countFor(t)), 0);
  const totalTactics = tactics.reduce((a, t) => a + t.target, 0);
  const execution = totalTactics ? Math.round((doneTactics / totalTactics) * 100) : 0;

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    setData((d) => ({
      ...d,
      tasks: [...d.tasks, { id: uid(), text: taskText.trim(), date, time: taskTime, done: false, priority }],
    }));
    setTaskText('');
    setTaskTime('');
    setPriority(false);
  };

  const toggleTask = (id: string) =>
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));

  const toggleHabit = (id: string, dt = date) =>
    setData((d) => ({
      ...d,
      habits: d.habits.map((h) =>
        h.id === id ? toggleDay(h, dt, automatic(h, dt)) : h
      ),
    }));

  const changeJournal = (field: keyof Journal, value: string) =>
    setData((d) => ({
      ...d,
      journal: { ...d.journal, [date]: { ...(d.journal[date] || emptyJournal), [field]: value } },
    }));

  const remove = (kind: 'tasks' | 'habits' | 'goals' | 'quests', id: string) => {
    if (window.confirm('Remove this item?'))
      setData((d) => ({ ...d, [kind]: d[kind].filter((x) => x.id !== id) }));
  };

  const changeTactic = (gid: string, tid: string, delta: number) =>
    setData((d) => ({
      ...d,
      goals: d.goals.map((g) =>
        g.id !== gid
          ? g
          : {
              ...g,
              tactics: g.tactics.map((t) =>
                t.id !== tid ? t : { ...t, logs: { ...t.logs, [wk]: Math.max(0, (t.logs[wk] || 0) + delta) } }
              ),
            }
      ),
    }));

  const dayControls = (
    <div className="date-control">
      <button className="icon-btn" aria-label="Previous day" onClick={() => setDate(shift(date, -1))}>
        <ChevronLeft size={19} />
      </button>
      <input
        aria-label="Selected date"
        type="date"
        value={date}
        onChange={(e) => e.target.value && setDate(e.target.value)}
      />
      <button className="icon-btn" aria-label="Next day" onClick={() => setDate(shift(date, 1))}>
        <ChevronRight size={19} />
      </button>
      <button className="text-btn" onClick={() => setDate(today())}>
        Today
      </button>
    </div>
  );

  const taskRow = (t: Task) => (
    <div className="task-row" key={t.id}>
      {editTask === t.id ? (
        <form
          className="edit-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!editText.trim() || !editDate) return;
            setData((d) => ({
              ...d,
              tasks: d.tasks.map((x) =>
                x.id === t.id
                  ? { ...x, text: editText.trim(), date: editDate, time: editTime, priority: editPriority }
                  : x
              ),
            }));
            setEditTask(null);
          }}
        >
          <input
            aria-label="Edit task"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            required
          />
          <input
            aria-label="Reschedule date"
            type="date"
            value={editDate}
            onChange={(e) => setEditDate(e.target.value)}
            required
          />
          <input
            aria-label="Edit task time"
            type="time"
            value={editTime}
            onChange={(e) => setEditTime(e.target.value)}
          />
          <label className="check-label">
            <input
              type="checkbox"
              checked={editPriority}
              onChange={(e) => setEditPriority(e.target.checked)}
            />
            Priority
          </label>
          <button type="submit" className="primary-btn">
            Save
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Cancel edit"
            onClick={() => setEditTask(null)}
          >
            <X size={16} />
          </button>
        </form>
      ) : (
        <>
          <button
            aria-label={`${t.done ? 'Uncheck' : 'Complete'} ${t.text}`}
            className={`check ${t.done ? 'checked' : ''}`}
            onClick={() => toggleTask(t.id)}
          >
            {t.done && <Check size={14} />}
          </button>
          <div className="task-content">
            <span className={t.done ? 'strike' : ''}>{t.text}</span>
            {t.priority && <span className="tiny-tag">Priority</span>}
          </div>
          {t.time && <span className="muted time">{formatTime(t.time)}</span>}
          <button
            className="icon-btn small"
            aria-label={`Edit ${t.text}`}
            onClick={() => {
              setEditTask(t.id);
              setEditText(t.text);
              setEditDate(t.date);
              setEditTime(t.time);
              setEditPriority(t.priority);
            }}
          >
            <ArrowUpRight size={16} />
          </button>
          <button
            className="icon-btn small"
            aria-label={`Delete ${t.text}`}
            onClick={() => remove('tasks', t.id)}
          >
            <Trash2 size={15} />
          </button>
        </>
      )}
    </div>
  );

  const notionRow = (item: NotionItem) => {
    const colors = pillColors(item.priority, isDark);
    return (
      <div className="task-row" key={item.id}>
        <button
          className="check"
          aria-label={`Complete and archive ${item.text}`}
          title="Check off to mark Done in Notion and remove from list"
          onClick={() => completeNotionItem(item)}
        />
        <div className="task-content">
          <span>{item.text}</span>
          {item.priority && (
            <span
              className="tiny-tag"
              style={{
                background: colors.bg,
                color: colors.fg,
                border: `1px solid ${colors.border}`,
              }}
            >
              {item.priority}
            </span>
          )}
        </div>
        {item.date && <span className="muted time">{item.date.slice(0, 10)}</span>}
        {item.url && (
          <a
            className="icon-btn small"
            href={item.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${item.text} in Notion`}
          >
            <ArrowUpRight size={15} />
          </a>
        )}
      </div>
    );
  };

  const taskForm = (
    <form className="entry-form" onSubmit={addTask}>
      <input
        placeholder="Add a task…"
        aria-label="New task"
        value={taskText}
        onChange={(e) => setTaskText(e.target.value)}
        required
      />
      <input type="time" aria-label="Task time" value={taskTime} onChange={(e) => setTaskTime(e.target.value)} />
      <label className="check-label">
        <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
        Priority
      </label>
      <button className="primary-btn" type="submit">
        <Plus size={15} /> Add
      </button>
    </form>
  );

  const habitRows = (
    <div className="items">
      {data.habits.length ? (
        data.habits.map((h) => (
          <div className="task-row" key={h.id}>
            <button
              className={`check ${isDone(h, date) ? 'checked' : ''}`}
              aria-label={`${isDone(h, date) ? 'Uncheck' : 'Complete'} ${h.text}`}
              aria-pressed={isDone(h, date)}
              onClick={() => toggleHabit(h.id)}
            >
              {isDone(h, date) && <Check size={14} />}
            </button>
            <span className={isDone(h, date) ? 'strike' : ''}>{h.text}</span>
            {automatic(h, date) && isDone(h, date) && !h.days.includes(date) && <small className="muted">Apple Health</small>}
          </div>
        ))
      ) : (
        <p className="empty">Add your first habit in Habits & Wellness.</p>
      )}
    </div>
  );

  const progress = (n: number, total: number) => (
    <div className="progress">
      <span style={{ width: `${total ? Math.min(100, (n / total) * 100) : 0}%` }} />
    </div>
  );

  const header = (kicker: string, title: string, subtitle: string) => (
    <div className="page-head">
      <div>
        <div className="eyebrow">{kicker}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {dayControls}
    </div>
  );

  const dateStrip = (
    <div className="week-strip">
      {Array.from({ length: 7 }, (_, i) => shift(weekStart(date), i)).map((dt) => (
        <button key={dt} className={dt === date ? 'active' : ''} onClick={() => setDate(dt)}>
          <span>{fmt(dt, { weekday: 'short' })}</span>
          <strong>{fromKey(dt).getDate()}</strong>
          {(data.tasks.some((t) => t.date === dt) ||
            filteredNotionItems.some((item) => item.date && item.date.slice(0, 10) === dt)) && <i />}
        </button>
      ))}
    </div>
  );

  return (
    <div className="app">
      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
        <div className="brand">
          <div className="monogram"><img src="/pinterest/a647bb9d-a2fc-4493-88c7-6f56db434e03.jpg" alt="Master Vision" className="mv-brand-mark" /></div>
          <div>
            <div className="brand-title">Master Vision</div>
            <div className="brand-sub">Personal operating system</div>
          </div>
        </div>
        <div className="sidebar-rule" />
        <nav>
          {nav.map((n) => (
            <button
              key={n.id}
              className={`nav-item ${page === n.id ? 'selected' : ''}`}
              onClick={() => navigate(n.id)}
            >
              <n.icon size={18} />
              <span>{n.label}</span>
              {page === n.id && <span className="nav-mark" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="zebra" />
          <div className="side-caption">Becoming. Being. Living.</div>
          <button
            className="theme-toggle"
            onClick={() => setData((d) => ({ ...d, theme: d.theme === 'light' ? 'dark' : 'light' }))}
          >
            {data.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}{' '}
            {data.theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>
          {supabase && session && (
            <button className="theme-toggle" onClick={handleSignOut}>
              <LogOut size={16} /> Sign out
            </button>
          )}
          <div className="version">PRIVATE WORKSPACE / V0.2</div>
        </div>
      </aside>
      {mobile && <button className="overlay" aria-label="Close menu" onClick={() => setMobile(false)} />}
      <main>
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            aria-label="Open navigation"
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={22} />
          </button>
          <span className="top-label">
            MASTER VISION <span> / </span> {nav.find((n) => n.id === page)?.label.toUpperCase()}
          </span>
          <div className="top-actions">
            <span className={`save-status ${!saveOk || syncStatus === 'error' ? 'error' : ''}`}>
              <i />
              {supabase
                ? syncStatus === 'saving'
                  ? 'Syncing…'
                  : syncStatus === 'error'
                  ? 'Sync error'
                  : 'Synced to cloud'
                : saveOk
                ? 'Saved on this device'
                : 'Storage unavailable'}
            </span>
            <button className="avatar" onClick={() => navigate('settings')} aria-label="Open settings">
              {data.name.slice(0, 1).toUpperCase() || 'T'}
            </button>
          </div>
        </header>
        <div className="workspace">
          {page === 'today' && (
            <>
              {header(
                'THE DAILY EDITION',
                `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${data.name || 'Tanesha'}.`,
                fmt(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
              )}
              <div className="hero">
                <div className="hero-copy">
                  <div className="eyebrow light">2027 / THE YEAR OF SELF-DEVOTION</div>
                  <h2>
                    Becoming a woman
                    <br />I can depend on.
                  </h2>
                  <p>Discipline without deprivation. Ambition without self-neglect.</p>
                </div>
                <div className="hero-pattern" aria-hidden="true">
                  <img src="/pinterest/a647bb9d-a2fc-4493-88c7-6f56db434e03.jpg" alt="Master Vision" className="mv-banner-art" />
                </div>
              </div>
              <div className="stat-grid">
                <div className="stat" style={{ borderTopColor: '#626420' }}>
                  <span>DAILY TASKS</span>
                  <strong>
                    {taskDone}
                    <small> / {dayTasks.length}</small>
                  </strong>
                  {progress(taskDone, dayTasks.length)}
                </div>
                <div className="stat" style={{ borderTopColor: '#847530' }}>
                  <span>HABITS COMPLETE</span>
                  <strong>
                    {habitDone}
                    <small> / {data.habits.length}</small>
                  </strong>
                  {progress(habitDone, data.habits.length)}
                </div>
                <button className="stat stat-link" onClick={() => navigate('goals')}>
                  <span>
                    WEEKLY EXECUTION <ArrowUpRight size={15} />
                  </span>
                  <strong>
                    {execution}
                    <small>%</small>
                  </strong>
                  {progress(execution, 100)}
                </button>
              </div>
              {dateStrip}
              <div className="dashboard-grid">
                <div className="stack-col">
                <section className="panel" style={{ borderTopColor: '#701939' }}>
                  <div className="section-head">
                    <div>
                      <div className="eyebrow">FOCUS</div>
                      <h2>Today's priorities</h2>
                    </div>
                    <span className="count">{dayTasks.filter((t) => t.priority).length}</span>
                  </div>
                  {dayTasks.filter((t) => t.priority).length ? (
                    dayTasks.filter((t) => t.priority).slice(0, 3).map(taskRow)
                  ) : (
                    <p className="empty">Mark your most important tasks as priorities. Aim for three.</p>
                  )}
                  <div className="section-divider" />
                  <div className="section-head">
                    <h2>Agenda</h2>
                    <span className="muted">{taskDone} done</span>
                  </div>
                  {dayTasks.length ? dayTasks.map(taskRow) : <p className="empty">Nothing scheduled for this day.</p>}
                  {taskForm}
                </section>
                <section className="panel capacity" style={{ borderTopColor: '#847530' }}>
                    <div className="eyebrow">CHECK IN WITH YOURSELF</div>
                    <h2>What's your capacity?</h2>
                    <div className="choice-grid">
                      {['Expansion', 'Maintenance', 'Recovery'].map((v) => (
                        <button
                          key={v}
                          className={journal.capacity === v ? 'choice active' : 'choice'}
                          onClick={() => changeJournal('capacity', v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <p className="muted">
                      {journal.capacity === 'Recovery'
                        ? 'Protect essential deadlines and leave room for rest.'
                        : journal.capacity === 'Expansion'
                        ? 'Make room for deep work, without overloading your day.'
                        : journal.capacity === 'Maintenance'
                        ? 'Focus on essentials and one manageable next step.'
                        : 'Choose a pace that reflects how you feel today.'}
                    </p>
                    <button className="text-btn" onClick={() => navigate('journal')}>
                      Open my journal <ArrowUpRight size={14} />
                    </button>
                  </section>
                </div>
                <div className="stack-col">
                  <WineGlassHydration targetGlasses={3} ozPerGlass={24} />
<section className="panel" style={{ borderTopColor: '#626420' }}>
                    <div className="section-head">
                      <div>
                        <div className="eyebrow">RITUALS</div>
                        <h2>Daily habits</h2>
</div>
                      <button className="text-btn" onClick={() => navigate('habits')}>
                        View all <ArrowUpRight size={14} />
                      </button>
                    </div>
                    {habitRows}
                  </section>
                </div>
              </div>
              <section className="panel" style={{ marginTop: 20, borderTopColor: 'var(--dark-wine)' }}>
                <div className="section-head">
                  <div>
                    <div className="eyebrow">
                      Notion Task · {filteredNotionItems.length} SHOWN
                    </div>
                    <h2>Synced from Notion</h2>
                  </div>
                  <div className="filters" style={{ alignItems: 'center', gap: 6 }}>
                    {notionSources.map((s) => (
                      <button
                        key={s.id}
                        className={notionSource === s.id ? 'active' : ''}
                        onClick={() => setNotionSource(s.id)}
                      >
                        {s.label}
                      </button>
                    ))}
                    <button
                      className="icon-btn small"
                      aria-label="Refresh Notion sync"
                      onClick={() => fetchNotion(notionSource)}
                      disabled={notionLoading}
                    >
                      <RefreshCw size={15} />
                    </button>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <div className="filters">
                    {(
                      [
                        ['2027+', '2027+'],
                        ['2027', '2027 Only'],
                        ['all', 'All Years'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={notionYearFilter === id ? 'active' : ''}
                        onClick={() => setNotionYearFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="filters">
                    {(
                      [
                        ['all', 'Any Priority'],
                        ['high', 'High'],
                        ['medium', 'Medium'],
                        ['low', 'Low'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={notionPriorityFilter === id ? 'active' : ''}
                        onClick={() => setNotionPriorityFilter(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="search-field" style={{ flex: 1, minWidth: 180, margin: 0 }}>
                    <Search size={15} />
                    <input
                      aria-label="Filter Notion tasks"
                      placeholder="Filter Notion items…"
                      value={notionQuery}
                      onChange={(e) => setNotionQuery(e.target.value)}
                    />
                  </div>
                </div>
                {notionError && (
                  <p className="empty" role="alert" style={{ color: '#b24747' }}>
                    {notionError}
                  </p>
                )}
                {notionLoading ? (
                  <p className="empty">Syncing from Notion…</p>
                ) : filteredNotionItems.length ? (
                  <div className="items">{filteredNotionItems.slice(0, 12).map(notionRow)}</div>
                ) : (
                  <p className="empty">
                    No open items match your current filter (
                    {notionYearFilter === '2027+' ? 'hiding 2025 & 2026' : notionYearFilter}).
                  </p>
                )}
                <form className="entry-form" onSubmit={(e) => addNotionItem(e)} style={{ marginTop: 14 }}>
                  <input
                    placeholder={`Add to ${notionSources.find((s) => s.id === notionSource)?.label || 'Notion'}…`}
                    aria-label="New Notion task"
                    value={notionText}
                    onChange={(e) => setNotionText(e.target.value)}
                    required
                  />
                  <input
                    type="date"
                    aria-label="Notion task date"
                    value={notionDate}
                    onChange={(e) => setNotionDate(e.target.value)}
                  />
                  <button className="primary-btn" type="submit" disabled={notionSaving}>
                    <Plus size={15} /> {notionSaving ? 'Adding…' : 'Add to Notion'}
                  </button>
                </form>
              </section>

            </>
          )}
          {page === 'goals' && (
            <>
              {header('STRATEGIC PLANNING', 'The 12 Week Year', 'Small, repeatable actions. Meaningful progress.')}
              <div className="cycle-tabs">
                {themes.map((t, i) => (
                  <button
                    key={t}
                    className={cycle === i + 1 ? 'active' : ''}
                    onClick={() => {
                      setCycle(i + 1);
                      setWeek(1);
                    }}
                  >
                    <span>Q{i + 1}</span>
                    {t}
                  </button>
                ))}
              </div>
              <section className="panel cycle-panel" style={{ borderTopColor: '#626420' }}>
                <div>
                  <div className="eyebrow">
                    CYCLE {cycle} / {fmt(cycleDate, { month: 'short', day: 'numeric' })} –{' '}
                    {fmt(shift(cycleDate, 83), { month: 'short', day: 'numeric', year: 'numeric' })}
                  </div>
                  <h2>{themes[cycle - 1]}</h2>
                  <div className="week-picker">
                    <button
                      className="icon-btn"
                      disabled={week === 1}
                      aria-label="Previous week"
                      onClick={() => setWeek((w) => w - 1)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <select
                      aria-label="Select planning week"
                      value={week}
                      onChange={(e) => setWeek(Number(e.target.value))}
                    >
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i} value={i + 1}>
                          Week {i + 1}
                        </option>
                      ))}
                    </select>
                    <button
                      className="icon-btn"
                      disabled={week === 12}
                      aria-label="Next week"
                      onClick={() => setWeek((w) => w + 1)}
                    >
                      <ChevronRight size={18} />
                    </button>
                    <span className="muted">
                      {fmt(wk, { month: 'short', day: 'numeric' })} –{' '}
                      {fmt(shift(wk, 6), { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                </div>
                <div className="score">
                  <span>EXECUTION SCORE</span>
                  <strong>{execution}%</strong>
                  {progress(execution, 100)}
                  <small>
                    {doneTactics} of {totalTactics} planned actions
                  </small>
                </div>
              </section>
              <div className="goal-grid">
                {activeGoals.map((g, idx) => (
                  <section
                    className="panel goal-card"
                    key={g.id}
                    style={{ borderTopColor: idx % 2 === 0 ? '#626420' : '#863C57' }}
                  >
                    <div className="section-head">
                      <div className="eyebrow">{g.area}</div>
                      <button
                        className="icon-btn small"
                        aria-label={`Remove ${g.title}`}
                        onClick={() => remove('goals', g.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <h2>{g.title}</h2>
                    <div className="tactics">
                      {g.tactics.map((t) => (
                        <div key={t.id} className="tactic">
                          <div>
                            <span>{t.text}</span>
                            {progress(countFor(t), t.target)}
                            {session && t.id === linkedId && <small className="muted">
                              {t.logs[wk] || 0} manual · {healthWeek ? credits : '…'} Apple Health
                            </small>}
                          </div>
                          <div className="counter">
                            <button
                              aria-label={`Decrease ${t.text}`}
                              onClick={() => changeTactic(g.id, t.id, -1)}
                              disabled={!t.logs[wk]}
                            >
                              −
                            </button>
                            <strong>
                              {countFor(t)}/{t.target}
                            </strong>
                            <button aria-label={`Increase ${t.text}`} onClick={() => changeTactic(g.id, t.id, 1)}>
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <form
                      className="entry-form compact"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = (tacticDraft[g.id] || '').trim(),
                          target = Number(tacticTargets[g.id] || 1);
                        if (!text || !Number.isInteger(target) || target < 1) return;
                        setData((d) => ({
                          ...d,
                          goals: d.goals.map((x) =>
                            x.id === g.id
                              ? { ...x, tactics: [...x.tactics, { id: uid(), text, target, logs: {} }] }
                              : x
                          ),
                        }));
                        setTacticDraft((v) => ({ ...v, [g.id]: '' }));
                        setTacticTargets((v) => ({ ...v, [g.id]: '1' }));
                      }}
                    >
                      <input
                        aria-label="New weekly tactic"
                        placeholder="Add weekly tactic"
                        value={tacticDraft[g.id] || ''}
                        onChange={(e) => setTacticDraft((v) => ({ ...v, [g.id]: e.target.value }))}
                        required
                      />
                      <input
                        aria-label="Weekly target"
                        type="number"
                        min="1"
                        max="100"
                        value={tacticTargets[g.id] || '1'}
                        onChange={(e) => setTacticTargets((v) => ({ ...v, [g.id]: e.target.value }))}
                      />
                      <button className="primary-btn" type="submit">
                        <Plus size={15} />
                      </button>
                    </form>
                  </section>
                ))}
              </div>
              <section className="panel" style={{ borderTopColor: '#847530' }}>
                <h2>Add a cycle goal</h2>
                <form
                  className="entry-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!goalText.trim()) return;
                    setData((d) => ({
                      ...d,
                      goals: [...d.goals, { id: uid(), title: goalText.trim(), area: goalArea, cycle, tactics: [] }],
                    }));
                    setGoalText('');
                  }}
                >
                  <input
                    aria-label="New goal"
                    placeholder="What are you working toward?"
                    value={goalText}
                    onChange={(e) => setGoalText(e.target.value)}
                    required
                  />
                  <select aria-label="Goal life area" value={goalArea} onChange={(e) => setGoalArea(e.target.value)}>
                    {areas.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  <button className="primary-btn" type="submit">
                    <Plus size={15} /> Add goal
                  </button>
                </form>
              </section>
              <section className="panel" style={{ borderTopColor: '#626420' }}>
                <div className="eyebrow">WEEK {week} REFLECTION</div>
                <h2>What worked? What needs to change?</h2>
                <textarea
                  aria-label="Weekly review"
                  placeholder="One win, one challenge, one adjustment…"
                  value={data.reviews[wk] || ''}
                  onChange={(e) => setData((d) => ({ ...d, reviews: { ...d.reviews, [wk]: e.target.value } }))}
                />
              </section>
            </>
          )}
          {page === 'habits' && (
            <>
              {header('PHYSICAL & EMOTIONAL WELLNESS', 'The rituals', 'Consistency, not perfection.')}
<section className="panel" style={{ borderTopColor: '#626420' }}>
                <div className="section-head">
                  <h2>Weekly habit rhythm</h2>
                  <span className="muted">
                    {habitDone}/{data.habits.length} {date === today() ? 'today' : date}
                  </span>
                </div>
                {session && links && cloudReady && (
                  <details style={{marginBottom:16}}>
                    <summary style={{cursor:'pointer'}}>Apple Health · Movement &amp; sleep</summary>
                    <p className="muted" role="status">
                      {!links.movement && !links.sleep ? 'Automatic check-ins are off.' :
                        !habitWeek ? 'Checking synced readings…' : habitWeek.failed ? 'Could not refresh. Checkmarks may be out of date.' :
                        [links.movement && (reading?.workout ? 'Workout recorded' : reading?.steps ? reading.steps.toLocaleString('en-US') + ' steps' : 'No movement recorded'),
                         links.sleep && (sleepTime ? Math.floor(sleepTime/60) + ' h ' + sleepTime%60 + ' min asleep' : 'No sleep recorded')].filter(Boolean).join(' · ')}
                    </p>
                    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:16,marginBlock:12}}>
                      {(['movement','sleep'] as const).map(kind => (
                        <div key={kind}>
                          <label>{kind === 'movement' ? 'Movement habit' : 'Sleep habit'}
                            <select style={{display:'block',width:'100%',marginBlock:8}}
                              value={links[kind]} onChange={e => updateLinks({[kind]: e.target.value})}>
                              <option value="">Off</option>
                              {data.habits.filter(h => h.id !== links[kind === 'movement' ? 'sleep' : 'movement'] &&
                                h.text !== 'Prioritize sleep & protein/veggies').map(h =>
                                <option key={h.id} value={h.id}>{h.text}</option>)}
                            </select>
                          </label>
                          {kind === 'movement' ? <label>One workout or{' '}
                            <select aria-label="Daily step goal" value={links.steps} onChange={e => updateLinks({steps:Number(e.target.value)})}>
                              {[500,1000,2000,3000,4000,5000,6000,7000,7500,8000,9000,10000,12000,15000].map(n =>
                                <option key={n} value={n}>{n.toLocaleString('en-US')} steps</option>)}
                            </select>
                          </label> : <label>Time asleep{' '}
                            <select aria-label="Sleep goal" value={links.hours} onChange={e => updateLinks({hours:Number(e.target.value)})}>
                              {Array.from({length:17},(_,i) => 4+i/2).map(n => <option key={n} value={n}>{n} hours</option>)}
                            </select>
                          </label>}
                        </div>
                      ))}
                    </div>
                    <p className="muted">Uses the highest step total from one source. Sleep counts from the previous noon to noon, including naps. Overlapping sleep counts once. Changes apply across weeks. Uncheck an automatic day to skip it, or check it again to restore credit.</p>
                  </details>
                )}
                <div className="habit-table">
                  <div className="habit-line heading">
                    <span>Habit</span>
                    {Array.from({ length: 7 }, (_, i) => (
                      <span key={i}>{fmt(shift(weekStart(date), i), { weekday: 'short' })}</span>
                    ))}
                    <span />
                  </div>
                  {data.habits.map((h) => (
                    <div className="habit-line" key={h.id}>
                      <div>
                        <strong>{h.text}</strong>
                        <small>{h.area}{session && (h.id === links?.movement || h.id === links?.sleep) ? ' · Apple Health' : ''}</small>
                      </div>
                      {Array.from({ length: 7 }, (_, i) => shift(weekStart(date), i)).map((dt) => (
                        <button
                          key={dt}
                          className={`check ${isDone(h, dt) ? 'checked' : ''}`}
                          aria-pressed={isDone(h, dt)}
                          title={automatic(h,dt) && !h.days.includes(dt) ? (isDone(h,dt) ? 'Apple Health' : 'Apple Health skipped') : undefined}
                          aria-label={`${h.text} ${dt}`}
                          onClick={() => toggleHabit(h.id, dt)}
                        >
                          {isDone(h, dt) && <Check size={14} />}
                        </button>
                      ))}
                      <button
                        className="icon-btn small"
                        aria-label={`Remove ${h.text}`}
                        onClick={() => {
                          if (!window.confirm('Remove this habit?')) return;
                          setData(d => ({...d, habits:d.habits.filter(item => item.id !== h.id),
                            healthHabits:d.healthHabits && {...d.healthHabits,
                              movement:d.healthHabits.movement === h.id ? '' : d.healthHabits.movement,
                              sleep:d.healthHabits.sleep === h.id ? '' : d.healthHabits.sleep,
                            }}));
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <form
                  className="entry-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!habitText.trim()) return;
                    setData((d) => ({
                      ...d,
                      habits: [...d.habits, { id: uid(), text: habitText.trim(), area: habitArea, days: [] }],
                    }));
                    setHabitText('');
                  }}
                >
                  <input
                    aria-label="New habit"
                    placeholder="Add a daily habit"
                    value={habitText}
                    onChange={(e) => setHabitText(e.target.value)}
                    required
                  />
                  <select aria-label="Habit life area" value={habitArea} onChange={(e) => setHabitArea(e.target.value)}>
                    {areas.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  <button className="primary-btn" type="submit">
                    <Plus size={15} /> Add
                  </button>
                </form>
              </section>
            </>
          )}
          {page === 'journal' && (
            <>
              {header('PRIVATE REFLECTIONS', 'My inner world', 'A place to be, not perform.')}
              <div className="journal-grid">
                <section className="panel" style={{ borderTopColor: '#863C57' }}>
                  <div className="eyebrow">DAILY CHECK-IN</div>
                  <h2>How are you feeling?</h2>
                  <div className="choice-grid moods">
                    {['Heavy', 'Low', 'Okay', 'Good', 'Bright'].map((m) => (
                      <button
                        key={m}
                        className={journal.mood === m ? 'choice active' : 'choice'}
                        onClick={() => changeJournal('mood', m)}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <h3>Capacity</h3>
                  <div className="choice-grid">
                    {['Expansion', 'Maintenance', 'Recovery'].map((m) => (
                      <button
                        key={m}
                        className={journal.capacity === m ? 'choice active' : 'choice'}
                        onClick={() => changeJournal('capacity', m)}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="section-divider" />
                  <h2>Dear me,</h2>
                  <textarea
                    className="journal-input"
                    aria-label="Journal entry"
                    placeholder="What did I experience today? What do I need?"
                    value={journal.note}
                    onChange={(e) => changeJournal('note', e.target.value)}
                  />
                  <div className="muted">
                    {journal.note.trim() ? journal.note.trim().split(/\s+/).length : 0} words ·{' '}
                    {saveOk ? 'Saved automatically' : 'Not saved'}
                  </div>
                </section>
                <section className="panel" style={{ borderTopColor: '#626420' }}>
                  <div className="eyebrow">ARCHIVE</div>
                  <h2>Past entries</h2>
                  {Object.entries(data.journal)
                    .filter(([dt, j]) => dt !== date && (j.note || j.mood || j.capacity))
                    .sort(([a], [b]) => b.localeCompare(a))
                    .map(([dt, j]) => (
                      <button className="past-entry" key={dt} onClick={() => setDate(dt)}>
                        <strong>{fmt(dt, { month: 'long', day: 'numeric', year: 'numeric' })}</strong>
                        <span>{j.note.slice(0, 95) || j.mood || j.capacity}</span>
                        <ArrowUpRight size={15} />
                      </button>
                    ))}
                  {!Object.entries(data.journal).some(([dt, j]) => dt !== date && (j.note || j.mood || j.capacity)) && (
                    <p className="empty">Your reflections will appear here as you write.</p>
                  )}
                </section>
              </div>
            </>
          )}
          {page === 'quests' && (
            <>
              {header('THE ART OF LIVING', 'The side quest club', 'Curiosity, pleasure, and discovery. No execution score.')}
              <div className="quest-banner">
                <div>
                  <div className="eyebrow light">2027 SIDE QUESTS</div>
                  <h2>Make memories, not just milestones.</h2>
                </div>
                <strong>
                  {data.quests.filter((q) => q.done).length}
                  <small> / {data.quests.length}</small>
                </strong>
              </div>
              <section className="panel" style={{ borderTopColor: '#626420' }}>
                <div className="section-head">
                  <div>
                    <div className="eyebrow">TIER 2 · REQUIRED SELF-DEVELOPMENT</div>
                    <h2>Monthly Solo Dates (1 / month)</h2>
                  </div>
                  <span className="count">
                    {(data.soloDates || []).filter((s) => s.done).length} / {(data.soloDates || []).length}
                  </span>
                </div>
                <p className="muted" style={{ marginBottom: 12 }}>
                  Treat one solo date a month like a class or meeting—for confidence, self-esteem, and self-worth.
                </p>
                <div className="quest-grid">
                  {(data.soloDates || []).map((s) => (
                    <div className="quest-item" key={s.id}>
                      <button
                        className={`check ${s.done ? 'checked' : ''}`}
                        aria-label={`${s.done ? 'Uncheck' : 'Complete'} ${s.title}`}
                        onClick={() =>
                          setData((d) => ({
                            ...d,
                            soloDates: (d.soloDates || []).map((x) =>
                              x.id === s.id ? { ...x, done: !x.done } : x
                            ),
                          }))
                        }
                      >
                        {s.done && <Check size={14} />}
                      </button>
                      <div>
                        <span className={s.done ? 'strike' : ''}>{s.title}</span>
                        <small>
                          {s.month} · {s.energy} energy
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="panel" style={{ borderTopColor: '#847530' }}>
                <div className="section-head">
                  <h2>Your experiences</h2>
                  <div className="filters">
                    <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
                      All
                    </button>
                    <button className={filter === 'open' ? 'active' : ''} onClick={() => setFilter('open')}>
                      To try
                    </button>
                    <button className={filter === 'done' ? 'active' : ''} onClick={() => setFilter('done')}>
                      Done
                    </button>
                  </div>
                </div>
                <div className="search-field">
                  <Search size={17} />
                  <input
                    aria-label="Search side quests"
                    placeholder="Find a side quest"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <div className="quest-grid">
                  {data.quests
                    .filter(
                      (q) =>
                        (filter === 'all' || (filter === 'done' ? q.done : !q.done)) &&
                        `${q.text} ${q.category}`.toLowerCase().includes(query.toLowerCase())
                    )
                    .map((q) => (
                      <div className="quest-item" key={q.id}>
                        <button
                          className={`check ${q.done ? 'checked' : ''}`}
                          aria-label={`${q.done ? 'Uncheck' : 'Complete'} ${q.text}`}
                          onClick={() =>
                            setData((d) => ({
                              ...d,
                              quests: d.quests.map((x) => (x.id === q.id ? { ...x, done: !x.done } : x)),
                            }))
                          }
                        >
                          {q.done && <Check size={14} />}
                        </button>
                        <div>
                          <span className={q.done ? 'strike' : ''}>{q.text}</span>
                          <small>{q.category}</small>
                        </div>
                        <button
                          className="icon-btn small"
                          aria-label={`Remove ${q.text}`}
                          onClick={() => remove('quests', q.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                </div>
                <form
                  className="entry-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!questText.trim()) return;
                    setData((d) => ({
                      ...d,
                      quests: [...d.quests, { id: uid(), text: questText.trim(), category: questCategory, done: false }],
                    }));
                    setQuestText('');
                  }}
                >
                  <input
                    aria-label="New side quest"
                    placeholder="Something I want to experience…"
                    value={questText}
                    onChange={(e) => setQuestText(e.target.value)}
                    required
                  />
                  <select
                    aria-label="Side quest category"
                    value={questCategory}
                    onChange={(e) => setQuestCategory(e.target.value)}
                  >
                    {[
                      'Adventure',
                      'Creative',
                      'Play',
                      'Culture',
                      'Lifestyle',
                      'Style',
                      'Self-discovery',
                      'Intellectual',
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <button className="primary-btn" type="submit">
                    <Plus size={15} /> Add quest
                  </button>
                </form>
              </section>
            </>
          )}
          {page === 'calendar' && (
            <>
              {header('TIME & COMMITMENTS', 'Your calendar', 'One place for the days you are building.')}
              <section className="panel" style={{ borderTopColor: '#626420' }}>
                <div className="section-head">
                  <h2>{fmt(date, { month: 'long', year: 'numeric' })}</h2>
                  <div className="filters" style={{ alignItems: 'center', gap: 6 }}>
                    {notionSources.map((s) => (
                      <button
                        key={s.id}
                        className={notionSource === s.id ? 'active' : ''}
                        onClick={() => setNotionSource(s.id)}
                      >
                        {s.label}
                      </button>
                    ))}
                    <button
                      className="icon-btn small"
                      aria-label="Refresh Notion sync"
                      onClick={() => fetchNotion(notionSource)}
                      disabled={notionLoading}
                    >
                      <RefreshCw size={15} />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label="Previous month"
                      onClick={() => {
                        const d = fromKey(date);
                        d.setDate(1);
                        d.setMonth(d.getMonth() - 1);
                        setDate(dayKey(d));
                      }}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      className="icon-btn"
                      aria-label="Next month"
                      onClick={() => {
                        const d = fromKey(date);
                        d.setDate(1);
                        d.setMonth(d.getMonth() + 1);
                        setDate(dayKey(d));
                      }}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
                <div className="calendar-grid">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div className="calendar-weekday" key={d}>
                      {d}
                    </div>
                  ))}
                  {Array.from({ length: 42 }, (_, i) => shift(weekStart(date.slice(0, 7) + '-01'), i)).map((dt) => {
                    const localForDay = data.tasks.filter((t) => t.date === dt);
                    const notionForDay = filteredNotionItems.filter(
                      (item) => item.date && item.date.slice(0, 10) === dt
                    );
                    const pills = [
                      ...notionForDay.map((item) => ({
                        id: `n-${item.id}`,
                        priority: shortPriority(item.priority),
                        rawPriority: item.priority,
                        label: item.text,
                      })),
                      ...localForDay.map((t) => ({
                        id: `t-${t.id}`,
                        priority: t.priority ? 'PRIORITY' : '',
                        rawPriority: t.priority ? 'high' : '',
                        label: t.text,
                      })),
                    ];
                    const visible = pills.slice(0, 3);
                    const extra = pills.length - visible.length;

                    return (
                      <button
                        key={dt}
                        onClick={() => setDate(dt)}
                        className={`calendar-day ${dt === date ? 'active' : ''} ${
                          dt.slice(0, 7) !== date.slice(0, 7) ? 'outside' : ''
                        }`}
                        style={{
                          alignItems: 'stretch',
                          justifyContent: 'flex-start',
                          textAlign: 'left',
                          gap: 3,
                          minWidth: 0,
                          overflow: 'hidden',
                        }}
                      >
                        <strong>{fromKey(dt).getDate()}</strong>
                        {visible.map((pill) => {
                          const colors = pillColors(pill.rawPriority, isDark);
                          return (
                            <span
                              key={pill.id}
                              title={pill.priority ? `${pill.priority} · ${pill.label}` : pill.label}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                width: '100%',
                                minWidth: 0,
                                fontFamily: 'system-ui, -apple-system, sans-serif',
                                fontSize: 10,
                                fontWeight: 500,
                                lineHeight: 1.35,
                                padding: '2px 5px',
                                borderRadius: 4,
                                background: colors.bg,
                                color: colors.fg,
                                border: `1px solid ${colors.border}`,
                                boxSizing: 'border-box',
                                overflow: 'hidden',
                              }}
                            >
                              {pill.priority && (
                                <span
                                  style={{
                                    flexShrink: 0,
                                    fontFamily: 'system-ui, -apple-system, sans-serif',
                                    fontSize: 9,
                                    fontWeight: 700,
                                    letterSpacing: '0.03em',
                                    opacity: 0.9,
                                  }}
                                >
                                  {pill.priority}
                                </span>
                              )}
                              <span
                                style={{
                                  flex: 1,
                                  minWidth: 0,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {pill.label}
                              </span>
                            </span>
                          );
                        })}
                        {extra > 0 && (
                          <span
                            style={{
                              fontFamily: 'system-ui, -apple-system, sans-serif',
                              fontSize: 10,
                              opacity: 0.75,
                              paddingLeft: 2,
                            }}
                          >
                            +{extra} more
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
              <section className="panel" style={{ borderTopColor: '#847530' }}>
                <h2>{fmt(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
                {dayTasks.length ? dayTasks.map(taskRow) : <p className="empty">No local tasks for this day.</p>}
                {taskForm}
                <div className="section-divider" />
                <div className="eyebrow">
                  NOTION · {notionSources.find((s) => s.id === notionSource)?.label}
                </div>
                {notionError && (
                  <p className="empty" role="alert" style={{ color: '#b24747' }}>
                    {notionError}
                  </p>
                )}
                {dayNotion.length > 0 ? (
                  <div className="items">{dayNotion.map(notionRow)}</div>
                ) : (
                  <p className="empty">No Notion items scheduled for {date}.</p>
                )}
                <form className="entry-form" onSubmit={(e) => addNotionItem(e, date)} style={{ marginTop: 12 }}>
                  <input
                    placeholder={`Add to ${notionSources.find((s) => s.id === notionSource)?.label || 'Notion'} on ${date}…`}
                    aria-label="New Notion task for selected day"
                    value={notionText}
                    onChange={(e) => setNotionText(e.target.value)}
                    required
                  />
                  <button className="primary-btn" type="submit" disabled={notionSaving}>
                    <Plus size={15} /> {notionSaving ? 'Adding…' : 'Add to Notion'}
                  </button>
                </form>
              </section>
            </>
          )}

          {page === 'health' && healthSubpage === 'food' && (
            <section className="panel" style={{ borderLeft: '4px solid #5c1d33' }}>
              <button
                type="button"
                className="text-btn"
                onClick={() => setHealthSubpage('center')}
                style={{ marginBottom: '8px' }}
              >
                ← Back to Health Center
              </button>
              {header('HEALTH CENTER · SUBPAGE', 'Food & Nutrition', 'Recipe diary, meal planning, and nutrition logs.')}
              <FoodNutritionDiary date={date} key={session?.user.id} db={supabase ?? undefined} userId={session?.user.id} />
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px", alignItems: "stretch" }}>
                <PcosSymptomBook />
                <NonScaleVictoriesCard />
              </div>
            </section>
          )}
          {page === 'health' && healthSubpage === 'center' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
                {header('HEALTH CENTER', 'Body, recovery & care', 'Physical wellness, workouts, sleep, PCOS symptoms, and medical appointments.')}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => navigate('habits')}
                  >
                    ← Habits &amp; Wellness
                  </button>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setHealthSubpage('food')}
                  >
                    Food &amp; Nutrition →
                  </button>
                </div>
              </div>
              <PhysicalWellnessDashboard key={session?.user.id}
                db={supabase ?? undefined}
                userId={session?.user.id}
                onBack={() => navigate('habits')}
                hideSyncCard
              />
              <WorkoutTracker
                activeWeekKey={wk}
                tacticOptions={activeGoals.flatMap((g) =>
                  g.tactics.map((t) => ({
                    id: t.id,
                    goalId: g.id,
                    label: `${g.title} · ${t.text}`,
                  }))
                )}

                onSyncTacticCount={(tacticId, weekKey, delta) =>
                  setData((d) => ({
                    ...d,
                    goals: d.goals.map((g) => ({
                      ...g,
                      tactics: g.tactics.map((t) =>
                        t.id === tacticId
                          ? {
                              ...t,
                              logs: {
                                ...t.logs,
                                [weekKey]: Math.max(0, (t.logs[weekKey] || 0) + delta),
                              },
                            }
                          : t
                      ),
                    })),
                  }))
                }
              />
              <SleepRecoveryTracker key={session?.user.id} db={supabase ?? undefined} userId={session?.user.id} />
              <MedicalAppointmentTracker />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '16px',
                  marginTop: '20px',
                }}
              >
                {/* placeholder removed */}
              </div>
            </>
          )}

          {page === 'fitness' && (
            <FitnessRoutine
              onSendToWorkoutLog={(ex) => {
                setPrefillWorkout(ex);
                navigate('health');
              }}
              onGoToHealthCenter={() => navigate('health')}
            />
          )}

          {page === 'finance' && (
            <section className="panel" style={{ borderLeft: '4px solid #3b6e5c' }}>
              <FinancialHeadquartersPage />
            </section>
          )}

          {page === 'settings' && (
            <>
{header('PREFERENCES & DATA', 'Make it yours', 'Your workspace, your rules.')}
              <div className="settings-grid">
                <section className="panel" style={{ borderTopColor: '#626420' }}>
                  <h2>Personal preferences</h2>
                  <label className="field">
                    Your name
                    <input value={data.name} onChange={(e) => setData((d) => ({ ...d, name: e.target.value }))} />
                  </label>
                  <label className="field">
                    Appearance
                    <select value={data.theme} onChange={(e) => setData((d) => ({ ...d, theme: e.target.value }))}>
                      <option value="light">Porcelain &amp; Cabernet</option>
                      <option value="dark">Wine noir</option>
                    </select>
                  </label>
                  <label className="field">
                    First 12-week cycle begins
                    <input
                      type="date"
                      value={data.cycleStart}
                      onChange={(e) => e.target.value && setData((d) => ({ ...d, cycleStart: e.target.value }))}
                    />
                  </label>
                  <p className="muted">
                    Cycles are 12 weeks followed by one review week. Changing the start date changes the dates used for
                    new weekly logs; existing logs stay on their original dates.
                  </p>
                </section>
                <section className="panel" style={{ borderTopColor: '#863C57' }}>
                  <h2>Data & privacy</h2>
                  <p className="muted">
                    This version stores your data locally and syncs to your private Supabase database when signed in.
                    Export regularly for an extra offline backup.
                  </p>
                  <div className="button-stack">
                    <button
                      className="primary-btn"
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                        const u = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = u;
                        a.download = `master-vision-backup-${today()}.json`;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(u), 1000);
                        setNotice('Backup downloaded.');
                      }}
                    >
                      <Download size={16} /> Export backup
                    </button>
                    <label className="secondary-btn import-label">
                      <Upload size={16} /> Restore backup
                      <input
                        type="file"
                        accept="application/json,.json"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          try {
                            const v = JSON.parse(await f.text());
                            if (!validData(v)) throw Error('Invalid backup');
                            if (window.confirm('Replace current data with this backup?')) {
                              setData(normalizeData(v));
                              setNotice('Backup restored.');
                            }
                          } catch {
                            setNotice('Could not restore: invalid backup file.');
                          }
                        }}
                      />
                    </label>
                  </div>
                  {notice && <p role="status">{notice}</p>}
                </section>
              </div>
              <section className="panel" style={{ borderTopColor: '#847530' }}>
                <h2>About this version</h2>
                <p>
                  Master Vision OS v0.2 — Supabase-backed personal operating system. Goals and side quests are starter
                  content based on your 2027 plan. Academic, career, finance, and advanced health modules will be added
                  in future releases.
                </p>
              </section>
              <div style={{ marginTop: '18px' }}>
                {session && cloudReady && (
                <section className="panel" aria-label="Apple Health workout credit">
                  <div className="eyebrow">Apple Health · Cycle {cycle}</div>
                  <label>Count workouts toward{' '}
                    <select style={{maxWidth:'100%'}} value={linked?.id ?? ''}
                      onChange={e => saveWorkoutRule(e.target.value, excluded)}>
                      <option value="">Off</option>
                      {activeGoals.map(goal => <optgroup key={goal.id} label={goal.title}>
                        {goal.tactics.map(t => <option key={t.id} value={t.id}>{t.text}</option>)}
                      </optgroup>)}
                    </select>
                  </label>
                  {linked && <>
                    <p className="muted">Each completed Apple Health workout counts once in its recorded week.
                      Changing the tactic moves credit for this cycle. Manual counts stay separate.</p>
                    <div role="status">{!healthWeek ? 'Checking workouts…' : healthWeek.failed ?
                      'Could not refresh workouts. Credit may be out of date.' :
                      !healthWeek.rows.length ? 'No synced workouts for this week.' : null}</div>
                    {!!healthWeek?.rows.length && <details>
                      <summary style={{cursor:'pointer'}}>{credits} of {healthWeek.rows.length} workouts counted · Review</summary>
                      <p>Uncheck workouts already logged manually. This leaves Apple Health unchanged.</p>
                      {healthWeek.rows.map(w => <label key={w.record_key} style={{display:'block',paddingBlock:6}}>
                        <input type="checkbox" checked={!excluded.has(w.record_key)} onChange={e => {
                          const next = new Set(excluded);
                          if (e.target.checked) next.delete(w.record_key);
                          else next.add(w.record_key);
                          saveWorkoutRule(linkedId, next);
                        }} /> {fmt(w.local_day, {weekday:'short',month:'short',day:'numeric'})} ·{' '}
                        {w.label.replace(/([a-z])([A-Z])/g, '$1 $2')} ·{' '}
                        {new Date(w.starts_at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}
                        {w.duration_seconds != null && ' · ' + Math.round(w.duration_seconds / 60) + ' min'}
                      </label>)}
                    </details>}
                  </>}
                </section>
              )}
              </div>
              <div className="mv-settings-health-sync" style={{ marginTop: '18px' }}>
                <PhysicalWellnessDashboard key={session?.user.id} db={supabase ?? undefined} userId={session?.user.id} onBack={() => navigate('habits')} hideSyncCard={false} syncOnly />
                <PhysicalWellnessDashboard key={`${session?.user.id ?? 'anon'}-readings`} db={supabase ?? undefined} userId={session?.user.id} onBack={() => navigate('habits')} readingsOnly />
              </div>
            </>
          )}
          <footer>
            Master Vision OS <span>·</span> Private workspace <span>·</span> 2027
          </footer>
        </div>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
if ('serviceWorker' in navigator && location.protocol !== 'file:' && import.meta.env?.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}