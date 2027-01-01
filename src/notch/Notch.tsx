import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Settings as SettingsIcon, Pin, ChevronDown, X, Sparkles } from "lucide-react";
import { useNotch } from "../stores/notchStore";
import { useSettings } from "../stores/settingsStore";
import { useClock, useBattery } from "../lib/hooks";
import HomeDashboard from "./HomeDashboard";
import { register, unregister } from "@tauri-apps/plugin-global-shortcut";
import { THEMES } from "../lib/themes";
import { fmtTime } from "../lib/format";
import EdgeLight from "./EdgeLight";
import Eyes from "./Eyes";
import { TOOLS } from "./tools";
import ErrorBoundary from "../components/ErrorBoundary";
import { TOOL_VIEWS } from "../tools/registry";
import RunningTimer from "../tools/timer/RunningTimer";
import { useTimer } from "../tools/timer/timerStore";
import { useReminderAlerts } from "../tools/reminders/useReminderAlerts";
import BannerView from "../tools/message/BannerView";
import { useWaterReminder } from "../tools/timer/waterStore";
import DockBar from "./DockBar";
import { useClipboardWatcher } from "../tools/clipboard/useClipboardWatcher";
import { useScreenTracker } from "../tools/screentime/screenData";
import { useVolumeWatcher } from "../tools/quick/useVolumeWatcher";
import { useShelfDrop } from "../tools/shelf/useShelfDrop";
import { useScreenshotEvents } from "../tools/screenshot/useScreenshotEvents";
import { useMusicPoll } from "../tools/music/musicStore";
import { useWeatherRefresh } from "../tools/weather/weatherStore";
import { useCalendarAlerts } from "../tools/calendar/useCalendarAlerts";
import { usePhoneEvents } from "../tools/phone/usePhoneEvents";
import { useNotifLoad } from "../tools/notifications/notifStore";
import { check } from "@tauri-apps/plugin-updater";
import MusicPill from "../tools/music/MusicPill";
import MusicCard from "../tools/music/MusicCard";
import { useMusic } from "../tools/music/musicStore";
import { useAi, useAssistantSync } from "../assistant/aiStore";
import AssistantPanel from "../assistant/AssistantPanel";

const SPRING = { type: "spring", stiffness: 320, damping: 28 } as const;
const ZOOM = 1.25;
const W_OPEN = 760;
const H_OPEN = 410;

const SHAPES = {
  compact: { w: 170, h: 30, r: 14 },
  standard: { w: 200, h: 34, r: 18 },
  wide: { w: 250, h: 38, r: 22 },
};

function Ear({ side, size, color }: { side: "left" | "right"; size: number; color: string }) {
  const left = side === "left";
  return (
    <div
      className="absolute top-0"
      style={{
        width: size,
        height: size,
        [left ? "left" : "right"]: -size,
        background: `radial-gradient(circle at ${left ? "0 100%" : "100% 100%"}, transparent ${size - 0.5}px, ${color} ${size}px)`,
      }}
    />
  );
}

function BatteryIcon({ level }: { level: number }) {
  return (
    <div className="flex items-center gap-[2px]">
      <div className="h-[11px] w-[22px] rounded-[3px] border border-white/60 p-[1px]">
        <div className="h-full rounded-[1.5px] bg-white" style={{ width: `${level}%` }} />
      </div>
      <div className="h-1 w-[2px] rounded-r bg-white/60" />
    </div>
  );
}

