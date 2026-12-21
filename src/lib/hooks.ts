import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function useBattery() {
  const [b, setB] = useState<{ level: number; charging: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const p = await invoke<{ has_battery: boolean; percent: number; ac: boolean }>("power_status");
        if (!alive) return;
        const next = p.has_battery ? { level: p.percent, charging: p.ac } : null;
        setB((prev) =>
          prev?.level === next?.level && prev?.charging === next?.charging ? prev : next
        );
      } catch {
        /* ignore */
      }
    };
    tick();
    const id = setInterval(tick, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return b;
}

export function useNow(active: boolean, ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
}