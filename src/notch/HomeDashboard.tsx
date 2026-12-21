import { useEffect, type ReactNode } from "react";
import { Pause, Play, Monitor, Cloud, ClipboardList, StickyNote, Timer, Sun, Clock, Sparkles } from "lucide-react";
import { useSettings } from "../stores/settingsStore";
import { useClock, useNow } from "../lib/hooks";
import { fmtTime } from "../lib/format";
import { HOME_WIDGETS, MAX_HOME_WIDGETS, type WidgetId } from "../lib/widgets";
import { useNotes, sortNotes } from "../tools/notes/notesStore";
import { useTimer, readMs, fmtMs, statusLabel } from "../tools/timer/timerStore";
import { useClip } from "../tools/clipboard/clipStore";
import { useScreenData } from "../tools/screentime/screenData";
import { appName, fmtMin, fmtDur } from "../tools/screentime/screenUtils";
import { useSysStats } from "../tools/system/sysStore";
import { pct } from "../tools/system/sysUtils";
import { useShelf } from "../tools/shelf/shelfStore";
import { Music as MusicIcon, CalendarDays } from "lucide-react";
import { useState } from "react";
import { useMusic, useMusicPoll } from "../tools/music/musicStore";
import { useWeather } from "../tools/weather/weatherStore";
import { describe, toTemp, ageText } from "../tools/weather/weatherUtils";
import { getDb } from "../lib/db";
import { ymd, fmtMinutes } from "../tools/calendar/calendarUtils";
import { Puzzle } from "lucide-react";
import { useCustom, widgetValue } from "../tools/widgets/customStore";


function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/5 bg-white/[0.07] p-2.5">
      <div className="flex items-center gap-1 text-[9px] font-medium uppercase tracking-wider text-white/45">
        {icon}
        {title}
      </div>
      <div className="mt-1 flex-1">{children}</div>
    </div>
  );
}

function Ring({ value, label, color }: { value: number; label: string; color: string }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[38px] w-[38px]">
        <svg width="38" height="38" viewBox="0 0 38 38" className="-rotate-90">
          <circle cx="19" cy="19" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="3" />
          <circle
            cx="19" cy="19" r={r} fill="none" style={{ stroke: color }} strokeWidth="3"
            strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[9px] font-semibold">
          {value}%
        </span>
      </div>
      <span className="text-[8px] text-white/45">{label}</span>
    </div>
  );
}

function ScreenTime() {
  const d = useScreenData();
  const max = Math.max(1, ...d.week.map((w) => w.sec));
  const top = d.apps[0];
  return (
    <Card title="Screen time" icon={<Monitor size={10} />}>
      <div className="text-[22px] font-semibold leading-tight">{fmtMin(Math.floor(d.todaySec / 60))}</div>
      <div className="truncate text-[9px] text-white/50">
        {top ? `${appName(top.app)} · ${fmtDur(top.seconds)}` : "Nothing tracked yet"}
      </div>
      <div className="mt-1.5 flex h-3 items-end gap-[3px]">
        {(d.week.length ? d.week : Array.from({ length: 7 }, () => ({ sec: 0 }))).map((w, i) => (
          <div
            key={i}
            className="w-[5px] rounded-sm"
            style={{
              height: 2 + (w.sec / max) * 10,
              background: i === 6 ? "var(--accent)" : "rgba(255,255,255,.2)",
            }}
          />
        ))}
      </div>
    </Card>
  );
}

function System() {
  const { sys } = useSysStats();
  const cpu = Math.round(sys?.cpu ?? 0);
  const ram = pct(sys?.ram_used ?? 0, sys?.ram_total ?? 0);
  const disk = pct(sys?.disk_used ?? 0, sys?.disk_total ?? 0);
  return (
    <Card title="System" icon={<Cloud size={10} />}>
      <div className="flex justify-between pt-0.5">
        <Ring value={cpu} label="CPU" color="var(--accent)" />
        <Ring value={ram} label="RAM" color="var(--accent)" />
        <Ring value={disk} label="DISK" color="var(--accent)" />
      </div>
    </Card>
  );
}

