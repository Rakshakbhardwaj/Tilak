import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";
import { sqliteStorage } from "../../lib/sqliteStorage";
import { kvGet, kvSet } from "../../lib/db";

export type Mode = "pomodoro" | "countdown" | "stopwatch";
export type Phase = "focus" | "break" | "long";
export type CfgKey = "focusMin" | "breakMin" | "longMin" | "cycles";

export const COUNTDOWN_PRESETS = [5, 10, 15, 25, 45, 60];
const LIMITS: Record<CfgKey, [number, number]> = {
  focusMin: [1, 120], breakMin: [1, 60], longMin: [1, 90], cycles: [2, 10],
};
const dayKey = () => new Date().toLocaleDateString("en-CA");

export type TimerState = {
  mode: Mode;
  phase: Phase;
  sessions: number;
  focusMin: number;
  breakMin: number;
  longMin: number;
  cycles: number;
  autoStart: boolean;
  countdownMin: number;
  label: string;
  saved: number[];
  doneToday: number;
  running: boolean;
  endAt: number | null;
  remainingMs: number;
  startedAt: number | null;
  elapsedMs: number;
  laps: number[];
  setMode: (m: Mode) => void;
  setCfg: (k: CfgKey, v: number) => void;
  setAuto: (v: boolean) => void;
  setCountdown: (min: number) => void;
  addMinute: () => void;
  setLabel: (t: string) => void;
  savePreset: () => void;
  removeSaved: (m: number) => void;
  loadDone: () => Promise<void>;
  start: () => void;
  pause: () => void;
  reset: () => void;
  skip: () => void;
  lap: () => void;
  finish: () => void;
  tick: () => void;
};

/* ---------- helpers ---------- */
export function phaseLen(s: Pick<TimerState, "focusMin" | "breakMin" | "longMin">, phase: Phase) {
  return (phase === "focus" ? s.focusMin : phase === "break" ? s.breakMin : s.longMin) * 60000;
}

export function totalMs(s: TimerState) {
  if (s.mode === "stopwatch") return 0;
  if (s.mode === "countdown") return s.countdownMin * 60000;
  return phaseLen(s, s.phase);
}

export function readMs(s: TimerState, now: number) {
  if (s.mode === "stopwatch") return s.elapsedMs + (s.startedAt ? now - s.startedAt : 0);
  return s.running && s.endAt ? Math.max(0, s.endAt - now) : s.remainingMs;
}