export default function Notch() {
  const {
    expanded, setExpanded, activeTool, setActiveTool, pinned, togglePinned,
    settingsOpen, event, banner, editMode, setEditMode, holdOpen
  } = useNotch();
  const s = useSettings();
  const ai = useAi();
  const anyAi = s.tilakEnabled || s.ultronEnabled;
  useAssistantSync();
  useEffect(() => {
    const key = "Alt+Space";
    register(key, (e) => {
      if (e.state !== "Pressed") return;
      const a = useAi.getState();
      if (a.state === "speaking") {
        // barge-in: stop talking, keep the panel open
        invoke("voice_stop").catch(() => {});
        a.setOpen(true);
        return;
      }
  a.toggle();
}).catch((err) => console.warn("Assistant shortcut failed:", err));
  }, []);
  const now = useClock();
  const battery = useBattery();
  useReminderAlerts();
  useWaterReminder();
  useClipboardWatcher();
  useScreenTracker();
  useVolumeWatcher();
  useShelfDrop();
  usePhoneEvents();
  useNotifLoad();
  useMusicPoll(s.liveMusic);
  useWeatherRefresh();
  useCalendarAlerts();
  useScreenshotEvents();
  useEffect(() => {
    invoke("clip_pause", { paused: s.clipPause }).catch(() => {});
  }, [s.clipPause]);
  useEffect(() => {
    invoke("screentime_track", { on: s.trackScreenTime }).catch(() => {});
  }, [s.trackScreenTime]);
  const timerRunning = useTimer((t) => t.running);
  const showRunning = timerRunning && s.liveRunningTimers;
  const hideTimer = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [maxApp, setMaxApp] = useState(false);
  const [aiBox, setAiBox] = useState(0);

  const media = useMusic((m) => m.media);
  const [musicOpen, setMusicOpen] = useState(false);
  const musicTimer = useRef<number | null>(null);
  const openMusic = () => {
    if (musicTimer.current) window.clearTimeout(musicTimer.current);
    setMusicOpen(true);
  };
  const closeMusic = () => {
    if (musicTimer.current) window.clearTimeout(musicTimer.current);
    musicTimer.current = window.setTimeout(() => setMusicOpen(false), 350);
  };
  useEffect(() => {
    if (!media) setMusicOpen(false);
  }, [media]);

  /* ---- Windows integrations ---- */
  useEffect(() => {
    if (s.visibility !== "smart") {
      setMaxApp(false);
      return;
    }
    let alive = true;
    const tick = async () => {
      try {
        const v = await invoke<boolean>("foreground_maximized");
        if (alive) setMaxApp(v);
      } catch {}
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [s.visibility]);

  useEffect(() => {
    invoke("place_notch", { index: s.display }).catch(() => {});
  }, [s.display]);

  useEffect(() => {
    invoke("set_notch_visible", { visible: s.showNotch }).catch(() => {});
  }, [s.showNotch]);

  useEffect(() => {
    const a = listen("notch-shown", () => useSettings.getState().set("showNotch", true));
    const b = listen("notch-hidden", () => useSettings.getState().set("showNotch", false));
    return () => {
      a.then((f) => f());
      b.then((f) => f());
    };
  }, []);
  /* global shortcut: open/close the notch from anywhere */
  useEffect(() => {
    const key = s.shortcut;
    if (!key) return;
    register(key, (e) => {
      if (e.state !== "Pressed") return;
      const n = useNotch.getState();
      n.setExpanded(!n.expanded);
    }).catch((err) => console.warn("Shortcut failed:", err));
    return () => {
      unregister(key).catch(() => {});
    };
  }, [s.shortcut]);

  /* events sent from the Settings window (Test event) */
  useEffect(() => {
    const u = listen<string>("notch-event", (e) => useNotch.getState().showEvent(e.payload));
    return () => {
      u.then((f) => f());
    };
  }, []);
  useEffect(() => {
    if (!useSettings.getState().onboarded) {
      setTimeout(() => invoke("open_settings").catch(() => {}), 800);
    }
  }, []);
  /* ---- Auto-hide ---- */
  const clearHide = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
  };
  const scheduleHide = () => {
    clearHide();
    const st = useNotch.getState();
    if (pinned || st.editMode || st.holdOpen) return;
    hideTimer.current = window.setTimeout(() => setExpanded(false), s.closeDelay);
  };
  useEffect(() => clearHide, []);
  useEffect(() => {
    if (!holdOpen && expanded && !hovered) scheduleHide();
  }, [holdOpen]);
  /* Tint outline: read the wallpaper color from Windows */
  useEffect(() => {
    if (!s.tintWallpaper) return;
    invoke<string>("wallpaper_color")
      .then((c) => useSettings.getState().set("wallpaperColor", c))
      .catch(() => {});
  }, [s.tintWallpaper]);

  /* Live activity: charging changes */
  const prevCharging = useRef<boolean | null>(null);
  useEffect(() => {
    if (!battery) return;
    if (
      prevCharging.current !== null &&
      prevCharging.current !== battery.charging &&
      s.liveCharging
    ) {
      useNotch
        .getState()
        .showEvent(battery.charging ? `Charging ${battery.level}%` : `Unplugged ${battery.level}%`);
    }
    prevCharging.current = battery.charging;
  }, [battery?.charging]);
  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        const u = await check();
        if (u) useNotch.getState().showEvent(`Update ${u.version} available`);
      } catch {}
    }, 15000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
  const reset = (e: Event) => {
    if (e.target === document) {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };
  window.addEventListener("scroll", reset, true);
  return () => window.removeEventListener("scroll", reset, true);
}, []);
  /* ---- Which resting look to use ---- */
  type Rest = "normal" | "arrow" | "mini" | "island";
  let rest: Rest = "normal";
  if (s.visibility === "minimal") rest = hovered ? "normal" : "arrow";
  else if (s.visibility === "smart" && maxApp) rest = s.smartStyle === "island" ? "island" : "mini";
  if (rest === "normal" && s.position === "floating") rest = "island";
  const sh = SHAPES[s.shape];
  const k = s.size / 100;
  const bannerOn = !!banner && !expanded && rest === "normal";
  const photoEyes = s.eyes && (s.eyeStyle === "sasuke" || s.eyeStyle === "gojo");
  const eyeIdle = s.eyes && !event && !showRunning && !bannerOn;
  const eyesOn = eyeIdle && rest === "normal";
  const islandEyes = eyeIdle && photoEyes && rest === "island";
  const EYE_BOX = photoEyes
    ? { compact: { w: 150, h: 47, r: 16 }, standard: { w: 170, h: 53, r: 18 }, wide: { w: 190, h: 59, r: 20 } }[s.shape]
    : { compact: { w: 100, h: 36, r: 16 }, standard: { w: 120, h: 40, r: 18 }, wide: { w: 140, h: 44, r: 20 } }[s.shape];
  const base = bannerOn ? { w: 340, h: 38, r: 18 } : eyesOn ? EYE_BOX : sh;

  const dims = {
    normal: { w: base.w * k * (s.notchWidth / 100), h: base.h * k, r: base.r * k, top: 0 },
    arrow: { w: 46 * k, h: 14 * k, r: 7 * k, top: 0 },
    mini: { w: 90 * k, h: 16 * k, r: 8 * k, top: 0 },
    island: islandEyes
      ? { w: 150 * k, h: 53 * k, r: 26 * k, top: 8 }
      : { w: 150 * k, h: 26 * k, r: 13 * k, top: 8 },
  }[rest];

  const musicMode = musicOpen && !expanded && rest === "normal";
  const showPill = !!media && s.liveMusic && rest === "normal" && !expanded && !musicOpen;
  const width = expanded ? W_OPEN : musicMode ? 400 : dims.w;
  const height = expanded ? H_OPEN : musicMode ? 128 : dims.h;
  const radius = expanded ? 36 : musicMode ? 24 : dims.r;
  const top = expanded ? 0 : dims.top;
  const isIsland = !expanded && rest === "island";
  const earSize = expanded ? 16 : Math.max(6, Math.min(10, dims.h * 0.6));
  /* ---- Window size follows the notch (so empty space never blocks clicks) ---- */
  const aiOn = ai.open && anyAi;
  const AI_SIZE = { compact: { w: 380, list: 110 }, standard: { w: 460, list: 170 }, large: { w: 580, list: 280 } }[s.aiSize];
  const aiShift = s.aiAlign === "left" ? -(AI_SIZE.w / 2 - 90) : s.aiAlign === "right" ? AI_SIZE.w / 2 - 90 : 0;
  const aiTop = height + top + 10;
  const baseW = (expanded ? W_OPEN : width) + 44 + (showPill ? 104 : 0);
  const winW = Math.ceil(Math.max(baseW, aiOn ? AI_SIZE.w + Math.abs(aiShift) * 2 + 44 : 0));
  const winH = Math.ceil(
    Math.max((expanded ? H_OPEN : height + top) + 36, aiOn ? aiTop + (aiBox || 240) + 28 : 0)
  );
  const curSize = useRef({ w: 0, h: 0 });
  const resizeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (resizeTimer.current) window.clearTimeout(resizeTimer.current);
    const apply = () => {
      curSize.current = { w: winW, h: winH };
      invoke("resize_notch", { width: winW, height: winH }).catch(() => {});
    };
    const c = curSize.current;
    const growing = winW > c.w || winH > c.h;
    // grow at once, shrink after the animation ends
    if (c.w === 0 || growing) apply();
    else resizeTimer.current = window.setTimeout(apply, 450);
    return () => {
      if (resizeTimer.current) window.clearTimeout(resizeTimer.current);
    };
  }, [winW, winH]);

  const time = fmtTime(now, s.timeFormat);
  const date = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  const current = TOOLS.find((t) => t.id === activeTool)!;

  /* ---- What the closed notch shows ---- */
  const closedContent = musicMode ? (
    <MusicCard />
  ) : bannerOn ? (
    <BannerView key={banner!.id} b={banner!} />
  ) : event ? (
    <span className="truncate px-3 text-[11px] font-medium">{event}</span>
  ) : rest === "arrow" ? (
    <ChevronDown size={12} className="opacity-70" />
  ) : rest === "mini" ? (
    <span className="text-[9px] font-medium">{time}</span>
  ) : showRunning && rest === "normal" ? (
    <RunningTimer />
  ) : s.eyes ? (
    <Eyes island={rest === "island"} />
  ) : (
    <div
      className={`flex w-full items-center text-[12px] font-medium ${
        s.layout === "corners" ? "justify-between px-4" : "justify-center gap-3"
      }`}
    >
      <span>{time}</span>
      <span className="flex items-center gap-1.5">
        {battery && <BatteryIcon level={battery.level} />}
        {battery && <span>{battery.level}</span>}
      </span>
    </div>
  );

  const theme = THEMES[s.theme];
  const panelBg = expanded ? theme.panel : `rgba(0,0,0,${s.closedOpacity / 100})`;
  const inkFilter = expanded && theme.light ? "invert(1) hue-rotate(180deg)" : undefined;
  const outlineColor = s.tintWallpaper ? s.wallpaperColor : "rgba(255,255,255,0.22)";
  const SHADOWS = {
    none: "",
    subtle: "0 4px 10px rgba(0,0,0,.35)",
    medium: "0 8px 18px rgba(0,0,0,.5)",
    deep: "0 12px 24px rgba(0,0,0,.65)",
  };
  const hex2 = (a: number) => Math.round(a * 255).toString(16).padStart(2, "0");
  const aiColor =
    anyAi && (ai.open || ai.state !== "idle")
      ? ai.persona === "ultron"
        ? "#ef4444"
        : ai.persona === "tilak"
          ? "#38bdf8"
          : null
      : null;
  const glowStr = aiColor ? Math.max(s.glowStrength, 45) : s.glowStrength;
  const glow =
    glowStr > 0
      ? `0 0 ${6 + s.glowSpread * 0.5}px ${s.glowSpread * 0.04}px ${aiColor ?? s.edgeColor}${hex2((glowStr / 100) * 0.75)}`
      : "";
  const boxShadow =
    [s.outline ? `inset 0 0 0 ${s.outlineWidth}px ${outlineColor}` : "", glow, expanded ? SHADOWS[s.shadow] : ""]
      .filter(Boolean)
      .join(", ") || "none";
  const SOFT = { none: 0, low: 2, medium: 4, high: 7 };
  const soft = s.reducedEffects ? 0 : SOFT[s.softEdge];
  const View = TOOL_VIEWS[activeTool];
  const bodyDir = { bottom: "flex-col", top: "flex-col-reverse", right: "flex-row", left: "flex-row-reverse" }[s.dockPos];
  return (
    <div className="relative flex justify-center" style={{ ["--accent" as string]: theme.accent }}>
      <motion.div
        className="relative"
        style={{ filter: soft ? `drop-shadow(0 0 ${soft}px rgba(0,0,0,.9))` : undefined }}
        onMouseEnter={() => {
          setHovered(true);
          clearHide();
          if (musicOpen) {
            openMusic();
            return;
          }
          if (s.openOn === "hover" && s.visibility !== "minimal") setExpanded(true);
        }}
        onMouseLeave={() => {
          setHovered(false);
          scheduleHide();
          closeMusic();
        }}
        onClick={() => {
          if (!expanded && !musicOpen) {
            if (showRunning) setActiveTool("timer");
            setExpanded(true);
          }
        }}
        animate={{ width, height, marginTop: top }}
        transition={SPRING}
      >
        {!isIsland && (
          <>
            <Ear side="left" size={earSize} color={panelBg} />
            <Ear side="right" size={earSize} color={panelBg} />
          </>
        )}

        <div
          className={`h-full w-full overflow-hidden text-white ${isIsland ? "border border-white/10" : ""}`}
          style={{
            background: panelBg,
            boxShadow,
            borderRadius: isIsland ? radius : `0 0 ${radius}px ${radius}px`,
            transition: "border-radius 0.3s",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {!expanded ? (
              <motion.div
                key="closed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
                className="flex h-full items-center justify-center"
              >
                {closedContent}
              </motion.div>
            ) : (
              <motion.div
                key="open"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                style={{ width: W_OPEN / ZOOM, height: H_OPEN / ZOOM, zoom: ZOOM, filter: inkFilter }}
                className="flex flex-col px-3 pt-2"
              >
                <div data-tauri-drag-region className="flex h-8 items-center justify-between px-1">
                  <div className="pointer-events-none flex items-center gap-3">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      {settingsOpen ? <SettingsIcon size={15} /> : <current.Icon size={15} />}
                      {settingsOpen ? "Settings" : current.label}
                    </span>
                    <span className="text-[11px] text-white/45">{date}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {anyAi && (
                      <button
                        onClick={() => useAi.getState().toggle()}
                        title="Assistant (Alt+Space)"
                        className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                          ai.open ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10"
                        }`}
                      >
                        <Sparkles size={13} />
                      </button>
                    )}
                    {editMode && (
                      <button
                        onClick={() => setEditMode(false)}
                        className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-black"
                      >
                        Done
                      </button>
                    )}
                    {battery && (
                      <span className="pointer-events-none flex items-center gap-1.5 text-white/80">
                        {battery.level}%
                        <BatteryIcon level={battery.level} />
                      </span>
                    )}
                    <button
                      onClick={togglePinned}
                      title="Keep open"
                      className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                        pinned ? "bg-emerald-400/30 text-emerald-300" : "text-white/60 hover:bg-white/10"
                      }`}
                    >
                      <Pin size={12} />
                    </button>
                    <button
                      onClick={() => invoke("open_settings")}
                      title="Settings"
                      className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                        settingsOpen ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10"
                      }`}
                    >
                      <SettingsIcon size={13} />
                    </button>
                    <button
                      onClick={() => {
                        if (pinned) togglePinned();
                        setExpanded(false);
                      }}
                      title="Close"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 transition hover:bg-red-500/70 hover:text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <div className={`mt-1.5 flex min-h-0 flex-1 gap-1.5 ${bodyDir}`}>
                  <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                    <ErrorBoundary key={activeTool}>
                      {activeTool === "home" ? (
                        <HomeDashboard />
                      ) : View ? (
                        <View />
                      ) : (
                        <div className="flex h-full items-center justify-center rounded-2xl bg-white/[0.06] text-xs text-white/50">
                          {current.label} arrives in Phase {current.phase}
                        </div>
                      )}
                    </ErrorBoundary>
                  </div>
                  <DockBar />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {!expanded && <EdgeLight radius={radius} island={isIsland} color={aiColor ?? undefined} />}
      </motion.div>
      {showPill && (
        <MusicPill left={`calc(50% + ${dims.w / 2 + 8}px)`} onEnter={openMusic} onLeave={closeMusic} />
      )}
      {aiOn && <AssistantPanel top={aiTop} width={AI_SIZE.w} listMax={AI_SIZE.list} shift={aiShift} onSize={setAiBox} />}
    </div>
  );
}