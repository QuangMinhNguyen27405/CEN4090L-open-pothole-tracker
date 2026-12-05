import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { potholeService } from "@/services/potholeService";
import { detectionFailure, FRAME_INTERVAL_MS, isRepeatOfLastSaved, type Point } from "@/utils/liveDetection";
import { logger } from "@/utils/logger";

// The backend resizes to 640x480 before inference, so larger frames only cost upload time.
const MAX_FRAME_DIMENSION = 640;
// The backend merges reports within 10 meters, so wait for a fix at least this precise.
const MAX_GPS_ACCURACY_METERS = 10;

type Detection = Point & { confidence: number; at: number };
export type Fix = Point & { accuracy: number };

function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") return "Camera permission was denied. Allow camera access in your browser and try again.";
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") return "No camera was found on this device.";
    if (error.name === "NotReadableError") return "The camera is in use by another app. Close it and try again.";
  }
  return "The camera could not start. Please try again.";
}

function grabFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<Blob | null> {
  const scale = Math.min(1, MAX_FRAME_DIMENSION / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
}

// The map's location watcher is reused because a second watchPosition can stay silent until the device moves.
export default function CameraMode({ location, onStop, onSaved }: { location: Fix | null; onStop: () => void; onSaved: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fix = useRef(location);
  fix.current = location;
  const lastSaved = useRef<(Point & { at: number }) | null>(null);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  const [cameraReady, setCameraReady] = useState(false);
  const [fatalError, setFatalError] = useState("");
  const [status, setStatus] = useState("Starting camera...");
  const [detections, setDetections] = useState<Detection[]>([]);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    if (!window.isSecureContext) {
      setFatalError("The camera needs a secure connection. Open the app over HTTPS or on localhost.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setFatalError("Camera access is not available in this browser or device.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(async (mediaStream) => {
        stream = mediaStream;
        const video = videoRef.current;
        if (!active || !video) { mediaStream.getTracks().forEach((track) => track.stop()); return; }
        mediaStream.getVideoTracks()[0]?.addEventListener("ended", () => {
          if (active) setFatalError("The camera stopped. Check its connection or permission and try again.");
        });
        video.srcObject = mediaStream;
        // Autoplay alone is unreliable for streams attached after mount (notably Safari).
        await video.play();
        if (active) setCameraReady(true);
      })
      .catch((error: unknown) => {
        logger.error("Camera failed to start:", error);
        if (active) setFatalError(cameraErrorMessage(error));
      });
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!cameraReady || fatalError) return;
    const controller = new AbortController();
    const canvas = document.createElement("canvas");
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const started = Date.now();
      const video = videoRef.current;
      const here = fix.current;
      if (!here) setStatus("Waiting for GPS. Allow location access to pin potholes.");
      else if (!Number.isFinite(here.lat) || here.lat < -90 || here.lat > 90 ||
        !Number.isFinite(here.lng) || here.lng < -180 || here.lng > 180 ||
        !Number.isFinite(here.accuracy) || here.accuracy < 0 || here.accuracy > MAX_GPS_ACCURACY_METERS) {
        setStatus("Waiting for an accurate GPS fix (10 meters or better). Move to an open area.");
      }
      else if (isRepeatOfLastSaved(lastSaved.current, here, started)) setStatus("Pothole just saved here. Keep moving.");
      else if (video?.videoWidth) {
        const image = await grabFrame(video, canvas);
        if (image && !controller.signal.aborted) {
          try {
            const result = await potholeService.reportDetection({
              image, lat: here.lat, lng: here.lng, capturedAt: new Date(started).toISOString(), gpsAccuracy: here.accuracy,
            }, controller.signal);
            if (controller.signal.aborted) return;
            if (result.detected) {
              lastSaved.current = { ...here, at: started };
              setDetections((list) => [{ ...here, confidence: result.confidence ?? 0, at: started }, ...list]);
              setStatus("Pothole found and pinned on the map.");
              onSavedRef.current();
            } else setStatus("Scanning. No pothole in view.");
          } catch (error) {
            if (controller.signal.aborted) return;
            const failure = detectionFailure(isAxiosError(error) ? error.response?.status : undefined);
            logger.error("Frame detection failed:", error);
            if (failure.stop) { setFatalError(failure.message); return; }
            setStatus(failure.message);
          }
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(() => void tick(), Math.max(0, FRAME_INTERVAL_MS - (Date.now() - started)));
    };
    void tick();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [cameraReady, fatalError]);

  const latest = detections[0];
  return (
    <section aria-label="Camera mode" className="w-72 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-xl sm:w-80">
      <div className="relative aspect-video bg-black">
        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
        {cameraReady && !fatalError && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-medium text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />LIVE
          </span>
        )}
        <span className="absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
          {detections.length} {detections.length === 1 ? "pothole" : "potholes"} found
        </span>
        <Button size="icon" aria-label="Turn off camera mode" onClick={onStop}
          className="absolute bottom-2 right-2 h-9 w-9 rounded-full bg-red-500 text-white hover:bg-red-600">
          <Square className="h-4 w-4" fill="currentColor" />
        </Button>
      </div>
      <div className="space-y-1 p-3 text-xs">
        {fatalError
          ? <p role="alert" className="text-destructive">{fatalError}</p>
          : <p role="status" aria-live="polite">{status}</p>}
        {latest && (
          <p className="text-muted-foreground">
            Last: {Math.round(latest.confidence * 100)}% confidence at {latest.lat.toFixed(5)}, {latest.lng.toFixed(5)} ({new Date(latest.at).toLocaleTimeString()})
          </p>
        )}
        <p className="text-muted-foreground">Checks one frame per second. Only frames with a pothole are saved.</p>
      </div>
    </section>
  );
}
