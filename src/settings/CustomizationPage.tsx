import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MoveHorizontal } from "lucide-react";
import { useSettings } from "../stores/settingsStore";
import { Page, Section, Row, Seg, Btn } from "./ui";

const BASE = { compact: 170, standard: 200, wide: 250 };
const POSITIONS = [
  { id: "top", label: "Top edge", ok: true },
  { id: "left", label: "Left", ok: false },
  { id: "right", label: "Right", ok: false },
  { id: "floating", label: "Floating pill", ok: true },
] as const;

function Thumb({ id }: { id: string }) {
  const place: Record<string, string> = {
    top: "left-1/2 top-0 h-1.5 w-8 -translate-x-1/2 rounded-b",
    left: "left-0 top-1/2 h-8 w-1.5 -translate-y-1/2 rounded-r",
    right: "right-0 top-1/2 h-8 w-1.5 -translate-y-1/2 rounded-l",
    floating: "left-1/2 top-2 h-2 w-8 -translate-x-1/2 rounded-full",
  };
  return (
    <div className="relative h-12 w-full rounded-md border border-white/15 bg-white/[0.04]">
      <i className={`absolute bg-white ${place[id]}`} />
    </div>
  );
}

export default function CustomizationPage() {
  const s = useSettings();
  const [img, setImg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const sw = window.screen.width || 1920;
  const sh = window.screen.height || 1080;

  useEffect(() => {
    invoke<string>("wallpaper_image").then(setImg).catch(() => setImg(null));
  }, []);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  const k = s.size / 100;
  const baseW = BASE[s.shape] * k;
  const notchW = baseW * (s.notchWidth / 100);
  const hex2 = (a: number) => Math.round(a * 255).toString(16).padStart(2, "0");
  const glow = s.glowStrength > 0
    ? `0 0 ${3 + s.glowSpread * 0.3}px ${s.glowSpread * 0.02}px ${s.edgeColor}${hex2((s.glowStrength / 100) * 0.9)}`
    : "none";

  const drag = (e: React.PointerEvent) => {
    if (!box.current || (e.buttons & 1) === 0) return;
    const r = box.current.getBoundingClientRect();
    const half = Math.abs(e.clientX - (r.left + r.width / 2));
    const px = ((half * 2) / r.width) * sw;
    s.set("notchWidth", Math.max(60, Math.min(220, Math.round((px / baseW) * 100))));
  };

  const handle = (side: "l" | "r") => (
    <div
      onPointerDown={(e) => (e.target as HTMLElement).setPointerCapture(e.pointerId)}
      onPointerMove={drag}
      className={`absolute top-1/2 flex h-5 w-5 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full bg-white text-black shadow ${side === "l" ? "-left-2.5" : "-right-2.5"}`}
    >
      <MoveHorizontal size={11} />
    </div>
  );

  return (
    <div className="relative mx-auto max-w-2xl">
      <div className="absolute right-0 top-1">
        {confirm ? (
          <Btn danger onClick={() => { s.reset(); setConfirm(false); }}>Really reset?</Btn>
        ) : (
          <Btn onClick={() => setConfirm(true)}>Reset all</Btn>
        )}
      </div>
      <Page title="Customization" subtitle="Position, spread and glow of the notch">
        <Section>
          <div
            ref={box}
            className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-slate-700 to-slate-900 bg-cover bg-center"
            style={{ aspectRatio: `${sw}/${sh}`, backgroundImage: img ? `url(${img})` : undefined }}
          >
            <div className="absolute left-1/2 -translate-x-1/2" style={{ top: s.position === "floating" ? "4%" : 0 }}>
              <div
                className="relative flex items-center justify-center border border-dashed border-white/60 px-3 pb-2 pt-1"
                style={{ width: `calc(${(notchW / sw) * 100}cqw + 24px)` }}
              >
                {handle("l")}
                {handle("r")}
                <div
                  className="bg-black"
                  style={{
                    width: `${(notchW / sw) * (box.current?.clientWidth ?? 560)}px`,
                    height: `${Math.max(8, (30 * k / sh) * (box.current?.clientHeight ?? 315))}px`,
                    borderRadius: s.position === "floating" ? 999 : "0 0 10px 10px",
                    boxShadow: glow,
                  }}
                />
              </div>
              <div className="mt-1 text-center text-[10px] text-white/80 drop-shadow">↔ Drag to adjust notch spread ({s.notchWidth}%)</div>
            </div>
            {!img && <div className="absolute bottom-2 left-3 text-[10px] text-white/50">Wallpaper not available (slideshow or solid color)</div>}
          </div>
        </Section>

        <Section title="Island position">
          <div className="grid grid-cols-4 gap-3">
            {POSITIONS.map((p) => (
              <button
                key={p.id}
                disabled={!p.ok}
                onClick={() => p.ok && s.set("position", p.id as "top" | "floating")}
                className={`rounded-xl border p-2 text-center text-[11px] transition ${
                  s.position === p.id ? "border-white/70 bg-white/10" : "border-white/10 hover:bg-white/5"
                } ${p.ok ? "" : "cursor-not-allowed opacity-40"}`}
                title={p.ok ? "" : "Coming soon"}
              >
                <Thumb id={p.id} />
                <div className="mt-1.5">{p.label}</div>
                {!p.ok && <div className="text-[9px] text-white/40">Soon</div>}
              </button>
            ))}
          </div>
        </Section>

        <Section>
          <Row title="History panels" desc="Which side the list sits on in Notifications and Clipboard">
            <Seg value={s.historyAlign} onChange={(v) => s.set("historyAlign", v)} options={[{ v: "left", label: "Left" }, { v: "right", label: "Right" }]} />
          </Row>
          <Row title="Glow strength" desc="Ambient backlight around the notch">
            <div className="flex items-center gap-3">
              <input type="range" min={0} max={100} value={s.glowStrength} onChange={(e) => s.set("glowStrength", Number(e.target.value))} className="w-44 accent-white" />
              <span className="w-10 text-right text-xs text-white/60">{s.glowStrength}%</span>
            </div>
          </Row>
          <Row title="Glow spread" desc="How far the glow blurs out">
            <div className="flex items-center gap-2 text-[10px] text-white/50">
              Thin
              <input type="range" min={0} max={100} value={s.glowSpread} onChange={(e) => s.set("glowSpread", Number(e.target.value))} className="w-36 accent-white" />
              Wide
            </div>
          </Row>
          <Row title="Notch width" desc="Same as dragging the handles above">
            <Btn onClick={() => s.set("notchWidth", 100)}>Reset to 100%</Btn>
          </Row>
        </Section>
      </Page>
    </div>
  );
}