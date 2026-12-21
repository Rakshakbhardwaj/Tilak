import { useState } from "react";
import { Search, RefreshCw, MapPin, Droplets, Wind, Thermometer } from "lucide-react";
import { useWeather, searchCities, type City } from "./weatherStore";
import { useSettings } from "../../stores/settingsStore";
import { useNow } from "../../lib/hooks";
import { describe, toTemp, toWind, cityHour, fmtHour, isDayHour, dayName, ageText } from "./weatherUtils";

function CityPicker({ onPick, onCancel }: { onPick: (c: City) => void; onCancel?: () => void }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<City[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    if (!q.trim()) return;
    setBusy(true);
    setErr("");
    try {
      setRes(await searchCities(q.trim()));
    } catch {
      setErr("Can't reach the search service. Check your internet.");
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto flex h-full w-[360px] flex-col justify-center gap-2">
      <div className="text-center text-sm font-semibold">Choose your city</div>
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-1.5 rounded-lg bg-white/[0.07] px-2.5 py-1.5">
          <Search size={12} className="text-white/40" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && go()}
            placeholder="Type a city, then Enter"
            className="w-full bg-transparent text-[12px] outline-none placeholder:text-white/35"
          />
        </div>
        {onCancel && (
          <button onClick={onCancel} className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] hover:bg-white/20">
            Cancel
          </button>
        )}
      </div>
      {busy && <div className="text-center text-[11px] text-white/40">Searching…</div>}
      {err && <div className="text-center text-[11px] text-red-400">{err}</div>}
      {res?.length === 0 && <div className="text-center text-[11px] text-white/40">No city found</div>}
      <div className="space-y-0.5">
        {res?.map((c, i) => (
          <button key={i} onClick={() => onPick(c)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/10">
            <MapPin size={12} className="text-white/50" />
            <span className="text-[12px]">{c.name}</span>
            <span className="truncate text-[10px] text-white/40">{c.region}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function WeatherTool() {
  const { city, data, loading, error, setCity, refresh } = useWeather();
  const unit = useSettings((s) => s.tempUnit);
  const wind = useSettings((s) => s.windUnit);
  const tf = useSettings((s) => s.timeFormat);
  const now = useNow(true, 60000);
  const [changing, setChanging] = useState(false);

  if (!city || changing) {
    return (
      <CityPicker
        onPick={(c) => {
          setCity(c);
          setChanging(false);
        }}
        onCancel={city ? () => setChanging(false) : undefined}
      />
    );
  }

  if (!data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl bg-white/[0.06] text-xs text-white/50">
        {loading ? "Loading the forecast…" : error ?? "No data yet"}
        {!loading && (
          <button onClick={() => refresh(true)} className="rounded-full bg-white/15 px-3 py-1 text-[11px] hover:bg-white/25">
            Try again
          </button>
        )}
      </div>
    );
  }

  const c = data.current;
  const d = describe(c.code, c.isDay);
  const from = cityHour(data.offset, now);
  const hours = data.hourly.filter((h) => h.time >= from).slice(0, 8);
  const today = data.daily[0];

  return (
    <div className="flex h-full gap-2">
      <div className="flex w-[40%] shrink-0 flex-col rounded-2xl bg-white/[0.06] p-3">
        <div className="flex items-center justify-between text-[11px]">
          <button onClick={() => setChanging(true)} className="flex min-w-0 items-center gap-1 text-white/70 hover:text-white" title="Change city">
            <MapPin size={12} />
            <span className="truncate font-medium">{city.name}</span>
          </button>
          <button onClick={() => refresh(true)} title="Refresh" className="text-white/50 hover:text-white">
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <d.Icon size={46} className="text-[var(--accent)]" />
          <div>
            <div className="text-[40px] font-semibold leading-none">
              {toTemp(c.temp, unit)}°<span className="text-lg text-white/50">{unit === "f" ? "F" : "C"}</span>
            </div>
            <div className="text-[12px] text-white/70">{d.label}</div>
          </div>
        </div>
        <div className="mt-3 space-y-1 text-[11px] text-white/60">
          <div className="flex items-center gap-2"><Thermometer size={12} /> Feels like {toTemp(c.feels, unit)}°</div>
          <div className="flex items-center gap-2"><Droplets size={12} /> Humidity {c.humidity}%</div>
          <div className="flex items-center gap-2"><Wind size={12} /> {toWind(c.wind, wind)} {wind === "mph" ? "mph" : "km/h"}</div>
          {today && <div className="pl-5">High {toTemp(today.max, unit)}° · Low {toTemp(today.min, unit)}°</div>}
        </div>
        <div className="mt-auto text-[9px] text-white/35">
          {error ? `${error}. Showing saved data from ` : "Updated "}
          {ageText(data.fetchedAt, now)}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="rounded-2xl bg-white/[0.06] p-2.5">
          <div className="mb-1.5 text-[9px] uppercase tracking-wider text-white/40">Next hours</div>
          <div className="grid grid-cols-8 gap-1">
            {hours.map((h) => {
              const I = describe(h.code, isDayHour(h.time)).Icon;
              return (
                <div key={h.time} className="flex flex-col items-center gap-1">
                  <span className="text-[9px] text-white/45">{fmtHour(h.time, tf)}</span>
                  <I size={16} className="text-white/80" />
                  <span className="text-[11px] tabular-nums">{toTemp(h.temp, unit)}°</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto rounded-2xl bg-white/[0.06] p-2.5">
          <div className="mb-1 text-[9px] uppercase tracking-wider text-white/40">5-day forecast</div>
          {data.daily.slice(0, 6).map((dy, i) => {
            const I = describe(dy.code).Icon;
            return (
              <div key={dy.date} className="flex items-center gap-3 py-1 text-[11px]">
                <span className="w-10 text-white/70">{dayName(dy.date, i)}</span>
                <I size={15} className="text-white/80" />
                <span className="w-10 text-[10px] text-sky-300/80">{dy.rain}%</span>
                <span className="ml-auto tabular-nums text-white/50">{toTemp(dy.min, unit)}°</span>
                <span className="w-8 text-right tabular-nums">{toTemp(dy.max, unit)}°</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}