import { calculateDistance } from "./geoUtils.ts";

export const FRAME_INTERVAL_MS = 1000;
// Matches the backend merge radius, so frames inside it would only bump the same report's count.
const REPEAT_RADIUS_METERS = 10;
const REPEAT_COOLDOWN_MS = 30_000;

export type Point = { lat: number; lng: number };

export function isRepeatOfLastSaved(last: (Point & { at: number }) | null, here: Point, now: number): boolean {
  if (!last || now - last.at >= REPEAT_COOLDOWN_MS) return false;
  return calculateDistance(last.lat, last.lng, here.lat, here.lng) <= REPEAT_RADIUS_METERS;
}

export function detectionFailure(status: number | undefined): { stop: boolean; message: string } {
  if (status === 401) return { stop: true, message: "Your session expired. Sign in again to keep detecting potholes." };
  if (status === 503) return { stop: true, message: "Pothole detection is not set up on the server." };
  return { stop: false, message: "Could not check the last frame. Still trying." };
}
