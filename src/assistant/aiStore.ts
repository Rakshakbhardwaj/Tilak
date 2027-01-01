import { create } from "zustand";
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useSettings } from "../stores/settingsStore";
import { ignore } from "../tools/clipboard/clipStore";

export type Persona = "tilak" | "ultron" | "off";
export type AiState = "idle" | "listening" | "thinking" | "speaking";
export type Msg = {
  id: number;
  role: "user" | "ai";
  persona?: Persona;
  text: string;
  live?: boolean;
  acts?: string[]; // what the assistant did on this PC, shown under the answer
};

type S = {
  open: boolean;
  persona: Persona;
  state: AiState;
  think: boolean;
  messages: Msg[];
  error: string | null;
  clipNote: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
  toggleThink: () => void;
  switchTo: (p: Persona) => void;
  ask: (text: string) => Promise<void>;
  quick: (kind: "summarize" | "reply" | "fix" | "explain", label: string) => Promise<void>;
  cancel: () => void;
  clear: () => void;
};

let nid = 1;

const startTurn = (s: S, label: string): Partial<S> => ({
  error: null,
  clipNote: false,
  messages: [
    ...s.messages.slice(-9),
    { id: nid++, role: "user", text: label },
    { id: nid++, role: "ai", persona: s.persona, text: "", live: true },
  ],
});

const dropEmptyLive = (s: S) => ({ messages: s.messages.filter((m) => !(m.live && !m.text)) });

export const useAi = create<S>((set, get) => ({
  open: false,
  persona: "tilak",
  state: "idle",
  think: false,
  messages: [],
  error: null,
  clipNote: false,

  setOpen: (v) => {
    set({ open: v });
    if (v) getCurrentWindow().setFocus().catch(() => {});
  },
  toggle: () => get().setOpen(!get().open),
  toggleThink: () => set((s) => ({ think: !s.think })),

  switchTo: (p) => {
    invoke<string>("ai_set_persona", { persona: p })
      .then((a) => set({ persona: a as Persona }))
      .catch(() => {});
  },

  ask: async (text) => {
    const t = text.trim();
    if (!t) return;
    set((s) => startTurn(s, t));
    try {
      await invoke("ai_ask", { text: t, persona: null, think: get().think });
    } catch (e) {
      set((s) => ({ error: String(e), ...dropEmptyLive(s) }));
    }
  },

  quick: async (kind, label) => {
    set((s) => startTurn(s, label));
    try {
      await invoke("ai_quick", { kind, think: get().think });
    } catch (e) {
      set((s) => ({ error: String(e), ...dropEmptyLive(s) }));
    }
  },

  cancel: () => {
    invoke("ai_cancel").catch(() => {});
    set((s) => ({ messages: s.messages.map((m) => (m.live ? { ...m, live: false } : m)) }));
  },

  clear: () => {
    invoke("ai_clear", { persona: null }).catch(() => {});
    set({ messages: [], error: null, clipNote: false });
  },
}));

const onLive = (msgs: Msg[], patch: (m: Msg) => Msg) => msgs.map((m) => (m.live ? patch(m) : m));

let noteTimer: number | undefined;

// Runs in the notch window: keeps Rust in step with Settings and listens for assistant events
export function useAssistantSync() {
  const tilakEnabled = useSettings((s) => s.tilakEnabled);
  const ultronEnabled = useSettings((s) => s.ultronEnabled);
  const tilakModel = useSettings((s) => s.tilakModel);
  const ultronModel = useSettings((s) => s.ultronModel);
  const userName = useSettings((s) => s.aiUserName);
  const browserMedia = useSettings((s) => s.liveBrowserMedia);
  const control = useSettings((s) => s.aiControl);
  const speak = useSettings((s) => s.aiSpeak);
  const tilakVoice = useSettings((s) => s.tilakVoice);
  const ultronVoice = useSettings((s) => s.ultronVoice);
  const rate = useSettings((s) => s.aiRate);

  useEffect(() => {
    const id = setTimeout(() => {
      invoke("voice_set_config", {
        config: { enabled: speak, tilakVoice: tilakVoice.trim() || "George", ultronVoice: ultronVoice.trim() || "David", rateScale: rate },
      }).catch(() => {});
    }, 500);
    return () => clearTimeout(id);
  }, [speak, tilakVoice, ultronVoice, rate]);

  useEffect(() => {
    const id = setTimeout(() => {
      invoke<string>("ai_set_config", {
        cfg: {
          tilakEnabled,
          ultronEnabled,
          tilakModel: tilakModel.trim() || "gemma4:e2b",
          ultronModel: ultronModel.trim() || "qwen3.5:4b",
          userName: userName.trim() || "Sir",
          browserMedia,
          control,
        },
      })
        .then((p) => useAi.setState({ persona: p as Persona }))
        .catch(() => {});
    }, 600); // waits while you are still typing a model name
    return () => clearTimeout(id);
  }, [tilakEnabled, ultronEnabled, tilakModel, ultronModel, userName, browserMedia, control]);

  useEffect(() => {
    const subs = [
      listen<{ text: string }>("ai-token", (e) =>
        useAi.setState((s) => ({ messages: onLive(s.messages, (m) => ({ ...m, text: m.text + e.payload.text })) }))
      ),
      listen<{ text: string }>("ai-done", (e) =>
        useAi.setState((s) => ({
          messages: onLive(s.messages, (m) => ({ ...m, text: e.payload.text || m.text, live: false })),
        }))
      ),
      listen<{ text: string }>("ai-action", (e) =>
        useAi.setState((s) => ({
          messages: onLive(s.messages, (m) => ({ ...m, acts: [...(m.acts ?? []), e.payload.text] })),
        }))
      ),
      listen<boolean>("ai-clip-written", (e) => {
        ignore.until = Date.now() + 3000; // no second "Copied" pop-up from the clipboard history
        useAi.setState({ clipNote: e.payload });
        window.clearTimeout(noteTimer);
        noteTimer = window.setTimeout(() => useAi.setState({ clipNote: false }), 5000);
      }),
      listen<{ message: string }>("ai-error", (e) =>
        useAi.setState((s) => ({
          error: e.payload.message,
          messages: onLive(s.messages, (m) => ({ ...m, live: false })).filter((m) => m.role === "user" || m.text),
        }))
      ),
      listen<string>("ai-voice-error", (e) => useAi.setState({ error: `Voice: ${e.payload}` })),
      listen<AiState>("ai-state", (e) => useAi.setState({ state: e.payload })),
      listen<Persona>("ai-persona-changed", (e) => {
        useAi.setState((s) => ({
          persona: e.payload,
          messages: onLive(s.messages, (m) => ({ ...m, persona: e.payload })),
          open: e.payload === "off" ? false : s.open,
        }));
      }),
    ];
    return () => {
      subs.forEach((p) => p.then((f) => f()));
    };
  }, []);
}