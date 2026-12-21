import { Zap, BatteryFull } from "lucide-react";
import { useSysStats } from "./sysStore";
import { fmtGb, fmtUptime, fmtLeft, pct } from "./sysUtils";

function BigRing({ value, label, sub }: { value: number; label: string; sub: string }) {
  const R = 30;
  const C = 2 * Math.PI * R;
  const hot = value >= 90;
  return (
    <div className="flex flex-1 flex-col items-center">
      <div className="relative h-[78px] w-[78px]">
        <svg width="78" height="78" viewBox="0 0 78 78" className="-rotate-90">
          <circle cx="39" cy="39" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="6" />
          <circle
            cx="39" cy="39" r={R} fill="none" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(100, value) / 100)}
            style={{ stroke: hot ? "#ef4444" : "var(--accent)", transition: "stroke-dashoffset .5s" }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-base font-semibold tabular-nums">
          {value}%
        </span>
      </div>
      <div className="mt-1 text-[11px] font-medium">{label}</div>
      <div className="max-w-[120px] truncate text-[9px] text-white/45">{sub}</div>
    </div>
  );
}

function Graph({ data }: { data: number[] }) {
  const W = 300;
  const H = 60;
  const pts = data.map((v, i) => `${(i / 39) * W + (40 - data.length) * (W / 39)},${H - (Math.min(100, v) / 100) * H}`);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full">
      {pts.length > 1 && (
        <>
          <polyline points={`${pts[0].split(",")[0]},${H} ${pts.join(" ")} ${pts[pts.length - 1].split(",")[0]},${H}`}
            fill="rgba(251,146,60,.15)" stroke="none" />
          <polyline points={pts.join(" ")} fill="none" strokeWidth="1.6" strokeLinejoin="round"
            style={{ stroke: "var(--accent)" }} vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  );
}

export default function SystemTool() {
  const { sys, power, cpuHist, error } = useSysStats();

  if (!sys) {
    return (
      <div className="flex h-full items-center justify-center rounded-2xl bg-white/[0.06] text-xs text-white/50">
        {error ?? "Reading your system…"}
      </div>
    );
  }

  const cpu = Math.round(sys.cpu);
  const ram = pct(sys.ram_used, sys.ram_total);
  const disk = pct(sys.disk_used, sys.disk_total);

  return (
    <div className="flex h-full gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex rounded-2xl bg-white/[0.06] p-3">
          <BigRing value={cpu} label="CPU" sub={`${sys.cores} threads`} />
          <BigRing value={ram} label="Memory" sub={`${fmtGb(sys.ram_used)} of ${fmtGb(sys.ram_total)}`} />
          <BigRing value={disk} label="Disk" sub={`${fmtGb(sys.disk_used)} of ${fmtGb(sys.disk_total)}`} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-white/[0.06] p-3">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-white/40">
            <span>CPU, last 80 seconds</span>
            <span className="max-w-[60%] truncate normal-case">{sys.cpu_name}</span>
          </div>
          <div className="mt-1 min-h-0 flex-1">
            <Graph data={cpuHist} />
          </div>
        </div>
      </div>

      <div className="flex w-[36%] shrink-0 flex-col gap-2">
        <div className="flex-1 rounded-2xl bg-white/[0.06] p-3">
          <div className="text-[10px] uppercase tracking-wider text-white/40">Battery</div>
          {power?.has_battery ? (
            <>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[30px] font-semibold leading-none tabular-nums">{power.percent}%</span>
                {power.ac ? <Zap size={16} className="text-[var(--accent)]" /> : <BatteryFull size={16} className="text-white/50" />}
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-white/10">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${power.percent}%`, background: power.percent <= 20 && !power.ac ? "#ef4444" : "var(--accent)" }}
                />
              </div>
              <div className="mt-2 text-[11px] text-white/60">
                {power.charging ? "Charging" : power.ac ? "Plugged in" : "On battery"}
                {!power.ac && power.secs_left !== null && ` · ${fmtLeft(power.secs_left)}`}
              </div>
            </>
          ) : (
            <div className="mt-2 text-[11px] text-white/45">No battery found. This looks like a desktop PC.</div>
          )}
        </div>
        <div className="rounded-2xl bg-white/[0.06] p-3 text-[11px]">
          <div className="flex justify-between"><span className="text-white/50">Uptime</span><span>{fmtUptime(sys.uptime)}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-white/50">Memory free</span><span>{fmtGb(sys.ram_total - sys.ram_used)}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-white/50">Disk free</span><span>{fmtGb(sys.disk_total - sys.disk_used)}</span></div>
        </div>
      </div>
    </div>
  );
}