import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettings } from "../stores/settingsStore";
import { Page, Section, Row, Toggle, Btn, Seg } from "./ui";

type Status = { up: boolean; models: string[]; loaded: string[]; tilakOk: boolean; ultronOk: boolean };
const field = "w-56 rounded-lg bg-white/10 px-3 py-1.5 text-xs outline-none focus:bg-white/15";

export default function AssistantsPage() {
  const s = useSettings();
  const [st, setSt] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [voices, setVoices] = useState<string[]>([]);
  const [vErr, setVErr] = useState("");
  const loadVoices = async () => {
    try {
      setVoices(await invoke<string[]>("voice_list"));
      setVErr("");
    } catch (e) {
      setVErr(String(e));
    }
  };

  const check = async () => {
    setBusy(true);
    setSt(await invoke<Status>("ai_status"));
    setBusy(false);
  };

  const badge = (ok: boolean, model: string, on: boolean) =>
    !on ? null : !st ? null : !st.up ? (
      <span className="text-xs text-amber-300">Ollama is not running</span>
    ) : ok ? (
      <span className="text-xs text-emerald-300">Installed{st.loaded.some((m) => m.startsWith(model)) ? " · loaded now" : ""}</span>
    ) : (
      <span className="text-xs text-red-300">Not installed. Run: ollama pull {model}</span>
    );

  return (
    <Page title="Assistants" subtitle="Two offline AI helpers that run on this PC through Ollama">
      <Section title="Tilak, the butler">
        <Row title="Enable Tilak" desc="Everyday help: media, volume, timers, apps, quick questions">
          <Toggle on={s.tilakEnabled} onChange={(v) => s.set("tilakEnabled", v)} />
        </Row>
        <Row title="Model" desc="Fast and light">
          <input className={field} value={s.tilakModel} onChange={(e) => s.set("tilakModel", e.target.value)} spellCheck={false} />
        </Row>
        {st && <div>{badge(st.tilakOk, s.tilakModel, s.tilakEnabled)}</div>}
      </Section>

      <Section title="Ultron, work and logic">
        <Row title="Enable Ultron" desc="Emails, clipboard analysis, code review, structured thinking">
          <Toggle on={s.ultronEnabled} onChange={(v) => s.set("ultronEnabled", v)} />
        </Row>
        <Row title="Model" desc="Sharper, uses more memory">
          <input className={field} value={s.ultronModel} onChange={(e) => s.set("ultronModel", e.target.value)} spellCheck={false} />
        </Row>
        {st && <div>{badge(st.ultronOk, s.ultronModel, s.ultronEnabled)}</div>}
      </Section>
      <Section title="Voice">
        <Row title="Speak answers aloud" desc="Offline, with Windows voices. Press Alt+Space or Stop to interrupt.">
          <Toggle on={s.aiSpeak} onChange={(v) => s.set("aiSpeak", v)} />
        </Row>
        <Row title="Tilak's voice" desc="Calm, normal speed">
          <div className="flex items-center gap-2">
            <input className={field} list="ai-voices" value={s.tilakVoice} onChange={(e) => s.set("tilakVoice", e.target.value)} spellCheck={false} />
            <Btn onClick={() => invoke("voice_test", { persona: "tilak" })}>Test</Btn>
          </div>
        </Row>
        <Row title="Ultron's voice" desc="Slower and lower">
          <div className="flex items-center gap-2">
            <input className={field} list="ai-voices" value={s.ultronVoice} onChange={(e) => s.set("ultronVoice", e.target.value)} spellCheck={false} />
            <Btn onClick={() => invoke("voice_test", { persona: "ultron" })}>Test</Btn>
          </div>
        </Row>
        <datalist id="ai-voices">{voices.map((v) => <option key={v} value={v} />)}</datalist>
        <Row title="Speed" desc="Scales both voices">
          <div className="flex items-center gap-3">
            <input type="range" min={0.7} max={1.4} step={0.05} value={s.aiRate} onChange={(e) => s.set("aiRate", Number(e.target.value))} className="w-40 accent-white" />
            <span className="w-10 text-right text-xs text-white/60">{s.aiRate.toFixed(2)}×</span>
          </div>
        </Row>
        <Row title="Installed voices" desc="Shows the voice names on this PC. Type a part of a name above, like George.">
          <Btn onClick={loadVoices}>Load</Btn>
        </Row>
        {vErr && <div className="text-xs text-red-400">{vErr}</div>}
        {voices.length > 0 && <div className="text-xs text-white/50">{voices.join(", ")}</div>}
      </Section>
      <Section title="General">
        <Row title="Let assistants control this PC" desc="Media, volume, opening apps and links, and the clipboard. Turn off for chat only.">
          <Toggle on={s.aiControl} onChange={(v) => s.set("aiControl", v)} />
        </Row>
        <Row title="Panel size" desc="Width and height of the chat panel">
          <Seg value={s.aiSize} onChange={(v) => s.set("aiSize", v)}
            options={[{ v: "compact", label: "Compact" }, { v: "standard", label: "Standard" }, { v: "large", label: "Large" }]} />
        </Row>
        <Row title="Panel position" desc="Where it sits under the notch">
          <Seg value={s.aiAlign} onChange={(v) => s.set("aiAlign", v)}
            options={[{ v: "left", label: "Left" }, { v: "center", label: "Center" }, { v: "right", label: "Right" }]} />
        </Row>
        <Row title="Your name" desc="How Tilak addresses you">
          <input className={field} value={s.aiUserName} onChange={(e) => s.set("aiUserName", e.target.value)} />
        </Row>
        <Row title="Connection" desc="Checks Ollama at 127.0.0.1:11434 and lists what is installed">
          <Btn onClick={check}>{busy ? "Checking…" : "Check"}</Btn>
        </Row>
        {st?.up && <div className="text-xs text-white/50">Installed models: {st.models.join(", ") || "none"}</div>}
        <Row title="Free memory now" desc="Unloads both models. They also unload by themselves after 3 minutes.">
          <Btn onClick={() => invoke("ai_unload_all")}>Unload</Btn>
        </Row>
        <p className="text-xs leading-relaxed text-white/45">
          Everything stays on this PC. Tilak only talks to Ollama on 127.0.0.1. Open the assistant with Alt+Space.
          On battery, the butler answers by default and deep thinking is turned off.
        </p>
      </Section>
    </Page>
  );
}