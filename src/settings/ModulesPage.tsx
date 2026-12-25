import { Reorder, useDragControls } from "framer-motion";
import { GripVertical } from "lucide-react";
import { useSettings } from "../stores/settingsStore";
import { TOOLS, GROUPS, DEFAULT_DOCK, dockTools, type Tool } from "../notch/tools";
import { HOME_WIDGETS, MAX_HOME_WIDGETS, DEFAULT_HOME } from "../lib/widgets";
import { Page, Section, Row, Toggle, Btn } from "./ui";

const DOCK_POS = [
  { id: "top", label: "Top" },
  { id: "bottom", label: "Bottom" },
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
] as const;

function DockThumb({ id }: { id: string }) {
  const bar: Record<string, string> = {
    top: "left-1 right-1 top-1 h-1.5",
    bottom: "bottom-1 left-1 right-1 h-1.5",
    left: "bottom-1 left-1 top-1 w-1.5",
    right: "bottom-1 right-1 top-1 w-1.5",
  };
  return (
    <div className="relative h-12 w-full rounded-md border border-white/15 bg-white/[0.04]">
      <i className={`absolute rounded-full bg-white ${bar[id]}`} />
    </div>
  );
}

function DockRow({
  tool, index, onMove,
}: { tool: Tool; index: number; onMove: (i: number, d: number) => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={tool.id}
      dragListener={false}
      dragControls={controls}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.altKey && e.key === "ArrowUp") { e.preventDefault(); onMove(index, -1); }
        if (e.altKey && e.key === "ArrowDown") { e.preventDefault(); onMove(index, 1); }
      }}
      className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-white/50"
    >
      <span
        onPointerDown={(e) => controls.start(e)}
        className="cursor-grab touch-none text-white/40 hover:text-white/80"
        title="Drag to reorder"
      >
        <GripVertical size={16} />
      </span>
      <tool.Icon size={16} className="text-white/70" />
      <span className="text-sm font-medium">{tool.label}</span>
    </Reorder.Item>
  );
}

export default function ModulesPage() {
  const s = useSettings();

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= s.dock.length) return;
    const a = [...s.dock];
    [a[i], a[j]] = [a[j], a[i]];
    s.set("dock", a);
  };

  const toggleTool = (id: Tool["id"], on: boolean) =>
    s.set("dock", on ? [...s.dock, id] : s.dock.filter((x) => x !== id));

  const toggleWidget = (id: (typeof HOME_WIDGETS)[number]["id"], on: boolean) =>
    s.set("homeWidgets", on ? [...s.homeWidgets, id] : s.homeWidgets.filter((x) => x !== id));

  const full = s.homeWidgets.length >= MAX_HOME_WIDGETS;

  return (
    <Page title="Modules" subtitle="Choose what lives in your notch. Drag to reorder.">
      <Section title="Dock position">
        <div className="grid grid-cols-4 gap-3">
          {DOCK_POS.map((p) => (
            <button
              key={p.id}
              onClick={() => s.set("dockPos", p.id)}
              className={`rounded-xl border p-2 text-center text-[11px] transition ${
                s.dockPos === p.id ? "border-white/70 bg-white/10" : "border-white/10 hover:bg-white/5"
              }`}
            >
              <DockThumb id={p.id} />
              <div className="mt-1.5">{p.label}</div>
            </button>
          ))}
        </div>
        <Row title="Open tools on hover" desc="Point at a dock icon to open it, no click needed">
          <Toggle on={s.dockHover} onChange={(v) => s.set("dockHover", v)} />
        </Row>
      </Section>

      <Section title="Dock">
        <Reorder.Group
          axis="y"
          values={s.dock}
          onReorder={(ids) => s.set("dock", ids)}
          className="space-y-2"
        >
          {dockTools(s.dock).map((t, i) => (
            <DockRow key={t.id} tool={t} index={i} onMove={move} />
          ))}
        </Reorder.Group>
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-white/45">
            Tip: drag the handle, or focus a row and press Alt+Up / Alt+Down. Changes show in the dock right away.
          </p>
          <Btn onClick={() => s.set("dock", DEFAULT_DOCK)}>Reset order</Btn>
        </div>
      </Section>

      {GROUPS.map((g) => (
        <Section key={g} title={g}>
          {TOOLS.filter((t) => t.group === g).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-6">
              <div className="flex min-w-0 items-center gap-3">
                <t.Icon size={16} className="shrink-0 text-white/60" />
                <div className="min-w-0">
                  <div className="text-sm font-medium">{t.label}</div>
                  <div className="text-xs text-white/45">{t.desc}</div>
                </div>
              </div>
              {t.id === "home" ? (
                <span className="text-xs text-white/40">Always on</span>
              ) : (
                <Toggle on={s.dock.includes(t.id)} onChange={(v) => toggleTool(t.id, v)} />
              )}
            </div>
          ))}
        </Section>
      ))}

      <Section title="Home widgets">
        <p className="text-xs text-white/45">
          Up to {MAX_HOME_WIDGETS} cards on Home ({s.homeWidgets.length}/{MAX_HOME_WIDGETS} used).
        </p>
        {HOME_WIDGETS.map((w) => {
          const on = s.homeWidgets.includes(w.id);
          return (
            <div key={w.id} className="flex items-center justify-between gap-6">
              <div>
                <div className="text-sm font-medium">{w.label}</div>
                <div className="text-xs text-white/45">
                  {on ? "Show on Home" : full ? "Remove a widget to make room" : "Show on Home"}
                </div>
              </div>
              {!on && full ? (
                <span className="text-xs text-white/30">Full</span>
              ) : (
                <Toggle on={on} onChange={(v) => toggleWidget(w.id, v)} />
              )}
            </div>
          );
        })}
        <div className="flex justify-end">
          <Btn onClick={() => s.set("homeWidgets", DEFAULT_HOME)}>Reset widgets</Btn>
        </div>
      </Section>
    </Page>
  );
}