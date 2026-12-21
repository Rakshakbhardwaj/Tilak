// Safe math: numbers, + - * / %, brackets and unary minus. No eval().
export function evaluate(src: string): number {
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
  let i = 0;

  const peek = () => s[i];

  function readNumber(): number {
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    const text = s.slice(start, i);
    if (!text || text === "." || (text.match(/\./g) ?? []).length > 1) throw new Error("Invalid number");
    return parseFloat(text);
  }

  function primary(): number {
    if (peek() === "(") {
      i++;
      const v = expr();
      if (peek() !== ")") throw new Error("Missing )");
      i++;
      return v;
    }
    return readNumber();
  }

  function postfix(): number {
    let v = primary();
    while (peek() === "%") {
      i++;
      v /= 100;
    }
    return v;
  }

  function unary(): number {
    if (peek() === "-") {
      i++;
      return -unary();
    }
    if (peek() === "+") {
      i++;
      return unary();
    }
    return postfix();
  }

  function term(): number {
    let v = unary();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const r = unary();
      if (op === "/") {
        if (r === 0) throw new Error("Can't divide by zero");
        v /= r;
      } else v *= r;
    }
    return v;
  }

  function expr(): number {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = s[i++];
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  if (!s) throw new Error("Empty");
  const v = expr();
  if (i < s.length) throw new Error("Unexpected " + s[i]);
  if (!Number.isFinite(v)) throw new Error("Number too big");
  return v;
}

// Closes any open brackets: "2×(3+4" becomes "2×(3+4)"
export function autoClose(src: string) {
  const open = (src.match(/\(/g) ?? []).length;
  const close = (src.match(/\)/g) ?? []).length;
  return src + ")".repeat(Math.max(0, open - close));
}

// 0.1 + 0.2 shows 0.3, not 0.30000000000000004
export function formatResult(n: number) {
  const r = Number(n.toPrecision(12));
  return Object.is(r, -0) ? "0" : String(r);
}   