import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { sqliteStorage } from "../../lib/sqliteStorage";

export type CWType = "text" | "counter" | "days" | "link";
export type CW = {
  id: string;
  type: CWType;
  name: string;
  text: string; // text widget
  value: number; // counter
  date: string; // days: YYYY-MM-DD
  url: string; // link
  home: boolean;
};

export const MAX_WIDGETS = 12;

type S = {
  items: CW[];
  add: (w: Omit<CW, "id">) => void;
  update: (id: string, patch: Partial<Omit<CW, "id">>) => void;
  bump: (id: string, d: number) => void;
  remove: (id: string) => void;
};

export const useCustom = create<S>()(
  persist(
    (set) => ({
      items: [],
      add: (w) =>
        set((s) => (s.items.length >= MAX_WIDGETS ? s : { items: [...s.items, { ...w, id: crypto.randomUUID() }] })),
      update: (id, patch) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      bump: (id, d) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, value: Math.max(-9999, Math.min(99999, i.value + d)) } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
    }),
    { name: "tilak-custom-widgets", storage: createJSONStorage(() => sqliteStorage) }
  )
);

export const isDate = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t + "T00:00:00"));

export function daysUntil(date: string) {
  const a = new Date(date + "T00:00:00").getTime();
  const b = new Date(new Date().toDateString()).getTime();
  return Math.round((a - b) / 864e5);
}

// Only web links are allowed
export function cleanUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  const full = /^https?:\/\//i.test(t) ? t : /^[a-z][a-z0-9+.-]*:/i.test(t) ? "" : "https://" + t;
  try {
    const u = new URL(full);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function widgetValue(w: CW): string {
  if (w.type === "counter") return String(w.value);
  if (w.type === "text") return w.text || "—";
  if (w.type === "link") return w.url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (!isDate(w.date)) return "—";
  const d = daysUntil(w.date);
  return d === 0 ? "Today" : d > 0 ? `${d} day${d === 1 ? "" : "s"}` : `${-d} day${d === -1 ? "" : "s"} ago`;
}