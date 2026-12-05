import { useEffect, useRef, useState } from "react";

const NO_READING_TIMEOUT_MS = 3000;

export function useCompass() {
  const [heading, setHeading] = useState<number>(0);
  const [hasHeading, setHasHeading] = useState(false);
  const [needsPermission, setNeedsPermission] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionError, setPermissionError] = useState("");
  const gotReading = useRef(false);

  useEffect(() => {
    const handleOrientation = (
      event: DeviceOrientationEvent & { webkitCompassHeading?: number }
    ) => {
      let compassdir: number | null = null;

      if (typeof event.webkitCompassHeading !== "undefined") {
        compassdir = event.webkitCompassHeading;
      } else if (event.alpha !== null) {
        compassdir = event.alpha;
      }

      if (compassdir !== null && Number.isFinite(compassdir)) { gotReading.current = true; setHeading(compassdir); setHasHeading(true); }
    };

    if (typeof DeviceOrientationEvent === "undefined") return;

    if (
      typeof (
        DeviceOrientationEvent as typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<string>;
        }
      ).requestPermission === "function" && !permissionGranted
    ) {
      setNeedsPermission(true);
    } else {
      window.addEventListener("deviceorientation", handleOrientation, true);
    }

    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
    };
  }, [permissionGranted]);

  // The button hides once permission is granted, so without this a sensorless device shows no response at all.
  useEffect(() => {
    if (!permissionGranted) return;
    const timer = window.setTimeout(() => {
      if (!gotReading.current) setPermissionError("This device did not report a compass heading. The map arrow will follow your travel direction instead.");
    }, NO_READING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [permissionGranted]);

  const requestPermission = async () => {
    try {
      setLoading(true);
      setPermissionError("");
      const response = await (
        DeviceOrientationEvent as typeof DeviceOrientationEvent & {
          requestPermission: () => Promise<string>;
        }
      ).requestPermission();
      if (response === "granted") {
        setNeedsPermission(false);
        setPermissionGranted(true);
      } else {
        setPermissionError("Compass access was denied. You can still browse the map.");
      }
    } catch {
      setPermissionError("Compass access is unavailable. You can still browse the map.");
    } finally {
      setLoading(false);
    }
  };

  return { heading, hasHeading, needsPermission, loading, permissionError, requestPermission };
}
