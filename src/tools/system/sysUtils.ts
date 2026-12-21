export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function fmtGb(bytes: number) {
  const g = bytes / 1073741824;
  return `${g.toFixed(g >= 100 ? 0 : 1)} GB`;
}

export function fmtUptime(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

export function fmtLeft(secs: number | null) {
  if (secs === null) return "";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h ? `${h}h ${m}m left` : `${m}m left`;
}