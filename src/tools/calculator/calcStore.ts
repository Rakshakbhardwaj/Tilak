import { create } from "zustand";
import { evaluate, autoClose, formatResult } from "./evaluate";

export type Item = { expr: string; result: string };

type S = {
  expr: string;
  result: string | null; // set after "="
  error: string | null;
  history: Item[];
  press: (k: string) => void;
  equals: () => void;
  clear: () => void;
  back: () => void;
  reuse: (i: Item) => void;
  clearHistory: () => void;
};

const OPS = ["+", "−", "×", "÷"];
const isDigit = (c: string) => /[0-9]/.test(c);
const count = (s: string, c: string) => s.split(c).length - 1;

export const useCalc = create<S>((set, get) => ({
  expr: "",
  result: null,
  error: null,
  history: [],

  press: (k) => {
    const { expr: cur, result } = get();

    // after "=": operators continue with the result, anything else starts fresh
    let expr = cur;
    if (result !== null) expr = OPS.includes(k) || k === "%" ? result : "";

    const last = expr.slice(-1);
    const afterValue = isDigit(last) || last === ")" || last === "%";
    let out: string | null = null; // null = ignore this key

    if (isDigit(k)) {
      out = last === ")" || last === "%" ? expr + "×" + k : expr + k;
    } else if (k === ".") {
      const seg = expr.match(/[0-9.]*$/)?.[0] ?? "";
      if (seg.includes(".")) out = null;
      else if (seg === "") out = (last === ")" || last === "%" ? expr + "×" : expr) + "0.";
      else out = expr + ".";
    } else if (OPS.includes(k)) {
      if (expr === "" || last === "(") out = k === "−" ? expr + k : null;
      else if (OPS.includes(last)) out = expr.slice(0, -1) + k;
      else out = expr + k;
    } else if (k === "%") {
      out = afterValue ? expr + k : null;
    } else if (k === "()") {
      const open = count(expr, "(");
      const close = count(expr, ")");
      if (open > close && afterValue) out = expr + ")";
      else out = afterValue ? expr + "×(" : expr + "(";
    }

    if (out !== null) set({ expr: out, result: null, error: null });
  },

  equals: () => {
    const { expr, result } = get();
    if (!expr || result !== null) return;
    try {
      const clean = autoClose(expr.replace(/[+−×÷]$/, ""));
      const res = formatResult(evaluate(clean));
      set((s) => ({
        expr: clean,
        result: res,
        error: null,
        history: [{ expr: clean, result: res }, ...s.history].slice(0, 30),
      }));
    } catch (e) {
      set({ error: e instanceof Error ? e.message : "Error" });
    }
  },

  clear: () => set({ expr: "", result: null, error: null }),

  back: () => {
    const { expr, result } = get();
    if (result !== null) set({ result: null });
    else set({ expr: expr.slice(0, -1), error: null });
  },

  reuse: (i) => set({ expr: i.result, result: null, error: null }),
  clearHistory: () => set({ history: [] }),
}));