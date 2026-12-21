import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useClip, ignore, type ClipKind } from "./clipStore";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";

// Runs all the time (in the notch window), even when the panel is closed
export function useClipboardWatcher() {
  useEffect(() => {
    let chain: Promise<void> = Promise.resolve(); // handle copies one at a time
    const un = listen<{ kind: string; content: string }>("clipboard-new", (e) => {
      chain = chain.then(async () => {
        try {
          let kind: ClipKind = e.payload.kind === "image" ? "image" : "text";
          let content = e.payload.content;
          if (kind === "text") {
            const t = content.trim();
            if (/^https?:\/\/\S+$/i.test(t)) {
              kind = "link";
              content = t;
            }
          }
          await useClip.getState().add(kind, content);

          const st = useSettings.getState();
          if (st.liveCopied && Date.now() >= ignore.until) {
            const generic = kind === "image" ? "Image" : kind === "link" ? "Link" : "Text";
            const label =
              st.hideCopiedText || kind === "image"
                ? generic
                : content.replace(/\s+/g, " ").trim().slice(0, 28);
            useNotch.getState().showEvent(`Copied · ${label}`);
          }
        } catch (err) {
          console.warn("Clipboard save failed:", err);
        }
      });
    });
    return () => {
      un.then((f) => f());
    };
  }, []);
}