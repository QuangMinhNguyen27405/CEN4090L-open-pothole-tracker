import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const CAMERA_SAFETY_KEY = "camera-safety-acknowledged";

export default function CameraSafetyDialog({ open, onCancel, onAccept }: { open: boolean; onCancel: () => void; onAccept: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onCancel(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Before you turn on camera mode</DialogTitle>
          <DialogDescription>Camera mode sends about one photo per second to check for potholes.</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>Mount your phone and start camera mode before you drive. Never touch the app while driving.</li>
          <li>Point the camera at the road and avoid capturing people.</li>
          <li>Photos that show a pothole are saved and shown publicly on the map with their location.</li>
        </ul>
        <p className="text-sm text-muted-foreground">
          Details in the <Link to="/privacy" className="underline">Privacy Policy</Link> and <Link to="/terms" className="underline">Terms of Use</Link>.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={onAccept}>I understand, turn on</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