function Weather() {
  const unit = useSettings((s) => s.tempUnit);
  const { city, data } = useWeather();
  const now = useNow(true, 60000);
  if (!city || !data) {
    return (
      <Card title="Weather" icon={<Sun size={10} />}>
        <div className="text-[11px] text-white/50">{city ? "Loading…" : "Open Weather and pick a city"}</div>
      </Card>
    );
  }
  const d = describe(data.current.code, data.current.isDay);
  return (
    <Card title="Weather" icon={<d.Icon size={10} />}>
      <div className="text-[26px] font-semibold leading-tight">
        {toTemp(data.current.temp, unit)}°{unit === "f" ? "F" : "C"}
      </div>
      <div className="truncate text-[10px] text-white/60">{d.label} · {city.name}</div>
      <div className="text-[9px] text-white/35">Updated {ageText(data.fetchedAt, now)}</div>
    </Card>
  );
}

function Focus() {
  const t = useTimer();
  const stop = t.mode === "stopwatch";
  const now = useNow(t.running, stop ? 100 : 250);
  const ms = readMs(t, now);
  return (
    <Card title="Focus" icon={<Timer size={10} />}>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[24px] font-semibold leading-tight tabular-nums">{fmtMs(ms, !stop)}</div>
          <div className="text-[9px] text-white/50">{statusLabel(t, ms)}</div>
        </div>
        <button
          onClick={t.running ? t.pause : t.start}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
        >
          {t.running ? <Pause size={13} /> : <Play size={13} />}
        </button>
      </div>
    </Card>
  );
}

function Clipboard() {
  const { recent, loaded, load } = useClip();
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);
  return (
    <Card title="Clipboard" icon={<ClipboardList size={10} />}>
      <div className="space-y-1 text-[10px] text-white/80">
        {recent.map((r) => (
          <div key={r.id} className="truncate rounded bg-white/5 px-1.5 py-0.5">
            {r.kind === "image" ? "Image" : r.preview.replace(/\s+/g, " ").trim()}
          </div>
        ))}
        {loaded && recent.length === 0 && <div className="text-white/45">Nothing copied yet</div>}
      </div>
    </Card>
  );
}
function Notes() {
  const { notes, loaded, load } = useNotes();
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);
  const top = sortNotes(notes)[0];
  const name = top ? top.title.trim() || top.body.trim().split("\n")[0] || "Untitled" : "";
  return (
    <Card title="Notes" icon={<StickyNote size={10} />}>
      {top ? (
        <>
          <div className="truncate text-[12px] font-semibold">{name}</div>
          <div className="text-[9px] text-white/50">
            {notes.length} note{notes.length === 1 ? "" : "s"}
          </div>
        </>
      ) : (
        <div className="text-[11px] text-white/50">No notes yet</div>
      )}
    </Card>
  );
}

function ClockCard() {
  const now = useClock();
  const f = useSettings((s) => s.timeFormat);
  return (
    <Card title="Clock" icon={<Clock size={10} />}>
      <div className="text-[24px] font-semibold leading-tight">{fmtTime(now, f)}</div>
      <div className="text-[10px] text-white/50">
        {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}
      </div>
    </Card>
  );
}

function ShelfCard() {
  const { items, loaded, load } = useShelf();
  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);
  return (
    <Card title="File Shelf" icon={<Sparkles size={10} />}>
      <div className="text-[22px] font-semibold leading-tight">{items.length}</div>
      <div className="truncate text-[9px] text-white/50">{items[0]?.name ?? "Drop files on the notch"}</div>
    </Card>
  );
}

