import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  FileText, Image as ImageIcon, Link2, Search, Trash2, Pin, Copy, Check, ExternalLink, Pause, Play,
} from "lucide-react";
import { useClip, ignore, type ClipItem, type ClipKind, type Tab } from "./clipStore";
import { useSettings } from "../../stores/settingsStore";
import { useNow } from "../../lib/hooks";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "text", label: "Text" },
  { id: "image", label: "Images" },
  { id: "link", label: "Links" },
];

function ago(ts: number, now: number) {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function KindIcon({ kind, size = 13 }: { kind: ClipKind; size?: number }) {
  const C = kind === "image" ? ImageIcon : kind === "link" ? Link2 : FileText;
  return <C size={size} className="shrink-0 text-white/55" />;
}

function Detail({ item }: { item: ClipItem }) {
  const { getContent, togglePin, remove } = useClip();
  const [content, setContent] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setContent(null);
    getContent(item.id).then((c) => alive && setContent(c));
    return () => {
      alive = false;
    };
  }, [item.id]);

  const copy = async () => {
    if (content === null) return;
    ignore.until = Date.now() + 1500;
    try {
      if (item.kind === "image") await invoke("clip_copy_image", { b64: content });
      else await invoke("clip_copy_text", { text: content });
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (e) {
      console.warn("Copy failed:", e);
    }
  };

  const isUrl = item.kind === "link" && content !== null && /^https?:\/\//i.test(content);
  const size = item.kind === "image" ? `${Math.max(1, Math.round((item.len * 0.75) / 1024))} KB` : `${item.len} chars`;

  return (
    <div className="flex w-[46%] min-w-0 flex-col rounded-2xl bg-white/[0.06] p-2.5">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-wider text-white/40">
          {item.kind === "link" ? "URL" : item.kind === "image" ? "Image" : "Text"}
        </span>
        {isUrl && (
          <button
            onClick={() => openUrl(content!).catch(() => {})}
            className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] hover:bg-white/20"
          >
            <ExternalLink size={10} /> Open
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {content === null ? (
          <div className="text-[11px] text-white/35">Loading…</div>
        ) : item.kind === "image" ? (
          <img src={`data:image/png;base64,${content}`} alt="Copied" className="max-h-full max-w-full rounded-lg object-contain" />
        ) : (
          <pre className={`whitespace-pre-wrap break-words font-sans text-[11px] leading-snug ${item.kind === "link" ? "text-[var(--accent)]" : ""}`}>
            {content.slice(0, 4000)}
            {content.length > 4000 ? "…" : ""}
          </pre>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between">
        <span className="text-[10px] text-white/40">{size}</span>
        <div className="flex items-center gap-1">
          <button
            onClick={copy}
            className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[10px] font-semibold text-black"
          >
            {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? "Copied" : "Copy"}
          </button>
          <button
            onClick={() => togglePin(item.id)}
            title={item.pinned ? "Unpin" : "Pin"}
            className={`flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/10 ${item.pinned ? "text-[var(--accent)]" : "text-white/60"}`}
          >
            <Pin size={12} />
          </button>
          <button
            onClick={() => remove(item.id)}
            title="Delete"
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-red-500/30"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ClipboardTool() {
  const c = useClip();
  const paused = useSettings((s) => s.clipPause);
  const setS = useSettings((s) => s.set);
  const now = useNow(true, 30000);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    c.load();
  }, []);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  const item = c.items.find((i) => i.id === c.selectedId) ?? null;

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-white/50">
          {c.counts.all} item{c.counts.all === 1 ? "" : "s"}
          {paused && <span className="ml-2 rounded-full bg-amber-500/25 px-2 py-0.5 text-amber-300">Paused</span>}
        </span>
        <div className="flex rounded-full bg-white/10 p-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => c.setTab(t.id)}
              className={`rounded-full px-2.5 py-0.5 text-[10px] transition ${
                c.tab === t.id ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              {t.label} <span className="opacity-60">{c.counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex w-[130px] items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-1">
            <Search size={11} className="text-white/40" />
            <input
              value={c.q}
              onChange={(e) => c.setQ(e.target.value)}
              placeholder="Search"
              className="w-full bg-transparent text-[11px] outline-none placeholder:text-white/35"
            />
          </div>
          <button
            onClick={() => setS("clipPause", !paused)}
            title={paused ? "Resume saving" : "Pause saving"}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
          </button>
          {confirm ? (
            <button
              onClick={() => {
                c.clearAll();
                setConfirm(false);
              }}
              className="rounded-lg bg-red-500/80 px-2 py-1 text-[10px] hover:bg-red-500"
            >
              Clear all?
            </button>
          ) : (
            <button
              onClick={() => setConfirm(true)}
              title="Clear history (pinned items stay)"
              className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 hover:bg-red-500/30"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-2">
        <div className="min-w-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5">
          {c.items.map((i) => (
            <button
              key={i.id}
              onClick={() => c.select(i.id)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                i.id === c.selectedId ? "bg-white/15" : "hover:bg-white/[0.07]"
              }`}
            >
              <KindIcon kind={i.kind} />
              <span className="min-w-0 flex-1 truncate text-[11px]">
                {i.kind === "image" ? "Image" : i.preview.replace(/\s+/g, " ").trim() || "(blank)"}
              </span>
              {i.pinned ? <Pin size={9} className="shrink-0 text-[var(--accent)]" /> : null}
              <span className="shrink-0 text-[9px] text-white/40">{ago(i.created_at, now)}</span>
            </button>
          ))}
          {c.loaded && c.items.length === 0 && (
            <div className="pt-8 text-center text-[11px] text-white/40">
              {c.q ? "No matches" : "Copy something and it shows up here"}
            </div>
          )}
          {c.error && <div className="text-[10px] text-red-400">{c.error}</div>}
        </div>

        {item ? (
          <Detail key={item.id} item={item} />
        ) : (
          <div className="flex w-[46%] items-center justify-center rounded-2xl bg-white/[0.04] text-[11px] text-white/35">
            Pick an item
          </div>
        )}
      </div>
    </div>
  );
}