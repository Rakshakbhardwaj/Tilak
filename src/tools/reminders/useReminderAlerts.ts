import { useEffect } from "react";
import { getDb } from "../../lib/db";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";
import { useReminders } from "./remindersStore";

export function useReminderAlerts() {
  const enabled = useSettings((s) => s.liveCalendar);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;

    const check = async () => {
      try {
        const db = await getDb();
        const due = await db.select<{ id: number; title: string }[]>(
          `SELECT id, title FROM reminders
           WHERE done = 0 AND notified = 0 AND due_at IS NOT NULL AND due_at <= $1
           ORDER BY due_at`,
          [Date.now()]
        );
        if (!alive || due.length === 0) return;
        for (const r of due) {
          await db.execute("UPDATE reminders SET notified = 1 WHERE id = $1", [r.id]);
        }
        useNotch
          .getState()
          .showEvent(due.length === 1 ? `⏰ ${due[0].title}` : `⏰ ${due.length} reminders due`);
        if (useReminders.getState().loaded) useReminders.getState().load();
      } catch {
        /* database busy: try again in 15 seconds */
      }
    };

    check();
    const id = setInterval(check, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [enabled]);
}