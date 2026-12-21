import type { StateStorage } from "zustand/middleware";
import { kvGet, kvSet, kvDelete } from "./db";

const timers = new Map<string, number>();

export const sqliteStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const v = await kvGet(name);
      if (v !== null) return v;
    } catch (e) {
      console.warn("SQLite read failed, using local storage:", e);
    }
    // First run: bring over settings saved by older versions
    return localStorage.getItem(name);
  },

  setItem: (name, value) => {
    const old = timers.get(name);
    if (old) window.clearTimeout(old);
    timers.set(
      name,
      window.setTimeout(async () => {
        timers.delete(name);
        try {
          await kvSet(name, value);
        } catch (e) {
          console.warn("SQLite write failed, using local storage:", e);
          localStorage.setItem(name, value);
        }
      }, 300)
    );
  },

  removeItem: async (name) => {
    try {
      await kvDelete(name);
    } catch {}
    localStorage.removeItem(name);
  },
};