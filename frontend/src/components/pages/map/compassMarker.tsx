import { useEffect, useRef } from "react";
import { AdvancedMarker, AdvancedMarkerAnchorPoint, useMap } from "@vis.gl/react-google-maps";

const BLUE = "#1a73e8";

function AccuracyCircle({ position, radius }: { position: google.maps.LatLngLiteral; radius: number }) {
  const map = useMap();
  const circle = useRef<google.maps.Circle | null>(null);
  useEffect(() => {
    if (!map) return;
    circle.current = new google.maps.Circle({
      map, clickable: false, strokeColor: BLUE, strokeOpacity: 0.25, strokeWeight: 1, fillColor: BLUE, fillOpacity: 0.12, zIndex: 0,
    });
    return () => { circle.current?.setMap(null); circle.current = null; };
  }, [map]);
  useEffect(() => { circle.current?.setOptions({ center: position, radius }); }, [position, radius]);
  return null;
}

export default function CompassMarker({ position, heading, accuracy }: {
  position: google.maps.LatLngLiteral;
  heading: number | null;
  accuracy: number;
}) {
  return (
    <>
      {accuracy > 0 && <AccuracyCircle position={position} radius={accuracy} />}
      <AdvancedMarker position={position} zIndex={1} anchorPoint={AdvancedMarkerAnchorPoint.CENTER} title={heading === null ? "Your location" : "Your location and facing direction"} clickable={false}>
        <div className="relative h-16 w-16">
          {heading !== null && (
            <svg viewBox="0 0 64 64" className="absolute inset-0" style={{ transform: `rotate(${heading}deg)` }} aria-hidden="true">
              <defs>
                <radialGradient id="location-beam" cx="32" cy="32" r="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0.2" stopColor={BLUE} stopOpacity="0.75" />
                  <stop offset="1" stopColor={BLUE} stopOpacity="0" />
                </radialGradient>
              </defs>
              <path d="M32 32 L18 4 A30 30 0 0 1 46 4 Z" fill="url(#location-beam)" />
            </svg>
          )}
          <span className="absolute left-1/2 top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
            style={{ backgroundColor: BLUE }} />
        </div>
      </AdvancedMarker>
    </>
  );
}
