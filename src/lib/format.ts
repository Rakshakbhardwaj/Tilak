export function fmtTime(d: Date, f: "system" | "12" | "24", tz?: string) {
  const o: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  if (f === "12") o.hour12 = true;
  if (f === "24") o.hourCycle = "h23";
  if (tz) o.timeZone = tz;
  return d.toLocaleTimeString([], o);
}