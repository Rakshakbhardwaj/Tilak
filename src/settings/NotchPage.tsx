import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { emit } from "@tauri-apps/api/event";
import { useSettings } from "../stores/settingsStore";
import { Page, Section, Row, Seg, Toggle, Btn } from "./ui";

const EFFECTS = [
  { v: "comet", name: "Comet", desc: "One light travels along the outline" },
  { v: "twin", name: "Twin comets", desc: "Two lights meet at the bottom, then return" },
  { v: "breath", name: "Breathe", desc: "The whole outline glows softly" },
] as const;

const COLORS = [
  ["White", "#ffffff"], ["Blue", "#3b82f6"], ["Green", "#22c55e"], ["Gold", "#f5b301"],
  ["Dark green", "#166534"], ["Dark blue", "#1e3a8a"], ["Purple", "#a855f7"],
  ["Orange", "#f97316"], ["Indigo", "#6366f1"],
];

export default function NotchPage() {
  const s = useSettings();
  const [monitors, setMonitors] = useState<string[]>([]);

  useEffect(() => {
    invoke<string[]>("list_monitors").then(setMonitors).catch(() => {});
  }, []);

  return (
    <Page title="Notch" subtitle="Shape, edge light, eyes, visibility and display">
      <Section title="Edge light">
        <div className="text-xs text-white/45">Light that runs along the notch outline</div>
        <div className="grid grid-cols-3 gap-3">
          {EFFECTS.map((e) => (
            <button
              key={e.v}
              onClick={() => s.set("edgeEffect", e.v)}
              className={`rounded-xl border p-3 text-left transition ${
                s.edgeEffect === e.v ? "border-white/60 bg-white/15" : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="text-sm font-semibold">{e.name}</div>
              <div className="text-xs leading-tight text-white/50">{e.desc}</div>
            </button>
          ))}
        </div>
        <Row title="Turn off edge light">
          <Toggle on={s.edgeEffect === "off"} onChange={(v) => s.set("edgeEffect", v ? "off" : "comet")} />
        </Row>
        <Row title="Color">
          <div className="flex max-w-[300px] flex-wrap justify-end gap-2">
            {COLORS.map(([name, hex]) => (
              <button
                key={hex}
                title={name}
                onClick={() => s.set("edgeColor", hex)}
                className={`h-5 w-5 rounded-full border ${
                  s.edgeColor === hex ? "border-white ring-2 ring-white/40" : "border-white/20"
                }`}
                style={{ background: hex }}
              />
            ))}
            <input
              type="color" title="Custom color" value={s.edgeColor}
              onChange={(e) => s.set("edgeColor", e.target.value)}
              className="h-5 w-8 cursor-pointer rounded bg-transparent"
            />
          </div>
        </Row>
        <Row title="Speed">
          <input
            type="range" min={1} max={10} value={s.edgeSpeed}
            onChange={(e) => s.set("edgeSpeed", Number(e.target.value))}
            className="w-40 accent-white"
          />
        </Row>
      </Section>

      <Section title="Visibility">
        <Row title="Mode" desc="Always: on screen. Smart: tucks away over maximized apps. Minimal: only a small arrow.">
          <Seg
            value={s.visibility}
            onChange={(v) => s.set("visibility", v)}
            options={[
              { v: "always", label: "Always" },
              { v: "smart", label: "Smart" },
              { v: "minimal", label: "Minimal" },
            ]}
          />
        </Row>
        {s.visibility === "smart" && (
          <Row title="Style" desc="Notch: small tab on the edge. Island: pill floating just below the edge.">
            <Seg
              value={s.smartStyle}
              onChange={(v) => s.set("smartStyle", v)}
              options={[
                { v: "notch", label: "Notch" },
                { v: "island", label: "Island" },
              ]}
            />
          </Row>
        )}
      </Section>

      <Section title="Eyes">
        <Row title="Eyes" desc="Animated eyes follow your cursor. Events still appear, then the eyes return.">
          <div className="flex items-center gap-3">
            <Btn onClick={() => emit("notch-event", "Volume 40%")}>Test event</Btn>
            <Toggle on={s.eyes} onChange={(v) => s.set("eyes", v)} />
          </div>
        </Row>
        {s.eyes && (
          <Row title="Eye style" desc="Night Fury dragon, Sasuke (Sharingan + Rinnegan), or Gojo's Six Eyes">
            <Seg
              value={s.eyeStyle}
              onChange={(v) => s.set("eyeStyle", v)}
              options={[
                { v: "classic", label: "Classic" },
                { v: "nightfury", label: "Night Fury" },
                { v: "sasuke", label: "Sasuke" },
                { v: "gojo", label: "Gojo" },
              ]}
            />
          </Row>
        )}
      </Section>

      <Section title="Shape and layout">
        <Row title="Notch shape" desc="Fine-tune the Notch style's silhouette">
          <Seg
            value={s.shape}
            onChange={(v) => s.set("shape", v)}
            options={[
              { v: "compact", label: "Compact" },
              { v: "standard", label: "Standard" },
              { v: "wide", label: "Wide" },
            ]}
          />
        </Row>
        <Row title="Size" desc="Scales the resting notch">
          <div className="flex items-center gap-3">
            <input
              type="range" min={70} max={130} value={s.size}
              onChange={(e) => s.set("size", Number(e.target.value))}
              className="w-40 accent-white"
            />
            <span className="w-10 text-right text-xs text-white/60">{s.size}%</span>
          </div>
        </Row>
        <Row title="Resting layout" desc="Time and battery in corners or center">
          <Seg
            value={s.layout}
            onChange={(v) => s.set("layout", v)}
            options={[
              { v: "corners", label: "Corners" },
              { v: "center", label: "Center" },
            ]}
          />
        </Row>
        <Row title="Opens on" desc="Hover opens at once, click opens on purpose">
          <Seg
            value={s.openOn}
            onChange={(v) => s.set("openOn", v)}
            options={[
              { v: "hover", label: "Hover" },
              { v: "click", label: "Click" },
            ]}
          />
        </Row>
        <Row title="Auto-close delay" desc="How long the open notch waits after your mouse leaves">
  <Seg
    value={s.closeDelay}
    onChange={(v) => s.set("closeDelay", v)}
    options={[
      { v: 1000, label: "1 s" },
      { v: 1500, label: "1.5 s" },
      { v: 2000, label: "2 s" },
    ]}
  />
</Row>
      </Section>

      <Section title="Display">
        <Row title="Display" desc="Which monitor the notch lives on">
          <select
            value={s.display}
            onChange={(e) => s.set("display", Number(e.target.value))}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs outline-none"
          >
            <option value={-1} className="bg-neutral-900">Primary display</option>
            {monitors.map((m, i) => (
              <option key={i} value={i} className="bg-neutral-900">{m}</option>
            ))}
          </select>
        </Row>
        <Row title="Show notch" desc="Hide it without quitting. The tray icon brings it back.">
          <Toggle on={s.showNotch} onChange={(v) => s.set("showNotch", v)} />
        </Row>
      </Section>
    </Page>
  );
}