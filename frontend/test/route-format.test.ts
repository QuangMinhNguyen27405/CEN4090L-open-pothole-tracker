import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDistance, formatDuration, toRouteSummary } from "../src/utils/routeFormat.ts";

test("formats short distances in feet and longer ones in miles", () => {
  assert.equal(formatDistance(30), "100 ft");
  assert.equal(formatDistance(1609.344 * 0.36), "0.4 mi");
  assert.equal(formatDistance(1609.344 * 12.26), "12 mi");
});

test("formats durations in minutes and hours", () => {
  assert.equal(formatDuration(20_000), "1 min");
  assert.equal(formatDuration(14 * 60_000), "14 min");
  assert.equal(formatDuration(65 * 60_000), "1 hr 5 min");
  assert.equal(formatDuration(120 * 60_000), "2 hr");
});

test("summarizes a route and falls back to a numbered label", () => {
  assert.deepEqual(toRouteSummary({ description: "US-27 N", distanceMeters: 4828, durationMillis: 9 * 60_000 }, 0),
    { label: "US-27 N", distance: "3 mi", duration: "9 min" });
  assert.deepEqual(toRouteSummary({ description: "", distanceMeters: undefined, durationMillis: null }, 1),
    { label: "Route 2", distance: "", duration: "" });
});
