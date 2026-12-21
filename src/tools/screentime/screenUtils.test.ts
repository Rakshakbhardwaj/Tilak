import { describe, it, expect } from "vitest";
import { appName, fmtMin, fmtDur } from "./screenUtils";

describe("screen time helpers", () => {
  it("formats minutes", () => {
    expect(fmtMin(369)).toBe("6h 9m");
    expect(fmtMin(420)).toBe("7h");
    expect(fmtMin(50)).toBe("50m");
  });
  it("formats short durations", () => expect(fmtDur(30)).toBe("<1m"));
  it("names apps", () => {
    expect(appName("chrome")).toBe("Google Chrome");
    expect(appName("my_tool")).toBe("My tool");
  });
});