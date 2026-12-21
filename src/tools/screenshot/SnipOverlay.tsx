import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Img = { b64: string; w: number; h: number };
type P = { x: number; y: number };

export default function SnipOverlay() {
  const [img, setImg] = useState<Img | null>(null);
  const [a, setA] = useState<P | null>(null);
  const [b, setB] = useState<P | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    invoke<Img>("snip_image")
      .then((i) => {
        const im = new Image();
        im.onload = () => {
          setImg(i);
          requestAnimationFrame(() => invoke("snip_ready"));
        };
        im.src = `data:image/jpeg;base64,${i.b64}`;
      })
      .catch(() => invoke("snip_cancel"));

    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") invoke("snip_cancel");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  if (!img) return <div className="fixed inset-0 bg-black" />;

  const sel = a && b ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) } : null;
  const k = img.w / window.innerWidth; // screen pixels per page pixel

  const finish = () => {
    if (!sel || busy.current) return;
    if (sel.w * k < 4 || sel.h * k < 4) {
      setA(null);
      setB(null);
      return;
    }
    busy.current = true;
    invoke("snip_finish", { x: sel.x * k, y: sel.y * k, w: sel.w * k, h: sel.h * k }).catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 cursor-crosshair select-none overflow-hidden"
      style={{ backgroundImage: `url(data:image/jpeg;base64,${img.b64})`, backgroundSize: "100% 100%" }}
      onPointerDown={(e) => {
        if (e.button === 2) return invoke("snip_cancel");
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setA({ x: e.clientX, y: e.clientY });
        setB({ x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => a && setB({ x: e.clientX, y: e.clientY })}
      onPointerUp={finish}
      onContextMenu={(e) => {
        e.preventDefault();
        invoke("snip_cancel");
      }}
    >
      {!sel && <div className="pointer-events-none absolute inset-0 bg-black/45" />}
      {sel && (
        <div
          className="pointer-events-none absolute border border-white"
          style={{ left: sel.x, top: sel.y, width: sel.w, height: sel.h, boxShadow: "0 0 0 9999px rgba(0,0,0,.5)" }}
        >
          <span className="absolute -top-6 left-0 rounded bg-black/80 px-1.5 py-0.5 text-[11px] text-white">
            {Math.round(sel.w * k)} × {Math.round(sel.h * k)}
          </span>
        </div>
      )}
      {!sel && (
        <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 rounded-full bg-black/80 px-4 py-1.5 text-xs text-white">
          Drag to select an area · Esc to cancel
        </div>
      )}
    </div>
  );
}