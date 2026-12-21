import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";

export type Ip = { name: string; ip: string };
export type SharedFile = { id: string; name: string; size: number };
export type Status = {
  running: boolean;
  ip: string;
  port: number;
  pin: string;
  url: string;
  phones: number;
  shared: SharedFile[];
};
export type Received = { name: string; path: string; size: number; modified: number };

const OFF: Status = { running: false, ip: "", port: 0, pin: "", url: "", phones: 0, shared: [] };

export const fmtSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1073741824).toFixed(1)} GB`;

type S = {
  status: Status;
  ips: Ip[];
  recent: Received[];
  busy: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadRecent: () => Promise<void>;
  start: (ip: string) => Promise<void>;
  stop: () => Promise<void>;
  newPin: () => Promise<void>;
  share: (paths: string[]) => Promise<void>;
  unshare: (id: string) => Promise<void>;
};

export const usePhone = create<S>((set) => {
  const run = async (fn: () => Promise<Status>) => {
    try {
      set({ status: await fn(), error: null });
    } catch (e) {
      set({ error: String(e) });
    }
  };
  return {
    status: OFF,
    ips: [],
    recent: [],
    busy: false,
    error: null,

    refresh: async () => {
      try {
        const [status, ips] = await Promise.all([invoke<Status>("phone_status"), invoke<Ip[]>("phone_ips")]);
        set({ status, ips });
      } catch (e) {
        set({ error: String(e) });
      }
    },
    loadRecent: async () => {
      try {
        set({ recent: await invoke<Received[]>("phone_list") });
      } catch {
        /* ignore */
      }
    },
    start: async (ip) => {
      set({ busy: true });
      await run(() => invoke<Status>("phone_start", { ip }));
      set({ busy: false });
    },
    stop: () => run(() => invoke<Status>("phone_stop")),
    newPin: () => run(() => invoke<Status>("phone_new_pin")),
    share: (paths) => run(() => invoke<Status>("phone_share", { paths })),
    unshare: (id) => run(() => invoke<Status>("phone_unshare", { id })),
  };
});