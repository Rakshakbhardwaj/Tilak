import { useEffect, useRef, useState } from "react";
import { useSettings } from "../stores/settingsStore";

export default function EdgeLight({ radius, island, color }: { radius: number; island: boolean; color?: string }) {  const { edgeEffect, edgeColor, edgeSpeed } = useSettings();
  const col = color ?? edgeColor;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const a = 0.75;
  const r = Math.max(4, Math.min(radius, h / 2, w / 2));
  const R = r - a;
  const b = h - a;

  // Full outline, and the two halves (used by "twin comet")
  let full: string, left: string, right: string;
  if (island) {
    full = `M ${w / 2},${a} H ${w - r} A ${R} ${R} 0 0 1 ${w - a},${r} V ${h - r} A ${R} ${R} 0 0 1 ${w - r},${b} H ${r} A ${R} ${R} 0 0 1 ${a},${h - r} V ${r} A ${R} ${R} 0 0 1 ${r},${a} Z`;
    right = `M ${w / 2},${a} H ${w - r} A ${R} ${R} 0 0 1 ${w - a},${r} V ${h - r} A ${R} ${R} 0 0 1 ${w - r},${b} H ${w / 2}`;
    left = `M ${w / 2},${a} H ${r} A ${R} ${R} 0 0 0 ${a},${r} V ${h - r} A ${R} ${R} 0 0 0 ${r},${b} H ${w / 2}`;
  } else {
    full = `M ${a},0 V ${h - r} A ${R} ${R} 0 0 0 ${r},${b} H ${w - r} A ${R} ${R} 0 0 0 ${w - a},${h - r} V 0`;
    left = `M ${a},0 V ${h - r} A ${R} ${R} 0 0 0 ${r},${b} H ${w / 2}`;
    right = `M ${w - a},0 V ${h - r} A ${R} ${R} 0 0 1 ${w - r},${b} H ${w / 2}`;
  }

  const speed = Math.max(1, edgeSpeed);
  const glow = `drop-shadow(0 0 3px ${col}) drop-shadow(0 0 7px ${edgeColor})`;
  const common = {
    fill: "none",
    stroke: col,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    pathLength: 100,
  };

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0">
      {edgeEffect !== "off" && w > 0 && (
        <svg width={w} height={h} className="absolute inset-0 overflow-visible" style={{ filter: glow }}>
          {edgeEffect === "comet" && (
            <path
              d={full}
              {...common}
              strokeDasharray="14 200"
              style={{ animation: `comet ${7 / speed}s linear infinite` }}
            />
          )}
          {edgeEffect === "twin" && (
            <>
              <path
                d={left}
                {...common}
                strokeDasharray="14 200"
                style={{ animation: `twin ${3.5 / speed}s ease-in-out infinite alternate` }}
              />
              <path
                d={right}
                {...common}
                strokeDasharray="14 200"
                style={{ animation: `twin ${3.5 / speed}s ease-in-out infinite alternate` }}
              />
            </>
          )}
          {edgeEffect === "breath" && (
            <path d={full} {...common} style={{ animation: `breath ${8 / speed}s ease-in-out infinite` }} />
          )}
        </svg>
      )}
    </div>
  );
}