import type { ReactNode } from "react";
import { Zap, X } from "lucide-react";
import { useNotch } from "../../stores/notchStore";
import { Toggle } from "../../settings/ui";
import BannerView from "./BannerView";
import { useMessage, durationMs } from "./messageStore";

const ANIMS = [
  ["slide", "Slide"], ["fade", "Fade"], ["type", "Type-on"],
  ["scroll", "Scroll"], ["blur", "Blur"], ["pulse", "Pulse"],
] as const;
const SPEEDS = ["slow", "normal", "fast"] as const;
const COLORS = ["#ffffff", "#fb923c", "#facc15", "#4ade80", "#60a5fa", "#f472b6", "#a78bfa"];
const FINISH = [["solid", "Solid"], ["glow", "Glow"], ["gradient", "Gradient"], ["outline", "Outline"]] as const;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-2xl bg-white/[0.06] p-2.5">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-white/40">{title}</div>
      {children}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-full px-2 py-0.5 text-[10px] ${on ? "bg-white text-black" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
      {children}
    </button>
  );
}

export default function MessageTool() {
  const m = useMessage();
  const secs = m.duration === "custom" ? m.customSec : m.duration;

  const flash = () => {
    const text = m.text.trim();
    if (!text) return;
    const n = useNotch.getState();
    n.showBanner({ text, anim: m.anim, speed: m.speed, color: m.color, finish: m.finish, durationMs: durationMs(m) });
    if (!n.pinned) n.setExpanded(false); // close the panel so the banner is visible
  };

  return (
    <div className="flex h-full flex-col gap-2 overflow-y-auto pr-0.5">
      <div className="flex h-9 shrink-0 items-center rounded-full border border-white/10 bg-black">
        <BannerView key={m.anim + m.speed + m.finish + m.color + m.text} b={{ ...m, text: m.text || "Your message" }} />
        <span className="shrink-0 pr-3 text-[9px] text-white/40">{m.repeat ? "Until cleared" : `Shows for ${secs}s`}</span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            value={m.text} maxLength={60}
            onChange={(e) => m.set("text", e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && flash()}
            placeholder="Type a message"
            className="w-full rounded-lg bg-white/[0.07] py-1.5 pl-3 pr-12 text-[12px] outline-none placeholder:text-white/35 focus:bg-white/10"
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-white/35">{m.text.length}/60</span>
        </div>
        <button onClick={flash} disabled={!m.text.trim()}
          className="flex h-7 items-center gap-1 rounded-lg bg-[var(--accent)] px-3 text-[11px] font-semibold text-black disabled:opacity-30">
          <Zap size={12} /> Flash
        </button>
        <button onClick={() => useNotch.getState().clearBanner()}
          className="flex h-7 items-center gap-1 rounded-lg bg-white/10 px-3 text-[11px] hover:bg-white/20">
          <X size={12} /> Clear
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Card title="Animation">
          <div className="flex flex-wrap gap-1">
            {ANIMS.map(([v, l]) => <Chip key={v} on={m.anim === v} onClick={() => m.set("anim", v)}>{l}</Chip>)}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-white/50">
            Speed
            <input type="range" min={0} max={2} value={SPEEDS.indexOf(m.speed)}
              onChange={(e) => m.set("speed", SPEEDS[Number(e.target.value)])} className="w-16 accent-white" />
            <span className="capitalize">{m.speed}</span>
          </div>
        </Card>

        <Card title="Colour">
          <div className="flex flex-wrap items-center gap-1.5">
            {COLORS.map((c) => (
              <button key={c} onClick={() => m.set("color", c)}
                className={`h-4 w-4 rounded-full border ${m.color === c ? "border-white ring-2 ring-white/40" : "border-white/20"}`}
                style={{ background: c }} />
            ))}
            <input type="color" value={m.color} onChange={(e) => m.set("color", e.target.value)} className="h-4 w-6 cursor-pointer bg-transparent" />
          </div>
          <div className="text-[9px] text-white/40">Finish</div>
          <div className="flex flex-wrap gap-1">
            {FINISH.map(([v, l]) => <Chip key={v} on={m.finish === v} onClick={() => m.set("finish", v)}>{l}</Chip>)}
          </div>
        </Card>

        <Card title="Duration">
          <div className="flex flex-wrap gap-1">
            {([3, 5, 10] as const).map((d) => <Chip key={d} on={m.duration === d} onClick={() => m.set("duration", d)}>{d}s</Chip>)}
            <Chip on={m.duration === "custom"} onClick={() => m.set("duration", "custom")}>Custom</Chip>
          </div>
          {m.duration === "custom" && (
            <div className="flex items-center gap-1 text-[10px] text-white/50">
              <input type="number" min={1} max={120} value={m.customSec}
                onChange={(e) => m.set("customSec", Math.min(120, Math.max(1, Number(e.target.value) || 1)))}
                className="w-12 rounded bg-white/10 px-1 py-0.5 text-center outline-none" /> seconds
            </div>
          )}
          <div className="flex items-center justify-between text-[10px] text-white/60">
            Repeat until taken down <Toggle on={m.repeat} onChange={(v) => m.set("repeat", v)} />
          </div>
        </Card>
      </div>
    </div>
  );
}