const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

export function formatDistance(meters: number): string {
  const miles = meters / METERS_PER_MILE;
  if (miles < 0.1) return `${Math.round((meters * FEET_PER_METER) / 10) * 10} ft`;
  return `${miles < 10 ? Number(miles.toFixed(1)) : Math.round(miles)} mi`;
}

export function formatDuration(millis: number): string {
  const minutes = Math.max(1, Math.round(millis / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${minutes} min`;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

export type RouteSummary = { label: string; distance: string; duration: string };

export function toRouteSummary(
  route: { description?: string | null; distanceMeters?: number; durationMillis?: number | null },
  index: number,
): RouteSummary {
  return {
    label: route.description || `Route ${index + 1}`,
    distance: route.distanceMeters == null ? "" : formatDistance(route.distanceMeters),
    duration: route.durationMillis == null ? "" : formatDuration(route.durationMillis),
  };
}