function NowPlayingCard() {
  useMusicPoll(true);
  const { media, control } = useMusic();
  return (
    <Card title="Now playing" icon={<MusicIcon size={10} />}>
      {media ? (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[12px] font-semibold">{media.title}</div>
            <div className="truncate text-[9px] text-white/50">{media.artist}</div>
          </div>
          <button onClick={() => control("toggle")} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
            {media.playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
        </div>
      ) : (
        <div className="text-[11px] text-white/50">Nothing playing</div>
      )}
    </Card>
  );
}

function CalendarCard() {
  const tf = useSettings((s) => s.timeFormat);
  const [next, setNext] = useState<{ title: string; day: string; start_min: number | null } | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const db = await getDb();
        const rows = await db.select<{ title: string; day: string; start_min: number | null }[]>(
          "SELECT title, day, start_min FROM events WHERE day >= $1 ORDER BY day, start_min IS NULL DESC, start_min LIMIT 8",
          [ymd(new Date())]
        );
        const d = new Date();
        const today = ymd(d);
        const mins = d.getHours() * 60 + d.getMinutes();
        const up = rows.find((r) => r.day > today || r.start_min === null || r.start_min >= mins);
        if (alive) setNext(up ?? null);
      } catch {
        if (alive) setNext(null);
      }
    };
    load();
    const id = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  const day = next ? (next.day === ymd(new Date()) ? "Today" : new Date(next.day + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })) : "";
  return (
    <Card title="Calendar" icon={<CalendarDays size={10} />}>
      {next ? (
        <>
          <div className="truncate text-[12px] font-semibold">{next.title}</div>
          <div className="text-[9px] text-white/50">
            {day}{next.start_min !== null ? ` · ${fmtMinutes(next.start_min, tf)}` : ""}
          </div>
        </>
      ) : (
        <div className="text-[11px] text-white/50">{next === undefined ? "…" : "No upcoming events"}</div>
      )}
    </Card>
  );
}
function CustomCard() {
  const { items, bump } = useCustom();
  const shown = items.filter((i) => i.home).slice(0, 3);
  return (
    <Card title="Custom" icon={<Puzzle size={10} />}>
      <div className="space-y-1">
        {shown.map((w) => (
          <div key={w.id} className="flex items-center justify-between gap-2 text-[10px]">
            <span className="truncate text-white/55">{w.name}</span>
            <span className="flex items-center gap-1 font-semibold">
              <span className="truncate">{widgetValue(w)}</span>
              {w.type === "counter" && (
                <button onClick={() => bump(w.id, 1)} className="flex h-4 w-4 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">+</button>
              )}
            </span>
          </div>
        ))}
        {shown.length === 0 && <div className="text-[11px] text-white/50">Pin a widget with "Show on Home"</div>}
      </div>
    </Card>
  );
}

function Soon({ id }: { id: WidgetId }) {
  const label = HOME_WIDGETS.find((w) => w.id === id)?.label ?? id;
  return (
    <Card title={label} icon={<Sparkles size={10} />}>
      <div className="text-[11px] text-white/50">Coming soon</div>
    </Card>
  );
}

function Widget({ id }: { id: WidgetId }) {
  switch (id) {
    case "screentime": return <ScreenTime />;
    case "system": return <System />;
    case "weather": return <Weather />;
    case "focus": return <Focus />;
    case "clipboard": return <Clipboard />;
    case "notes": return <Notes />;
    case "clock": return <ClockCard />;
    default: return <Soon id={id} />;
    case "shelf": return <ShelfCard />;
    case "nowplaying": return <NowPlayingCard />;
    case "calendar": return <CalendarCard />;
    case "custom": return <CustomCard />;
  }
}

export default function HomeDashboard() {
  const ids = useSettings((s) => s.homeWidgets).slice(0, MAX_HOME_WIDGETS);
  return (
    <div className="grid h-full grid-cols-3 grid-rows-2 gap-2">
      {ids.map((id) => (
        <Widget key={id} id={id} />
      ))}
    </div>
  );
} 