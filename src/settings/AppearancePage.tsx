import { useSettings } from "../stores/settingsStore";
import { THEMES } from "../lib/themes";
import { Page, Section, Row, Seg, Toggle, Btn } from "./ui";

export default function AppearancePage() {
  const s = useSettings();

  return (
    <Page title="Appearance" subtitle="Theme, surface and notch effects">
      <Section title="Theme">
        <div className="grid grid-cols-2 gap-3">
          {(Object.keys(THEMES) as (keyof typeof THEMES)[]).map((id) => {
            const t = THEMES[id];
            const active = s.theme === id;
            return (
              <button
                key={id}
                onClick={() => s.set("theme", id)}
                className={`rounded-xl border p-3 text-left transition ${
                  active ? "border-white/60 bg-white/10" : "border-white/10 hover:bg-white/5"
                }`}
              >
                <div
                  className="relative mb-2 h-16 overflow-hidden rounded-lg border border-white/10"
                  style={{ background: t.panel }}
                >
                  <div className="absolute left-1/2 top-0 h-3 w-14 -translate-x-1/2 rounded-b-lg bg-black" />
                  <div className="absolute bottom-2 left-3 h-2 w-10 rounded-full" style={{ background: t.accent }} />
                  <div
                    className="absolute bottom-2 right-3 h-2 w-6 rounded-full"
                    style={{ background: t.light ? "#00000033" : "#ffffff33" }}
                  />
                </div>
                <div className="text-sm font-medium">{t.name}</div>
                <div className="text-xs text-white/45">{t.desc}</div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Closed notch">
        <Row title="Closed notch opacity" desc="Background only. Text and icons stay solid.">
          <div className="flex items-center gap-3">
            <input
              type="range" min={20} max={100} value={s.closedOpacity}
              onChange={(e) => s.set("closedOpacity", Number(e.target.value))}
              className="w-40 accent-white"
            />
            <span className="w-10 text-right text-xs text-white/60">{s.closedOpacity}%</span>
          </div>
        </Row>
        <Row title="Reset opacity" desc="Restore the closed notch to 100%">
          <Btn onClick={() => s.set("closedOpacity", 100)}>Reset</Btn>
        </Row>
      </Section>

      <Section title="Surface">
        <Row title="Outline" desc="A hairline around the notch">
          <Toggle on={s.outline} onChange={(v) => s.set("outline", v)} />
        </Row>
        {s.outline && (
          <>
            <Row title="Outline width">
              <Seg
                value={s.outlineWidth}
                onChange={(v) => s.set("outlineWidth", v)}
                options={[
                  { v: 1, label: "1 px" },
                  { v: 2, label: "2 px" },
                  { v: 3, label: "3 px" },
                ]}
              />
            </Row>
            <Row title="Tint outline from wallpaper" desc="Picks up your wallpaper's main color">
              <div className="flex items-center gap-3">
                {s.tintWallpaper && (
                  <span
                    className="h-5 w-5 rounded-full border border-white/30"
                    style={{ background: s.wallpaperColor }}
                    title={s.wallpaperColor}
                  />
                )}
                <Toggle on={s.tintWallpaper} onChange={(v) => s.set("tintWallpaper", v)} />
              </div>
            </Row>
          </>
        )}
        <Row title="Shadow" desc="Depth under the open notch">
          <Seg
            value={s.shadow}
            onChange={(v) => s.set("shadow", v)}
            options={[
              { v: "none", label: "None" },
              { v: "subtle", label: "Subtle" },
              { v: "medium", label: "Medium" },
              { v: "deep", label: "Deep" },
            ]}
          />
        </Row>
        <Row title="Soft edge" desc="Softens the notch edge; unavailable in reduced-effects mode">
          <div className={s.reducedEffects ? "pointer-events-none opacity-40" : ""}>
            <Seg
              value={s.softEdge}
              onChange={(v) => s.set("softEdge", v)}
              options={[
                { v: "none", label: "None" },
                { v: "low", label: "Low" },
                { v: "medium", label: "Medium" },
                { v: "high", label: "High" },
              ]}
            />
          </div>
        </Row>
        <Row title="Reduced effects" desc="Turns off the soft edge glow to save GPU and battery">
          <Toggle on={s.reducedEffects} onChange={(v) => s.set("reducedEffects", v)} />
        </Row>
      </Section>
    </Page>
  );
}