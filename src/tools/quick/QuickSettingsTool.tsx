import { useEffect, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Volume2, VolumeX, Sun, Moon, Wifi, Bluetooth, Lock, Monitor, Speaker } from "lucide-react";
import { quickIgnore } from "./useVolumeWatcher";

type Vol = { level: number; muted: boolean };

function debounced(fn: (v: number) => void, ms: number) {
  let t: number | undefined;
  return (v: number) => {
    window.clearTimeout(t);
    t = window.setTimeout(() => fn(v), ms);
  };
}

function SliderCard({
  icon, label, value, onChange, onHold, note, disabled, onIconClick,
}: {
  icon: ReactNode; label: string; value: number; onChange: (v: number) => void;
  onHold?: (down: boolean) => void; note?: string; disabled?: boolean; onIconClick?: () => void;
}) {
  return (
    <div className={`rounded-2xl bg-white/[0.06] p-3 ${disabled ? "opacity-50" : ""}`}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 text-white/60">{label}</span>
        <span className="tabular-nums">{disabled ? "–" : `${value}%`}</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button onClick={onIconClick} disabled={!onIconClick} className="text-white/70 hover:text-white">{icon}</button>
        <input
          type="range" min={0} max={100} value={value} disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => onHold?.(true)}
          onPointerUp={() => onHold?.(false)}
          className="w-full accent-[var(--accent)]"
        />
      </div>
      {note && <div className="mt-1 text-[9px] text-white/40">{note}</div>}
    </div>
  );
}

function Tile({ icon, label, sub, on, onClick }: { icon: ReactNode; label: string; sub?: string; on?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-2xl px-3 py-3 text-left transition active:scale-95 ${
        on ? "bg-[var(--accent)] text-black" : "bg-white/[0.06] hover:bg-white/10"
      }`}
    >
      {icon}
      <div className="min-w-0">
        <div className="text-[11px] font-semibold">{label}</div>
        {sub && <div className={`truncate text-[9px] ${on ? "text-black/60" : "text-white/45"}`}>{sub}</div>}
      </div>
    </button>
  );
}

const openPage = (page: string) => invoke("open_windows_settings", { page }).catch(() => {});

export default function QuickSettingsTool() {
  const [vol, setVol] = useState<Vol | null>(null);
  const [bright, setBright] = useState<number | null>(null);
  const [noBright, setNoBright] = useState(false);
  const [dark, setDark] = useState(false);
  const [ssid, setSsid] = useState<string | null | undefined>(undefined);
  const holding = useRef(false);

  const sendVol = useRef(debounced((v) => invoke("volume_set", { level: v }).catch(() => {}), 80)).current;
  const sendBright = useRef(debounced((v) => invoke("brightness_set", { level: v }).catch(() => {}), 300)).current;

  // read everything once, then keep volume and Wi-Fi fresh while this page is open
  useEffect(() => {
    invoke<number>("brightness_get").then(setBright).catch(() => setNoBright(true));
    invoke<boolean>("dark_get").then(setDark).catch(() => {});
    let alive = true;
    const refresh = () => {
      if (!holding.current) invoke<Vol>("volume_get").then((v) => alive && setVol(v)).catch(() => {});
      invoke<string | null>("wifi_ssid").then((s) => alive && setSsid(s)).catch(() => alive && setSsid(null));
    };
    refresh();
    const id = setInterval(refresh, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const changeVol = (level: number) => {
    quickIgnore.until = Date.now() + 2500;
    setVol({ level, muted: level === 0 ? vol?.muted ?? false : false });
    sendVol(level);
  };
  const toggleMute = () => {
    if (!vol) return;
    quickIgnore.until = Date.now() + 2500;
    setVol({ ...vol, muted: !vol.muted });
    invoke("volume_mute", { muted: !vol.muted }).catch(() => {});
  };
  const changeBright = (v: number) => {
    setBright(v);
    sendBright(v);
  };
  const toggleDark = () => {
    setDark(!dark);
    invoke("dark_set", { dark: !dark }).catch(() => setDark(dark));
  };

  const muted = vol?.muted ?? false;

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <SliderCard
          icon={muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          label="Volume"
          value={muted ? 0 : vol?.level ?? 0}
          disabled={!vol}
          onChange={changeVol}
          onHold={(d) => (holding.current = d)}
          onIconClick={toggleMute}
          note={muted ? "Muted. Click the speaker to unmute" : undefined}
        />
        <SliderCard
          icon={<Sun size={16} />}
          label="Brightness"
          value={bright ?? 0}
          disabled={noBright || bright === null}
          onChange={changeBright}
          note={noBright ? "Only laptop screens are supported" : undefined}
        />
      </div>

      <div className="grid flex-1 grid-cols-3 gap-2">
        <Tile on={muted} icon={muted ? <VolumeX size={16} /> : <Volume2 size={16} />} label="Mute" sub={muted ? "On" : "Off"} onClick={toggleMute} />
        <Tile on={dark} icon={<Moon size={16} />} label="Dark mode" sub={dark ? "On" : "Off"} onClick={toggleDark} />
        <Tile
          on={!!ssid}
          icon={<Wifi size={16} />}
          label="Wi-Fi"
          sub={ssid === undefined ? "Checking…" : ssid ?? "Not connected"}
          onClick={() => openPage("ms-settings:network-wifi")}
        />
        <Tile icon={<Bluetooth size={16} />} label="Bluetooth" sub="Open settings" onClick={() => openPage("ms-settings:bluetooth")} />
        <Tile icon={<Monitor size={16} />} label="Display" sub="Open settings" onClick={() => openPage("ms-settings:display")} />
        <Tile icon={<Lock size={16} />} label="Lock PC" sub="Lock now" onClick={() => invoke("lock_pc")} />
      </div>

      <button
        onClick={() => openPage("ms-settings:sound")}
        className="flex items-center justify-center gap-1.5 self-end rounded-full bg-white/10 px-3 py-1 text-[10px] text-white/60 hover:text-white"
      >
        <Speaker size={11} /> Sound settings
      </button>
    </div>
  );
}