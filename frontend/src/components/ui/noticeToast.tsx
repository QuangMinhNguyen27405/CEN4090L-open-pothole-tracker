import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";

const FADE_MS = 300;

// Shows each new message briefly at the top of the screen, then fades it out, matching the pothole alerts.
export default function NoticeToast({ message, duration = 6000 }: { message: string; duration?: number }) {
  const [shown, setShown] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!message) return;
    setShown(message);
    const enter = requestAnimationFrame(() => setVisible(true));
    const hide = setTimeout(() => setVisible(false), duration);
    return () => { cancelAnimationFrame(enter); clearTimeout(hide); };
  }, [message, duration]);

  useEffect(() => {
    if (visible || !shown) return;
    const clear = setTimeout(() => setShown(""), FADE_MS);
    return () => clearTimeout(clear);
  }, [visible, shown]);

  if (!shown) return null;

  return (
    <div role="status"
      className={`fixed left-1/2 top-20 z-[9999] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 items-start gap-3 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-2xl transition-all duration-300 ease-in-out sm:w-auto sm:min-w-80 ${visible ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"}`}>
      <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <p className="flex-1">{shown}</p>
      <button type="button" onClick={() => setVisible(false)} aria-label="Dismiss" className="text-muted-foreground transition-colors hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
