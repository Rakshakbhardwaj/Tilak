import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";
import { Page, Section, Row, Btn } from "./ui";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export default function AboutPage({ onReplay }: { onReplay: () => void }) {
  const [v, setV] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getVersion().then(setV).catch(() => {});
  }, []);

  const update = async () => {
    setBusy(true);
    setMsg("Checking…");
    try {
      const u = await check();
      if (!u) {
        setMsg("You have the latest version.");
      } else {
        setMsg(`Downloading ${u.version}…`);
        await u.downloadAndInstall();
        setMsg("Installed. Restarting…");
        await relaunch();
      }
    } catch (e) {
      setMsg("Could not check for updates. Check your internet connection.");
    }
    setBusy(false);
  };

  return (
    <Page title="About" subtitle="Tilak, a floating notch for Windows">
      <Section>
        <Row title="Version"><span className="text-sm text-white/70">{v || "…"}</span></Row>
        <Row title="Updates" desc={msg || "Check for a newer version"}>
          <Btn onClick={busy ? () => {} : update}>{busy ? "Working…" : "Check now"}</Btn>
        </Row>
        <Row title="Welcome tour" desc="Run the first-time setup again"><Btn onClick={onReplay}>Replay</Btn></Row>
      </Section>
    </Page>
  );
} 