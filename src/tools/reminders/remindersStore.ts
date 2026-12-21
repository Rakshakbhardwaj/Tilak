import { create } from "zustand";
import { getDb } from "../../lib/db";

export type Reminder = {
  id: number;
  title: string;
  due_at: number | null;
  done: number;
  created_at: number;
};

type S = {
  items: Reminder[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (title: string, dueAt: number | null) => Promise<void>;
  toggle: (r: Reminder) => Promise<void>;
  remove: (id: number) => Promise<void>;
  clearDone: () => Promise<void>;
};

export const useReminders = create<S>((set, get) => ({
  items: [],
  loaded: false,
  error: null,

  load: async () => {
    try {
      const db = await getDb();
      const items = await db.select<Reminder[]>(
        `SELECT id, title, due_at, done, created_at FROM reminders
         ORDER BY done ASC, due_at IS NULL ASC, due_at ASC, id DESC`
      );
      set({ items, loaded: true, error: null });
    } catch (e) {
      set({ error: String(e), loaded: true });
    }
  },

  add: async (title, dueAt) => {
    try {
      const db = await getDb();
      await db.execute(
        "INSERT INTO reminders (title, due_at, done, created_at, notified) VALUES ($1, $2, 0, $3, 0)",
        [title, dueAt, Date.now()]
      );
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  toggle: async (r) => {
    try {
      const db = await getDb();
      // un-ticking an old reminder must not ring again straight away
      const notified = r.due_at !== null && r.due_at <= Date.now() ? 1 : 0;
      await db.execute("UPDATE reminders SET done = $1, notified = $2 WHERE id = $3", [
        r.done ? 0 : 1,
        notified,
        r.id,
      ]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  remove: async (id) => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM reminders WHERE id = $1", [id]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  clearDone: async () => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM reminders WHERE done = 1");
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));