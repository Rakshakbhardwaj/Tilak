import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useNotch } from "../../stores/notchStore";
import { ignore } from "../clipboard/clipStore";

export function useScreenshotEvents() {
  useEffect(() => {
    const un = listen<{ path: string; copied: boolean }>("screenshot-saved", (e) => {
      if (e.payload.copied) ignore.until = Date.now() + 3000; // no second "Copied" pop-up
      useNotch.getState().showEvent(e.payload.copied ? "Screenshot saved · copied" : "Screenshot saved");
    });
    return () => {
      un.then((f) => f());
    };
  }, []);
}