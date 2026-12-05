// Kept in memory only (never written to storage), so returning to the map can render at once
// with the last known position and potholes while fresh data loads in the background.
type LatLng = { lat: number; lng: number };

let location: LatLng | null = null;
let potholes: unknown[] | null = null;

export const lastLocation = () => location;
export const rememberLocation = (next: LatLng) => { location = next; };

export const lastPotholes = <T>() => potholes as T[] | null;
export const rememberPotholes = <T>(next: T[]) => { potholes = next; };