export function fmtMs(ms: number, countdown = true, tenths = false) {
  const total = Math.max(0, countdown ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  const base = h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  return tenths ? `${base}.${Math.floor((ms % 1000) / 100)}` : base;
}

// 00:00:00.00
export function fmtSw(ms: number) {
  const t = Math.max(0, Math.floor(ms / 10));
  const cs = String(t % 100).padStart(2, "0");
  const s = Math.floor(t / 100);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}.${cs}`;
}

const PHASE_NAME: Record<Phase, string> = { focus: "Focus", break: "Break", long: "Long break" };
export const phaseName = (p: Phase) => PHASE_NAME[p];

export function statusLabel(s: TimerState, ms: number) {
  const base =
    s.mode === "pomodoro" ? PHASE_NAME[s.phase] : s.mode === "countdown" ? s.label || "Countdown" : "Stopwatch";
  if (s.running) return s.mode === "pomodoro" && s.phase === "focus" ? "Focusing" : base;
  const idle = s.mode === "stopwatch" ? ms === 0 : ms >= totalMs(s);
  return `${base} · ${idle ? "Ready" : "Paused"}`;
}

export function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.28].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      const at = ctx.currentTime + t;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      o.start(at);
      o.stop(at + 0.24);
    });
    setTimeout(() => ctx.close(), 900);
  } catch { /* no sound available */ }
}

function announce(msg: string) {
  beep();
  if (useSettings.getState().liveTimers) useNotch.getState().showEvent(msg);
}

let engine: number | undefined;
function stopEngine() {
  if (engine) window.clearInterval(engine);
  engine = undefined;
}
function startEngine() {
  stopEngine();
  engine = window.setInterval(() => useTimer.getState().tick(), 200);
}

/* ---------- store ---------- */
export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: "pomodoro",
      phase: "focus",
      sessions: 0,
      focusMin: 25,
      breakMin: 5,
      longMin: 15,
      cycles: 4,
      autoStart: false,
      countdownMin: 15,
      label: "",
      saved: [],
      doneToday: 0,
      running: false,
      endAt: null,
      remainingMs: 25 * 60000,
      startedAt: null,
      elapsedMs: 0,
      laps: [],

      setMode: (m) => {
        const s = get();
        if (s.running) return;
        set({
          mode: m, phase: "focus", endAt: null, startedAt: null, elapsedMs: 0, laps: [],
          remainingMs: m === "countdown" ? s.countdownMin * 60000 : m === "stopwatch" ? 0 : s.focusMin * 60000,
        });
      },

      setCfg: (k, v) => {
        const [lo, hi] = LIMITS[k];
        const val = Math.min(hi, Math.max(lo, Math.round(v)));
        set((s) => {
          const n = { ...s, [k]: val };
          return {
            [k]: val,
            remainingMs: !s.running && s.mode === "pomodoro" ? phaseLen(n, n.phase) : s.remainingMs,
          } as Partial<TimerState>;
        });
      },

      setAuto: (v) => set({ autoStart: v }),

      setCountdown: (min) => {
        if (get().running) return;
        const m = Math.min(600, Math.max(1, Math.round(min)));
        set({ countdownMin: m, remainingMs: m * 60000 });
      },

      addMinute: () => {
        const s = get();
        if (s.mode !== "countdown") return;
        if (s.running && s.endAt) set({ endAt: s.endAt + 60000 });
        else s.setCountdown(s.countdownMin + 1);
      },

      setLabel: (t) => set({ label: t.slice(0, 40) }),

      savePreset: () => {
        const s = get();
        if (COUNTDOWN_PRESETS.includes(s.countdownMin) || s.saved.includes(s.countdownMin)) return;
        set({ saved: [...s.saved, s.countdownMin].slice(-6) });
      },
      removeSaved: (m) => set((s) => ({ saved: s.saved.filter((x) => x !== m) })),

      loadDone: async () => {
        try {
          const v = await kvGet(`timer-done:${dayKey()}`);
          set({ doneToday: v ? Number(v) || 0 : 0 });
        } catch { /* ignore */ }
      },

      start: () => {
        const s = get();
        if (s.running) return;
        if (s.mode === "stopwatch") {
          set({ running: true, startedAt: Date.now() });
          return;
        }
        const left = s.remainingMs > 0 ? s.remainingMs : totalMs(s);
        set({ running: true, endAt: Date.now() + left, remainingMs: left });
        startEngine();
      },

      pause: () => {
        const s = get();
        if (!s.running) return;
        stopEngine();
        const now = Date.now();
        if (s.mode === "stopwatch") {
          set({ running: false, elapsedMs: s.elapsedMs + now - (s.startedAt ?? now), startedAt: null });
        } else {
          set({ running: false, remainingMs: Math.max(0, (s.endAt ?? now) - now), endAt: null });
        }
      },

      reset: () => {
        stopEngine();
        const s = get();
        set({
          running: false, endAt: null, startedAt: null, elapsedMs: 0, laps: [],
          remainingMs: s.mode === "stopwatch" ? 0 : totalMs(s),
        });
      },

      skip: () => {
        const s = get();
        if (s.mode !== "pomodoro") return;
        stopEngine();
        const next: Phase = s.phase === "focus" ? "break" : "focus";
        set({ phase: next, running: false, endAt: null, remainingMs: phaseLen(s, next) });
      },

      lap: () => {
        const s = get();
        if (!s.running || s.mode !== "stopwatch") return;
        const cur = s.elapsedMs + Date.now() - (s.startedAt ?? Date.now());
        set({ laps: [cur, ...s.laps].slice(0, 50) });
      },

      tick: () => {
        const s = get();
        if (s.running && s.endAt && Date.now() >= s.endAt) get().finish();
      },

      finish: () => {
        stopEngine();
        const s = get();
        if (s.mode === "pomodoro") {
          if (s.phase === "focus") {
            const sessions = s.sessions + 1;
            const next: Phase = sessions % s.cycles === 0 ? "long" : "break";
            const done = s.doneToday + 1;
            set({ sessions, phase: next, running: false, endAt: null, remainingMs: phaseLen(s, next), doneToday: done });
            kvSet(`timer-done:${dayKey()}`, String(done)).catch(() => {});
            announce("Focus done ✓");
          } else {
            set({ phase: "focus", running: false, endAt: null, remainingMs: phaseLen(s, "focus") });
            announce("Break over");
          }
          if (get().autoStart) get().start();
        } else {
          set({ running: false, endAt: null, remainingMs: s.countdownMin * 60000 });
          announce(s.label ? `${s.label} · done` : "Time's up");
        }
      },
    }),
    {
      name: "tilak-timer",
      storage: createJSONStorage(() => sqliteStorage),
      partialize: (s) => ({
        focusMin: s.focusMin, breakMin: s.breakMin, longMin: s.longMin, cycles: s.cycles,
        autoStart: s.autoStart, countdownMin: s.countdownMin, saved: s.saved,
      }),
      onRehydrateStorage: () => () => {
        queueMicrotask(() => {
          const s = useTimer.getState();
          if (!s.running) s.reset();
        });
      },
    }
  )
);