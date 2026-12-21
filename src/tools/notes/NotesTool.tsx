import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Pin, Trash2, Search, Bold, Italic, Underline, Strikethrough,
  List, ListChecks, Palette, Copy, Check,
} from "lucide-react";
import { useNotes, sortNotes, type Note } from "./notesStore";
import { toHtml, toText, wordCount } from "./rich";

const dateLabel = (ts: number) => new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const label = (n: Note) =>
  n.title.trim() || toText(n.body).trim().split("\n")[0].slice(0, 40) || `New note (${dateLabel(n.created_at)})`;

const SWATCHES = ["#ffffff", "#fb923c", "#facc15", "#4ade80", "#60a5fa", "#f472b6"];

function Tb({ onClick, title, active, children }: { onClick: () => void; title: string; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()} // keeps the text selection
      onClick={onClick}
      className={`flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[11px] font-semibold hover:bg-white/15 ${
        active ? "text-[var(--accent)]" : "text-white/75"
      }`}
    >
      {children}
    </button>
  );
}

function Pane({ note }: { note: Note }) {
  const { update, togglePin, remove } = useNotes();
  const ref = useRef<HTMLDivElement>(null);
  const [colors, setColors] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  // load the note into the editor only when you switch notes
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = toHtml(note.body);
    setConfirm(false);
  }, [note.id]);

  const save = () => ref.current && update(note.id, { body: ref.current.innerHTML });
  const cmd = (c: string, v?: string) => {
    ref.current?.focus();
    document.execCommand(c, false, v);
    save();
  };

  const copy = async () => {
    await navigator.clipboard.writeText(`${note.title}\n${toText(note.body)}`.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-2">
      {/* formatting bar */}
      <div className="mb-1 flex flex-wrap items-center gap-0.5 border-b border-white/10 pb-1">
        <Tb title="Bold" onClick={() => cmd("bold")}><Bold size={12} /></Tb>
        <Tb title="Italic" onClick={() => cmd("italic")}><Italic size={12} /></Tb>
        <Tb title="Underline" onClick={() => cmd("underline")}><Underline size={12} /></Tb>
        <Tb title="Strikethrough" onClick={() => cmd("strikeThrough")}><Strikethrough size={12} /></Tb>
        <Tb title="Heading 1" onClick={() => cmd("formatBlock", "H1")}>H1</Tb>
        <Tb title="Heading 2" onClick={() => cmd("formatBlock", "H2")}>H2</Tb>
        <Tb title="Clear formatting" onClick={() => { cmd("removeFormat"); cmd("formatBlock", "DIV"); }}>T</Tb>
        <Tb title="Bullet list" onClick={() => cmd("insertUnorderedList")}><List size={12} /></Tb>
        <Tb title="Checklist" onClick={() => cmd("insertHTML", '<input type="checkbox">&nbsp;')}><ListChecks size={12} /></Tb>
        <Tb title="Text color" active={colors} onClick={() => setColors((v) => !v)}><Palette size={12} /></Tb>
        {colors &&
          SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => cmd("foreColor", c)}
              className="h-3.5 w-3.5 rounded-full border border-white/30"
              style={{ background: c }}
            />
          ))}
        <div className="ml-auto flex items-center gap-0.5">
          <Tb title={note.pinned ? "Unpin" : "Pin to top"} active={!!note.pinned} onClick={() => togglePin(note.id)}>
            <Pin size={12} />
          </Tb>
          <Tb title="Copy text" onClick={copy}>{copied ? <Check size={12} /> : <Copy size={12} />}</Tb>
          {confirm ? (
            <button onClick={() => remove(note.id)} className="rounded-md bg-red-500/80 px-1.5 py-0.5 text-[10px] hover:bg-red-500">
              Delete?
            </button>
          ) : (
            <Tb title="Delete" onClick={() => setConfirm(true)}><Trash2 size={12} /></Tb>
          )}
        </div>
      </div>

      <input
        value={note.title}
        onChange={(e) => update(note.id, { title: e.target.value })}
        placeholder="Title"
        className="bg-transparent text-sm font-semibold outline-none placeholder:text-white/30"
      />

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        data-ph="Start writing"
        onInput={save}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        onClick={(e) => {
          const t = e.target as HTMLInputElement;
          if (t.tagName === "INPUT" && t.type === "checkbox") {
            if (t.checked) t.setAttribute("checked", "");
            else t.removeAttribute("checked");
            save();
          }
        }}
        className="rt mt-1 flex-1 overflow-y-auto"
      />

      <div className="mt-1 text-[10px] text-white/40">{wordCount(note.body)} words</div>
    </div>
  );
}

export default function NotesTool() {
  const { notes, loaded, error, selectedId, load, select, create } = useNotes();
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sortNotes(notes).filter((n) => !t || n.title.toLowerCase().includes(t) || toText(n.body).toLowerCase().includes(t));
  }, [notes, q]);

  const week = Date.now() - 7 * 864e5;
  const groups: [string, Note[]][] = [
    ["Pinned", list.filter((n) => n.pinned)],
    ["This week", list.filter((n) => !n.pinned && n.updated_at >= week)],
    ["Earlier", list.filter((n) => !n.pinned && n.updated_at < week)],
  ];
  const note = notes.find((n) => n.id === selectedId) ?? null;

  return (
    <div className="flex h-full gap-2">
      <div className="flex w-[170px] shrink-0 flex-col gap-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold">All notes</span>
          <span className="text-[10px] text-white/40">{notes.length} note{notes.length === 1 ? "" : "s"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex flex-1 items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-1">
            <Search size={11} className="text-white/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search"
              className="w-full bg-transparent text-[11px] outline-none placeholder:text-white/35" />
          </div>
          <button onClick={create} title="New note"
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--accent)] text-black hover:brightness-110">
            <Plus size={13} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto pr-0.5">
          {groups.map(([name, items]) =>
            items.length ? (
              <div key={name} className="mb-1.5">
                <div className="px-1 pb-0.5 text-[9px] uppercase tracking-wider text-white/35">{name}</div>
                {items.map((n) => (
                  <button key={n.id} onClick={() => select(n.id)}
                    className={`mb-0.5 w-full rounded-lg px-2 py-1.5 text-left transition ${n.id === selectedId ? "bg-white/15" : "hover:bg-white/[0.07]"}`}>
                    <div className="flex items-center gap-1 text-[11px] font-medium">
                      {n.pinned ? <Pin size={9} className="shrink-0 text-[var(--accent)]" /> : null}
                      <span className="truncate">{label(n)}</span>
                    </div>
                    <div className="truncate text-[9px] text-white/40">{dateLabel(n.updated_at)}</div>
                  </button>
                ))}
              </div>
            ) : null
          )}
          {loaded && list.length === 0 && (
            <div className="pt-4 text-center text-[11px] text-white/40">{q ? "No matches" : "No notes yet"}</div>
          )}
          {error && <div className="text-[10px] text-red-400">{error}</div>}
        </div>
      </div>

      {note ? (
        <Pane key={note.id} note={note} />
      ) : (
        <div className="m-auto text-center text-xs text-white/45">
          <div className="mb-2">Pick a note or make a new one</div>
          <button onClick={create} className="rounded-full bg-white/15 px-3 py-1 text-[11px] hover:bg-white/25">New note</button>
        </div>
      )}
    </div>
  );
}