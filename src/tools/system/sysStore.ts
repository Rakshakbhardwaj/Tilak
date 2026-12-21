import { create } from "zustand";
import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";

export type Sys = {
  cpu: number;
  ram_used: number;
  ram_total: number;
  disk_used: number;
  disk_total: number;
  cpu_name: string;
  cores: number;
  uptime: number;
};
export type Power = {
  has_battery: boolean;
  percent: number;
  ac: boolean;
  charging: boolean;
  secs_left: number | null;
};

type S = { sys: Sys | null; power: Power | null; cpuHist: number[]; error: string | null };

export const useSys = create<S>(() => ({ sys: null, power: null, cpuHist: [], error: null }));

let users = 0;
let timer: number | undefined;

async function poll() {
  try {
    const [sys, power] = await Promise.all([invoke<Sys>("sys_stats"), invoke<Power>("power_status")]);
    useSys.setState((s) => ({ sys, power, cpuHist: [...s.cpuHist, sys.cpu].slice(-40), error: null }));
  } catch (e) {
    useSys.setState({ error: String(e) });
  }
}

export function useSysStats() {
  useEffect(() => {
    users++;
    if (users === 1) {
      poll();
      timer = window.setInterval(poll, 2000);
    }
    return () => {
      users--;
      if (users === 0 && timer) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
  }, []);
  return useSys();
}