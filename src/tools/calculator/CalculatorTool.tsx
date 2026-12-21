import { useEffect } from "react";
import { useCalc } from "./calcStore";
import { evaluate, autoClose, formatResult } from "./evaluate";

const KEYS = [
  "AC", "⌫", "%", "÷",
  "7", "8", "9", "×",
  "4", "5", "6", "−",
  "1", "2", "3", "+",
  "()", "0", ".", "=",
];

// computer keyboard to calculator key
const KEYMAP: Record<string, string> = {
  "*": "×", "/": "÷", "-": "−", "+": "+", ".": ".", "%": "%", "(": "()", ")": "()",
};

function preview(expr: string): string | null {
  if (!/[+−×÷%()]/.test(expr)) return null;
  try {
    return formatResult(evaluate(autoClose(expr.replace(/[+−×÷]$/, ""))));
  } catch {
    return null;
  }
}

export default function CalculatorTool() {
  const { expr, result, error, history, press, equals, clear, back, reuse, clearHistory } = useCalc();

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.key;
      if (/^[0-9]$/.test(k)) press(k);
      else if (k in KEYMAP) {
        e.preventDefault();
        press(KEYMAP[k]);
      } else if (k === "Enter" || k === "=") {
        e.preventDefault();
        equals();
      } else if (k === "Backspace") back();
      else if (k === "Escape" || k === "Delete") clear();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [press, equals, back, clear]);

  const big = result ?? (expr || "0");
  const small = result !== null ? `${expr} =` : preview(expr) ?? "";

  const onKey = (k: string) => {
    if (k === "AC") clear();
    else if (k === "⌫") back();
    else if (k === "=") equals();
    else press(k);
  };

  const style = (k: string) =>
    k === "="
      ? "bg-[var(--accent)] text-black font-semibold"
      : ["÷", "×", "−", "+"].includes(k)
      ? "bg-white/20 text-white"
      : ["AC", "⌫", "%", "()"].includes(k)
      ? "bg-white/[0.12] text-white/80"
      : "bg-white/[0.07] text-white";

  return (
    <div className="flex h-full gap-3">
      {/* ---------- display + history ---------- */}
      <div className="flex w-[46%] min-w-0 flex-col gap-2">
        <div className="rounded-2xl bg-white/[0.06] px-3 py-2 text-right">
          <div className="h-4 truncate text-[11px] text-white/45">{small}</div>
          <div className={`truncate font-semibold tabular-nums ${big.length > 10 ? "text-xl" : "text-3xl"}`}>
            {big}
          </div>
          <div className="h-3.5 text-[10px] text-red-400">{error ?? ""}</div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wider text-white/35">
            History
            {history.length > 0 && (
              <button onClick={clearHistory} className="normal-case hover:text-white/70">
                Clear
              </button>
            )}
          </div>
          <div className="flex-1 space-y-0.5 overflow-y-auto">
            {history.length === 0 && <div className="text-[11px] text-white/30">Nothing yet</div>}
            {history.map((h, i) => (
              <button
                key={i}
                onClick={() => reuse(h)}
                title="Use this result"
                className="block w-full truncate rounded-md px-1.5 py-0.5 text-right text-[11px] text-white/60 hover:bg-white/10"
              >
                {h.expr} = <span className="text-white/90">{h.result}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- keypad ---------- */}
      <div className="grid flex-1 grid-cols-4 grid-rows-5 gap-1">
        {KEYS.map((k) => (
          <button
            key={k}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onKey(k)}
            className={`rounded-xl text-sm transition active:scale-95 hover:brightness-125 ${style(k)}`}
          >
            {k === "()" ? "( )" : k}
          </button>
        ))}
      </div>
    </div>
  );
}