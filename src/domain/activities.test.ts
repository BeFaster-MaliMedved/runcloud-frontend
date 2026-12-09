import { describe, expect, it } from "vitest";

import {
  formatDistance,
  formatDuration,
  formatPace,
  localNow,
  paceFor,
  parseDuration,
  toManualInput,
  validateManualActivity,
} from "./activities";

describe("formatting", () => {
  it.each([
    [1500, "25:00"],
    [3725, "1:02:05"],
    [59.6, "1:00"],
    [null, "–"],
  ])("formats %j seconds as %j", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });

  it("formats distance and pace", () => {
    expect(formatDistance(10234.5)).toBe("10.23 km");
    expect(formatPace(305)).toBe("5:05 /km");
    expect(formatPace(299.6)).toBe("5:00 /km");
    expect(formatPace(null)).toBe("–");
  });
});

describe("parseDuration", () => {
  it.each([
    ["45", 2700],
    ["25:30", 1530],
    ["1:02:05", 3725],
    [" 50:00 ", 3000],
  ])("parses %j", (text, seconds) => {
    expect(parseDuration(text)).toBe(seconds);
  });

  it.each(["", "abc", "1:60", "0", "1:2:3:4", "-5"])("rejects %j", (text) => {
    expect(parseDuration(text)).toBeNull();
  });
});

describe("manual activity", () => {
  it("computes pace only for positive distance and duration", () => {
    expect(paceFor(10000, 3000)).toBe(300);
    expect(paceFor(0, 3000)).toBeNull();
  });

  it("validates like the API", () => {
    const valid = { local_date: "2026-12-01", distance_km: "10", duration: "50:00", average_heart_rate: "" };
    expect(validateManualActivity(valid)).toBeNull();
    expect(validateManualActivity({ ...valid, local_date: "" })).toMatch(/date/);
    expect(validateManualActivity({ ...valid, distance_km: "600" })).toMatch(/Distance/);
    expect(validateManualActivity({ ...valid, average_heart_rate: "300" })).toMatch(/heart rate/);
  });

  it("converts the form into the API body with only the accepted fields", () => {
    const input = toManualInput({
      local_date: "2026-12-01",
      start_time: "07:15",
      distance_km: "8.4",
      duration: "42:00",
      name: "  ",
      average_heart_rate: "148",
    });

    expect(input).toMatchObject({ distance_m: 8400, duration_s: 2520, name: null, average_heart_rate: 148 });
    expect(Object.keys(input).sort()).toEqual(
      ["average_heart_rate", "distance_m", "duration_s", "local_date", "name", "start_time", "utc_offset_minutes"],
    );
    expect(Number.isInteger(input.utc_offset_minutes)).toBe(true);
  });
});

describe("future start times", () => {
  const now = new Date(2026, 11, 10, 0, 10); // 00:10 local time
  const base = { distance_km: "10", duration: "50:00", average_heart_rate: "" };

  it("rejects a run starting later today (more than an hour ahead)", () => {
    expect(validateManualActivity({ ...base, local_date: "2026-12-10", start_time: "07:00" }, now)).toMatch(
      /future/,
    );
  });

  it("accepts runs that already started", () => {
    expect(validateManualActivity({ ...base, local_date: "2026-12-09", start_time: "18:30" }, now)).toBeNull();
    expect(validateManualActivity({ ...base, local_date: "2026-12-10", start_time: "00:05" }, now)).toBeNull();
  });

  it("defaults new runs to the current local date and time, which is valid", () => {
    const { date, time } = localNow(now);

    expect([date, time]).toEqual(["2026-12-10", "00:10"]);
    expect(validateManualActivity({ ...base, local_date: date, start_time: time }, now)).toBeNull();
  });
});
