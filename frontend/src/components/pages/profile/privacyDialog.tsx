import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { userService } from "@/services/userService";
import { getApiErrorMessage } from "@/utils/apiError";

export default function PrivacyDialog({ email, isGoogleAccount, onDeleted }: { email: string; isGoogleAccount: boolean; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    setConfirmation("");
    setDeleteError("");
    setExportError("");
  };

  const download = async () => {
    setExporting(true);
    setExportError("");
    try {
      const blob = await userService.exportData();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "openpotholemap-data.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(getApiErrorMessage(error, "Could not prepare your data. Please try again."));
    } finally {
      setExporting(false);
    }
  };

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    setDeleting(true);
    setDeleteError("");
    try {
      await userService.deleteAccount(isGoogleAccount ? { confirmEmail: confirmation } : { password: confirmation });
      onDeleted();
    } catch (error) {
      setDeleteError(getApiErrorMessage(error, "Could not delete your account. Please try again."));
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full justify-start">Privacy Settings</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Privacy settings</DialogTitle>
          <DialogDescription>Download a copy of your data or delete your account. See the <Link to="/privacy" className="underline">Privacy Policy</Link> for how we handle your data.</DialogDescription>
        </DialogHeader>

        <section aria-labelledby="export-heading" className="space-y-2">
          <h3 id="export-heading" className="text-sm font-semibold">Download your data</h3>
          <p className="text-sm text-muted-foreground">
            A JSON file with your profile, the potholes you reported, your detections, and your confirmations.
          </p>
          <Button variant="outline" onClick={() => void download()} disabled={exporting}>
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />{exporting ? "Preparing..." : "Download my data"}
          </Button>
          {exportError && <p role="alert" className="text-sm text-destructive">{exportError}</p>}
        </section>

        <section aria-labelledby="delete-heading" className="space-y-2 border-t pt-4">
          <h3 id="delete-heading" className="text-sm font-semibold text-destructive">Delete your account</h3>
          <p className="text-sm text-muted-foreground">
            This permanently deletes your email, name, sign-in details, notifications, and confirmations. Pothole
            reports and photos you submitted stay on the map without your name, because other drivers rely on them.
            This cannot be undone.
          </p>
          <form className="space-y-2" onSubmit={(event) => void remove(event)}>
            <Label htmlFor="delete-confirmation">
              {isGoogleAccount ? `Type ${email} to confirm` : "Enter your password to confirm"}
            </Label>
            <Input id="delete-confirmation" type={isGoogleAccount ? "email" : "password"}
              autoComplete={isGoogleAccount ? "off" : "current-password"}
              value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
            <Button type="submit" variant="destructive" className="w-full" disabled={deleting || !confirmation}>
              {deleting ? "Deleting..." : "Permanently delete my account"}
            </Button>
          </form>
        </section>
      </DialogContent>
    </Dialog>
  );
}
