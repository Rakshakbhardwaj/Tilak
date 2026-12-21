import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { startDrag } from "@crabnebula/tauri-plugin-drag";
import { File as FileIcon, Folder, FolderOpen, ExternalLink, X, Layers } from "lucide-react";
import { useShelf, type ShelfItem } from "./shelfStore";
import { useNotch } from "../../stores/notchStore";

type Stat = { exists: boolean; size: number; is_dir: boolean };
const thumbCache = new Map<string, string | null>();

function fmtSize(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${Math.round(b / 1024)} KB`;
  if (b < 1073741824) return `${(b / 1048576).toFixed(1)} MB`;
  return `${(b / 1073741824).toFixed(1)} GB`;
}

function Tile({ item, stat }: { item: ShelfItem; stat?: Stat }) {
  const remove = useShelf((s) => s.remove);
  const [thumb, setThumb] = useState<string | null>(thumbCache.get(item.path) ?? null);
  const down = useRef<{ x: number; y: number } | null>(null);
  const missing = !!stat && !stat.exists;

  useEffect(() => {
    if (thumbCache.has(item.path)) {
      setThumb(thumbCache.get(item.path) ?? null);
      return;
    }
    invoke<string | null>("file_thumb", { path: item.path })
      .then((t) => {
        thumbCache.set(item.path, t);
        setThumb(t);
      })
      .catch(() => {});
  }, [item.path]);

  const beginDrag = async () => {
    try {
      const icon = await invoke<string>("drag_icon");
      useNotch.setState({ holdOpen: true }); // keep the panel open during the drag
      startDrag({ item: [item.path], icon })
        .catch((e) => console.warn("Drag failed:", e))
        .finally(() => useNotch.setState({ holdOpen: false }));
    } catch (e) {
      console.warn("Drag failed:", e);
    }
  };

  return (
    <div
      title={missing ? "File not found. It was moved or deleted." : "Drag me into any app"}
      onPointerDown={(e) => {
        if (e.button === 0) down.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!down.current || (e.buttons & 1) === 0 || missing) return;
        if (Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 8) {
          down.current = null;
          beginDrag();
        }
      }}
      onPointerUp={() => (down.current = null)}
      className={`group relative flex cursor-grab flex-col items-center gap-1 rounded-xl bg-white/[0.06] p-2 transition hover:bg-white/10 ${
        missing ? "opacity-50" : ""
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-white/[0.07]">
        {thumb ? (
          <img src={`data:image/png;base64,${thumb}`} alt="" draggable={false} className="h-full w-full object-cover" />
        ) : stat?.is_dir ? (
          <Folder size={22} className="text-[var(--accent)]" />
        ) : (
          <FileIcon size={22} className="text-white/60" />
        )}
      </div>
      <div className={`w-full truncate text-center text-[10px] ${missing ? "line-through" : ""}`}>{item.name}</div>
      <div className="text-[9px] text-white/40">
        {missing ? "Missing" : stat ? (stat.is_dir ? "Folder" : fmtSize(stat.size)) : ""}
      </div>

      <div className="absolute right-1 top-1 hidden gap-0.5 group-hover:flex">
        {!missing && (
          <>
            <button
              title="Open"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => invoke("open_path", { path: item.path }).catch(() => {})}
              className="flex h-5 w-5 items-center justify-center rounded bg-black/70 hover:bg-white/30"
            >
              <ExternalLink size={10} />
            </button>
            <button
              title="Show in folder"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => invoke("reveal_path", { path: item.path }).catch(() => {})}
              className="flex h-5 w-5 items-center justify-center rounded bg-black/70 hover:bg-white/30"
            >
              <FolderOpen size={10} />
            </button>
          </>
        )}
        <button
          title="Remove from shelf"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => remove(item.id)}
          className="flex h-5 w-5 items-center justify-center rounded bg-black/70 hover:bg-red-500"
        >
          <X size={10} />
        </button>
      </div>
    </div>
  );
}

export default function ShelfTool() {
  const { items, loaded, error, load, clear } = useShelf();
  const [stats, setStats] = useState<Record<string, Stat>>({});
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  useEffect(() => {
    if (!items.length) return;
    invoke<Stat[]>("shelf_stat", { paths: items.map((i) => i.path) })
      .then((r) => setStats(Object.fromEntries(items.map((it, i) => [it.path, r[i]]))))
      .catch(() => {});
  }, [items]);

  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-white/50">
          {items.length} item{items.length === 1 ? "" : "s"} · drop files here, drag them out to any app
        </span>
        {items.length > 0 &&
          (confirm ? (
            <button
              onClick={() => {
                clear();
                setConfirm(false);
              }}
              className="rounded-md bg-red-500/80 px-2 py-0.5 text-[10px] hover:bg-red-500"
            >
              Clear shelf?
            </button>
          ) : (
            <button onClick={() => setConfirm(true)} className="text-[10px] text-white/45 hover:text-white">
              Clear all
            </button>
          ))}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 text-white/45">
          <Layers size={26} />
          <div className="text-xs">Drag files from File Explorer onto the notch</div>
          <div className="text-[10px] text-white/30">They stay here until you drag them out or remove them</div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-5 content-start gap-2 overflow-y-auto pr-0.5">
          {items.map((it) => (
            <Tile key={it.id} item={it} stat={stats[it.path]} />
          ))}
        </div>
      )}
      {error && <div className="text-[10px] text-red-400">{error}</div>}
    </div>
  );
}