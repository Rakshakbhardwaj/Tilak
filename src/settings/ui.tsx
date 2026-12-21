import type { ReactNode } from "react";

export function Page({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mb-6 text-sm text-white/45">{subtitle}</p>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.05] p-4">
      {title && (
        <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">{title}</div>
      )}
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function Row({ title, desc, children }: { title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {desc && <div className="mt-0.5 text-xs leading-snug text-white/45">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Seg<T extends string | number>({
  value, options, onChange,
}: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-white/10 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.v)}
          onClick={() => onChange(o.v)}
          className={`rounded-full px-3 py-1.5 text-xs transition ${
            value === o.v ? "bg-white text-black" : "text-white/60 hover:text-white"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 rounded-full transition ${on ? "bg-emerald-500" : "bg-white/20"}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-[22px]" : "left-0.5"}`}
      />
    </button>
  );
}

export function Btn({
  children, onClick, danger,
}: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-xs transition ${
        danger ? "bg-red-500/80 hover:bg-red-500" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}