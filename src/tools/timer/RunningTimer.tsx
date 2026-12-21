import { Timer as TimerIcon } from "lucide-react";
import { useNow } from "../../lib/hooks";
import { useTimer, readMs, fmtMs } from "./timerStore";

export default function RunningTimer() {
  const t = useTimer();
  const stop = t.mode === "stopwatch";
  const now = useNow(true, 250);
  return (
    <span className="flex items-center gap-1.5 text-[12px] font-medium tabular-nums">
      <TimerIcon size={12} className="text-[var(--accent)]" />
      {fmtMs(readMs(t, now), !stop)}
    </span>
  );
}