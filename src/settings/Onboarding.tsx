import { useState } from "react";
import { PanelTop, MousePointer2, Palette, ShieldCheck, PartyPopper } from "lucide-react";
import { useSettings } from "../stores/settingsStore";
import { THEMES } from "../lib/themes";
import { Seg, Toggle } from "./ui";

const STEPS = ["Welcome", "Open it", "Look", "Privacy", "Done"];

export default function Onboarding({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  const [i, setI] = useState(0);
  const last = i === STEPS.length - 1;

  const finish = () => {
    s.set("onboarded", true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6">
      <div className="flex h-[440px] w-[560px] flex-col rounded-3xl border border-white/10 bg-[#0e0e11] p-7 text-white shadow-2xl">
        <div className="mb-5 flex gap-1.5">
          {STEPS.map((_, n) => (
            <div key={n} className={`h-1 flex-1 rounded-full ${n <= i ? "bg-[var(--accent,#fb923c)]" : "bg-white/10"}`} />
          ))}
        </div>

        <div className="flex-1 space-y-4">
          {i === 0 && (
            <>
              <PanelTop size={34} className="text-[#fb923c]" />
              <h1 className="text-2xl font-semibold">Welcome to Tilak</h1>
              <p className="text-sm leading-relaxed text-white/60">
                A small notch at the top of your screen that opens into 18 tools: clipboard, notes, timers, weather,
                screenshots, phone file transfer and more. Everything stays on your PC.
              </p>
            </>
          )}

          {i === 1 && (
            <>
              <MousePointer2 size={34} className="text-[#fb923c]" />
              <h1 className="text-2xl font-semibold">Open it your way</h1>
              <div className="flex items-center justify-between rounded-xl bg-white/[0.06] p-3">
                <div>
                  <div className="text-sm font-medium">Opens on</div>
                  <div className="text-xs text-white/45">Hover is instant. Click is deliberate.</div>
                </div>
                <Seg value={s.openOn} onChange={(v) => s.set("openOn", v)} options={[{ v: "hover", label: "Hover" }, { v: "click", label: "Click" }]} />
              </div>
              <p className="text-xs text-white/45">
                Tip: right-click the dock to rearrange tools. Set a global shortcut in Settings, General.
              </p>
            </>
          )}

          {i === 2 && (
            <>
              <Palette size={34} className="text-[#fb923c]" />
              <h1 className="text-2xl font-semibold">Pick a look</h1>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => s.set("theme", id)}
                    className={`rounded-xl border p-3 text-left ${s.theme === id ? "border-white/60 bg-white/10" : "border-white/10 hover:bg-white/5"}`}
                  >
                    <div className="text-sm font-medium">{THEMES[id].name}</div>
                    <div className="text-xs text-white/45">{THEMES[id].desc}</div>
                  </button>
                ))}
              </div>
            </>
          )}

          {i === 3 && (
            <>
              <ShieldCheck size={34} className="text-[#fb923c]" />
              <h1 className="text-2xl font-semibold">Your privacy</h1>
              <div className="space-y-3 rounded-xl bg-white/[0.06] p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">Save clipboard history</div>
                    <div className="text-xs text-white/45">Password manager copies are always skipped</div>
                  </div>
                  <Toggle on={!s.clipPause} onChange={(v) => s.set("clipPause", !v)} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">Track screen time</div>
                    <div className="text-xs text-white/45">Counts the active app. Stays on this PC.</div>
                  </div>
                  <Toggle on={s.trackScreenTime} onChange={(v) => s.set("trackScreenTime", v)} />
                </div>
              </div>
              <p className="text-xs text-white/45">You can change these any time in Settings, Privacy.</p>
            </>
          )}

          {i === 4 && (
            <>
              <PartyPopper size={34} className="text-[#fb923c]" />
              <h1 className="text-2xl font-semibold">You're all set</h1>
              <p className="text-sm leading-relaxed text-white/60">
                Move your mouse to the top of the screen to meet the notch. Settings live behind the gear icon.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button onClick={finish} className="text-xs text-white/40 hover:text-white">Skip</button>
          <div className="flex gap-2">
            {i > 0 && (
              <button onClick={() => setI(i - 1)} className="rounded-full bg-white/10 px-4 py-2 text-xs hover:bg-white/20">Back</button>
            )}
            <button onClick={last ? finish : () => setI(i + 1)} className="rounded-full bg-[#fb923c] px-5 py-2 text-xs font-semibold text-black">
              {last ? "Start" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}