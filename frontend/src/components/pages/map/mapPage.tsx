import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/auth";
import { Map as GoogleMap, useMap, useMapsLibrary, type MapMouseEvent } from "@vis.gl/react-google-maps";
import { useTheme } from "@/context/theme";
import { potholeService, type Pothole } from "@/services/potholeService";
import PotholeMarker from "./potholeMarker";
import CompassMarker from "./compassMarker";
import { useCompass } from "./authHook";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import CameraMode from "./cameraMode";
import NoticeToast from "@/components/ui/noticeToast";
import CameraSafetyDialog, { CAMERA_SAFETY_KEY } from "./cameraSafetyDialog";
import { Camera, CameraOff, Compass } from "lucide-react";
import MapNavigation from "./mapNavigation";
import { DroppedPinCard, DroppedPinMarker, type DroppedPin } from "./droppedPin";
import type { Place } from "./direction";
import { logger } from "@/utils/logger";
import { calculateDistance } from "@/utils/geoUtils";
import { lastLocation, lastPotholes, rememberLocation, rememberPotholes } from "@/utils/mapSession";

const SignInToReport = () => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button asChild size="lg" className="w-14 h-14 rounded-full shadow-lg">
        <Link to="/login" aria-label="Sign in to report a pothole">
          <Camera className="size-7" />
        </Link>
      </Button>
    </TooltipTrigger>
    <TooltipContent side="left">Sign in to report a pothole</TooltipContent>
  </Tooltip>
);

// Keep the original map's fallback location and presentation.
const DEFAULT_CENTER = { lat: 37.7749, lng: -122.4194 };
const RECENTER_THRESHOLD_METERS = 100;

// The map opens at a remembered or coarse position so it can render at once; move it to the first accurate fix if that is far off.
function RecenterOnFirstFix({ location, hasLocation }: { location: { lat: number; lng: number } | null; hasLocation: boolean }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !map || !hasLocation || !location) return;
    done.current = true;
    const center = map.getCenter();
    if (!center || calculateDistance(center.lat(), center.lng(), location.lat, location.lng) > RECENTER_THRESHOLD_METERS) map.panTo(location);
  }, [map, hasLocation, location]);
  return null;
}

