import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { useNotch } from "../../stores/notchStore";
import { usePhone } from "./phoneStore";

export function usePhoneEvents() {
  useEffect(() => {
    const a = listen<{ name: string }>("phone-received", (e) => {
      usePhone.getState().loadRecent();
      useNotch.getState().showEvent(`📱 Received · ${e.payload.name.slice(0, 26)}`);
    });
    const b = listen("phone-connected", () => {
      usePhone.getState().refresh();
      useNotch.getState().showEvent("📱 Phone connected");
    });
    return () => {
      a.then((f) => f());
      b.then((f) => f());
    };
  }, []);
}