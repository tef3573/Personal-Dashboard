import React, { useState } from "react";
import {
  NsvCategory,
  useNonScaleVictories,
} from "../../hooks/useNonScaleVictories";

const CATEGORIES: NsvCategory[] = [
  "Energy",
  "Strength",
  "Clothes",
  "Sleep",
  "Habits",
  "Mindset",
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function NonScaleVictoriesCard() {
  const { entries, count, addVictory, deleteVictory } = useNonScaleVictories();
  const [isOpen, setIsOpen] = useState(false);
  const [date, setDate] = useState(todayIso);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NsvCategory>("Energy");
  const [notes, setNotes] = useState("");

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
    setTitle("");
    setNotes("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="group w-full rounded-2xl border border-[#d4af37]/30 bg-gradient-to-br from-[#3b0d1b] via-[#2a0914] to-[#1c060d] p-6 text-left text-[#f7efe6] shadow-sm transition hover:border-[#d4af37]/60"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e5c158] uppercase">
          Non-Scale Victories · #72
        </p>
        <h3 className="mt-2 font-serif text-2xl font-medium text-[#fff8f0]">
          The Wins &amp; Milestones Log
        </h3>
        <p className="mt-2 text-sm text-[#e6d5dc]">
          Click to unlatch and open · {count}{" "}
          {count === 1 ? "saved victory" : "saved victories"}
        </p>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Non-Scale Victories Log"
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#d4af37]/35 bg-[#240811] p-6 text-[#f7efe6] shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#e5c158] uppercase">
                  Non-Scale Victories · #72
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#fff8f0]">
                  The Wins &amp; Milestones Log
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-[#f7efe6] hover:bg-white/10"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[#e6d5dc]">
                  Date
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#16050a] px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="block text-xs text-[#e6d5dc]">
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NsvCategory)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#16050a] px-3 py-2 text-sm text-white"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs text-[#e6d5dc]">
                Victory
                <input
                  type="text"
                  required
                  placeholder="e.g., Jeans buttoned comfortably, steady afternoon energy"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#16050a] px-3 py-2 text-sm text-white placeholder:text-white/40"
                />
              </label>

              <label className="block text-xs text-[#e6d5dc]">
                Notes (optional)
                <textarea
                  rows={2}
                  placeholder="Context, how it felt, or what supported it..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#16050a] px-3 py-2 text-sm text-white placeholder:text-white/40"
                />
              </label>

              <button
                type="submit"
                className="rounded-lg bg-[#e5c158] px-4 py-2 text-sm font-semibold text-[#240811] hover:bg-[#f0d175]"
              >
                + Save Victory
              </button>
            </form>

            <div className="mt-6 space-y-2.5">
              {entries.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-[#d8c4cc]">
                  No victories logged yet. Add your first non-scale win above.
                </p>
              ) : (
                entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#e5c158]">
                        <span>{entry.date}</span>
                        <span>·</span>
                        <span>{entry.category}</span>
                      </div>
                      <p className="mt-1 font-medium text-[#fff8f0]">
                        {entry.title}
                      </p>
                      {entry.notes && (
                        <p className="mt-1 text-xs text-[#d8c4cc]">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteVictory(entry.id)}
                      className="text-xs text-rose-200/75 hover:text-rose-100"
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
