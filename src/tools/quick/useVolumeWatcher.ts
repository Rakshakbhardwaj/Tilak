import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";

// Set just before the app changes the volume itself, so it does not pop up twice
export const quickIgnore = { until: 0 };

// Shows "Volume 40%" on the closed notch when you press your keyboard volume keys
export function useVolumeWatcher() {
  const on = useSettings((s) => s.liveVolume);

  useEffect(() => {
    if (!on) return;
    let alive = true;
    let last: string | null = null;

    const tick = async () => {
      try {
        const v = await invoke<{ level: number; muted: boolean }>("volume_get");
        const key = `${v.level}:${v.muted}`;
        if (alive && last !== null && last !== key && Date.now() >= quickIgnore.until) {
          useNotch.getState().showEvent(v.muted ? "Muted 🔇" : `Volume ${v.level}%`);
        }
        last = key;
      } catch {
        /* no audio device: ignore */
      }
    };

    tick();
    const id = setInterval(tick, 1200);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [on]);
}