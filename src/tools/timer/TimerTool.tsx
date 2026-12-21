import { useEffect, useState, type ReactNode } from "react";
import {
  Play, Pause, RotateCcw, SkipForward, Flag, Plus, Minus, Timer, Hourglass, Watch, GlassWater, Copy,
} from "lucide-react";
import { useNow } from "../../lib/hooks";
import { Toggle } from "../../settings/ui";
import {
  useTimer, readMs, totalMs, fmtMs, fmtSw, statusLabel, phaseLen, phaseName,
  COUNTDOWN_PRESETS, type Mode,
} from "./timerStore";
import { useWater } from "./waterStore";

type Tab = Mode | "water";

function Ring({ frac, color, children, onWheel }: { frac: number; color: string; children: ReactNode; onWheel?: (up: boolean) => void }) {
  const R = 56;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative h-[150px] w-[150px] shrink-0" onWheel={(e) => onWheel?.(e.deltaY < 0)}>
      <svg width="150" height="150" viewBox="0 0 140 140" className="-rotate-90">
        <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="7" />
        <circle
          cx="70" cy="70" r={R} fill="none" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, Math.max(0, frac)))}
          style={{ stroke: color, transition: "stroke-dashoffset .25s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

function Stepper({ label, value, unit = "", onChange }: { label: string; value: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-white/60">{label}</span>
      <div className="flex items-center gap-1.5">
        <button onClick={() => onChange(value - 1)} className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
          <Minus size={10} />
        </button>
        <span className="w-9 text-center tabular-nums">{value}{unit}</span>
        <button onClick={() => onChange(value + 1)} className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
          <Plus size={10} />
        </button>
      </div>
    </div>
  );
}

function Round({ onClick, title, children, big, disabled }: { onClick: () => void; title: string; children: ReactNode; big?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick} title={title} disabled={disabled}
      className={`flex items-center justify-center rounded-full transition disabled:opacity-30 ${
        big ? "h-10 w-10 bg-[var(--accent)] text-black hover:scale-105" : "h-8 w-8 bg-white/10 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}

export default function TimerTool() {
  const t = useTimer();
  const w = useWater();
  const [tab, setTab] = useState<Tab>(t.mode);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => { t.loadDone(); }, []);

  const stop = t.mode === "stopwatch";
  const now = useNow(t.running, stop ? 50 : 250);
  const nowW = useNow(tab === "water", 30000);
  const ms = readMs(t, now);
  const total = totalMs(t);

  const pickTab = (x: Tab) => {
    if (x !== "water") {
      if (t.running && x !== t.mode) return; // finish or pause first
      if (x !== t.mode) t.setMode(x);
    }
    setTab(x);
  };

  const onTimerTab = tab !== "water" && tab === t.mode;
  const color = t.mode === "pomodoro" && t.phase !== "focus" ? "#22c55e" : "var(--accent)";
  const nextInMin = w.nextAt ? Math.max(0, Math.round((w.nextAt - nowW) / 60000)) : null;

  const left: { id: Tab; label: string; sub: string; Icon: typeof Timer }[] = [
    { id: "pomodoro", label: "Pomodoro", sub: `${String(t.focusMin).padStart(2, "0")}:00 · Focus ${(t.sessions % t.cycles) + 1} of ${t.cycles}`, Icon: Timer },
    { id: "countdown", label: "Countdown", sub: fmtMs(t.countdownMin * 60000), Icon: Hourglass },
    { id: "stopwatch", label: "Stopwatch", sub: "00:00:00.00", Icon: Watch },
    { id: "water", label: "Water", sub: `${w.count} / ${w.goal}`, Icon: GlassWater },
  ];

  const commitEdit = () => {
    const v = parseInt(draft, 10);
    if (!Number.isNaN(v)) t.setCountdown(v);
    setEditing(false);
  };

  /* ---------------- centre ---------------- */
  let center: ReactNode = null;
  if (tab === "water") {
    center = (
      <Ring frac={w.count / w.goal} color="var(--accent)">
        <div className="text-3xl font-semibold tabular-nums">{w.count} / {w.goal}</div>
        <div className="text-[10px] text-white/50">glasses today</div>
      </Ring>
    );
  } else if (onTimerTab && tab === "stopwatch") {
    center = <div className="w-[170px] shrink-0 text-center text-[26px] font-semibold tabular-nums">{fmtSw(ms)}</div>;
  } else if (onTimerTab) {
    const text = fmtMs(ms, true);
    center = (
      <Ring
        frac={total > 0 ? ms / total : 0}
        color={color}
        onWheel={tab === "countdown" && !t.running ? (up) => t.setCountdown(t.countdownMin + (up ? 1 : -1)) : undefined}
      >
        {editing ? (
          <input
            autoFocus type="number" min={1} max={600} value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => e.key === "Enter" && commitEdit()}
            className="w-16 rounded bg-white/10 text-center text-2xl outline-none"
          />
        ) : (
          <button
            disabled={tab !== "countdown" || t.running}
            onClick={() => { setDraft(String(t.countdownMin)); setEditing(true); }}
            className="font-semibold tabular-nums"
            style={{ fontSize: text.length > 5 ? 22 : 30 }}
          >
            {text}
          </button>
        )}
        <div className="mt-0.5 text-[10px] text-white/50">{statusLabel(t, ms)}</div>
      </Ring>
    );
  }

  /* ---------------- right ---------------- */
  let right: ReactNode = null;
  if (tab === "water") {
    right = (
      <>
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: Math.min(w.goal, 12) }).map((_, i) => (
            <GlassWater key={i} size={18} className={i < w.count ? "text-[var(--accent)]" : "text-white/25"} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Round onClick={() => w.add(-1)} title="Remove a glass"><Minus size={14} /></Round>
          <Round onClick={() => w.add(1)} title="Add a glass" big><Plus size={16} /></Round>
        </div>
        <Stepper label="Every" value={w.everyMin} unit="m" onChange={w.setEvery} />
        <Stepper label="Goal" value={w.goal} onChange={w.setGoal} />
        <div className="flex items-center justify-between text-[11px]">
          <div>
            <div className="text-white/60">Reminders</div>
            {w.remindersOn && nextInMin !== null && <div className="text-[9px] text-white/40">Next in {nextInMin} min</div>}
          </div>
          <Toggle on={w.remindersOn} onChange={w.setReminders} />
        </div>
        <div className="mt-auto flex items-end justify-between gap-1">
          {w.week.map((d, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
              <div className="flex h-8 w-full items-end rounded bg-white/[0.06]">
                <div className="w-full rounded bg-[var(--accent)]" style={{ height: `${Math.min(100, (d.count / w.goal) * 100)}%` }} />
              </div>
              <span className="text-[8px] text-white/40">{d.label}</span>
            </div>
          ))}
        </div>
      </>
    );
  } else if (onTimerTab && tab === "pomodoro") {
    const nextPhase = t.phase === "focus" ? ((t.sessions + 1) % t.cycles === 0 ? "long" : "break") : "focus";
    right = (
      <>
        <div>
          <div className="text-sm font-semibold">
            {t.phase === "focus" ? `Focus ${(t.sessions % t.cycles) + 1} of ${t.cycles}` : phaseName(t.phase)}
          </div>
          <div className="text-[10px] text-white/45">{phaseName(nextPhase)} {fmtMs(phaseLen(t, nextPhase))} next</div>
        </div>
        <div className="flex items-center gap-2">
          <Round big onClick={t.running ? t.pause : t.start} title={t.running ? "Pause" : "Start"}>
            {t.running ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}
          </Round>
          <Round onClick={t.reset} title="Reset"><RotateCcw size={14} /></Round>
          <Round onClick={t.skip} title="Skip phase"><SkipForward size={14} /></Round>
        </div>
        <div className={`space-y-1.5 ${t.running ? "pointer-events-none opacity-40" : ""}`}>
          <Stepper label="Focus" value={t.focusMin} unit="m" onChange={(v) => t.setCfg("focusMin", v)} />
          <Stepper label="Break" value={t.breakMin} unit="m" onChange={(v) => t.setCfg("breakMin", v)} />
          <Stepper label="Long" value={t.longMin} unit="m" onChange={(v) => t.setCfg("longMin", v)} />
          <Stepper label="Cycles" value={t.cycles} onChange={(v) => t.setCfg("cycles", v)} />
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-white/60">Auto-start next</span>
          <Toggle on={t.autoStart} onChange={t.setAuto} />
        </div>
        <div className="text-[10px] text-white/40">{t.doneToday} completed today</div>
      </>
    );
  } else if (onTimerTab && tab === "countdown") {
    const all = [...COUNTDOWN_PRESETS, ...t.saved];
    right = (
      <>
        <input
          value={t.label} onChange={(e) => t.setLabel(e.target.value)}
          placeholder="Add a label · optional"
          className="rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11px] outline-none placeholder:text-white/35 focus:bg-white/10"
        />
        <div className={`flex flex-wrap gap-1 ${t.running ? "pointer-events-none opacity-40" : ""}`}>
          {all.map((m) => (
            <button
              key={m}
              onClick={() => t.setCountdown(m)}
              onContextMenu={(e) => { e.preventDefault(); if (t.saved.includes(m)) t.removeSaved(m); }}
              title={t.saved.includes(m) ? "Right-click to remove" : ""}
              className={`rounded-full px-2.5 py-1 text-[11px] ${t.countdownMin === m ? "bg-white text-black" : "bg-white/10 text-white/70 hover:bg-white/20"}`}
            >
              {m}m
            </button>
          ))}
          <button onClick={t.savePreset} className="rounded-full border border-dashed border-white/25 px-2.5 py-1 text-[11px] text-white/60 hover:text-white">
            + Save current
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Round big onClick={t.running ? t.pause : t.start} title={t.running ? "Pause" : "Start"}>
            {t.running ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}
          </Round>
          <Round onClick={t.reset} title="Reset"><RotateCcw size={14} /></Round>
          <Round onClick={t.addMinute} title="Add 1 minute"><Plus size={14} /></Round>
        </div>
        <div className="text-[10px] text-white/40">Scroll the ring · tap the time to type minutes</div>
      </>
    );
  } else if (onTimerTab && tab === "stopwatch") {
    const copyLaps = () =>
      navigator.clipboard.writeText(
        t.laps.map((tot, i) => `Lap ${t.laps.length - i}\t${fmtSw(tot - (t.laps[i + 1] ?? 0))}\t${fmtSw(tot)}`).join("\n")
      );
    right = (
      <>
        <div className="flex items-center gap-2">
          <Round big onClick={t.running ? t.pause : t.start} title={t.running ? "Pause" : "Start"}>
            {t.running ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}
          </Round>
          <Round onClick={t.lap} title="Lap" disabled={!t.running}><Flag size={14} /></Round>
          <Round onClick={t.reset} title="Reset"><RotateCcw size={14} /></Round>
        </div>
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
          Laps
          {t.laps.length > 0 && (
            <button onClick={copyLaps} className="flex items-center gap-1 normal-case hover:text-white"><Copy size={10} /> Copy laps</button>
          )}
        </div>
        <div className="grid grid-cols-3 text-[9px] uppercase tracking-wider text-white/35">
          <span>Lap</span><span>Split</span><span>Total</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto text-[11px] tabular-nums">
          {t.laps.length === 0 && <div className="text-white/35">Start, then tap Lap to mark a split</div>}
          {t.laps.map((tot, i) => (
            <div key={tot + "-" + i} className="grid grid-cols-3 py-0.5">
              <span className="text-white/50">{t.laps.length - i}</span>
              <span>{fmtSw(tot - (t.laps[i + 1] ?? 0)).slice(3)}</span>
              <span className="text-white/60">{fmtSw(tot).slice(3)}</span>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="flex h-full gap-3">
      {/* modes */}
      <div className="flex w-[128px] shrink-0 flex-col gap-1">
        {left.map(({ id, label, sub, Icon }) => {
          const locked = id !== "water" && t.running && id !== t.mode;
          return (
            <button
              key={id}
              onClick={() => pickTab(id)}
              className={`flex items-center gap-2 rounded-xl px-2 py-2 text-left transition ${
                tab === id ? "bg-white/15" : "hover:bg-white/[0.07]"
              } ${locked ? "opacity-35" : ""}`}
            >
              <Icon size={15} className={tab === id ? "text-[var(--accent)]" : "text-white/60"} />
              <div className="min-w-0">
                <div className="text-[11px] font-medium">{label}</div>
                <div className="truncate text-[9px] text-white/45">{sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-center">{center}</div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">{right}</div>
    </div>
  );
}