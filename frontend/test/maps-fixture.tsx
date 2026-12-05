/* eslint-disable react-refresh/only-export-components -- Test-only replacement for the Maps package, including its hooks. */
import type { PropsWithChildren } from "react";

const map = {
  panTo: () => {}, setZoom: () => {}, setHeading: () => {},
  setTilt: (tilt: number) => { document.documentElement.dataset.mapTilt = String(tilt); },
};
export function useMap() { return map; }
let activeRenderers = 0;
const routes = {
  DirectionsService: class {
    async route() {
      if (document.documentElement.dataset.routeFailure === "true") throw new Error("Test route failure");
      return { routes: ["Main Street", "Alternate Road"].map(summary => ({ summary, legs: [{ distance: { text: "2 km" }, duration: { text: "5 mins" } }] })) };
    }
  },
  DirectionsRenderer: class {
    private attached = true;
    private index: number;
    constructor(options: { routeIndex: number }) {
      this.index = options.routeIndex;
      document.documentElement.dataset.routeRenderers = String(++activeRenderers);
    }
    setMap(value: unknown) {
      if (value === null && this.attached) {
        this.attached = false;
        document.documentElement.dataset.routeRenderers = String(--activeRenderers);
      }
    }
    setOptions(options: { polylineOptions: { strokeColor: string } }) {
      if (options.polylineOptions.strokeColor === 'blue') document.documentElement.dataset.selectedRoute = String(this.index);
    }
  },
};
const places = {
  AutocompleteService: class {
    getPlacePredictions({ input }: { input: string }, callback: (results: unknown[], status: string) => void) {
      callback([{ place_id: input, description: `${input} address` }], "OK");
    }
  },
};
const geocoding = { Geocoder: class {
  async geocode() { return { results: [{ geometry: { location: { lat: () => 30.45, lng: () => -84.29 } } }] }; }
} };
export function useMapsLibrary(name: string) {
  return name === "routes" ? routes : name === "places" ? places : geocoding;
}

export function APIProvider({ children }: PropsWithChildren) { return <>{children}</>; }
export function Map({ children }: PropsWithChildren) {
  return <div aria-label="Test map surface" style={{ position: "relative", zIndex: 0, width: "100%", height: "100%", background: "#dbe4db" }}>{children}</div>;
}
export function AdvancedMarker({ children, clickable = false, zIndex }: PropsWithChildren<{ clickable?: boolean; zIndex?: number }>) {
  return <div style={{ position: "absolute", left: "50%", top: "50%", zIndex, pointerEvents: clickable ? "all" : "none" }}>{children}</div>;
}
