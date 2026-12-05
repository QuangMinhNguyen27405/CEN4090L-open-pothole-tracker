import { test } from "node:test";
import assert from "node:assert/strict";
import { firstName } from "../src/utils/greeting.ts";

test("firstName uses the first word of the username", () => {
  assert.equal(firstName("  Pat Tester "), "Pat");
});

test("firstName keeps a single-word username", () => {
  assert.equal(firstName("pothole_hunter"), "pothole_hunter");
});

test("firstName falls back to 'there' for blank names", () => {
  assert.equal(firstName("   "), "there");
  assert.equal(firstName(undefined), "there");
});

test("firstName shortens very long names so the heading cannot overflow", () => {
  assert.equal(firstName("a".repeat(60)), `${"a".repeat(24)}...`);
});
