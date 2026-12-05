import { useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { useEffect, useRef } from "react";
import { logger } from "@/utils/logger";
import { toRouteSummary, type RouteSummary } from "@/utils/routeFormat";

export type Place = { lat: number; lng: number; address?: string };
export type RouteOption = RouteSummary & { route: google.maps.routes.Route };

const SELECTED = { strokeColor: "#1a73e8", strokeOpacity: 1, strokeWeight: 6, zIndex: 2 };
const ALTERNATE = { strokeColor: "#9aa0a6", strokeOpacity: 0.6, strokeWeight: 5, zIndex: 1 };

// Google closed the legacy DirectionsService to new Cloud projects, so routes come from the Routes API.
export default function Direction({ origin, destination, selectedRouteIndex, onResult, onError, driving, location }: {
  origin: Place | null; destination: Place | null; selectedRouteIndex: number;
  onResult: (routes: RouteOption[] | null) => void;
  onError: (message: string) => void; driving: boolean; location: Place | null;
}) {
  const map = useMap();
  const library = useMapsLibrary("routes");
  const polylines = useRef<google.maps.Polyline[][]>([]);
  const selected = useRef(selectedRouteIndex);
  selected.current = selectedRouteIndex;

  useEffect(() => {
    onResult(null);
    onError("");
    if (!map || !origin || !destination) return;
    if (!library) { onError("Directions are loading. Please wait."); return; }
    let active = true;
    library.Route.computeRoutes({
      origin: { lat: origin.lat, lng: origin.lng },
      destination: { lat: destination.lat, lng: destination.lng },
      travelMode: "DRIVING",
      computeAlternativeRoutes: true,
      fields: ["path", "viewport", "distanceMeters", "durationMillis", "description"],
    })
      .then(({ routes }) => {
        if (!active) return;
        if (!routes?.length) { onError("No driving route was found between those places."); return; }
        polylines.current = routes.map((route, i) => route.createPolylines({
          polylineOptions: { map, ...(i === selected.current ? SELECTED : ALTERNATE) },
        }));
        const viewport = routes[selected.current]?.viewport ?? routes[0]!.viewport;
        if (viewport && !driving) map.fitBounds(viewport, 64);
        onResult(routes.map((route, i) => ({ ...toRouteSummary(route, i), route })));
      })
      .catch((error: unknown) => {
        logger.error("Route request failed:", error);
        if (active) onError("Could not load directions. Choose another address or try again.");
      });
    return () => {
      active = false;
      polylines.current.flat().forEach((line) => line.setMap(null));
      polylines.current = [];
    };
    // Re-routing on every driving toggle would redraw and refit the map mid-drive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, library, origin, destination, onResult, onError]);

  useEffect(() => {
    polylines.current.forEach((lines, i) => lines.forEach((line) => line.setOptions(i === selectedRouteIndex ? SELECTED : ALTERNATE)));
  }, [selectedRouteIndex]);

  useEffect(() => {
    if (!map) return;
    if (driving && location) { map.panTo(location); map.setZoom(17); map.setTilt(65); }
    else { map.setHeading(0); map.setTilt(0); }
  }, [map, driving, location]);
  useEffect(() => () => { map?.setTilt(0); map?.setHeading(0); }, [map]);
  return null;
}
