import { describe, expect, it } from "vitest";

import { formatChange, formatPaceMinKm, formatPct, km, mondayOf, presetRange, rangeError } from "./progress";

describe("progress formatting", () => {
  it("formats pace as min/km and never invents one", () => {
    expect(formatPaceMinKm(330)).toBe("5:30 min/km");
    expect(formatPaceMinKm(369.6)).toBe("6:10 min/km");
    expect(formatPaceMinKm(null)).toBe("–");
  });

  it("formats distance, percentages and changes", () => {
    expect(km(12_345)).toBe("12.3 km");
    expect(formatPct(66.7)).toBe("66.7 %");
    expect(formatPct(100)).toBe("100 %");
    expect(formatPct(null)).toBe("–");
    expect(formatChange(12.4)).toBe("+12 %");
    expect(formatChange(-5)).toBe("−5 %");
    expect(formatChange(null)).toBeNull();
  });
});

describe("date ranges", () => {
  const thursday = new Date(2026, 11, 10);

  it("uses ISO weeks starting on Monday", () => {
    expect(mondayOf(thursday).getDate()).toBe(7);
    expect(mondayOf(new Date(2026, 11, 13)).getDate()).toBe(7); // Sunday
  });

  it("builds presets ending today", () => {
    expect(presetRange("4w", thursday)).toEqual({ from: "2026-11-16", to: "2026-12-10" });
    expect(presetRange("8w", thursday)).toEqual({ from: "2026-10-19", to: "2026-12-10" });
    expect(presetRange("3m", thursday)).toEqual({ from: "2026-09-11", to: "2026-12-10" });
  });

  it("validates custom ranges like the server", () => {
    expect(rangeError({ from: "2026-01-01", to: "2026-12-31" })).toBeNull();
    expect(rangeError({ from: "2026-12-31", to: "2026-01-01" })).toMatch(/on or after/);
    expect(rangeError({ from: "2020-01-01", to: "2026-01-01" })).toMatch(/two years/);
    expect(rangeError({ from: "", to: "2026-01-01" })).toMatch(/both/);
  });
});
