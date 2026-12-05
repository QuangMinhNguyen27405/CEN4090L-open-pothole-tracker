import assert from "node:assert/strict";
import { test } from "node:test";
import { lastLocation, lastPotholes, rememberLocation, rememberPotholes } from "../src/utils/mapSession.ts";

test("remembers the last location for the next map visit", () => {
  assert.equal(lastLocation(), null);
  rememberLocation({ lat: 30.44, lng: -84.28 });
  assert.deepEqual(lastLocation(), { lat: 30.44, lng: -84.28 });
});

test("remembers the last pothole list", () => {
  assert.equal(lastPotholes(), null);
  rememberPotholes([{ _id: "1" }]);
  assert.deepEqual(lastPotholes(), [{ _id: "1" }]);
});
