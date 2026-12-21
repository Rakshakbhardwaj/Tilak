import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useEffect } from "react";
import { sqliteStorage } from "../../lib/sqliteStorage";

export type City = { name: string; region: string; lat: number; lon: number };
export type Weather = {
  fetchedAt: number;
  offset: number; // city time zone, seconds from UTC
  current: { temp: number; feels: number; humidity: number; code: number; wind: number; isDay: boolean };
  hourly: { time: string; temp: number; code: number }[];
  daily: { date: string; code: number; max: number; min: number; rain: number }[];
};

async function getJson(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`Server said ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function searchCities(q: string): Promise<City[]> {
  const j = await getJson(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`
  );
  return (j.results ?? []).map((r: any) => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

type S = {
  city: City | null;
  data: Weather | null;
  loading: boolean;
  error: string | null;
  setCity: (c: City) => void;
  refresh: (force?: boolean) => Promise<void>;
};

export const useWeather = create<S>()(
  persist(
    (set, get) => ({
      city: null,
      data: null,
      loading: false,
      error: null,

      setCity: (city) => {
        set({ city, data: null, error: null });
        get().refresh(true);
      },

      refresh: async (force = false) => {
        const { city, data, loading } = get();
        if (!city || loading) return;
        if (!force && data && Date.now() - data.fetchedAt < 25 * 60000) return;
        set({ loading: true });
        try {
          const j = await getJson(
            `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
              `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
              `&hourly=temperature_2m,weather_code` +
              `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
              `&timezone=auto&forecast_days=6`
          );
          const w: Weather = {
            fetchedAt: Date.now(),
            offset: j.utc_offset_seconds ?? 0,
            current: {
              temp: j.current.temperature_2m,
              feels: j.current.apparent_temperature,
              humidity: j.current.relative_humidity_2m,
              code: j.current.weather_code,
              wind: j.current.wind_speed_10m,
              isDay: j.current.is_day === 1,
            },
            hourly: j.hourly.time.map((t: string, i: number) => ({
              time: t,
              temp: j.hourly.temperature_2m[i],
              code: j.hourly.weather_code[i],
            })),
            daily: j.daily.time.map((d: string, i: number) => ({
              date: d,
              code: j.daily.weather_code[i],
              max: j.daily.temperature_2m_max[i],
              min: j.daily.temperature_2m_min[i],
              rain: j.daily.precipitation_probability_max[i] ?? 0,
            })),
          };
          set({ data: w, loading: false, error: null });
        } catch (e) {
          set({
            loading: false,
            error: e instanceof Error && e.name === "AbortError" ? "The weather service timed out" : "Can't reach the weather service",
          });
        }
      },
    }),
    {
      name: "tilak-weather",
      storage: createJSONStorage(() => sqliteStorage),
      partialize: (s) => ({ city: s.city, data: s.data }),
    }
  )
);

// Keeps the forecast fresh in the background (every 30 minutes)
export function useWeatherRefresh() {
  const lat = useWeather((s) => s.city?.lat);
  useEffect(() => {
    if (lat === undefined) return;
    useWeather.getState().refresh();
    const id = setInterval(() => useWeather.getState().refresh(), 30 * 60000);
    return () => clearInterval(id);
  }, [lat]);
}