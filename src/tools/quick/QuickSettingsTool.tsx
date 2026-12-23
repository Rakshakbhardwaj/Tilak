import { useEffect, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import {
  Wifi, Bluetooth, ChevronRight, PanelTop, Moon, BatteryCharging, LayoutGrid, Bell, Settings as Gear,
  RotateCw, Volume2, VolumeX, Sun,
} from "lucide-react";
import { useSettings } from "../../stores/settingsStore";
import { useNotch } from "../../stores/notchStore";
import { useBattery } from "../../lib/hooks";
import { quickIgnore } from "./useVolumeWatcher";

type Radios = { wifi: boolean | null; bluetooth: boolean | null };
const openPage = (p: string) => invoke("open_windows_settings", { page: p }).catch(() => {});

function debounced(fn: (v: number) => void, ms: number) {
  let t: number | undefined;
  return (v: number) => {
    window.clearTimeout(t);
    t = window.setTimeout(() => fn(v), ms);
  };
}

function Pill({ icon, title, sub, onClick, chevron, active }: {
  icon: ReactNode; title: string; sub: string; onClick: () => void; chevron?: () => void; active?: boolean;
}) {
  return (
    <div
      role="button" tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={`flex items-center gap-2 rounded-2xl px-2.5 py-2 transition active:scale-[.98] ${
        active ? "bg-[#EAEAEA] text-black" : "bg-white/[0.08] text-white hover:bg-white/[0.13]"
      }`}
    >
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${active ? "bg-black/10" : "bg-white/10"}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold leading-tight">{title}</span>
        <span className={`block truncate text-[10px] ${active ? "text-black/55" : "text-white/50"}`}>{sub}</span>
      </span>
      {chevron && (
        <button onClick={(e) => { e.stopPropagation(); chevron(); }} title="Open Windows settings" className="shrink-0 opacity-60 hover:opacity-100">
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  );
}

function Circle({ icon, title, onClick, on }: { icon: ReactNode; title: string; onClick: () => void; on?: boolean }) {
  return (
    <button
      onClick={onClick} title={title} aria-label={title}
      className={`flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95 ${on ? "bg-white text-black" : "bg-white/[0.1] text-white hover:bg-white/20"}`}
    >
      {icon}
    </button>
  );
}

function Slide({ icon, label, value, onChange, onHold, disabled, onIcon }: {
  icon: ReactNode; label: string; value: number; onChange: (v: number) => void;
  onHold?: (d: boolean) => void; disabled?: boolean; onIcon?: () => void;
}) {
  return (
    <div className={`flex items-center gap-2.5 ${disabled ? "opacity-40" : ""}`}>
      <button onClick={onIcon} disabled={!onIcon} className="flex w-[84px] shrink-0 items-center gap-1.5 text-[11px] text-white/80">
        {icon} {label}
      </button>
      <input
        type="range" min={0} max={100} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerDown={() => onHold?.(true)} onPointerUp={() => onHold?.(false)}
        className="fillrange flex-1"
        style={{ background: `linear-gradient(to right,#fff ${value}%,rgba(255,255,255,.15) ${value}%)` }}
        aria-label={label}
      />
      <span className="w-9 text-right text-[11px] tabular-nums text-white/80">{disabled ? "–" : `${value}%`}</span>
    </div>
  );
}

export default function QuickSettingsTool() {
  const s = useSettings();
  const battery = useBattery();
  const [radios, setRadios] = useState<Radios>({ wifi: null, bluetooth: null });
  const [ssid, setSsid] = useState<string | null>(null);
  const [vol, setVol] = useState<{ level: number; muted: boolean } | null>(null);
  const [bright, setBright] = useState<number | null>(null);
  const [noBright, setNoBright] = useState(false);
  const holding = useRef(false);

  const sendVol = useRef(debounced((v) => invoke("volume_set", { level: v }).catch(() => {}), 80)).current;
  const sendBright = useRef(debounced((v) => invoke("brightness_set", { level: v }).catch(() => {}), 300)).current;

  useEffect(() => {
    invoke<number>("brightness_get").then(setBright).catch(() => setNoBright(true));
    let alive = true;
    const refresh = () => {
      invoke<Radios>("radio_get").then((r) => alive && setRadios(r)).catch(() => {});
      invoke<string | null>("wifi_ssid").then((x) => alive && setSsid(x)).catch(() => {});
      if (!holding.current) invoke<{ level: number; muted: boolean }>("volume_get").then((v) => alive && setVol(v)).catch(() => {});
    };
    refresh();
    const id = setInterval(refresh, 3000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const toggleRadio = (kind: "wifi" | "bluetooth") => {
    const cur = radios[kind];
    if (cur === null) return openPage(kind === "wifi" ? "ms-settings:network-wifi" : "ms-settings:bluetooth");
    setRadios({ ...radios, [kind]: !cur });
    invoke("radio_set", { kind, on: !cur }).catch(() => {
      setRadios((r) => ({ ...r, [kind]: cur }));
      openPage(kind === "wifi" ? "ms-settings:network-wifi" : "ms-settings:bluetooth");
    });
  };

  const changeVol = (level: number) => {
    quickIgnore.until = Date.now() + 2500;
    setVol({ level, muted: false });
    sendVol(level);
  };
  const toggleMute = () => {
    if (!vol) return;
    quickIgnore.until = Date.now() + 2500;
    setVol({ ...vol, muted: !vol.muted });
    invoke("volume_mute", { muted: !vol.muted }).catch(() => {});
  };

  const nextVis = { always: "smart", smart: "minimal", minimal: "always" } as const;
  const visLabel = { always: "Always", smart: "Smart", minimal: "Minimal" }[s.visibility];
  const fixed = s.smartStyle === "notch";
  const open = (t: Parameters<ReturnType<typeof useNotch.getState>["setActiveTool"]>[0]) => useNotch.getState().setActiveTool(t);
  const sub = (on: boolean | null, extra?: string | null) => (on === null ? "Not available" : on ? extra || "On" : "Off");

  return (
    <div className="flex h-full flex-col justify-between gap-2 rounded-2xl bg-[#141414] p-3">
      <div className="grid grid-cols-2 gap-2">
        <Pill icon={<Wifi size={15} />} title="Wi-Fi" sub={sub(radios.wifi, ssid)} active={false}
          onClick={() => toggleRadio("wifi")} chevron={() => openPage("ms-settings:network-wifi")} />
        <Pill icon={<PanelTop size={15} />} title="Dock Mode" sub={visLabel}
          onClick={() => s.set("visibility", nextVis[s.visibility])} />
        <Pill icon={<Bluetooth size={15} />} title="Bluetooth" sub={sub(radios.bluetooth)}
          onClick={() => toggleRadio("bluetooth")} chevron={() => openPage("ms-settings:bluetooth")} />
        <Pill
          active={fixed}
          icon={
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
              <rect x="2" y="3" width="12" height="10" rx="2.5" /><circle cx="8" cy="5.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          }
          title="Notch Mode" sub={fixed ? "Fixed" : "Floating"}
          onClick={() => s.set("smartStyle", fixed ? "island" : "notch")}
        />
      </div>

      <div className="flex items-center justify-between px-1">
        <Circle icon={<Moon size={16} />} title={s.dnd ? "Do Not Disturb: on" : "Do Not Disturb"} on={s.dnd} onClick={() => s.set("dnd", !s.dnd)} />
        <Circle icon={<BatteryCharging size={16} />} title={`Battery ${battery ? battery.level + "%" : ""}`} onClick={() => openPage("ms-settings:powersleep")} />
        <Circle icon={<LayoutGrid size={16} />} title="App launcher" onClick={() => open("launcher")} />
        <Circle icon={<Bell size={16} />} title="Notifications" onClick={() => open("notifications")} />
        <Circle icon={<Gear size={16} />} title="Settings" onClick={() => invoke("open_settings").catch(() => {})} />
        <Circle icon={<RotateCw size={16} />} title="Restart Tilak" onClick={() => relaunch().catch(() => {})} />
      </div>

      <div className="space-y-2.5">
        <Slide
          icon={vol?.muted ? <VolumeX size={14} /> : <Volume2 size={14} />} label="Volume"
          value={vol?.muted ? 0 : vol?.level ?? 0} disabled={!vol}
          onChange={changeVol} onHold={(d) => (holding.current = d)} onIcon={toggleMute}
        />
        <Slide
          icon={<Sun size={14} />} label="Brightness" value={bright ?? 0} disabled={noBright || bright === null}
          onChange={(v) => { setBright(v); sendBright(v); }}
        />
      </div>
    </div>
  );
}