import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useClock } from "../../lib/hooks";
import { fmtTime } from "../../lib/format";
import { useSettings } from "../../stores/settingsStore";
import { useClockStore, CITIES } from "./clockStore";
import { Seg } from "../../settings/ui";

function parts(d: Date, tz?: string) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(d);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return { h: g("hour"), m: g("minute"), s: g("second") };
}

function dayLabel(d: Date, tz: string) {
  const a = Date.parse(d.toLocaleDateString("en-CA", { timeZone: tz }));
  const b = Date.parse(d.toLocaleDateString("en-CA"));
  const diff = Math.round((a - b) / 864e5);
  return diff === 0 ? "Today" : diff === 1 ? "Tomorrow" : diff === -1 ? "Yesterday" : "";
}

function Analog({ now }: { now: Date }) {
  const { h, m, s } = parts(now);
  const hand = (deg: number, len: number, w: number, color: string) => (
    <line x1="60" y1="60" x2="60" y2={60 - len} stroke={color} strokeWidth={w} strokeLinecap="round" transform={`rotate(${deg} 60 60)`} />
  );
  return (
    <svg viewBox="0 0 120 120" className="h-[190px] w-[190px]">
      <circle cx="60" cy="60" r="56" fill="rgba(255,255,255,.05)" stroke="rgba(255,255,255,.15)" strokeWidth="1.5" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line key={i} x1="60" y1="8" x2="60" y2={i % 3 === 0 ? 15 : 12} stroke="rgba(255,255,255,.5)" strokeWidth={i % 3 === 0 ? 2 : 1} transform={`rotate(${i * 30} 60 60)`} />
      ))}
      {hand(((h % 12) + m / 60) * 30, 30, 3.5, "#fff")}
      {hand((m + s / 60) * 6, 44, 2.5, "#fff")}
      {hand(s * 6, 48, 1.2, "var(--accent)")}
      <circle cx="60" cy="60" r="3" fill="var(--accent)" />
    </svg>
  );
}

export default function ClockTool() {
  const now = useClock();
  const tf = useSettings((s) => s.timeFormat);
  const { zones, analog, setAnalog, add, remove } = useClockStore();
  const [adding, setAdding] = useState(false);
  const free = CITIES.filter((c) => !zones.includes(c.tz));

  return (
    <div className="flex h-full gap-3">
      <div className="flex w-[46%] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-white/[0.06]">
        {analog ? (
          <Analog now={now} />
        ) : (
          <>
            <div className="text-[44px] font-semibold tabular-nums leading-none">{fmtTime(now, tf)}</div>
            <div className="text-[12px] tabular-nums text-white/50">{String(now.getSeconds()).padStart(2, "0")} s</div>
          </>
        )}
        <div className="text-[11px] text-white/55">
          {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </div>
        <Seg value={analog ? "a" : "d"} onChange={(v) => setAnalog(v === "a")} options={[{ v: "d", label: "Digital" }, { v: "a", label: "Analog" }]} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
          World clocks
          {zones.length < 6 && free.length > 0 && (
            <button onClick={() => setAdding((v) => !v)} className="flex items-center gap-1 normal-case hover:text-white">
              <Plus size={11} /> Add city
            </button>
          )}
        </div>

        {adding ? (
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-1 overflow-y-auto">
            {free.map((c) => (
              <button
                key={c.tz}
                onClick={() => {
                  add(c.tz);
                  setAdding(false);
                }}
                className="rounded-lg bg-white/[0.06] px-2 py-1.5 text-left text-[11px] hover:bg-white/15"
              >
                {c.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {zones.map((tz) => {
              const name = CITIES.find((c) => c.tz === tz)?.name ?? tz;
              return (
                <div key={tz} className="group flex items-center gap-2 rounded-lg bg-white/[0.05] px-2.5 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium">{name}</div>
                    <div className="text-[9px] text-white/40">{dayLabel(now, tz)}</div>
                  </div>
                  <span className="text-[16px] font-semibold tabular-nums">{fmtTime(now, tf, tz)}</span>
                  <button onClick={() => remove(tz)} title="Remove" className="hidden h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-red-500/30 group-hover:flex">
                    <X size={11} />
                  </button>
                </div>
              );
            })}
            {zones.length === 0 && <div className="pt-8 text-center text-[11px] text-white/40">Add a city to see its time</div>}
          </div>
        )}
      </div>
    </div>
  );
}