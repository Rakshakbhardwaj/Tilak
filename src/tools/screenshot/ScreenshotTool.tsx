import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Crop, AppWindow, Monitor, Copy, FolderOpen, Trash2, Layers, Image as ImageIcon } from "lucide-react";
import { useSettings } from "../../stores/settingsStore";
import { useNotch } from "../../stores/notchStore";
import { useShelf } from "../shelf/shelfStore";
import { Toggle } from "../../settings/ui";

type Shot = { name: string; path: string; modified: number };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Recent({ s, onChange }: { s: Shot; onChange: () => void }) {
  const [thumb, setThumb] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    invoke<string | null>("file_thumb", { path: s.path }).then(setThumb).catch(() => {});
  }, [s.path]);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  const btn = "flex h-5 w-5 items-center justify-center rounded hover:bg-white/15";
  return (
    <div className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white/[0.06]">
      <div className="flex h-9 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-white/[0.07]">
        {thumb ? <img src={`data:image/png;base64,${thumb}`} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={14} className="text-white/40" />}
      </div>
      <button onClick={() => invoke("open_path", { path: s.path }).catch(() => {})} className="min-w-0 flex-1 text-left" title="Open">
        <div className="text-[11px]">
          {new Date(s.modified * 1000).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </div>
        <div className="truncate text-[9px] text-white/40">{s.name}</div>
      </button>
      <button
        title="Copy image"
        className={btn}
        onClick={() => {
          useSettings.getState();
          invoke("shot_copy", { path: s.path }).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }).catch(() => {});
        }}
      >
        <Copy size={11} className={copied ? "text-[var(--accent)]" : ""} />
      </button>
      <button title="Show in folder" className={btn} onClick={() => invoke("reveal_path", { path: s.path }).catch(() => {})}>
        <FolderOpen size={11} />
      </button>
      <button title="Add to File Shelf" className={btn} onClick={() => useShelf.getState().addPaths([s.path])}>
        <Layers size={11} />
      </button>
      {confirm ? (
        <button
          onClick={() => invoke("shot_delete", { path: s.path }).then(onChange).catch(() => {})}
          className="rounded bg-red-500/80 px-1.5 py-0.5 text-[9px] hover:bg-red-500"
        >
          Delete?
        </button>
      ) : (
        <button title="Delete" className={`${btn} hover:!bg-red-500/30`} onClick={() => setConfirm(true)}>
          <Trash2 size={11} />
        </button>
      )}
    </div>
  );
}

export default function ScreenshotTool() {
  const copy = useSettings((s) => s.shotCopy);
  const setS = useSettings((s) => s.set);
  const [delay, setDelay] = useState<0 | 3 | 5>(0);
  const [recent, setRecent] = useState<Shot[]>([]);

  const load = () => invoke<Shot[]>("shot_list").then(setRecent).catch(() => {});
  useEffect(() => {
    load();
    const un = listen("screenshot-saved", load);
    return () => {
      un.then((f) => f());
    };
  }, []);

  const run = async (kind: "area" | "window" | "full") => {
    const n = useNotch.getState();
    n.setExpanded(false);
    try {
      if (kind === "area") {
        await invoke("snip_start", { copy });
        return;
      }
      for (let i = delay; i > 0; i--) {
        n.showEvent(`Screenshot in ${i}…`);
        await sleep(1000);
      }
      await invoke(kind === "full" ? "shot_full" : "shot_window", { copy });
    } catch (e) {
      n.showEvent(`Screenshot failed: ${String(e).slice(0, 40)}`);
    }
  };

  const Big = ({ onClick, icon, title, sub }: { onClick: () => void; icon: React.ReactNode; title: string; sub: string }) => (
    <button onClick={onClick} className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-3 py-3 text-left transition hover:bg-white/[0.13] active:scale-[0.98]">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-black">{icon}</span>
      <span>
        <div className="text-[12px] font-semibold">{title}</div>
        <div className="text-[10px] text-white/45">{sub}</div>
      </span>
    </button>
  );

  return (
    <div className="flex h-full gap-3">
      <div className="flex w-[44%] shrink-0 flex-col gap-2">
        <Big onClick={() => run("area")} icon={<Crop size={17} />} title="Area" sub="Drag to select part of the screen" />
        <Big onClick={() => run("window")} icon={<AppWindow size={17} />} title="Window" sub="The window you were just using" />
        <Big onClick={() => run("full")} icon={<Monitor size={17} />} title="Full screen" sub="All your displays" />
        <div className="mt-auto space-y-1.5 rounded-2xl bg-white/[0.06] p-2.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-white/60">Delay (window, full)</span>
            <div className="flex rounded-full bg-white/10 p-0.5">
              {([0, 3, 5] as const).map((d) => (
                <button key={d} onClick={() => setDelay(d)} className={`rounded-full px-2 py-0.5 text-[10px] ${delay === d ? "bg-white text-black" : "text-white/60"}`}>
                  {d === 0 ? "None" : `${d}s`}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-white/60">Copy to clipboard</span>
            <Toggle on={copy} onChange={(v) => setS("shotCopy", v)} />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.04] p-2">
        <div className="mb-1 flex items-center justify-between px-1 text-[10px] uppercase tracking-wider text-white/40">
          Recent
          <button onClick={() => invoke("shots_open_dir").catch(() => {})} className="normal-case hover:text-white">
            Open folder
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          {recent.map((s) => (
            <Recent key={s.path} s={s} onChange={load} />
          ))}
          {recent.length === 0 && <div className="pt-8 text-center text-[11px] text-white/40">No screenshots yet</div>}
        </div>
      </div>
    </div>
  );
}