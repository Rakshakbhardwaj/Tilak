import { create } from "zustand";
import type { ToolId } from "./notchStore";
import { DEFAULT_DOCK } from "../notch/tools";
import { DEFAULT_HOME, type WidgetId } from "../lib/widgets";
import { persist, createJSONStorage } from "zustand/middleware";
import { sqliteStorage } from "../lib/sqliteStorage";

export type EdgeEffect = "off" | "comet" | "twin" | "breath";
export type Visibility = "always" | "smart" | "minimal";
export type SmartStyle = "notch" | "island";
export type Shape = "compact" | "standard" | "wide";
export type EyeStyle = "classic" | "nightfury" | "sasuke" | "gojo";
export type ThemeId = "pure" | "ember" | "vivid" | "silver";
export type ShadowLevel = "none" | "subtle" | "medium" | "deep";
export type SoftEdge = "none" | "low" | "medium" | "high";

export type Settings = {
  // notch
  edgeEffect: EdgeEffect;
  edgeColor: string;
  edgeSpeed: number;
  visibility: Visibility;
  smartStyle: SmartStyle;
  eyes: boolean;
  eyeStyle: EyeStyle;
  shape: Shape;
  size: number;
  layout: "corners" | "center";
  openOn: "hover" | "click";
  closeDelay: 1000 | 1500 | 2000; // ms the open notch waits after the mouse leaves
  display: number;
  showNotch: boolean;
  // general
  shortcut: string;
  timeFormat: "system" | "12" | "24";
  tempUnit: "c" | "f";
  windUnit: "kmh" | "mph";
  language: "en";
  // appearance
  theme: ThemeId;
  closedOpacity: number;
  outline: boolean;
  outlineWidth: 1 | 2 | 3;
  tintWallpaper: boolean;
  wallpaperColor: string;
  shadow: ShadowLevel;
  softEdge: SoftEdge;
  reducedEffects: boolean;
  // modules
  dock: ToolId[];
  dockPos: "top" | "bottom" | "left" | "right";
  dockHover: boolean;
  homeWidgets: WidgetId[];
  // live activities
  liveMusic: boolean;
  liveBrowserMedia: boolean;
  musicColor: string;
  liveCharging: boolean;
  liveVolume: boolean;
  liveCopied: boolean;
  hideCopiedText: boolean;
  liveRunningTimers: boolean;
  liveTimers: boolean;
  liveCalendar: boolean;
  reminderWhere: "notch" | "both";
  eventDuration: 2 | 3 | 5; // seconds
  clipPause: boolean;
  trackScreenTime: boolean;
  screenLimitMin: number;
  shotCopy: boolean;
  weekStart: "mon" | "sun";
  showHolidays: boolean;
  onboarded: boolean;
  dnd: boolean;
  position: "top" | "floating";
  notchWidth: number;
  historyAlign: "left" | "right";
  glowStrength: number;
  glowSpread: number;
  tilakEnabled: boolean;
  ultronEnabled: boolean;
  tilakModel: string;
  ultronModel: string;
  aiUserName: string;
  aiSize: "compact" | "standard" | "large";
  aiAlign: "center" | "left" | "right";
  aiControl: boolean;
  aiSpeak: boolean;
  tilakVoice: string;
  ultronVoice: string;
  aiRate: number;
};

export const DEFAULTS: Settings = {
  edgeEffect: "comet",
  edgeColor: "#3b82f6",
  edgeSpeed: 4,
  visibility: "always",
  smartStyle: "notch",
  eyes: false,
  eyeStyle: "classic",
  shape: "compact",
  size: 100,
  layout: "corners",
  openOn: "hover",
  closeDelay: 1500,
  display: -1,
  showNotch: true,
  shortcut: "",
  timeFormat: "system",
  tempUnit: "c",
  windUnit: "kmh",
  language: "en",
  theme: "pure",
  closedOpacity: 100,
  outline: true,
  outlineWidth: 1,
  tintWallpaper: false,
  wallpaperColor: "#8b8b9a",
  shadow: "medium",
  softEdge: "none",
  reducedEffects: false,
  dock: DEFAULT_DOCK,
  homeWidgets: DEFAULT_HOME,
  liveMusic: true,
  liveBrowserMedia: false,
  musicColor: "#fb923c",
  liveCharging: true,
  liveVolume: true,
  liveCopied: true,
  hideCopiedText: false,
  liveRunningTimers: true,
  liveTimers: true,
  liveCalendar: true,
  reminderWhere: "notch",
  eventDuration: 3,
  clipPause: false,
  trackScreenTime: true,
  screenLimitMin: 420,
  shotCopy: true,
  weekStart: "mon",
  showHolidays: true,
  onboarded: false,
  dnd: false,
  position: "top",
  notchWidth: 100,
  historyAlign: "left",
  glowStrength: 30,
  glowSpread: 30,
  dockPos: "bottom",
  dockHover: true,
  tilakEnabled: true,
  ultronEnabled: true,
  tilakModel: "gemma4:e2b",
  ultronModel: "qwen3.5:4b",
  aiUserName: "Rakshak",
  aiSize: "standard",
  aiAlign: "center",
  aiControl: true,
  aiSpeak: true,
  tilakVoice: "George",
  ultronVoice: "David",
  aiRate: 1,
  
};

type Store = Settings & {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
};

export const useSettings = create<Store>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (key, value) => set({ [key]: value } as Partial<Settings>),
      reset: () => set(DEFAULTS),
    }),
      { name: "tilak-settings", storage: createJSONStorage(() => sqliteStorage) }
  )
);