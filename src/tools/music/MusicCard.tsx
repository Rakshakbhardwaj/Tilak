import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Play, Pause, SkipBack, SkipForward, Volume1, Volume2, Music } from "lucide-react";
import { useMusic } from "./musicStore";
import { quickIgnore } from "../quick/useVolumeWatcher";

export default function MusicCard() {
  const { media, thumb, control } = useMusic();
  const [vol, setVol] = useState(50);
  const drag = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const read = () => {
      if (!drag.current) invoke<{ level: number }>("volume_get").then((v) => setVol(v.level)).catch(() => {});
    };
    read();
    const id = setInterval(read, 2000);
    return () => clearInterval(id);
  }, []);

  const change = (v: number) => {
    setVol(v); 
    quickIgnore.until = Date.now() + 2500;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => invoke("volume_set", { level: v }).catch(() => {}), 80);
  };

  const btn = "flex h-7 w-7 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white";

  return (
    <div className="flex h-full w-full gap-3 p-3.5 text-white" onClick={(e) => e.stopPropagation()}>
      <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/10">
        {thumb ? <img src={thumb} alt="" draggable={false} className="h-full w-full object-cover" /> : <Music size={28} className="text-white/30" />}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-tight">{media?.title ?? "Nothing playing"}</div>
            <div className="truncate text-xs text-white/50">{media?.artist ?? ""}</div>
          </div>
          <div className="flex h-4 shrink-0 items-end gap-[3px]">
            {[0, 1, 2, 3, 4].map((i) => (
              <i
                key={i}
                className="beat h-4 w-[3px] origin-bottom rounded-full bg-white"
                style={{
                  transform: media?.playing ? undefined : "scaleY(.25)",
                  animation: media?.playing ? `beat ${0.7 + ((i * 37) % 5) / 10}s ease-in-out ${i * 0.11}s infinite` : "none",
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-5">
          <button className={btn} onClick={() => control("prev")} title="Previous"><SkipBack size={16} fill="currentColor" /></button>
          <button className={`${btn} h-8 w-8`} onClick={() => control("toggle")} title={media?.playing ? "Pause" : "Play"}>
            {media?.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button className={btn} onClick={() => control("next")} title="Next"><SkipForward size={16} fill="currentColor" /></button>
        </div>

        <div className="flex items-center gap-2">
          <Volume1 size={13} className="text-white/55" />
          <input
            type="range" min={0} max={100} value={vol}
            onPointerDown={() => (drag.current = true)}
            onPointerUp={() => (drag.current = false)}
            onChange={(e) => change(Number(e.target.value))}
            className="fillrange w-full"
            style={{ background: `linear-gradient(to right,#fff ${vol}%,rgba(255,255,255,.18) ${vol}%)` }}
            aria-label="Volume"
          />
          <Volume2 size={13} className="text-white/55" />
        </div>
      </div>
    </div>
  );
}