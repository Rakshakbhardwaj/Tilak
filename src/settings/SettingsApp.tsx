import { useEffect, useRef, useState } from "react";
import { Search, Settings as Gear, PanelTop, Contrast, LayoutGrid, Activity , SlidersHorizontal , Bot } from "lucide-react";
import GeneralPage from "./GeneralPage";
import CustomizationPage from "./CustomizationPage";
import NotchPage from "./NotchPage";
import AppearancePage from "./AppearancePage";
import ModulesPage from "./ModulesPage";
import LivePage from "./LivePage";
import AssistantsPage from "../settings/AssistantsPage";
import { ShieldCheck, Info } from "lucide-react";
import PrivacyPage from "./PrivacyPage";
import AboutPage from "./AboutPage";
import Onboarding from "./Onboarding";
import { useSettings } from "../stores/settingsStore";

const PAGES = [
  { id: "general", label: "General", Icon: Gear, color: "bg-neutral-600" },
  { id: "customization", label: "Customization", Icon: SlidersHorizontal, color: "bg-fuchsia-600" },
  { id: "notch", label: "Notch", Icon: PanelTop, color: "bg-neutral-700" },
  { id: "appearance", label: "Appearance", Icon: Contrast, color: "bg-indigo-500" },
  { id: "modules", label: "Modules", Icon: LayoutGrid, color: "bg-blue-500" },
  { id: "live", label: "Live Activities", Icon: Activity, color: "bg-red-500" },
  { id: "assistants", label: "Assistants", Icon: Bot, color: "bg-cyan-600" },
  { id: "privacy", label: "Privacy", Icon: ShieldCheck, color: "bg-emerald-600" },
  { id: "about", label: "About", Icon: Info, color: "bg-neutral-600" },
] as const;

type PageId = (typeof PAGES)[number]["id"];

export default function SettingsApp() {
  const [page, setPage] = useState<PageId>("customization");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const onboarded = useSettings((s) => s.onboarded);
  const [tour, setTour] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const shown = PAGES.filter((p) => p.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="flex h-screen bg-[#0e0e11] text-white">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-white/5 p-3">
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
          <Search size={14} className="text-white/50" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
          />
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/60">Ctrl K</span>
        </div>

        <nav className="space-y-1">
          {shown.map(({ id, label, Icon, color }) => (
            <button
              key={id}
              onClick={() => setPage(id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                page === id ? "bg-[#2a170f]" : "hover:bg-white/5"
              }`}
            >
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${color}`}>
                <Icon size={15} />
              </span>
              {label}
            </button>
          ))}
          {shown.length === 0 && <div className="px-3 text-xs text-white/40">No results</div>}
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-8">
        {page === "general" && <GeneralPage />}
        {page === "customization" && <CustomizationPage />}
        {page === "notch" && <NotchPage />}
        {page === "appearance" && <AppearancePage />}
        {page === "modules" && <ModulesPage />}
        {page === "live" && <LivePage />}
        {page === "assistants" && <AssistantsPage />}
        {page === "privacy" && <PrivacyPage />}
        {page === "about" && <AboutPage onReplay={() => setTour(true)} />}
      </main>
      {(!onboarded || tour) && <Onboarding onClose={() => setTour(false)} />}
    </div>
  );
}