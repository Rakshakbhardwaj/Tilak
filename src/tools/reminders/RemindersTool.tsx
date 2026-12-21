import { useEffect, useState } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { useReminders, type Reminder } from "./remindersStore";
import { useSettings } from "../../stores/settingsStore";
import { useNow } from "../../lib/hooks";
import { fmtTime } from "../../lib/format";

const CHIPS = [
  { id: "10m", label: "10 min", at: () => Date.now() + 10 * 60000 },
  { id: "30m", label: "30 min", at: () => Date.now() + 30 * 60000 },
  { id: "1h", label: "1 hour", at: () => Date.now() + 60 * 60000 },
  {
    id: "tom",
    label: "Tomorrow 9:00",
    at: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d.getTime();
    },
  },
];

// "15:30", "9", "3pm" -> the next time that clock shows
function parseClock(text: string): number | null {
  const m = text.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const ap = m[3]?.toLowerCase();
  if (min > 59) return null;
  if (ap) {
    if (h < 1 || h > 12) return null;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
  } else if (h > 23) return null;
  const d = new Date();
  d.setHours(h, min, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function fmtDue(ts: number, f: "system" | "12" | "24") {
  const d = new Date(ts);
  const today = new Date();
  const tmr = new Date();
  tmr.setDate(today.getDate() + 1);
  const day =
    d.toDateString() === today.toDateString()
      ? "Today"
      : d.toDateString() === tmr.toDateString()
      ? "Tomorrow"
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${day} ${fmtTime(d, f)}`;
}

export default function RemindersTool() {
  const { items, loaded, error, load, add, toggle, remove, clearDone } = useReminders();
  const timeFormat = useSettings((s) => s.timeFormat);
  const now = useNow(true, 30000);

  const [title, setTitle] = useState("");
  const [due, setDue] = useState<number | null>(null);
  const [chip, setChip] = useState<string | null>(null);
  const [timeText, setTimeText] = useState("");

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  const badTime = timeText.trim() !== "" && parseClock(timeText) === null;

  const submit = async () => {
    const t = title.trim();
    if (!t) return;
    const dueAt = timeText.trim() ? parseClock(timeText) : due;
    if (timeText.trim() && dueAt === null) return;
    await add(t, dueAt);
    setTitle("");
    setDue(null);
    setChip(null);
    setTimeText("");
  };

  const doneCount = items.filter((r) => r.done).length;

  const row = (r: Reminder) => {
    const overdue = !r.done && r.due_at !== null && r.due_at < now;
    return (
      <div key={r.id} className="group flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white/[0.06]">
        <button
          onClick={() => toggle(r)}
          title={r.done ? "Mark as not done" : "Mark as done"}
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
            r.done ? "border-transparent bg-[var(--accent)] text-black" : "border-white/40 hover:border-white"
          }`}
        >
          {r.done ? <Check size={10} /> : null}
        </button>
        <span className={`min-w-0 flex-1 truncate text-[12px] ${r.done ? "text-white/35 line-through" : ""}`}>
          {r.title}
        </span>
        {r.due_at !== null && (
          <span className={`shrink-0 text-[10px] ${overdue ? "text-red-400" : "text-white/45"}`}>
            {fmtDue(r.due_at, timeFormat)}
          </span>
        )}
        <button
          onClick={() => remove(r.id)}
          title="Delete"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/0 hover:bg-red-500/30 group-hover:text-white/60"
        >
          <Trash2 size={11} />
        </button>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col gap-2">
      {/* ---------- add form ---------- */}
      <div className="flex items-center gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Remind me to…"
          className="flex-1 rounded-lg bg-white/[0.07] px-3 py-1.5 text-[12px] outline-none placeholder:text-white/35 focus:bg-white/10"
        />
        <button
          onClick={submit}
          disabled={!title.trim()}
          className="flex h-7 items-center gap-1 rounded-lg bg-white px-3 text-[11px] font-medium text-black disabled:opacity-30"
        >
          <Plus size={12} /> Add
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-white/40">Due</span>
        {CHIPS.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              if (chip === c.id) {
                setChip(null);
                setDue(null);
              } else {
                setChip(c.id);
                setDue(c.at());
                setTimeText("");
              }
            }}
            className={`rounded-full px-2.5 py-0.5 text-[10px] transition ${
              chip === c.id ? "bg-white text-black" : "bg-white/10 text-white/70 hover:bg-white/20"
            }`}
          >
            {c.label}
          </button>
        ))}
        <input
          value={timeText}
          onChange={(e) => {
            setTimeText(e.target.value);
            setChip(null);
            setDue(null);
          }}
          placeholder="at 15:30"
          className={`w-[78px] rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] outline-none placeholder:text-white/35 ${
            badTime ? "ring-1 ring-red-400" : ""
          }`}
        />
        {(due || (timeText.trim() && !badTime)) && (
          <span className="text-[10px] text-[var(--accent)]">
            {fmtDue(timeText.trim() ? parseClock(timeText)! : due!, timeFormat)}
          </span>
        )}
      </div>

      {/* ---------- list ---------- */}
      <div className="flex-1 space-y-0.5 overflow-y-auto rounded-2xl bg-white/[0.04] p-1.5">
        {items.map(row)}
        {loaded && items.length === 0 && (
          <div className="pt-6 text-center text-[11px] text-white/40">Nothing to do. Add your first reminder above.</div>
        )}
        {error && <div className="text-[10px] text-red-400">{error}</div>}
      </div>
      {doneCount > 0 && (
        <button onClick={clearDone} className="self-end text-[10px] text-white/40 hover:text-white/80">
          Clear {doneCount} done
        </button>
      )}
    </div>
  );
}