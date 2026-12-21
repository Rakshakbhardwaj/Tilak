import { describe, it, expect } from "vitest";
import { evaluate, formatResult } from "./evaluate";

describe("evaluate", () => {
  it("follows operator order", () => expect(evaluate("2+3×4")).toBe(14));
  it("handles brackets", () => expect(evaluate("(2+3)×4")).toBe(20));
  it("handles unary minus", () => expect(evaluate("−5+2")).toBe(-3));
  it("handles percent", () => expect(evaluate("50%")).toBe(0.5));
  it("rejects divide by zero", () => expect(() => evaluate("1÷0")).toThrow());
  it("rejects garbage", () => expect(() => evaluate("2++")).toThrow());
  it("cleans float noise", () => expect(formatResult(evaluate("0.1+0.2"))).toBe("0.3"));
});