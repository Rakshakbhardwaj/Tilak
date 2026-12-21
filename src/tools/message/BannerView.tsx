import { useEffect, useState, type CSSProperties } from "react";
import type { Banner } from "../../stores/notchStore";

type B = Pick<Banner, "text" | "anim" | "speed" | "color" | "finish">;
const MULT = { slow: 1.6, normal: 1, fast: 0.6 };

export default function BannerView({ b }: { b: B }) {
  const m = MULT[b.speed];
  const [shown, setShown] = useState(b.anim === "type" ? 0 : b.text.length);

  useEffect(() => {
    if (b.anim !== "type") return setShown(b.text.length);
    setShown(0);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setShown(i);
      if (i >= b.text.length) clearInterval(id);
    }, 70 * m);
    return () => clearInterval(id);
  }, [b.text, b.anim, b.speed]);

  const finish: CSSProperties =
    b.finish === "glow" ? { color: b.color, textShadow: `0 0 8px ${b.color}, 0 0 14px ${b.color}` }
    : b.finish === "gradient" ? { backgroundImage: `linear-gradient(90deg, ${b.color}, #ffffff)`, WebkitBackgroundClip: "text", color: "transparent" }
    : b.finish === "outline" ? { color: "transparent", WebkitTextStroke: `1px ${b.color}` }
    : { color: b.color };

  const anim: CSSProperties =
    b.anim === "slide" ? { animation: `bn-slide ${0.5 * m}s ease-out both` }
    : b.anim === "fade" ? { animation: `bn-fade ${0.8 * m}s ease-out both` }
    : b.anim === "blur" ? { animation: `bn-blur ${0.7 * m}s ease-out both` }
    : b.anim === "pulse" ? { animation: `bn-pulse ${1.6 * m}s ease-in-out infinite` }
    : b.anim === "scroll"
    ? { animation: `bn-scroll ${Math.max(4, b.text.length * 0.25) * m}s linear infinite`, paddingLeft: "100%" }
    : {};

  return (
    <div className="w-full overflow-hidden whitespace-nowrap px-4 text-center text-[12px] font-semibold">
      <span className="inline-block" style={{ ...finish, ...anim }}>
        {b.text.slice(0, shown) || "\u00a0"}
      </span>
    </div>
  );
}