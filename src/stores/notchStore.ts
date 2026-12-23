import { create } from "zustand";
import { useSettings } from "./settingsStore";
import { logNotification } from "../tools/notifications/notifStore";

export type ToolId =
  | "home" | "clipboard" | "music" | "timer" | "calendar" | "reminders"
  | "weather" | "notes" | "shelf" | "transfer" | "screentime" | "system"
  | "quick" | "calculator" | "screenshot" | "launcher" | "notifications"
  | "widgets" | "clock" | "units" | "links" | "message" | "converter"
  | "analytics" | "aicoding" | "revenue";

export type Banner = {
  id: number;
  text: string;
  anim: "slide" | "fade" | "type" | "scroll" | "blur" | "pulse";
  speed: "slow" | "normal" | "fast";
  color: string;
  finish: "solid" | "glow" | "gradient" | "outline";
  durationMs: number; // 0 = until you clear it
};

type NotchState = {
  expanded: boolean;
  activeTool: ToolId;
  pinned: boolean;
  settingsOpen: boolean;
  event: string | null; // short message shown on the closed notch
  setExpanded: (v: boolean) => void;
  setActiveTool: (t: ToolId) => void;
  togglePinned: () => void;
  toggleSettings: () => void;
  showEvent: (text: string) => void;
  banner: Banner | null;
  showBanner: (b: Omit<Banner, "id">) => void;
  clearBanner: () => void;
  editMode: boolean;
  setEditMode: (v: boolean) => void;
  holdOpen: boolean;
};

let eventTimer: number | undefined;
let bannerTimer: number | undefined;

export const useNotch = create<NotchState>((set) => ({
  expanded: false,
  activeTool: "home",
  pinned: false,
  settingsOpen: false,
  event: null,
  banner: null,
  holdOpen: false,
setExpanded: (v) => set(v ? { expanded: true } : { expanded: false, editMode: false, holdOpen: false }),  
  editMode: false,
  setEditMode: (v) => set({ editMode: v }),
  setActiveTool: (t) => set({ activeTool: t, settingsOpen: false }),
  togglePinned: () => set((s) => ({ pinned: !s.pinned })),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  showEvent: (text) => {
    logNotification(text);
    if (useSettings.getState().dnd) return;
    set({ event: text });
    window.clearTimeout(eventTimer);
    eventTimer = window.setTimeout(
      () => set({ event: null }),
      useSettings.getState().eventDuration * 1000
    );
  },
  showBanner: (b) => {
    window.clearTimeout(bannerTimer);
    set({ banner: { ...b, id: Date.now() } });
    if (b.durationMs > 0) {
      bannerTimer = window.setTimeout(() => set({ banner: null }), b.durationMs);
    }
  },
  clearBanner: () => {
    window.clearTimeout(bannerTimer);
    set({ banner: null });
  },
}));