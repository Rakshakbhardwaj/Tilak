import { create } from "zustand";
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getDb } from "../../lib/db";

export const dayStr = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA"); // 2026-12-09
};

// "rev" goes up whenever new data is saved, so screens know to reload
export const useScreen = create<{ rev: number }>(() => ({ rev: 0 }));
const bump = () => useScreen.setState((s) => ({ rev: s.rev + 1 }));

// Moves the seconds counted by Rust into the database
export async function drain() {
  try {
    const rows = await invoke<[string, number][]>("screentime_drain");
    if (!rows.length) return;
    const db = await getDb();
    const day = dayStr();
    for (const [app, sec] of rows) {
      await db.execute(
        `INSERT INTO screentime (day, app, seconds) VALUES ($1, $2, $3)
         ON CONFLICT(day, app) DO UPDATE SET seconds = seconds + excluded.seconds`,
        [day, app, sec]
      );
    }
    bump();
  } catch (e) {
    console.warn("Screen time save failed:", e);
  }
}

export async function clearScreenData() {
  const db = await getDb();
  await db.execute("DELETE FROM screentime");
  bump();
}

// Runs all the time in the notch window
export function useScreenTracker() {
  useEffect(() => {
    getDb()
      .then((db) => db.execute("DELETE FROM screentime WHERE day < $1", [dayStr(-90)]))
      .catch(() => {});
    const id = setInterval(drain, 10000);
    return () => clearInterval(id);
  }, []);
}

export type DayBar = { day: string; label: string; short: string; sec: number };
export type ScreenData = {
  todaySec: number;
  apps: { app: string; seconds: number }[];
  week: DayBar[];
  avgSec: number;
};
const EMPTY: ScreenData = { todaySec: 0, apps: [], week: [], avgSec: 0 };

export function useScreenData(): ScreenData {
  const rev = useScreen((s) => s.rev);
  const [d, setD] = useState<ScreenData>(EMPTY);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const db = await getDb();
        const apps = await db.select<{ app: string; seconds: number }[]>(
          "SELECT app, seconds FROM screentime WHERE day = $1 ORDER BY seconds DESC",
          [dayStr()]
        );
        const days = await db.select<{ day: string; s: number }[]>(
          "SELECT day, SUM(seconds) AS s FROM screentime WHERE day >= $1 GROUP BY day",
          [dayStr(-6)]
        );
        const map = new Map(days.map((r) => [r.day, r.s]));
        const week: DayBar[] = [];
        for (let i = -6; i <= 0; i++) {
          const dt = new Date();
          dt.setDate(dt.getDate() + i);
          week.push({
            day: dayStr(i),
            label: dt.toLocaleDateString("en-GB", { weekday: "narrow" }),
            short: dt.toLocaleDateString("en-GB", { weekday: "short" }),
            sec: map.get(dayStr(i)) ?? 0,
          });
        }
        const used = week.filter((w) => w.sec > 0);
        const avgSec = used.length ? Math.round(used.reduce((a, w) => a + w.sec, 0) / used.length) : 0;
        const todaySec = apps.reduce((a, r) => a + r.seconds, 0);
        if (alive) setD({ todaySec, apps, week, avgSec });
      } catch {
        /* database not ready yet */
      }
    })();
    return () => {
      alive = false;
    };
  }, [rev]);

  return d;
}