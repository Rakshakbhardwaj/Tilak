import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, Bell, PartyPopper } from "lucide-react";
import { useCalendar } from "./calendarStore";
import { ymd, monthGrid, holidayOf, parseTime, fmtMinutes } from "./calendarUtils";
import { useSettings } from "../../stores/settingsStore";
import { fmtTime } from "../../lib/format";
import { Seg, Toggle } from "../../settings/ui";

export default function CalendarTool() {
  const { events, due, error, load, add, remove } = useCalendar();
  const s = useSettings();
  const today = ymd(new Date());

  const [cur, setCur] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [sel, setSel] = useState(today);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");

  const grid = useMemo(() => monthGrid(cur.y, cur.m, s.weekStart), [cur, s.weekStart]);
  const from = ymd(grid[0]);
  const to = ymd(grid[41]);
  useEffect(() => {
    load(from, to);
  }, [from, to]);

  const evDays = new Set(events.map((e) => e.day));
  const dueDays = new Set(due.map((d) => ymd(new Date(d.due_at))));
  const badTime = time.trim() !== "" && parseTime(time) === null;

  const go = (delta: number) =>
    setCur((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const submit = async () => {
    const t = title.trim();
    if (!t || badTime) return;
    await add(t, sel, time.trim() ? parseTime(time) : null);
    setTitle("");
    setTime("");
  };

  const holiday = s.showHolidays ? holidayOf(sel) : undefined;
  const dayEvents = events.filter((e) => e.day === sel);
  const dayDue = due.filter((d) => ymd(new Date(d.due_at)) === sel);
  const selDate = new Date(sel + "T12:00:00");

  return (
    <div className="flex h-full gap-2">
      {/* ---------- month ---------- */}
      <div className="flex w-[52%] shrink-0 flex-col rounded-2xl bg-white/[0.06] p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[13px] font-semibold">
            {new Date(cur.y, cur.m, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => go(-1)} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10"><ChevronLeft size={14} /></button>
            <button
              onClick={() => {
                const d = new Date();
                setCur({ y: d.getFullYear(), m: d.getMonth() });
                setSel(today);
              }}
              className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] hover:bg-white/20"
            >
              Today
            </button>
            <button onClick={() => go(1)} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10"><ChevronRight size={14} /></button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[9px] text-white/35">
          {grid.slice(0, 7).map((d, i) => (
            <span key={i}>{d.toLocaleDateString("en-GB", { weekday: "narrow" })}</span>
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 gap-0.5">
          {grid.map((d) => {
            const key = ymd(d);
            const inMonth = d.getMonth() === cur.m;
            const isToday = key === today;
            const isSel = key === sel;
            return (
              <button
                key={key}
                onClick={() => setSel(key)}
                className={`relative flex flex-col items-center justify-center rounded-lg text-[11px] transition ${
                  isSel ? "bg-white/20" : "hover:bg-white/10"
                } ${inMonth ? "" : "text-white/25"} ${isToday ? "ring-1 ring-[var(--accent)]" : ""}`}
              >
                <span className={isToday ? "font-bold text-[var(--accent)]" : ""}>{d.getDate()}</span>
                <span className="absolute bottom-0.5 flex gap-[2px]">
                  {evDays.has(key) && <i className="h-[3px] w-[3px] rounded-full bg-[var(--accent)]" />}
                  {dueDays.has(key) && <i className="h-[3px] w-[3px] rounded-full bg-white" />}
                  {s.showHolidays && holidayOf(key) && <i className="h-[3px] w-[3px] rounded-full bg-amber-400" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-white/50">
          <Seg
            value={s.weekStart}
            onChange={(v) => s.set("weekStart", v)}
            options={[{ v: "mon", label: "Mon first" }, { v: "sun", label: "Sun first" }]}
          />
          <span className="flex items-center gap-1.5">Holidays <Toggle on={s.showHolidays} onChange={(v) => s.set("showHolidays", v)} /></span>
        </div>
      </div>

      {/* ---------- agenda ---------- */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-2xl bg-white/[0.06] p-2.5">
        <div className="text-[13px] font-semibold">
          {selDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="New event…"
            className="min-w-0 flex-1 rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11px] outline-none placeholder:text-white/35 focus:bg-white/10"
          />
          <input
            value={time}
            onChange={(e) => setTime(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="15:30"
            title="Optional time. Leave empty for an all-day event."
            className={`w-[54px] rounded-lg bg-white/[0.07] px-2 py-1.5 text-center text-[11px] outline-none placeholder:text-white/35 ${badTime ? "ring-1 ring-red-400" : ""}`}
          />
          <button onClick={submit} disabled={!title.trim() || badTime} className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-black disabled:opacity-30">
            <Plus size={14} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {holiday && (
            <div className="flex items-center gap-2 rounded-lg bg-amber-400/10 px-2 py-1.5 text-[11px] text-amber-300">
              <PartyPopper size={12} /> {holiday}
            </div>
          )}
          {dayEvents.map((e) => (
            <div key={e.id} className="group flex items-center gap-2 rounded-lg bg-white/[0.05] px-2 py-1.5">
              <span className="w-[52px] shrink-0 text-[10px] tabular-nums text-[var(--accent)]">
                {e.start_min === null ? "All day" : fmtMinutes(e.start_min, s.timeFormat)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px]">{e.title}</span>
              <button onClick={() => remove(e.id)} title="Delete" className="hidden h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-red-500/30 group-hover:flex">
                <Trash2 size={11} />
              </button>
            </div>
          ))}
          {dayDue.map((r) => (
            <div key={r.id} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2 py-1.5">
              <Bell size={11} className="shrink-0 text-white/50" />
              <span className={`min-w-0 flex-1 truncate text-[11px] ${r.done ? "text-white/35 line-through" : ""}`}>{r.title}</span>
              <span className="text-[10px] text-white/40">{fmtTime(new Date(r.due_at), s.timeFormat)}</span>
            </div>
          ))}
          {!holiday && dayEvents.length === 0 && dayDue.length === 0 && (
            <div className="pt-6 text-center text-[11px] text-white/35">Nothing planned. Add an event above.</div>
          )}
          {error && <div className="text-[10px] text-red-400">{error}</div>}
        </div>
        <div className="text-[9px] text-white/30">
          Dots: orange = event, white = reminder, yellow = holiday. Timed events alert 10 minutes before.
        </div>
      </div>
    </div>
  );
}