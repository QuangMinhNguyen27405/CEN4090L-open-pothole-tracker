import { AdvancedMarker, Pin } from "@vis.gl/react-google-maps";
import { Navigation, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Place } from "./direction";

export type DroppedPin = Place & { label: string };

export function DroppedPinMarker({ pin }: { pin: DroppedPin }) {
  return (
    <AdvancedMarker position={pin} title={pin.label} zIndex={3}>
      <Pin background="#ea4335" borderColor="#b31412" glyphColor="#b31412" />
    </AdvancedMarker>
  );
}

export function DroppedPinCard({ pin, onDirections, onClose }: { pin: DroppedPin; onDirections: () => void; onClose: () => void }) {
  return (
    <section aria-label="Selected place"
      className="fixed left-1/2 top-20 z-30 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-xl">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{pin.label}</h2>
          {pin.address && pin.address !== pin.label && <p className="truncate text-xs text-muted-foreground">{pin.address}</p>}
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Close selected place" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <Button className="mt-2 w-full bg-blue-500 text-white hover:bg-blue-600" onClick={onDirections}>
        <Navigation className="mr-2 h-4 w-4" />Directions
      </Button>
    </section>
  );
}
