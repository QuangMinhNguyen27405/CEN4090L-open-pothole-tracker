import assert from "node:assert/strict";
import { test } from "node:test";
import { detectionFailure, isRepeatOfLastSaved } from "../src/utils/liveDetection.ts";

const here = { lat: 30.4383, lng: -84.2807 };
// About 0.00009 degrees of latitude is 10 meters.
const fiveMetersNorth = { lat: here.lat + 0.000045, lng: here.lng };
const fiftyMetersNorth = { lat: here.lat + 0.00045, lng: here.lng };

test("nothing saved yet is never a repeat", () => {
  assert.equal(isRepeatOfLastSaved(null, here, 0), false);
});

test("a frame near the last saved pothole soon after is a repeat", () => {
  assert.equal(isRepeatOfLastSaved({ ...here, at: 0 }, fiveMetersNorth, 5_000), true);
});

test("a frame far from the last saved pothole is not a repeat", () => {
  assert.equal(isRepeatOfLastSaved({ ...here, at: 0 }, fiftyMetersNorth, 5_000), false);
});

test("a frame at the same spot after the cooldown is not a repeat", () => {
  assert.equal(isRepeatOfLastSaved({ ...here, at: 0 }, here, 30_000), false);
});

test("an expired session stops camera mode", () => {
  assert.deepEqual(detectionFailure(401), {
    stop: true,
    message: "Your session expired. Sign in again to keep detecting potholes.",
  });
});

test("a server without a detection model stops camera mode", () => {
  assert.deepEqual(detectionFailure(503), {
    stop: true,
    message: "Pothole detection is not set up on the server.",
  });
});

test("other failures keep camera mode running", () => {
  for (const status of [undefined, 400, 500, 502]) {
    assert.deepEqual(detectionFailure(status), {
      stop: false,
      message: "Could not check the last frame. Still trying.",
    });
  }
});
