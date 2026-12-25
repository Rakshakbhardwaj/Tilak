import { useRef, useState } from "react";
import { Plus, Minus } from "lucide-react";
import { useNotch, type ToolId } from "../stores/notchStore";
import { useSettings } from "../stores/settingsStore";
import { useNotifs } from "../tools/notifications/notifStore";
import { TOOLS, dockTools } from "./tools";

export default function DockBar() {
  const { activeTool, setActiveTool, editMode, setEditMode } = useNotch();
  const dock = useSettings((s) => s.dock);
  const pos = useSettings((s) => s.dockPos);
  const hoverOpen = useSettings((s) => s.dockHover);
  const setS = useSettings((s) => s.set);
  const unread = useNotifs((s) => s.items.filter((i) => !i.read).length);
  const [adding, setAdding] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const vertical = pos === "left" || pos === "right";
  const missing = TOOLS.filter((t) => !dock.includes(t.id));

  const remove = (id: ToolId) => {
    setS("dock", dock.filter((x) => x !== id));
    if (activeTool === id) setActiveTool("home");
  };
  const add = (id: ToolId) => setS("dock", [...dock, id]);

  // a short delay, so sweeping the mouse across the dock does not flip through every tool
  const hoverIn = (id: ToolId) => {
    if (!hoverOpen || editMode) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setActiveTool(id), 120);
  };
  const hoverOut = () => window.clearTimeout(timer.current);

  const popup = {
    top: "top-full left-1 mt-1",
    bottom: "bottom-full right-1 mb-1",
    left: "left-full top-0 ml-1",
    right: "right-full top-0 mr-1",
  }[pos];

  return (
    <div className={`relative shrink-0 ${vertical ? "w-9" : ""}`}>
      <div
        onContextMenu={(e) => {
          e.preventDefault();
          setEditMode(true);
        }}
        className={
          vertical
            ? "flex h-full flex-col items-center gap-1.5 overflow-y-auto py-1 [scrollbar-width:none]"
            : "flex h-10 items-center justify-between gap-1 overflow-x-auto px-1 [scrollbar-width:none]"
        }
      >
        {dockTools(dock).map(({ id, label, Icon }) => (
          <div key={id} className={`relative shrink-0 ${editMode && id !== "home" ? "wiggle" : ""}`}>
            <button
              title={label}
              aria-label={label}
              onClick={() => setActiveTool(id)}
              onMouseEnter={() => hoverIn(id)}
              onMouseLeave={hoverOut}
              className={`relative flex h-6 w-6 items-center justify-center rounded-md transition ${
                activeTool === id ? "bg-white/15 text-white" : "text-white/45 hover:text-white"
              }`}
            >
              <Icon size={14} />
              {id === "notifications" && unread > 0 && (
                <span className="absolute -right-1 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent)] px-0.5 text-[8px] font-bold text-black">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
              {activeTool === id && (
                <span
                  className={`absolute h-[3px] w-[3px] rounded-full bg-[var(--accent)] ${
                    vertical ? (pos === "left" ? "-right-1" : "-left-1") : pos === "top" ? "-top-1" : "-bottom-1"
                  }`}
                />
              )}
            </button>
            {editMode && id !== "home" && (
              <button
                aria-label={`Remove ${label} from dock`}
                title={`Remove ${label}`}
                onClick={() => remove(id)}
                className="absolute -left-1 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-white shadow"
              >
                <Minus size={9} strokeWidth={3} />
              </button>
            )}
          </div>
        ))}

        <button
          title="Add tools"
          aria-label="Add tools to the dock"
          onClick={() => setAdding((v) => !v)}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/45 hover:text-white"
        >
          <Plus size={14} />
        </button>
      </div>

      {adding && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setAdding(false)} />
          <div className={`absolute z-20 w-[240px] rounded-2xl border border-white/10 bg-neutral-900 p-2 shadow-2xl ${popup}`}>
            <div className="mb-1 px-1 text-[10px] uppercase tracking-wider text-white/40">Add to dock</div>
            <div className="max-h-[150px] space-y-0.5 overflow-y-auto">
              {missing.map((t) => (
                <button
                  key={t.id}
                  onClick={() => add(t.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] hover:bg-white/10"
                >
                  <t.Icon size={13} className="text-white/60" />
                  <span className="flex-1">{t.label}</span>
                  <Plus size={11} className="text-[var(--accent)]" />
                </button>
              ))}
              {missing.length === 0 && (
                <div className="px-2 py-3 text-center text-[11px] text-white/40">Every tool is in the dock</div>
              )}
            </div>
            <button
              onClick={() => {
                setEditMode(true);
                setAdding(false);
              }}
              className="mt-1 w-full rounded-lg bg-white/10 py-1.5 text-[11px] hover:bg-white/20"
            >
              Edit dock
            </button>
          </div>
        </>
      )}
    </div>
  );
} 