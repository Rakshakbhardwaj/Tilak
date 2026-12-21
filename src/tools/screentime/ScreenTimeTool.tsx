import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useSettings } from "../../stores/settingsStore";
import { Toggle } from "../../settings/ui";
import { useScreenData, drain, clearScreenData } from "./screenData";
import { appName, fmtMin, fmtDur, avatarColor } from "./screenUtils";

export default function ScreenTimeTool() {
  const d = useScreenData();
  const limit = useSettings((s) => s.screenLimitMin);
  const track = useSettings((s) => s.trackScreenTime);
  const setS = useSettings((s) => s.set);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    drain();
  }, []);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  const usedMin = Math.floor(d.todaySec / 60);
  const left = limit - usedMin;
  const over = left < 0;
  const frac = Math.min(1, d.todaySec / (limit * 60));
  const R = 20;
  const C = 2 * Math.PI * R;
  const max = Math.max(1, ...d.week.map((w) => w.sec));
  const today = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="flex h-full gap-2">
      <div className="flex w-[54%] min-w-0 flex-col gap-2">
        {/* ---------- Today ---------- */}
        <div className="rounded-2xl bg-white/[0.06] p-3">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
            <span>Today</span>
            <span className="normal-case">{today}</span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <div>
              <div className="text-[28px] font-semibold leading-none tabular-nums">{fmtMin(usedMin)}</div>
              <div className="mt-1 text-[10px] text-white/50">Screen time</div>
            </div>
            <div className="flex items-center gap-2">
              <svg width="46" height="46" viewBox="0 0 46 46" className="-rotate-90">
                <circle cx="23" cy="23" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="5" />
                <circle
                  cx="23" cy="23" r={R} fill="none" strokeWidth="5" strokeLinecap="round"
                  strokeDasharray={C} strokeDashoffset={C * (1 - frac)}
                  style={{ stroke: over ? "#ef4444" : "var(--accent)", transition: "stroke-dashoffset .4s" }}
                />
              </svg>
              <div className="text-[10px] leading-tight">
                <div className={`font-semibold ${over ? "text-red-400" : ""}`}>
                  {over ? `${fmtMin(-left)} over` : `${fmtMin(left)} left`}
                </div>
                <div className="flex items-center gap-1 text-white/45">
                  of
                  <button onClick={() => setS("screenLimitMin", Math.max(30, limit - 30))} className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                    <Minus size={8} />
                  </button>
                  {fmtMin(limit)}
                  <button onClick={() => setS("screenLimitMin", Math.min(1440, limit + 30))} className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                    <Plus size={8} />
                  </button>
                  limit
                </div>
              </div>
            </div>
          </div>
          <div className="mt-1.5 text-[10px] text-white/45">
            {d.apps.length} app{d.apps.length === 1 ? "" : "s"} used
          </div>
        </div>

        {/* ---------- Last 7 days ---------- */}
        <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-3">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
            <span>Last 7 days</span>
            <span className="normal-case">
              {d.week[0]?.short}–{d.week[6]?.label}
              {d.avgSec > 0 && ` · avg ${fmtDur(d.avgSec)}`}
            </span>
          </div>
          <div className="mt-2 flex min-h-0 flex-1 items-end gap-1.5">
            {d.week.map((w, i) => (
              <div key={w.day} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5" title={`${w.short}: ${w.sec ? fmtDur(w.sec) : "no data"}`}>
                <span className="text-[8px] text-white/45">{w.sec ? fmtDur(w.sec) : ""}</span>
                <div
                  className="w-full rounded"
                  style={{
                    height: `${Math.max(4, (w.sec / max) * 70)}%`,
                    background: i === 6 ? "var(--accent)" : "rgba(255,255,255,.22)",
                  }}
                />
                <span className="text-[9px] text-white/45">{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- By app ---------- */}
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-3">
        <div className="mb-1.5 text-[10px] uppercase tracking-wider text-white/40">By app</div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
          {d.apps.map((a) => {
            const name = appName(a.app);
            const pct = d.todaySec ? Math.round((a.seconds / d.todaySec) * 100) : 0;
            return (
              <div key={a.app}>
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold"
                    style={{ background: avatarColor(name) }}
                  >
                    {name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11px]">{name}</span>
                  <span className="text-[11px] tabular-nums">{fmtDur(a.seconds)}</span>
                  <span className="w-7 text-right text-[9px] text-white/40">{pct}%</span>
                </div>
                <div className="ml-8 mt-0.5 h-[3px] rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
          {d.apps.length === 0 && (
            <div className="pt-6 text-center text-[11px] text-white/40">
              {track ? "Nothing tracked yet. Use another app for a minute." : "Tracking is off"}
            </div>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-white/50">
          <span className="flex items-center gap-1.5">
            Track <Toggle on={track} onChange={(v) => setS("trackScreenTime", v)} />
          </span>
          {confirm ? (
            <button onClick={() => { clearScreenData(); setConfirm(false); }} className="rounded-md bg-red-500/80 px-2 py-0.5 text-white hover:bg-red-500">
              Delete all data?
            </button>
          ) : (
            <button onClick={() => setConfirm(true)} className="hover:text-white">Clear data</button>
          )}
        </div>
      </div>
    </div>
  );
}