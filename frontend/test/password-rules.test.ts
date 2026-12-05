import assert from "node:assert/strict";
import { test } from "node:test";
import { passwordProblem } from "../src/utils/passwordRules.ts";

test("a new password needs 8 characters", () => {
  assert.equal(passwordProblem("short7!", "short7!"), "Use at least 8 characters.");
});

test("a new password must fit in 72 bytes", () => {
  assert.equal(passwordProblem("é".repeat(37), "é".repeat(37)), "That password is too long.");
});

test("the confirmation must match", () => {
  assert.equal(passwordProblem("long-enough", "long-enougH"), "The new passwords do not match.");
  assert.equal(passwordProblem("long-enough", "long-enough"), "");
});
