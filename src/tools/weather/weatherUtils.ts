import { Sun, Moon, Cloud, CloudSun, CloudMoon, CloudRain, CloudDrizzle, CloudSnow, CloudLightning, CloudFog } from "lucide-react";

export function describe(code: number, isDay = true) {
  if (code === 0) return { label: isDay ? "Sunny" : "Clear", Icon: isDay ? Sun : Moon };
  if (code === 1) return { label: "Mostly clear", Icon: isDay ? CloudSun : CloudMoon };
  if (code === 2) return { label: "Partly cloudy", Icon: isDay ? CloudSun : CloudMoon };
  if (code === 3) return { label: "Overcast", Icon: Cloud };
  if (code === 45 || code === 48) return { label: "Fog", Icon: CloudFog };
  if (code >= 51 && code <= 57) return { label: "Drizzle", Icon: CloudDrizzle };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: "Rain", Icon: CloudRain };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Snow", Icon: CloudSnow };
  if (code >= 95) return { label: "Thunderstorm", Icon: CloudLightning };
  return { label: "Cloudy", Icon: Cloud };
}

export const toTemp = (c: number, unit: "c" | "f") => Math.round(unit === "f" ? (c * 9) / 5 + 32 : c);
export const toWind = (kmh: number, unit: "kmh" | "mph") => Math.round(unit === "mph" ? kmh * 0.621371 : kmh);

// The current hour in the city's own time zone, like "2026-12-10T14:00"
export const cityHour = (offsetSec: number, now = Date.now()) =>
  new Date(now + offsetSec * 1000).toISOString().slice(0, 13) + ":00";

export function fmtHour(t: string, f: "system" | "12" | "24") {
  const h = Number(t.slice(11, 13));
  const use12 = f === "12" || (f === "system" && !!Intl.DateTimeFormat().resolvedOptions().hour12);
  return use12 ? `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}` : `${String(h).padStart(2, "0")}:00`;
}

export const isDayHour = (t: string) => {
  const h = Number(t.slice(11, 13));
  return h >= 6 && h < 19;
};

export const dayName = (date: string, i: number) =>
  i === 0 ? "Today" : new Date(date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" });

export function ageText(ts: number, now: number) {
  const m = Math.max(0, Math.round((now - ts) / 60000));
  return m < 1 ? "just now" : m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`;
}