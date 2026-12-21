import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettings } from "../stores/settingsStore";

type Off = { x: number; y: number };

/* =========================================================
   Bold round eyes (same style as the Night Fury eye)
   ========================================================= */
function RoundEye({ kind, side, off }: { kind: "sharingan" | "rinnegan" | "gojo"; side: "l" | "r"; off: Off }) {
  const id = `${kind}-${side}`;
  const glow = kind === "sharingan" ? "#ff2a1a" : kind === "rinnegan" ? "#b36bff" : "#4fc3ff";

  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      style={{
        overflow: "visible",
        filter: `drop-shadow(0 0 1.5px ${glow}) drop-shadow(0 0 4px ${glow})`,
        animation: kind === "gojo" ? "pulse6 2.6s ease-in-out infinite" : undefined,
      }}
    >
      <defs>
        <clipPath id={`clip-${id}`}>
          <circle cx="12" cy="12" r="11.5" />
        </clipPath>
        <radialGradient id={`sh-${id}`}>
          <stop offset="0%" stopColor="#ff8a72" />
          <stop offset="45%" stopColor="#e5231a" />
          <stop offset="85%" stopColor="#8a0707" />
          <stop offset="100%" stopColor="#3a0000" />
        </radialGradient>
        <radialGradient id={`rn-${id}`}>
          <stop offset="0%" stopColor="#f6eeff" />
          <stop offset="45%" stopColor="#bd8fff" />
          <stop offset="85%" stopColor="#6a2fd0" />
          <stop offset="100%" stopColor="#2a0f6a" />
        </radialGradient>
        <radialGradient id={`gj-${id}`}>
          <stop offset="0%" stopColor="#eafcff" />
          <stop offset="30%" stopColor="#6fd3ff" />
          <stop offset="62%" stopColor="#1f7ae6" />
          <stop offset="90%" stopColor="#0b2f95" />
          <stop offset="100%" stopColor="#04123f" />
        </radialGradient>
        {/* dark edge so the eye looks like a round ball */}
        <radialGradient id={`ball-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="65%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity=".55" />
        </radialGradient>
      </defs>

      <g clipPath={`url(#clip-${id})`}>
        <circle cx="12" cy="12" r="12" fill="#07060a" />

        {/* the iris follows the cursor */}
        <g transform={`translate(${off.x * 0.8} ${off.y * 0.8})`}>
          {/* ---------------- SHARINGAN ---------------- */}
          {kind === "sharingan" && (
            <>
              <circle cx="12" cy="12" r="11.5" fill={`url(#sh-${id})`} />
              <circle cx="12" cy="12" r="8.4" fill="none" stroke="#2a0000" strokeWidth=".7" />
              <g style={{ transformOrigin: "12px 12px", animation: "spin360 6s linear infinite" }}>
                {[0, 120, 240].map((a) => (
                  <g key={a} transform={`rotate(${a} 12 12)`}>
                    <circle cx="12" cy="5.4" r="2.1" fill="#050000" />
                    <path
                      d="M12 3.4 Q7.4 3.6 6.2 8.4"
                      stroke="#050000" strokeWidth="1.6" fill="none" strokeLinecap="round"
                    />
                  </g>
                ))}
              </g>
              <circle cx="12" cy="12" r="2.6" fill="#050000" />
            </>
          )}

          {/* ---------------- RINNEGAN ---------------- */}
          {kind === "rinnegan" && (
            <>
              <circle cx="12" cy="12" r="11.5" fill={`url(#rn-${id})`} />
              {[3.2, 5.4, 7.6, 9.8].map((r) => (
                <circle key={r} cx="12" cy="12" r={r} fill="none" stroke="#32128a" strokeWidth="1" />
              ))}
              <circle cx="12" cy="12" r="1.7" fill="#0a0218" />
            </>
          )}

          {/* ---------------- GOJO SIX EYES ---------------- */}
          {kind === "gojo" && (
            <>
              <circle cx="12" cy="12" r="11.5" fill={`url(#gj-${id})`} />
              {Array.from({ length: 24 }).map((_, i) => (
                <line
                  key={i} x1="12" y1="6.6" x2="12" y2="1.8"
                  transform={`rotate(${i * 15} 12 12)`}
                  stroke={i % 2 ? "#e9fbff" : "#0a3fb0"} strokeWidth=".5" opacity=".6"
                />
              ))}
              <circle cx="12" cy="12" r="7" fill="none" stroke="#9bf0ff" strokeWidth=".8" opacity=".8" />
              <circle cx="12" cy="12" r="3.4" fill="#021430" />
              <circle cx="12" cy="12" r="3.4" fill="none" stroke="#7fe4ff" strokeWidth=".7" />
            </>
          )}
        </g>

        {/* ball shading */}
        <circle cx="12" cy="12" r="12" fill={`url(#ball-${id})`} />

        {/* highlights barely move, so the eye looks like glass */}
        <g transform={`translate(${off.x * 0.25} ${off.y * 0.25})`}>
          <circle cx="8" cy="7.6" r="2.2" fill="#fff" opacity=".9" />
          <circle cx="15.4" cy="15.8" r=".9" fill="#fff" opacity=".6" />
        </g>
      </g>
    </svg>
  );
}

/* =========================================================
   NIGHT FURY dragon eye (unchanged)
   ========================================================= */
function NightFuryEye({ off }: { off: Off }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" style={{ overflow: "visible" }}>
      <defs>
        <clipPath id="clip-nf">
          <circle cx="12" cy="12" r="11.5" />
        </clipPath>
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

export default function Eyes() {
  const eyeStyle = useSettings((s) => s.eyeStyle);
  const [off, setOff] = useState<Off>({ x: 0, y: 0 });

  useEffect(() => {
    let alive = true;
    const id = setInterval(async () => {
      try {
        const [dx, dy] = await invoke<[number, number]>("cursor_offset");
        if (!alive) return;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 300);
        setOff({ x: (dx / d) * 3 * k, y: (dy / d) * 3 * k });
      } catch {}
    }, 50);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (eyeStyle === "classic") {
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

  if (eyeStyle === "nightfury") {
    return (
      <div className="flex items-center gap-3" style={{ animation: "blink 6s infinite" }}>
        <NightFuryEye off={off} />
        <NightFuryEye off={off} />
      </div>
    );
  }

  if (eyeStyle === "sasuke") {
    return (
      <div className="flex items-center gap-4" style={{ animation: "blink 6s infinite" }}>
        <RoundEye kind="sharingan" side="l" off={off} />
        <RoundEye kind="rinnegan" side="r" off={off} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4" style={{ animation: "blink 6s infinite" }}>
      <RoundEye kind="gojo" side="l" off={off} />
      <RoundEye kind="gojo" side="r" off={off} />
    </div>
  );
}