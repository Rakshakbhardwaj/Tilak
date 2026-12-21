import { emit, listen } from "@tauri-apps/api/event";
import { useSettings, type Settings } from "../stores/settingsStore";

export async function startSync(label: string) {
  let remote = false;

  const unsub = useSettings.subscribe((state) => {
    if (remote) return;
    const data = JSON.parse(JSON.stringify(state)); // drops functions
    emit("settings-sync", { from: label, data });
  });

  const unlisten = await listen<{ from: string; data: Settings }>("settings-sync", (e) => {
    if (e.payload.from === label) return;
    remote = true;
    useSettings.setState(e.payload.data);
    remote = false;
  });

  return () => {
    unsub();
    unlisten();
  };
}
