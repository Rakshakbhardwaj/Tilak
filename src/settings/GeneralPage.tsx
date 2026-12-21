import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { useSettings } from "../stores/settingsStore";
import { Page, Section, Row, Seg, Toggle, Btn } from "./ui";
import { appConfigDir, join } from "@tauri-apps/api/path";
import { getDb } from "../lib/db";

function codeToKey(code: string) {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  return code; // Space, F5, ArrowUp ...
}

function ShortcutPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [rec, setRec] = useState(false);

  useEffect(() => {
    if (!rec) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.key === "Escape") return setRec(false);
      if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
      const mods: string[] = [];
      if (e.ctrlKey) mods.push("Ctrl");
      if (e.altKey) mods.push("Alt");
      if (e.shiftKey) mods.push("Shift");
      if (e.metaKey) mods.push("Super");
      if (mods.length === 0) return; // need at least one modifier
      onChange([...mods, codeToKey(e.code)].join("+"));
      setRec(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [rec, onChange]);

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="rounded-lg bg-white/10 px-3 py-1.5 text-white/80">
        {rec ? "Press keys… (Esc to cancel)" : value || "Not set"}
      </span>
      <Btn onClick={() => setRec(true)}>Change</Btn>
      {value && <Btn onClick={() => onChange("")}>Clear</Btn>}
    </div>
  );
}
function StorageInfo() {
  const [info, setInfo] = useState("Checking…");
  const [ok, setOk] = useState<boolean | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const db = await getDb();
        const rows = await db.select<{ n: number }[]>("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'");
        const file = await join(await appConfigDir(), "tilak.db");
        setInfo(`${rows[0].n} tables · ${file}`);
        setOk(true);
      } catch (e) {
        setInfo(String(e));
        setOk(false);
      }
    })();
  }, []);

  return (
    <Row title="Database" desc={info}>
      <span
        className={`rounded-full px-3 py-1 text-xs ${
          ok === null ? "bg-white/10" : ok ? "bg-emerald-500/30 text-emerald-300" : "bg-red-500/30 text-red-300"
        }`}
      >
        {ok === null ? "…" : ok ? "Connected" : "Error"}
      </span>
    </Row>
  );
}
export default function GeneralPage() {
  const s = useSettings();
  const [auto, setAuto] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    isEnabled().then(setAuto).catch(() => {});
  }, []);

  const toggleAuto = async (v: boolean) => {
    try {
      if (v) await enable();
      else await disable();
      setAuto(v);
      setErr("");
    } catch (e) {
      setErr(String(e));
    }
  };

  return (
    <Page title="General" subtitle="Startup, shortcut, time and units">
      <Section>
        <Row
          title="Start Tilak when Windows starts"
          desc="Starts silently each time you sign in. Quit applies only to this session."
        >
          <Toggle on={auto} onChange={toggleAuto} />
        </Row>
        {err && <div className="text-xs text-red-400">{err}</div>}

        <Row title="Open the notch" desc="Opens or closes the notch from anywhere">
          <ShortcutPicker value={s.shortcut} onChange={(v) => s.set("shortcut", v)} />
        </Row>

        <Row title="Time format" desc="Used by the notch, Home and Clock">
          <Seg
            value={s.timeFormat}
            onChange={(v) => s.set("timeFormat", v)}
            options={[
              { v: "system", label: "System" },
              { v: "12", label: "12-hour" },
              { v: "24", label: "24-hour" },
            ]}
          />
        </Row>

        <Row title="Temperature" desc="Weather, Home and the notch">
          <Seg
            value={s.tempUnit}
            onChange={(v) => s.set("tempUnit", v)}
            options={[
              { v: "c", label: "°C" },
              { v: "f", label: "°F" },
            ]}
          />
        </Row>

        <Row title="Wind speed" desc="Used by Weather and Home">
          <Seg
            value={s.windUnit}
            onChange={(v) => s.set("windUnit", v)}
            options={[
              { v: "kmh", label: "km/h" },
              { v: "mph", label: "mph" },
            ]}
          />
        </Row>

        <Row title="Language" desc="More languages are on the way">
          <select className="rounded-full bg-white/10 px-3 py-1.5 text-xs outline-none" value="en" disabled>
            <option className="bg-neutral-900">English</option>
          </select>
        </Row>
      </Section>
      <Section title="Privacy">
        <Row title="Pause clipboard history" desc="Stops saving what you copy. Password manager copies are always skipped.">
          <Toggle on={s.clipPause} onChange={(v) => s.set("clipPause", v)} />
        </Row>
        <Row title="Track screen time" desc="Counts the app you are using while you are active. Stays on this PC.">
          <Toggle on={s.trackScreenTime} onChange={(v) => s.set("trackScreenTime", v)} />
        </Row>
      </Section>
      <Section title="App">
        <StorageInfo />
        <Row title="Reset all settings" desc="Puts every setting back to its default">
          <Btn onClick={s.reset}>Reset</Btn>
        </Row>
        <Row title="Quit Tilak" desc="Closes the notch and this window">
          <Btn danger onClick={() => invoke("quit_app")}>Quit</Btn>
        </Row>
      </Section>
    </Page>
  );
}