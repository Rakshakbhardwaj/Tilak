const NAMES: Record<string, string> = {
  chrome: "Google Chrome", brave: "Brave", msedge: "Microsoft Edge", firefox: "Firefox", opera: "Opera",
  explorer: "File Explorer", code: "Visual Studio Code", devenv: "Visual Studio", winword: "Word",
  excel: "Excel", powerpnt: "PowerPoint", onenote: "OneNote", outlook: "Outlook", notepad: "Notepad",
  spotify: "Spotify", discord: "Discord", telegram: "Telegram", whatsapp: "WhatsApp", slack: "Slack",
  teams: "Teams", "ms-teams": "Teams", windowsterminal: "Windows Terminal", powershell: "PowerShell",
  cmd: "Command Prompt", applicationframehost: "Windows app", snippingtool: "SnippingTool",
  vlc: "VLC", obs64: "OBS Studio", acrobat: "Acrobat", claude: "Claude", tilak: "Tilak",
};

export function appName(exe: string) {
  const known = NAMES[exe.toLowerCase()];
  if (known) return known;
  const s = exe.replace(/[_-]+/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// 369 -> "6h 9m", 420 -> "7h", 50 -> "50m"
export function fmtMin(min: number) {
  const m = Math.max(0, Math.floor(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`;
}

// seconds -> "32m", "<1m"
export function fmtDur(sec: number) {
  return sec > 0 && sec < 60 ? "<1m" : fmtMin(sec / 60);
}

export function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 45%)`;
}