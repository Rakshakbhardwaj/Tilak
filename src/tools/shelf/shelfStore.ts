import { create } from "zustand";
import { getDb } from "../../lib/db";

export type ShelfItem = { id: number; path: string; name: string; added_at: number };

const MAX_ITEMS = 50;
export const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

type S = {
  items: ShelfItem[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  addPaths: (paths: string[]) => Promise<number>;
  remove: (id: number) => Promise<void>;
  clear: () => Promise<void>;
};

export const useShelf = create<S>((set, get) => ({
  items: [],
  loaded: false,
  error: null,

  load: async () => {
    try {
      const db = await getDb();
      const items = await db.select<ShelfItem[]>(
        "SELECT id, path, name, added_at FROM shelf ORDER BY added_at DESC, id DESC"
      );
      set({ items, loaded: true, error: null });
    } catch (e) {
      set({ error: String(e), loaded: true });
    }
  },

  addPaths: async (paths) => {
    let added = 0;
    try {
      const db = await getDb();
      for (const path of paths) {
        const ex = await db.select<{ id: number }[]>("SELECT id FROM shelf WHERE path = $1", [path]);
        if (ex.length) continue;
        await db.execute("INSERT INTO shelf (path, name, added_at) VALUES ($1, $2, $3)", [
          path,
          baseName(path),
          Date.now(),
        ]);
        added++;
      }
      await db.execute(
        "DELETE FROM shelf WHERE id NOT IN (SELECT id FROM shelf ORDER BY added_at DESC, id DESC LIMIT $1)",
        [MAX_ITEMS]
      );
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
    return added;
  },

  remove: async (id) => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM shelf WHERE id = $1", [id]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  clear: async () => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM shelf");
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));