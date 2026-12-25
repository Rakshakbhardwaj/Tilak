import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettings } from "../stores/settingsStore";
import { RIGS } from "./eyeRigs";

type Off = { x: number; y: number };
const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/* The face stays still. Only the eyeball layers slide, and each one is
   clipped to its own eye opening so it never leaves the lids. */
function PhotoEyes({ name, island, nx, ny }: { name: "sasuke" | "gojo"; island: boolean; nx: number; ny: number }) {
  const rig = RIGS[name];
  const crop = island ? { x: 0, y: 0, w: rig.w, h: rig.h } : rig.notchCrop;
  const sx = 100 / crop.w;
  const sy = 100 / crop.h;
  const dx = nx * rig.moveX;
  const dy = ny * rig.moveY;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        style={{
          position: "absolute",
          left: `${-crop.x * sx}%`,
          top: `${-crop.y * sy}%`,
          width: `${rig.w * sx}%`,
          height: `${rig.h * sy}%`,
        }}
      >
        <img src={`/eyes/${name}-base.webp`} alt="" draggable={false} className="h-full w-full" />
        {rig.eyes.map((e, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              inset: 0,
              clipPath: `polygon(${e.poly.map(([x, y]) => `${((x / rig.w) * 100).toFixed(2)}% ${((y / rig.h) * 100).toFixed(2)}%`).join(",")})`,
            }}
          >
            <img
              src={`/eyes/${e.src}`}
              alt=""
              draggable={false}
              style={{
                position: "absolute",
                left: `${(e.iris.x / rig.w) * 100}%`,
                top: `${(e.iris.y / rig.h) * 100}%`,
                width: `${(e.iris.w / rig.w) * 100}%`,
                height: `${(e.iris.h / rig.h) * 100}%`,
                transform: `translate(${(dx / e.iris.w) * 100}%, ${(dy / e.iris.h) * 100}%)`,
                transition: "transform 110ms ease-out",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function NightFuryEye({ off }: { off: Off }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" style={{ overflow: "visible" }}>
      <defs>
        <clipPath id="clip-nf"><circle cx="12" cy="12" r="11.5" /></clipPath>
        <radialGradient id="g-nf">
          <stop offset="0%" stopColor="#d9ff5a" />
          <stop offset="60%" stopColor="#7ed321" />
          <stop offset="100%" stopColor="#1f6b16" />
        </radialGradient>
      </defs>
      <g clipPath="url(#clip-nf)">
        <circle cx="12" cy="12" r="12" fill="#0a1a08" />
        <g transform={`translate(${off.x} ${off.y})`}>
          <ellipse cx="12" cy="12" rx="10" ry="11.5" fill="url(#g-nf)" />
          <ellipse cx="12" cy="12" rx="2.3" ry="9" fill="#000" />
          <circle cx="8.5" cy="7.5" r="1.8" fill="#fff" opacity=".85" />
        </g>
      </g>
    </svg>
  );
}

export default function Eyes({ island = false }: { island?: boolean }) {
  const eyeStyle = useSettings((s) => s.eyeStyle);
  const [off, setOff] = useState<Off>({ x: 0, y: 0 });
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let alive = true;
    const id = setInterval(async () => {
      try {
        const [dx, dy] = await invoke<[number, number]>("cursor_offset");
        if (!alive) return;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 300);
        setOff({ x: (dx / d) * 3 * k, y: (dy / d) * 3 * k });
        const gx = clamp(dx / 450);
        const gy = clamp((dy - 70) / 300);
        setGaze((g) => (Math.abs(g.x - gx) < 0.02 && Math.abs(g.y - gy) < 0.02 ? g : { x: gx, y: gy }));
      } catch {
        /* ignore */
      }
    }, 40);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (eyeStyle === "sasuke" || eyeStyle === "gojo") {
    return <PhotoEyes name={eyeStyle} island={island} nx={gaze.x} ny={gaze.y} />;
  }

  if (eyeStyle === "nightfury") {
    return (
      <div className="flex items-center gap-3" style={{ animation: "blink 6s infinite" }}>
        <NightFuryEye off={off} />
        <NightFuryEye off={off} />
      </div>
    );
  }

  const Eye = () => (
    <div className="relative h-[15px] w-[12px] overflow-hidden rounded-full bg-white" style={{ animation: "blink 5s infinite" }}>
      <div
        className="absolute left-1/2 top-1/2 h-[6px] w-[6px] rounded-full bg-black"
        style={{ transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))` }}
      />
    </div>
  );
  return (
    <div className="flex items-center gap-2">
      <Eye />
      <Eye />
    </div>
  );
}
