import { fmtTime } from "../../lib/format";

export const ymd = (d: Date) => d.toLocaleDateString("en-CA"); // 2026-12-10

// Dates that never move. Festivals that change every year are not guessed:
// add them as your own events.
export const HOLIDAYS: Record<string, string> = {
  "01-01": "New Year's Day",
  "01-26": "Republic Day (India)",
  "05-01": "Labour Day",
  "08-15": "Independence Day (India)",
  "10-02": "Gandhi Jayanti",
  "11-14": "Children's Day (India)",
  "12-25": "Christmas",
  "12-31": "New Year's Eve",
};
export const holidayOf = (day: string) => HOLIDAYS[day.slice(5)];

// 42 days (6 weeks) that cover the month
export function monthGrid(year: number, month: number, weekStart: "mon" | "sun") {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - (weekStart === "mon" ? 1 : 0) + 7) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - lead + i));
}

// "15:30", "9", "3pm" -> minutes after midnight, or null if it makes no sense
export function parseTime(text: string): number | null {
  const m = text.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3]?.toLowerCase();
  if (min > 59) return null;
  if (ap) {
    if (h < 1 || h > 12) return null;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
  } else if (h > 23) return null;
  return h * 60 + min;
}

export function fmtMinutes(min: number, f: "system" | "12" | "24") {
  const d = new Date();
  d.setHours(0, min, 0, 0);
  return fmtTime(d, f);
}