export default function MapPage() {
  const { theme } = useTheme();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { heading, hasHeading, needsPermission, loading: compassLoading, permissionError: compassError, requestPermission } = useCompass();
  const [hasLocation, setHasLocation] = useState(false);
  const [travelHeading, setTravelHeading] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(lastLocation);
  const [locationAccuracy, setLocationAccuracy] = useState(0);
  const [potholes, setPotholes] = useState<Pothole[]>(() => lastPotholes<Pothole>() ?? []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [showUpdateNotice, setShowUpdateNotice] = useState(false);
  const [updatesDisconnected, setUpdatesDisconnected] = useState(false);
  const pendingUpdate = useRef(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [showCameraSafety, setShowCameraSafety] = useState(false);
  const toggleCamera = () => {
    if (cameraOn) setCameraOn(false);
    else if (localStorage.getItem(CAMERA_SAFETY_KEY)) setCameraOn(true);
    else setShowCameraSafety(true);
  };
  const acceptCameraSafety = () => {
    localStorage.setItem(CAMERA_SAFETY_KEY, "1");
    setShowCameraSafety(false);
    setCameraOn(true);
  };
  const [pin, setPin] = useState<DroppedPin | null>(null);
  const [routeTo, setRouteTo] = useState<Place | null>(null);
  const places = useMapsLibrary("places");
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  useEffect(() => {
    if (!navigator.geolocation) {
      setUserLocation(DEFAULT_CENTER);
      return;
    }
    // A recent cached fix usually arrives right away, while a fresh high-accuracy fix can take seconds.
    navigator.geolocation.getCurrentPosition(
      (position) => setUserLocation((previous) => previous ?? { lat: position.coords.latitude, lng: position.coords.longitude }),
      () => {},
      { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 5000 },
    );
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const fix = { lat: position.coords.latitude, lng: position.coords.longitude };
        rememberLocation(fix);
        setUserLocation(fix);
        setLocationAccuracy(position.coords.accuracy);
        setHasLocation(true);
        const direction = position.coords.heading;
        setTravelHeading(typeof direction === "number" && Number.isFinite(direction) ? direction : null);
      },
      () => { setUserLocation((previous) => previous || DEFAULT_CENTER); setHasLocation(false); setTravelHeading(null); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const announceUpdate = pendingUpdate.current;
    setLoading(true);
    setError(false);
    setShowUpdateNotice(false);
    potholeService.getPotholes(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          const unique = Array.from(new Map(items.map((item) => [item._id, item])).values());
          rememberPotholes(unique);
          setPotholes(unique);
          if (announceUpdate) {
            pendingUpdate.current = false;
            setShowUpdateNotice(true);
          }
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => {
      controller.abort();
    };
  }, [reload]);

  useEffect(() => {
    if (typeof EventSource === "undefined") {
      setUpdatesDisconnected(true);
      return;
    }
    let connectedBefore = false;
    // In production the stream bypasses the Vercel proxy, which would cut it every two minutes.
    const events = new EventSource(
      import.meta.env.VITE_EVENTS_URL || `${import.meta.env.VITE_API_URL || ""}/api/events`,
    );
    events.onopen = () => {
      setUpdatesDisconnected(false);
      // Refresh after reconnect: the stream does not replay missed events.
      if (connectedBefore) setReload((value) => value + 1);
      connectedBefore = true;
    };
    events.onerror = () => {
      connectedBefore = true;
      setUpdatesDisconnected(true);
    };
    events.onmessage = (event) => {
      try {
        if (JSON.parse(event.data).type !== "potholes.updated") return;
      } catch {
        return;
      }
      pendingUpdate.current = true;
      setReload((value) => value + 1);
    };
    return () => events.close();
  }, []);

  useEffect(() => {
    if (!showUpdateNotice) return;
    const timeout = window.setTimeout(() => setShowUpdateNotice(false), 5000);
    return () => window.clearTimeout(timeout);
  }, [showUpdateNotice]);

  const selectPoint = (event: MapMouseEvent) => {
    const point = event.detail.latLng;
    if (!point) return;
    const coordinates = `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
    setPin({ ...point, label: "Dropped pin", address: coordinates });
    const placeId = event.detail.placeId;
    if (!placeId || !places) return;
    // Our card replaces Google's default place popup.
    event.stop();
    const place = new places.Place({ id: placeId });
    place.fetchFields({ fields: ["displayName", "formattedAddress"] })
      .then(() => setPin((current) => current?.lat === point.lat && current.lng === point.lng
        ? { ...current, label: place.displayName || current.label, address: place.formattedAddress || current.address }
        : current))
      .catch((error: unknown) => logger.error("Place details failed:", error));
  };

  if (!apiKey) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted-foreground">The map is currently unavailable. Please try again later.</p>
      </main>
    );
  }

  if (!userLocation) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-lg text-muted-foreground">Getting your location...</p>
          <p className="text-sm text-muted-foreground mt-2">Please allow location access for the best experience</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <main className="relative min-h-0 flex-1">
        <GoogleMap
          mapId={import.meta.env.VITE_GOOGLE_MAPS_ID || undefined}
          defaultCenter={userLocation}
          defaultZoom={17}
          gestureHandling={"greedy"}
          disableDefaultUI={true}
          colorScheme={theme === "dark" ? "DARK" : "LIGHT"}
          onClick={selectPoint}
        >
          <RecenterOnFirstFix location={userLocation} hasLocation={hasLocation} />
          {hasLocation && <CompassMarker position={userLocation} heading={travelHeading ?? (hasHeading ? heading : null)} accuracy={locationAccuracy} />}
          {pin && <DroppedPinMarker pin={pin} />}
          {potholes.map((pothole) => (
            <PotholeMarker key={pothole._id} pothole={pothole} />
          ))}
        </GoogleMap>
        {showUpdateNotice && (
          <div
            role="status"
            className="fixed top-20 left-1/2 z-20 -translate-x-1/2 rounded-md border border-border bg-popover px-4 py-2 text-sm text-popover-foreground shadow-lg"
          >
            Pothole information updated. Map refreshed.
          </div>
        )}
        {pin && <DroppedPinCard pin={pin} onClose={() => setPin(null)} onDirections={() => {
          setRouteTo({ lat: pin.lat, lng: pin.lng, address: pin.label === "Dropped pin" ? pin.address : pin.label });
          setPin(null);
        }} />}
        <MapNavigation routeTo={routeTo} onRouteToHandled={() => setRouteTo(null)} location={hasLocation ? userLocation : null} heading={travelHeading ?? (hasHeading ? heading : null)} compassControl={needsPermission && (
            <Button aria-label="Enable compass" disabled={compassLoading} onClick={requestPermission} size="lg" className="w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 text-white shadow-lg">
              <Compass className="size-7" stroke="currentColor" />
            </Button>
        )} cameraControl={user ? (
            <Button aria-label={cameraOn ? "Turn off camera mode" : "Turn on camera mode"} aria-pressed={cameraOn} onClick={toggleCamera} size="lg"
              className={`w-14 h-14 rounded-full shadow-lg ${cameraOn ? "bg-red-500 hover:bg-red-600 text-white" : ""}`}>
              {cameraOn ? <CameraOff className="size-7" /> : <Camera className="size-7" />}
            </Button>
          ) : !isAuthLoading ? <SignInToReport /> : null} />
        <div className="fixed bottom-24 left-4 right-24 z-20 flex max-h-[60vh] flex-col gap-3 overflow-y-auto sm:bottom-6 sm:left-6 sm:right-auto sm:max-w-sm">
        <NoticeToast message={compassError} />
        <CameraSafetyDialog open={showCameraSafety} onCancel={() => setShowCameraSafety(false)} onAccept={acceptCameraSafety} />
        {cameraOn && user && <CameraMode location={hasLocation && userLocation ? { ...userLocation, accuracy: locationAccuracy } : null} onStop={() => setCameraOn(false)} onSaved={() => setReload((value) => value + 1)} />}
        {updatesDisconnected && (
          <div role="status" className="rounded-md border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
            Live updates are temporarily unavailable. Refresh to check for new reports.
            <Button className="mt-2" size="sm" variant="outline" disabled={loading} onClick={() => setReload((value) => value + 1)}>Refresh map</Button>
          </div>
        )}
        {/* Preserve the original successful map view; expose load status nonvisually. */}
        <p role="status" aria-live="polite" className="sr-only">
          {loading ? "Loading potholes..." : error ? "Pothole information is unavailable." : potholes.length === 0 ? "No potholes have been reported." : `${potholes.length} potholes loaded.`}
        </p>
        {error && (
          <div role="alert" className="rounded-md border border-border bg-popover p-4 text-popover-foreground shadow-xl">
            <p className="text-sm">Pothole information is unavailable. Please try again.</p>
            <Button className="mt-2" variant="outline" size="sm" disabled={loading} onClick={() => setReload((value) => value + 1)}>Retry</Button>
          </div>
        )}
        </div>
      </main>
    </TooltipProvider>
  );
}
