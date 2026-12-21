import { useEffect } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { useShelf } from "./shelfStore";
import { useNotch } from "../../stores/notchStore";

export function useShelfDrop() {
  useEffect(() => {
    let dead = false;
    let un: (() => void) | undefined;

    getCurrentWebview()
      .onDragDropEvent(async (e) => {
        const p = e.payload;
        if (p.type === "enter") {
          const n = useNotch.getState();
          n.setExpanded(true);
          n.setActiveTool("shelf");
        } else if (p.type === "drop") {
          const n = await useShelf.getState().addPaths(p.paths);
          if (n > 0) useNotch.getState().showEvent(`Added ${n} to shelf`);
        }
      })
      .then((f) => {
        if (dead) f();
        else un = f;
      })
      .catch((err) => console.warn("Drag and drop unavailable:", err));

    return () => {
      dead = true;
      un?.();
    };
  }, []);
}