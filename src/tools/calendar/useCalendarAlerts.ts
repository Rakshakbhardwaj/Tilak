import { useEffect } from "react";
import { getDb } from "../../lib/db";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";
import { ymd } from "./calendarUtils";

// Alerts on the closed notch 10 minutes before a timed event
export function useCalendarAlerts() {
  const on = useSettings((s) => s.liveCalendar);

  useEffect(() => {
    if (!on) return;
    let alive = true;

    const check = async () => {
      try {
        const db = await getDb();
        const now = Date.now();
        const rows = await db.select<{ id: number; title: string; day: string; start_min: number }[]>(
          `SELECT id, title, day, start_min FROM events
           WHERE notified = 0 AND start_min IS NOT NULL AND day BETWEEN $1 AND $2`,
          [ymd(new Date(now - 864e5)), ymd(new Date(now + 864e5))]
        );
        for (const r of rows) {
          const [y, m, d] = r.day.split("-").map(Number);
          const start = new Date(y, m - 1, d, 0, r.start_min).getTime();
          const diff = start - now;
          if (diff > 10 * 60000) continue;
          await db.execute("UPDATE events SET notified = 1 WHERE id = $1", [r.id]);
          if (!alive || diff < -60 * 60000) continue; // too old: do not alert
          const when = diff <= 60000 ? "now" : `in ${Math.round(diff / 60000)} min`;
          useNotch.getState().showEvent(`📅 ${r.title} · ${when}`);
        }
      } catch {
        /* database busy: try again in 30 s */
      }
    };

    check();
    const id = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [on]);
}