import { create } from "zustand";
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getDb } from "../../lib/db";
import { useSettings } from "../../stores/settingsStore";

export type Notif = { id: number; text: string; kind: string; created_at: number; read: number };

type S = {
  items: Notif[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (text: string, kind: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (id: number) => Promise<void>;
  clear: () => Promise<void>;
};

export const useNotifs = create<S>((set, get) => ({
  items: [],
  loaded: false,
  error: null,

  load: async () => {
    try {
      const db = await getDb();
      const items = await db.select<Notif[]>(
        "SELECT id, text, kind, created_at, read FROM notifications ORDER BY created_at DESC, id DESC LIMIT 200"
      );
      set({ items, loaded: true, error: null });
    } catch (e) {
      set({ error: String(e), loaded: true });
    }
  },

  add: async (text, kind) => {
    try {
      const db = await getDb();
      await db.execute("INSERT INTO notifications (text, kind, created_at, read) VALUES ($1, $2, $3, 0)", [
        text.slice(0, 200),
        kind,
        Date.now(),
      ]);
      await db.execute(
        "DELETE FROM notifications WHERE id NOT IN (SELECT id FROM notifications ORDER BY created_at DESC, id DESC LIMIT 200)"
      );
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  markAllRead: async () => {
    if (!get().items.some((i) => !i.read)) return;
    try {
      const db = await getDb();
      await db.execute("UPDATE notifications SET read = 1 WHERE read = 0");
      set((s) => ({ items: s.items.map((i) => ({ ...i, read: 1 })) }));
    } catch (e) {
      set({ error: String(e) });
    }
  },

  remove: async (id) => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM notifications WHERE id = $1", [id]);
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },

  clear: async () => {
    try {
      const db = await getDb();
      await db.execute("DELETE FROM notifications");
      await get().load();
    } catch (e) {
      set({ error: String(e) });
    }
  },
}));

// Short everyday messages are not worth keeping
const SKIP = /^(Volume|Muted|♪|Copied|Screenshot in|Charging|Unplugged|Added \d+ to shelf|Preview event)/;
const REMINDER = /^(⏰|📅|💧|Focus done|Break over|Time's up)|· done$/;

let lastText = "";
let lastAt = 0;

// Called by showEvent() every time something appears on the closed notch
export function logNotification(text: string) {
  if (SKIP.test(text)) return;
  const now = Date.now();
  if (text === lastText && now - lastAt < 5000) return;
  lastText = text;
  lastAt = now;

  const kind = REMINDER.test(text) ? "reminder" : text.startsWith("📱") ? "phone" : "info";
  useNotifs.getState().add(text, kind);

  if (kind === "reminder" && useSettings.getState().reminderWhere === "both") {
    invoke("toast", { title: "Tilak", body: text }).catch(() => {});
  }
}

export function useNotifLoad() {
  useEffect(() => {
    useNotifs.getState().load();
  }, []);
}