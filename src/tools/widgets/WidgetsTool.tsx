import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Plus, Minus, Pencil, Trash2, Type, Hash, CalendarClock, Link2, Home as HomeIcon, ExternalLink } from "lucide-react";
import { useCustom, MAX_WIDGETS, isDate, cleanUrl, widgetValue, type CW, type CWType } from "./customStore";

const TYPES: { v: CWType; label: string; Icon: typeof Type; hint: string }[] = [
  { v: "text", label: "Text", Icon: Type, hint: "A short note or phrase" },
  { v: "counter", label: "Counter", Icon: Hash, hint: "Tap + and − to count" },
  { v: "days", label: "Days until", Icon: CalendarClock, hint: "Counts down to a date" },
  { v: "link", label: "Link", Icon: Link2, hint: "Opens a website" },
];

const BLANK: Omit<CW, "id"> = { type: "text", name: "", text: "", value: 0, date: "", url: "", home: false };

function Form({ initial, onSave, onCancel }: { initial: Omit<CW, "id">; onSave: (w: Omit<CW, "id">) => void; onCancel: () => void }) {
  const [w, setW] = useState(initial);
  const set = <K extends keyof typeof w>(k: K, v: (typeof w)[K]) => setW((p) => ({ ...p, [k]: v }));
  const field = "w-full rounded-lg bg-white/[0.07] px-2.5 py-1.5 text-[11px] outline-none placeholder:text-white/35 focus:bg-white/10";

  const problem =
    !w.name.trim() ? "Give it a name"
    : w.type === "days" && !isDate(w.date) ? "Date must look like 2026-12-31"
    : w.type === "link" && !cleanUrl(w.url) ? "Enter a web address"
    : "";

  const save = () => {
    if (problem) return;
    onSave({ ...w, name: w.name.trim(), url: w.type === "link" ? cleanUrl(w.url) ?? "" : w.url });
  };

  return (
    <div className="flex h-full flex-col gap-2 rounded-2xl bg-white/[0.06] p-3">
      <div className="flex flex-wrap gap-1">
        {TYPES.map((t) => (
          <button key={t.v} onClick={() => set("type", t.v)} title={t.hint}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${w.type === t.v ? "bg-white text-black" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
            <t.Icon size={11} /> {t.label}
          </button>
        ))}
      </div>
      <input autoFocus value={w.name} maxLength={30} onChange={(e) => set("name", e.target.value)} placeholder="Name" className={field} />
      {w.type === "text" && <input value={w.text} maxLength={80} onChange={(e) => set("text", e.target.value)} placeholder="Text to show" className={field} />}
      {w.type === "counter" && (
        <div className="flex items-center gap-2 text-[11px] text-white/60">
          Start at
          <input type="number" value={w.value} onChange={(e) => set("value", Number(e.target.value) || 0)} className="w-20 rounded-lg bg-white/[0.07] px-2 py-1.5 text-center outline-none" />
        </div>
      )}
      {w.type === "days" && <input value={w.date} maxLength={10} onChange={(e) => set("date", e.target.value)} placeholder="Date: 2026-12-31" className={field} />}
      {w.type === "link" && <input value={w.url} onChange={(e) => set("url", e.target.value)} placeholder="example.com" className={field} />}
      <label className="flex items-center gap-2 text-[11px] text-white/60">
        <input type="checkbox" checked={w.home} onChange={(e) => set("home", e.target.checked)} className="accent-[var(--accent)]" />
        Show on Home (needs "Custom Widgets" turned on in Settings, Modules)
      </label>
      <div className="mt-auto flex items-center justify-between">
        <span className="text-[10px] text-red-400">{problem}</span>
        <div className="flex gap-1.5">
          <button onClick={onCancel} className="rounded-full bg-white/10 px-3 py-1 text-[11px] hover:bg-white/20">Cancel</button>
          <button onClick={save} disabled={!!problem} className="rounded-full bg-[var(--accent)] px-4 py-1 text-[11px] font-semibold text-black disabled:opacity-30">Save</button>
        </div>
      </div>
    </div>
  );
}

function Card({ w, onEdit }: { w: CW; onEdit: () => void }) {
  const { bump, remove } = useCustom();
  const [confirm, setConfirm] = useState(false);
  const T = TYPES.find((t) => t.v === w.type)!;
  const btn = "flex h-5 w-5 items-center justify-center rounded hover:bg-white/15";

  return (
    <div className="group relative flex flex-col rounded-2xl bg-white/[0.07] p-2.5">
      <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-white/45">
        <T.Icon size={10} /> <span className="truncate">{w.name}</span>
        {w.home && <HomeIcon size={9} className="ml-auto shrink-0 text-[var(--accent)]" />}
      </div>
      <div className="mt-1 flex flex-1 items-center justify-between gap-1">
        <div className="min-w-0 truncate text-[17px] font-semibold">{widgetValue(w)}</div>
        {w.type === "counter" && (
          <div className="flex shrink-0 gap-1">
            <button onClick={() => bump(w.id, -1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><Minus size={11} /></button>
            <button onClick={() => bump(w.id, 1)} className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-black"><Plus size={11} /></button>
          </div>
        )}
        {w.type === "link" && (
          <button onClick={() => openUrl(w.url).catch(() => {})} title="Open" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-black">
            <ExternalLink size={11} />
          </button>
        )}
      </div>
      <div className="absolute right-1 top-1 hidden gap-0.5 group-hover:flex">
        <button onClick={onEdit} title="Edit" className={btn}><Pencil size={10} /></button>
        {confirm ? (
          <button onClick={() => remove(w.id)} className="rounded bg-red-500/80 px-1 text-[9px]">Delete?</button>
        ) : (
          <button onClick={() => { setConfirm(true); setTimeout(() => setConfirm(false), 3000); }} title="Delete" className={`${btn} hover:!bg-red-500/30`}><Trash2 size={10} /></button>
        )}
      </div>
    </div>
  );
}

export default function WidgetsTool() {
  const { items, add, update } = useCustom();
  const [mode, setMode] = useState<"list" | "new" | string>("list");

  if (mode === "new") {
    return <Form initial={BLANK} onCancel={() => setMode("list")} onSave={(w) => { add(w); setMode("list"); }} />;
  }
  const editing = items.find((i) => i.id === mode);
  if (editing) {
    const { id, ...rest } = editing;
    return <Form initial={rest} onCancel={() => setMode("list")} onSave={(w) => { update(id, w); setMode("list"); }} />;
  }

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-white/50">{items.length} of {MAX_WIDGETS} custom widgets</span>
        <button onClick={() => setMode("new")} disabled={items.length >= MAX_WIDGETS}
          className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-black disabled:opacity-30">
          <Plus size={12} /> New widget
        </button>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-white/20 text-white/45">
          <div className="text-xs">Make your own cards</div>
          <div className="text-[10px] text-white/30">Text, a counter, a countdown in days, or a link</div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-3 content-start gap-2 overflow-y-auto pr-0.5">
          {items.map((w) => <Card key={w.id} w={w} onEdit={() => setMode(w.id)} />)}
        </div>
      )}
    </div>
  );
}