import "./App.css";
import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import Notch from "./notch/Notch";
import SettingsApp from "./settings/SettingsApp";
import SnipOverlay from "./tools/screenshot/SnipOverlay";
import { startSync } from "./lib/sync";

const label = getCurrentWindow().label;

export default function App() {
  useEffect(() => {
    if (label === "snip") return;
    const stop = startSync(label);
    return () => {
      stop.then((f) => f());
    };
  }, []);

  if (label === "snip") return <SnipOverlay />;
  return label === "settings" ? <SettingsApp /> : <Notch />;
}