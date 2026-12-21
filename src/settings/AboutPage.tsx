import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";
import { Page, Section, Row, Btn } from "./ui";

export default function AboutPage({ onReplay }: { onReplay: () => void }) {
  const [v, setV] = useState("");
  useEffect(() => {
    getVersion().then(setV).catch(() => {});
  }, []);
  return (
    <Page title="About" subtitle="Tilak, a floating notch for Windows">
      <Section>
        <Row title="Version"><span className="text-sm text-white/70">{v || "…"}</span></Row>
        <Row title="Welcome tour" desc="Run the first-time setup again"><Btn onClick={onReplay}>Replay</Btn></Row>
      </Section>
    </Page>
  );
}