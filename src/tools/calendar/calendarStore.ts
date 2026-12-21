import { create } from "zustand";
import { getDb } from "../../lib/db";

export type Ev = { id: number; title: string; day: string; start_min: number | null };
export type Due = { id: number; title: string; due_at: number; done: number };

type S = {
  events: Ev[];
  due: Due[];
  range: { from: string; to: string } | null;
  error: string | null;
  load: (from: string, to: string) => Promise<void>;
  add: (title: string, day: string, startMin: number | null) => Promise<void>;
  remove: (id: number) => Promise<void>;
};

const startOf = (day: string) => new Date(day + "T00:00:00").getTime();

export const useCalendar = create<S>((set, get) => ({
  events: [],
  due: [],
  range: null,
  error: null,

  load: async (from, to) => {
    try {
      const db = await getDb();
      const events = await db.select<Ev[]>(
        `SELECT id, title, day, start_min FROM events WHERE day BETWEEN $1 AND $2
         ORDER BY day, start_min IS NULL DESC, start_min`,
        [from, to]
      );
      const due = await db.select<Due[]>(
        "SELECT id, title, due_at, done FROM reminders WHERE due_at >= $1 AND due_at < $2 ORDER BY due_at",
        [startOf(from), startOf(to) + 864e5]
      );
      set({ events, due, range: { from, to }, error: null });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  add: async (title, day, startMin) => {
    try {
      const db = await getDb();
      await db.execute(
        "INSERT INTO events (title, day, start_min, notified, created_at) VALUES ($1, $2, $3, 0, $4)",
        [title, day, startMin, Date.now()]
      );
      const r = get().range;
      if (r) await get().load(r.from, r.to);
    } catch (e) {
      set({ error: String(e) });
    }
  },

  remove: async (id) => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM events WHERE id = $1", [id]);
      const r = get().range;
      if (r) await get().load(r.from, r.to);
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));