import { invoke } from "@tauri-apps/api/core";
import { useState } from "react";
import { useSettings } from "../stores/settingsStore";
import { getDb } from "../lib/db";
import { clearScreenData } from "../tools/screentime/screenData";
import { Page, Section, Row, Toggle, Btn } from "./ui";

const READS = [
  ["Clipboard", "Text and images you copy. Saved in the local database. Password manager copies are skipped."],
  ["Active window", "The name of the app in front, for Screen Time. No window titles, no keystrokes."],
  ["Media sessions", "Title and artist of what is playing, for the Music tool."],
  ["Network", "Only Weather (your chosen city) and Tilak Drop (your local Wi-Fi). No accounts, no tracking."],
  ["Files", "Only files you drop on the shelf or receive through Tilak Drop."],
];

function Wipe({ label, run }: { label: string; run: () => Promise<void> }) {
  const [ask, setAsk] = useState(false);
  return ask ? (
    <Btn danger onClick={() => run().then(() => setAsk(false))}>Really delete?</Btn>
  ) : (
    <Btn onClick={() => { setAsk(true); setTimeout(() => setAsk(false), 3000); }}>{label}</Btn>
  );
}

export default function PrivacyPage() {
  const s = useSettings();
  const wipe = (sql: string) => async () => {
    const db = await getDb();
    await db.execute(sql);
  };

  return (
    <Page title="Privacy" subtitle="What Tilak reads, and how to remove it">
      <Section title="Switches">
        <Row title="Save clipboard history" desc="Turn off to stop saving what you copy">
          <Toggle on={!s.clipPause} onChange={(v) => s.set("clipPause", !v)} />
        </Row>
        <Row title="Track screen time" desc="Counts the app you are using while active">
          <Toggle on={s.trackScreenTime} onChange={(v) => s.set("trackScreenTime", v)} />
        </Row>
        <Row title="Hide copied text on the notch" desc='Shows "Text" instead of the content'>
          <Toggle on={s.hideCopiedText} onChange={(v) => s.set("hideCopiedText", v)} />
        </Row>
      </Section>

      <Section title="What Tilak can see">
        {READS.map(([t, d]) => (
          <div key={t}>
            <div className="text-sm font-medium">{t}</div>
            <div className="text-xs text-white/45">{d}</div>
          </div>
        ))}
      </Section>

      <Section title="Delete data">
        <Row title="Clipboard history"><Wipe label="Delete" run={wipe("DELETE FROM clipboard")} /></Row>
        <Row title="Screen time"><Wipe label="Delete" run={clearScreenData} /></Row>
        <Row title="Notification history"><Wipe label="Delete" run={wipe("DELETE FROM notifications")} /></Row>
        <Row title="Open the data folder" desc="Where the database is stored">
          <Btn onClick={() => invoke("open_data_dir").catch(() => {})}>Open</Btn>
        </Row>
      </Section>
    </Page>
  );
}