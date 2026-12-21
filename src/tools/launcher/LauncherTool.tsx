import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Search, Star, RefreshCw } from "lucide-react";
import { fetchApps, useLauncher, type AppEntry } from "./launcherStore";
import { useNotch } from "../../stores/notchStore";
import { avatarColor } from "../screentime/screenUtils";

export default function LauncherTool() {
  const { favs, recent, toggleFav, noteLaunch } = useLauncher();
  const [apps, setApps] = useState<AppEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  const load = (force = false) => {
    setLoading(true);
    fetchApps(force)
      .then((a) => {
        setApps(a);
        setError("");
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  };
  useEffect(() => load(), []);

  const byId = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps]);
  const term = q.trim().toLowerCase();
  const results = useMemo(() => (term ? apps.filter((a) => a.name.toLowerCase().includes(term)) : apps), [apps, term]);

  const launch = (a: AppEntry) => {
    invoke("app_launch", { id: a.id })
      .then(() => {
        noteLaunch(a.id);
        const n = useNotch.getState();
        if (!n.pinned) n.setExpanded(false);
      })
      .catch((e) => setError(String(e)));
  };

  const Tile = ({ a }: { a: AppEntry }) => (
    <div className="group relative">
      <button onClick={() => launch(a)} title={a.name} className="flex w-full flex-col items-center gap-1 rounded-xl px-1 py-2 transition hover:bg-white/10 active:scale-95">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold" style={{ background: avatarColor(a.name) }}>
          {a.name.charAt(0).toUpperCase()}
        </span>
        <span className="w-full truncate text-center text-[10px]">{a.name}</span>
      </button>
      <button
        onClick={() => toggleFav(a.id)}
        title={favs.includes(a.id) ? "Remove from favorites" : "Add to favorites"}
        className={`absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full ${favs.includes(a.id) ? "text-[var(--accent)]" : "hidden text-white/50 group-hover:flex"}`}
      >
        <Star size={10} fill={favs.includes(a.id) ? "currentColor" : "none"} />
      </button>
    </div>
  );

  const section = (title: string, list: AppEntry[]) =>
    list.length ? (
      <div className="mb-2">
        <div className="px-1 pb-0.5 text-[9px] uppercase tracking-wider text-white/35">{title}</div>
        <div className="grid grid-cols-6 gap-1">{list.map((a) => <Tile key={a.id} a={a} />)}</div>
      </div>
    ) : null;

  const favApps = favs.map((id) => byId.get(id)).filter((a): a is AppEntry => !!a);
  const recentApps = recent.map((id) => byId.get(id)).filter((a): a is AppEntry => !!a && !favs.includes(a.id));

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-1.5 rounded-lg bg-white/[0.07] px-2.5 py-1.5">
          <Search size={12} className="text-white/40" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && results[0] && launch(results[0])}
            placeholder={`Search ${apps.length || ""} apps · Enter to open`}
            className="w-full bg-transparent text-[12px] outline-none placeholder:text-white/35"
          />
        </div>
        <button onClick={() => load(true)} title="Refresh the app list" className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20">
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {!term && section("Favorites", favApps)}
        {!term && section("Recent", recentApps)}
        {section(term ? "Results" : "All apps", results)}
        {loading && apps.length === 0 && <div className="pt-8 text-center text-[11px] text-white/40">Reading your Start Menu…</div>}
        {!loading && results.length === 0 && !error && <div className="pt-8 text-center text-[11px] text-white/40">No apps match</div>}
        {error && <div className="text-[10px] text-red-400">{error}</div>}
      </div>
    </div>
  );
}