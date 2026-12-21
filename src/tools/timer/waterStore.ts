import { create } from "zustand";
import { useEffect } from "react";
import { kvGet, kvSet } from "../../lib/db";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";

const dayOf = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
};

type S = {
  loaded: boolean;
  count: number;
  goal: number;
  everyMin: number;
  remindersOn: boolean;
  nextAt: number | null;
  week: { label: string; count: number }[];
  load: () => Promise<void>;
  add: (n: number) => void;
  setGoal: (n: number) => void;
  setEvery: (n: number) => void;
  setReminders: (v: boolean) => void;
  remind: () => void;
};

const saveCfg = (s: S) =>
  kvSet("water-config", JSON.stringify({ goal: s.goal, everyMin: s.everyMin, remindersOn: s.remindersOn })).catch(() => {});

export const useWater = create<S>((set, get) => ({
  loaded: false,
  count: 0,
  goal: 8,
  everyMin: 45,
  remindersOn: true,
  nextAt: null,
  week: [],

  load: async () => {
    try {
      const cfg = JSON.parse((await kvGet("water-config")) ?? "{}");
      const week: S["week"] = [];
      for (let i = -6; i <= 0; i++) {
        const v = await kvGet(`water:${dayOf(i)}`);
        const d = new Date();
        d.setDate(d.getDate() + i);
        week.push({ label: d.toLocaleDateString("en-GB", { weekday: "narrow" }), count: v ? Number(v) || 0 : 0 });
      }
      const s = {
        goal: cfg.goal ?? 8,
        everyMin: cfg.everyMin ?? 45,
        remindersOn: cfg.remindersOn ?? true,
      };
      set({
        ...s,
        count: week[6].count,
        week,
        loaded: true,
        nextAt: s.remindersOn ? Date.now() + s.everyMin * 60000 : null,
      });
    } catch {
      set({ loaded: true });
    }
  },

  add: (n) => {
    const s = get();
    const count = Math.min(99, Math.max(0, s.count + n));
    const week = s.week.map((d, i) => (i === s.week.length - 1 ? { ...d, count } : d));
    set({ count, week, nextAt: s.remindersOn && n > 0 ? Date.now() + s.everyMin * 60000 : s.nextAt });
    kvSet(`water:${dayOf()}`, String(count)).catch(() => {});
  },

  setGoal: (n) => {
    set({ goal: Math.min(20, Math.max(1, n)) });
    saveCfg(get());
  },
  setEvery: (n) => {
    const everyMin = Math.min(180, Math.max(5, n));
    set({ everyMin, nextAt: get().remindersOn ? Date.now() + everyMin * 60000 : null });
    saveCfg(get());
  },
  setReminders: (v) => {
    set({ remindersOn: v, nextAt: v ? Date.now() + get().everyMin * 60000 : null });
    saveCfg(get());
  },

  remind: () => {
    const s = get();
    if (!s.remindersOn || !s.nextAt || Date.now() < s.nextAt) return;
    set({ nextAt: Date.now() + s.everyMin * 60000 });
    if (s.count < s.goal && useSettings.getState().liveTimers) useNotch.getState().showEvent("💧 Time for water");
  },
}));

// Runs all day, even when the panel is closed
export function useWaterReminder() {
  useEffect(() => {
    useWater.getState().load();
    const id = setInterval(() => useWater.getState().remind(), 30000);
    return () => clearInterval(id);
  }, []);
}