import { create } from "zustand";
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useNotch } from "../../stores/notchStore";
import { useSettings } from "../../stores/settingsStore";

export type Media = {
  title: string;
  artist: string;
  album: string;
  source: string;
  playing: boolean;
  position_ms: number;
  duration_ms: number;
};

type S = {
  media: Media | null;
  fetchedAt: number;
  thumb: string | null;
  error: string | null;
  control: (a: "toggle" | "next" | "prev") => Promise<void>;
  seek: (ms: number) => Promise<void>;
};

export function sourceName(id: string) {
  const l = id.toLowerCase();
  if (l.includes("spotify")) return "Spotify";
  if (l.includes("chrome")) return "Chrome";
  if (l.includes("edge")) return "Edge";
  if (l.includes("firefox")) return "Firefox";
  if (l.includes("brave")) return "Brave";
  if (l.includes("opera")) return "Opera";
  if (l.includes("vlc")) return "VLC";
  if (l.includes("zune") || l.includes("mediaplayer")) return "Media Player";
  if (l.includes("itunes") || l.includes("apple")) return "Apple Music";
  return id.split("!")[0].replace(/\.exe$/i, "") || "Player";
}

export function curPos(m: Media, fetchedAt: number, now: number) {
  const p = m.position_ms + (m.playing ? now - fetchedAt : 0);
  return m.duration_ms > 0 ? Math.min(p, m.duration_ms) : p;
}

export function fmtPos(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

let lastKey = "";
let thumbKey = "";
let thumbTries = 0;
let first = true;

async function poll() {
  const st = useSettings.getState();
  const browsers = st.liveBrowserMedia;
  try {
    const m = await invoke<Media | null>("media_get", { browsers });
    const key = m ? `${m.source}|${m.title}|${m.artist}` : "";
    useMusic.setState({ media: m, fetchedAt: Date.now(), error: null });

    if (key !== thumbKey) {
      thumbKey = key;
      thumbTries = 0;
      useMusic.setState({ thumb: null });
    }
    if (m && !useMusic.getState().thumb && thumbTries < 4) {
      thumbTries++;
      const k = key;
      invoke<string | null>("media_thumb", { browsers })
        .then((t) => {
          if (thumbKey === k) useMusic.setState({ thumb: t });
        })
        .catch(() => {});
    }

    if (!first && m && m.playing && key !== lastKey && st.liveMusic) {
      useNotch.getState().showEvent(`♪ ${m.title}`);
    }
    lastKey = key;
    first = false;
  } catch (e) {
    useMusic.setState({ error: String(e) });
  }
}

export const useMusic = create<S>((set, get) => ({
  media: null,
  fetchedAt: 0,
  thumb: null,
  error: null,

  control: async (a) => {
    const browsers = useSettings.getState().liveBrowserMedia;
    const m = get().media;
    if (a === "toggle" && m) {
      set({ media: { ...m, position_ms: curPos(m, get().fetchedAt, Date.now()), playing: !m.playing }, fetchedAt: Date.now() });
    }
    try {
      await invoke("media_control", { action: a, browsers });
    } catch (e) {
      set({ error: String(e) });
    }
    setTimeout(poll, 400);
  },

  seek: async (ms) => {
    const browsers = useSettings.getState().liveBrowserMedia;
    const m = get().media;
    if (m) set({ media: { ...m, position_ms: ms }, fetchedAt: Date.now() });
    try {
      await invoke("media_seek", { ms: Math.round(ms), browsers });
    } catch (e) {
      set({ error: String(e) });
    }
    setTimeout(poll, 600);
  },
}));

// One shared 1.5 s check, running only while something needs it
let users = 0;
let timer: number | undefined;
export function useMusicPoll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    users++;
    if (users === 1) {
      first = true;
      poll();
      timer = window.setInterval(poll, 1500);
    }
    return () => {
      users--;
      if (users === 0 && timer) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
  }, [active]);
}