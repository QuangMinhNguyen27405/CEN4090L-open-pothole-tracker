/* eslint-disable react-refresh/only-export-components -- Test-only replacement for the Maps package, including its hooks. */
import type { PropsWithChildren } from "react";

const map = {
  panTo: () => {}, setZoom: () => {}, setHeading: () => {}, fitBounds: () => {},
  getCenter: () => ({ lat: () => 30.44, lng: () => -84.28 }),
  setTilt: (tilt: number) => { document.documentElement.dataset.mapTilt = String(tilt); },
};
export function useMap() { return map; }

const SELECTED_COLOR = "#1a73e8";
let activePolylines = 0;
class Polyline {
  private attached = true;
  constructor(private index: number, color: string) {
    document.documentElement.dataset.routeRenderers = String(++activePolylines);
    this.record(color);
  }
  private record(color: string) {
    if (color === SELECTED_COLOR) document.documentElement.dataset.selectedRoute = String(this.index);
  }
  setMap(value: unknown) {
    if (value === null && this.attached) {
      this.attached = false;
      document.documentElement.dataset.routeRenderers = String(--activePolylines);
    }
  }
  setOptions(options: { strokeColor: string }) { this.record(options.strokeColor); }
}
const routes = {
  Route: {
    async computeRoutes() {
      if (document.documentElement.dataset.routeFailure === "true") throw new Error("Test route failure");
      return { routes: ["Main Street", "Alternate Road"].map((description, index) => ({
        description, distanceMeters: 2000, durationMillis: 300000, viewport: {},
        createPolylines: ({ polylineOptions }: { polylineOptions: { strokeColor: string } }) => [new Polyline(index, polylineOptions.strokeColor)],
      })) };
    },
  },
};
const location = { lat: () => 30.45, lng: () => -84.29 };
class Place {
  location = location;
  displayName = "Dropped place";
  formattedAddress = "Dropped place address";
  async fetchFields() { return { place: this }; }
}
const places = {
  AutocompleteSessionToken: class {},
  AutocompleteSuggestion: {
    async fetchAutocompleteSuggestions({ input }: { input: string }) {
      return { suggestions: [{ placePrediction: { placeId: input, text: { toString: () => `${input} address` }, toPlace: () => new Place() } }] };
    },
  },
  Place,
};
export function useMapsLibrary(name: string) {
  return name === "routes" ? routes : name === "places" ? places : null;
}

export const AdvancedMarkerAnchorPoint = { CENTER: "CENTER", BOTTOM_CENTER: "BOTTOM_CENTER" };
export function Pin() { return <div aria-hidden="true" />; }

export function APIProvider({ children }: PropsWithChildren) { return <>{children}</>; }
export function Map({ children }: PropsWithChildren) {
  return <div aria-label="Test map surface" style={{ position: "relative", zIndex: 0, width: "100%", height: "100%", background: "#dbe4db" }}>{children}</div>;
}
export function AdvancedMarker({ children, clickable = false, zIndex, title }: PropsWithChildren<{ clickable?: boolean; zIndex?: number; title?: string }>) {
  return <div title={title} style={{ position: "absolute", left: "50%", top: "50%", zIndex, pointerEvents: clickable ? "all" : "none" }}>{children}</div>;
}
