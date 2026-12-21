import { useEffect, useState } from "react";
import { Bell, Clock, Smartphone, Info, X, CheckCheck, Trash2 } from "lucide-react";
import { useNotifs, type Notif } from "./notifStore";
import { useSettings } from "../../stores/settingsStore";
import { useNotch } from "../../stores/notchStore";
import { fmtTime } from "../../lib/format";
import { Seg } from "../../settings/ui";

function KindIcon({ kind }: { kind: string }) {
  const I = kind === "reminder" ? Clock : kind === "phone" ? Smartphone : Info;
  return <I size={13} className="shrink-0 text-white/55" />;
}

export default function NotificationsTool() {
  const { items, loaded, error, load, markAllRead, remove, clear } = useNotifs();
  const where = useSettings((s) => s.reminderWhere);
  const setS = useSettings((s) => s.set);
  const tf = useSettings((s) => s.timeFormat);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!loaded) load();
    // everything you saw counts as read when you leave this page
    return () => {
      useNotifs.getState().markAllRead();
    };
  }, []);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => setConfirm(false), 3000);
    return () => clearTimeout(id);
  }, [confirm]);

  const unread = items.filter((i) => !i.read).length;
  const today = new Date().toDateString();
  const groups: [string, Notif[]][] = [
    ["Today", items.filter((i) => new Date(i.created_at).toDateString() === today)],
    ["Earlier", items.filter((i) => new Date(i.created_at).toDateString() !== today)],
  ];

  const stamp = (ts: number, isToday: boolean) =>
    isToday
      ? fmtTime(new Date(ts), tf)
      : new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + fmtTime(new Date(ts), tf);

  return (
    <div className="flex h-full gap-2">
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] text-white/50">
            {items.length} alert{items.length === 1 ? "" : "s"}
            {unread > 0 && <span className="ml-2 rounded-full bg-[var(--accent)] px-2 py-0.5 font-semibold text-black">{unread} new</span>}
          </span>
          <div className="flex items-center gap-1.5">
            <button onClick={markAllRead} disabled={unread === 0} className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] hover:bg-white/20 disabled:opacity-30">
              <CheckCheck size={11} /> Mark all read
            </button>
            {confirm ? (
              <button onClick={() => { clear(); setConfirm(false); }} className="rounded-full bg-red-500/80 px-2.5 py-1 text-[10px] hover:bg-red-500">
                Clear all?
              </button>
            ) : (
              <button onClick={() => setConfirm(true)} disabled={items.length === 0} title="Clear history" className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 hover:bg-red-500/30 disabled:opacity-30">
                <Trash2 size={11} />
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {groups.map(([name, list]) =>
            list.length ? (
              <div key={name} className="mb-2">
                <div className="px-1 pb-0.5 text-[9px] uppercase tracking-wider text-white/35">{name}</div>
                {list.map((n) => (
                  <div key={n.id} className={`group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.06] ${n.read ? "" : "bg-white/[0.05]"}`}>
                    {!n.read && <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />}
                    <KindIcon kind={n.kind} />
                    <span className="min-w-0 flex-1 truncate text-[11px]">{n.text}</span>
                    <span className="shrink-0 text-[9px] text-white/40">{stamp(n.created_at, name === "Today")}</span>
                    <button onClick={() => remove(n.id)} title="Delete" className="hidden h-5 w-5 items-center justify-center rounded text-white/60 hover:bg-red-500/30 group-hover:flex">
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null
          )}
          {loaded && items.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-white/40">
              <Bell size={26} />
              <div className="text-[11px]">No alerts yet</div>
            </div>
          )}
          {error && <div className="text-[10px] text-red-400">{error}</div>}
        </div>
      </div>

      <div className="flex w-[32%] shrink-0 flex-col gap-2">
        <div className="rounded-2xl bg-white/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-white/40">Reminders appear</div>
          <div className="mt-2">
            <Seg value={where} onChange={(v) => setS("reminderWhere", v)} options={[{ v: "notch", label: "Notch" }, { v: "both", label: "+ Windows" }]} />
          </div>
          <button
            onClick={() => useNotch.getState().showEvent("⏰ Test notification")}
            className="mt-2 w-full rounded-lg bg-white/10 py-1.5 text-[11px] hover:bg-white/20"
          >
            Send a test
          </button>
        </div>
        <div className="flex-1 rounded-2xl bg-white/[0.04] p-3 text-[10px] leading-snug text-white/45">
          This list keeps Tilak's own alerts: reminders, timers, calendar, water and phone transfers.
          <br /><br />
          Notifications from other apps can't be read by an unpackaged Windows app, so they are not shown here.
        </div>
      </div>
    </div>
  );
}