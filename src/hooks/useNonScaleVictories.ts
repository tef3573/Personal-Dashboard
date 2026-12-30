import { useCallback, useEffect, useMemo, useState } from "react";

export type NsvCategory =
  | "Energy"
  | "Strength"
  | "Clothes"
  | "Sleep"
  | "Habits"
  | "Mindset";

export interface NonScaleVictory {
  id: string;
  date: string;
  title: string;
  category: NsvCategory;
  notes?: string;
  createdAt: string;
}

const STORAGE_KEY = "mv_nsv_entries_v1";

function readStorage(): NonScaleVictory[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useNonScaleVictories() {
  const [entries, setEntries] = useState<NonScaleVictory[]>(() => readStorage());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries]);

  const addVictory = useCallback(
    (input: Omit<NonScaleVictory, "id" | "createdAt">) => {
      const next: NonScaleVictory = {
        ...input,
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
      };
      setEntries((prev) => [next, ...prev]);
      return next;
    },
    []
  );

  const deleteVictory = useCallback((id: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const sortedEntries = useMemo(
    () =>
      [...entries].sort((a, b) =>
        b.date !== a.date
          ? b.date.localeCompare(a.date)
          : b.createdAt.localeCompare(a.createdAt)
      ),
    [entries]
  );

  return {
    entries: sortedEntries,
    count: sortedEntries.length,
    addVictory,
    deleteVictory,
  };
}
