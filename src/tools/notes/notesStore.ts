import { create } from "zustand";
import { getDb } from "../../lib/db";

export type Note = {
  id: number;
  title: string;
  body: string;
  pinned: number;
  created_at: number;
  updated_at: number;
};

export function sortNotes(notes: Note[]) {
  return [...notes].sort((a, b) => b.pinned - a.pinned || b.updated_at - a.updated_at);
}

type S = {
  notes: Note[];
  loaded: boolean;
  error: string | null;
  selectedId: number | null;
  load: () => Promise<void>;
  select: (id: number | null) => void;
  create: () => Promise<void>;
  update: (id: number, patch: Partial<Pick<Note, "title" | "body">>) => void;
  togglePin: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
};

// Notes being typed in: the database write waits 0.5 s after the last key
const writeTimers = new Map<number, number>();

export const useNotes = create<S>((set, get) => ({
  notes: [],
  loaded: false,
  error: null,
  selectedId: null,

  load: async () => {
    try {
      const db = await getDb();
      const rows = await db.select<Note[]>(
        "SELECT id, title, body, pinned, created_at, updated_at FROM notes"
      );
      // never overwrite a note that still has an unsaved edit
      const notes = rows.map((n) =>
        writeTimers.has(n.id) ? get().notes.find((x) => x.id === n.id) ?? n : n
      );
      const cur = get().selectedId;
      const keep = cur !== null && notes.some((n) => n.id === cur);
      set({
        notes,
        loaded: true,
        error: null,
        selectedId: keep ? cur : sortNotes(notes)[0]?.id ?? null,
      });
    } catch (e) {
      set({ error: String(e), loaded: true });
    }
  },

  select: (id) => set({ selectedId: id }),

  create: async () => {
    try {
      const db = await getDb();
      const t = Date.now();
      const res = await db.execute(
        "INSERT INTO notes (title, body, pinned, created_at, updated_at) VALUES ('', '', 0, $1, $1)",
        [t]
      );
      await get().load();
      if (res.lastInsertId !== undefined) set({ selectedId: res.lastInsertId });
    } catch (e) {
      set({ error: String(e) });
    }
  },

  update: (id, patch) => {
    set((s) => ({
      notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updated_at: Date.now() } : n)),
    }));
    const old = writeTimers.get(id);
    if (old) window.clearTimeout(old);
    writeTimers.set(
      id,
      window.setTimeout(async () => {
        writeTimers.delete(id);
        const n = get().notes.find((x) => x.id === id);
        if (!n) return;
        try {
          const db = await getDb();
          await db.execute(
            "UPDATE notes SET title = $1, body = $2, updated_at = $3 WHERE id = $4",
            [n.title, n.body, n.updated_at, id]
          );
        } catch (e) {
          set({ error: String(e) });
        }
      }, 500)
    );
  },

  togglePin: async (id) => {
    const n = get().notes.find((x) => x.id === id);
    if (!n) return;
    try {
      const db = await getDb();
      await db.execute("UPDATE notes SET pinned = $1 WHERE id = $2", [n.pinned ? 0 : 1, id]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  remove: async (id) => {
    const old = writeTimers.get(id);
    if (old) window.clearTimeout(old);
    writeTimers.delete(id);
    try {
      const db = await getDb();
      await db.execute("DELETE FROM notes WHERE id = $1", [id]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));