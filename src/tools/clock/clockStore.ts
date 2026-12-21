import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { sqliteStorage } from "../../lib/sqliteStorage";

export const CITIES: { name: string; tz: string }[] = [
  { name: "New York", tz: "America/New_York" }, { name: "Los Angeles", tz: "America/Los_Angeles" },
  { name: "Toronto", tz: "America/Toronto" }, { name: "São Paulo", tz: "America/Sao_Paulo" },
  { name: "London", tz: "Europe/London" }, { name: "Paris", tz: "Europe/Paris" },
  { name: "Berlin", tz: "Europe/Berlin" }, { name: "Istanbul", tz: "Europe/Istanbul" },
  { name: "Moscow", tz: "Europe/Moscow" }, { name: "Cairo", tz: "Africa/Cairo" },
  { name: "Johannesburg", tz: "Africa/Johannesburg" }, { name: "Dubai", tz: "Asia/Dubai" },
  { name: "Karachi", tz: "Asia/Karachi" }, { name: "Delhi", tz: "Asia/Kolkata" },
  { name: "Singapore", tz: "Asia/Singapore" }, { name: "Hong Kong", tz: "Asia/Hong_Kong" },
  { name: "Seoul", tz: "Asia/Seoul" }, { name: "Tokyo", tz: "Asia/Tokyo" },
  { name: "Sydney", tz: "Australia/Sydney" }, { name: "Auckland", tz: "Pacific/Auckland" },
];

type S = {
  zones: string[];
  analog: boolean;
  setAnalog: (v: boolean) => void;
  add: (tz: string) => void;
  remove: (tz: string) => void;
};

export const useClockStore = create<S>()(
  persist(
    (set) => ({
      zones: ["America/New_York", "Europe/London", "Asia/Tokyo"],
      analog: false,
      setAnalog: (analog) => set({ analog }),
      add: (tz) => set((s) => (s.zones.includes(tz) || s.zones.length >= 6 ? s : { zones: [...s.zones, tz] })),
      remove: (tz) => set((s) => ({ zones: s.zones.filter((z) => z !== tz) })),
    }),
    { name: "tilak-clock", storage: createJSONStorage(() => sqliteStorage) }
  )
);