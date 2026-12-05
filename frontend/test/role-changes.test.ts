import assert from "node:assert/strict";
import { test } from "node:test";
import { describeRoleChange, roleChangePrompt } from "../src/utils/roleChanges.ts";

const dana = { id: 2, username: "Dana", email: "dana@example.test", role: "user" as const };

test("promotion prompt explains what admins can do", () => {
  const prompt = roleChangePrompt(dana, 1);
  assert.equal(prompt.title, "Make Dana an admin?");
  assert.equal(prompt.action, "Make admin");
  assert.match(prompt.body, /review pothole reports and change anyone's role/);
  assert.equal(prompt.leavesAdmin, false);
});

test("removing another admin names them", () => {
  const prompt = roleChangePrompt({ ...dana, role: "admin" }, 1);
  assert.equal(prompt.title, "Remove Dana's admin access?");
  assert.equal(prompt.action, "Remove admin");
  assert.equal(prompt.leavesAdmin, false);
});

test("removing your own access warns that you will leave the admin page", () => {
  const prompt = roleChangePrompt({ ...dana, role: "admin" }, 2);
  assert.equal(prompt.title, "Remove your own admin access?");
  assert.match(prompt.body, /lose access to this page immediately/);
  assert.equal(prompt.leavesAdmin, true);
});

test("audit entries read as sentences and cope with deleted accounts and the command line", () => {
  const base = { id: 1, userId: 2, userEmail: "dana@example.test", changedById: 1, changedByEmail: "mod@example.test", createdAt: "2026-12-04T15:00:00.000Z" };
  assert.equal(describeRoleChange({ ...base, oldRole: "user", newRole: "admin" }), "dana@example.test was made an admin by mod@example.test");
  assert.equal(describeRoleChange({ ...base, oldRole: "admin", newRole: "user" }), "dana@example.test had admin access removed by mod@example.test");
  assert.equal(describeRoleChange({ ...base, userId: null, userEmail: null, changedById: null, changedByEmail: null, oldRole: "user", newRole: "admin" }),
    "A deleted account was made an admin from the server command line");
  assert.equal(describeRoleChange({ ...base, changedById: 9, changedByEmail: null, oldRole: "user", newRole: "admin" }),
    "dana@example.test was made an admin by a deleted account");
});
