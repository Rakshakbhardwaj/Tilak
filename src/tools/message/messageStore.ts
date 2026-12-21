import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { sqliteStorage } from "../../lib/sqliteStorage";
import type { Banner } from "../../stores/notchStore";

type S = {
  text: string;
  anim: Banner["anim"];
  speed: Banner["speed"];
  color: string;
  finish: Banner["finish"];
  duration: 3 | 5 | 10 | "custom";
  customSec: number;
  repeat: boolean;
  set: <K extends keyof Omit<S, "set">>(k: K, v: S[K]) => void;
};

export const useMessage = create<S>()(
  persist(
    (set) => ({
      text: "",
      anim: "slide",
      speed: "normal",
      color: "#ffffff",
      finish: "solid",
      duration: 5,
      customSec: 8,
      repeat: false,
      set: (k, v) => set({ [k]: v } as Partial<S>),
    }),
    { name: "tilak-message", storage: createJSONStorage(() => sqliteStorage) }
  )
);

export const durationMs = (s: S) =>
  s.repeat ? 0 : (s.duration === "custom" ? s.customSec : s.duration) * 1000;