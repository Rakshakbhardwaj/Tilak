import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { invoke } from "@tauri-apps/api/core";
import { sqliteStorage } from "../../lib/sqliteStorage";

export type AppEntry = { name: string; id: string };

let cache: AppEntry[] | null = null;

export async function fetchApps(force = false): Promise<AppEntry[]> {
  if (cache && !force) return cache;
  const raw = await invoke<string>("apps_list");
  const j = JSON.parse(raw.trim() || "[]");
  const arr: { Name?: string; AppID?: string }[] = Array.isArray(j) ? j : [j];
  const seen = new Set<string>();
  const list: AppEntry[] = [];
  for (const a of arr) {
    if (!a?.Name || !a?.AppID || seen.has(a.AppID) || /uninstall/i.test(a.Name)) continue;
    seen.add(a.AppID);
    list.push({ name: a.Name, id: a.AppID });
  }
  cache = list;
  return list;
}

type S = {
  favs: string[];
  recent: string[];
  toggleFav: (id: string) => void;
  noteLaunch: (id: string) => void;
};

export const useLauncher = create<S>()(
  persist(
    (set) => ({
      favs: [],
      recent: [],
      toggleFav: (id) => set((s) => ({ favs: s.favs.includes(id) ? s.favs.filter((x) => x !== id) : [...s.favs, id].slice(-12) })),
      noteLaunch: (id) => set((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 6) })),
    }),
    { name: "tilak-launcher", storage: createJSONStorage(() => sqliteStorage) }
  )
);