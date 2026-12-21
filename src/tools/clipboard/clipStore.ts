import { create } from "zustand";
import { getDb } from "../../lib/db";

export type ClipKind = "text" | "link" | "image";
export type Tab = "all" | ClipKind;
export type ClipItem = {
  id: number;
  kind: ClipKind;
  preview: string;
  len: number;
  pinned: number;
  created_at: number;
};
export type Recent = { id: number; kind: ClipKind; preview: string };

// Set just before the app copies something itself, so it does not pop up as "Copied"
export const ignore = { until: 0 };

const MAX_ITEMS = 500;
const MAX_IMAGES = 30;

const LIST_SQL = `
SELECT id, kind,
       CASE WHEN kind = 'image' THEN '' ELSE substr(content, 1, 300) END AS preview,
       length(content) AS len, pinned, created_at
FROM clipboard
WHERE ($1 = 'all' OR kind = $1)
  AND ($2 = '' OR (kind != 'image' AND instr(lower(content), lower($2)) > 0))
ORDER BY pinned DESC, created_at DESC
LIMIT 300`;

const RECENT_SQL = `
SELECT id, kind, CASE WHEN kind = 'image' THEN '' ELSE substr(content, 1, 80) END AS preview
FROM clipboard ORDER BY created_at DESC LIMIT 2`;

type S = {
  items: ClipItem[];
  recent: Recent[];
  counts: Record<Tab, number>;
  tab: Tab;
  q: string;
  selectedId: number | null;
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  setTab: (t: Tab) => void;
  setQ: (q: string) => void;
  select: (id: number) => void;
  add: (kind: ClipKind, content: string) => Promise<void>;
  getContent: (id: number) => Promise<string>;
  togglePin: (id: number) => Promise<void>;
  remove: (id: number) => Promise<void>;
  clearAll: () => Promise<void>;
};

export const useClip = create<S>((set, get) => ({
  items: [],
  recent: [],
  counts: { all: 0, text: 0, image: 0, link: 0 },
  tab: "all",
  q: "",
  selectedId: null,
  loaded: false,
  error: null,

  load: async () => {
    try {
      const { tab, q } = get();
      const db = await getDb();
      const items = await db.select<ClipItem[]>(LIST_SQL, [tab, q.trim()]);
      const recent = await db.select<Recent[]>(RECENT_SQL);
      const rows = await db.select<{ kind: ClipKind; n: number }[]>(
        "SELECT kind, COUNT(*) AS n FROM clipboard GROUP BY kind"
      );
      const counts: Record<Tab, number> = { all: 0, text: 0, image: 0, link: 0 };
      for (const r of rows) {
        counts[r.kind] = r.n;
        counts.all += r.n;
      }
      const cur = get().selectedId;
      set({
        items,
        recent,
        counts,
        loaded: true,
        error: null,
        selectedId: items.some((i) => i.id === cur) ? cur : items[0]?.id ?? null,
      });
    } catch (e) {
      set({ error: String(e), loaded: true });
    }
  },

  setTab: (tab) => {
    set({ tab });
    get().load();
  },
  setQ: (q) => {
    set({ q });
    get().load();
  },
  select: (id) => set({ selectedId: id }),

  add: async (kind, content) => {
    const db = await getDb();
    const t = Date.now();
    const ex = await db.select<{ id: number }[]>(
      "SELECT id FROM clipboard WHERE kind = $1 AND content = $2 LIMIT 1",
      [kind, content]
    );
    if (ex.length) {
      await db.execute("UPDATE clipboard SET created_at = $1 WHERE id = $2", [t, ex[0].id]);
    } else {
      await db.execute(
        "INSERT INTO clipboard (kind, content, pinned, created_at) VALUES ($1, $2, 0, $3)",
        [kind, content, t]
      );
    }
    // keep the history small (pinned items are never removed)
    await db.execute(
      `DELETE FROM clipboard WHERE pinned = 0 AND id NOT IN
         (SELECT id FROM clipboard WHERE pinned = 0 ORDER BY created_at DESC LIMIT $1)`,
      [MAX_ITEMS]
    );
    await db.execute(
      `DELETE FROM clipboard WHERE kind = 'image' AND pinned = 0 AND id NOT IN
         (SELECT id FROM clipboard WHERE kind = 'image' AND pinned = 0 ORDER BY created_at DESC LIMIT $1)`,
      [MAX_IMAGES]
    );
    await get().load();
  },

  getContent: async (id) => {
    const db = await getDb();
    const r = await db.select<{ content: string }[]>("SELECT content FROM clipboard WHERE id = $1", [id]);
    return r[0]?.content ?? "";
  },

  togglePin: async (id) => {
    const it = get().items.find((i) => i.id === id);
    if (!it) return;
    const db = await getDb();
    await db.execute("UPDATE clipboard SET pinned = $1 WHERE id = $2", [it.pinned ? 0 : 1, id]);
    await get().load();
  },

  remove: async (id) => {
    const db = await getDb();
    await db.execute("DELETE FROM clipboard WHERE id = $1", [id]);
    await get().load();
  },

  clearAll: async () => {
    const db = await getDb();
    await db.execute("DELETE FROM clipboard WHERE pinned = 0");
    await get().load();
  },
}));