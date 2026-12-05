import { useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { userService } from "@/services/userService";
import { getApiErrorMessage } from "@/utils/apiError";
import { MIN_PASSWORD_LENGTH as MIN_LENGTH, passwordProblem } from "@/utils/passwordRules";


export default function ChangePasswordDialog({ isGoogleAccount }: { isGoogleAccount: boolean }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = (isOpen: boolean) => {
    setOpen(isOpen);
    setForm({ current: "", next: "", confirm: "" });
    setError("");
    setDone(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = passwordProblem(form.next, form.confirm);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError("");
    try {
      await userService.changePassword({ currentPassword: form.current, newPassword: form.next });
      setDone(true);
      setForm({ current: "", next: "", confirm: "" });
    } catch (submitError) {
      setError(getApiErrorMessage(submitError, "Could not change your password. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full justify-start">Change Password</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            {isGoogleAccount
              ? "You sign in with Google, so this account has no separate password."
              : "Changing your password signs you out on all other devices."}
          </DialogDescription>
        </DialogHeader>
        {isGoogleAccount ? (
          <Button asChild variant="outline">
            <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer">
              Manage your Google password<ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        ) : done ? (
          <p role="status" className="text-sm">Your password was changed. Other devices have been signed out.</p>
        ) : (
          <form className="space-y-3" onSubmit={(event) => void submit(event)} noValidate>
            <div className="space-y-1">
              <Label htmlFor="current-password">Current password</Label>
              <Input id="current-password" type="password" autoComplete="current-password" required
                value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" autoComplete="new-password" required minLength={MIN_LENGTH} aria-describedby="new-password-hint"
                value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
              <p id="new-password-hint" className="text-xs text-muted-foreground">At least {MIN_LENGTH} characters.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input id="confirm-password" type="password" autoComplete="new-password" required
                value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={saving || !form.current}>{saving ? "Saving..." : "Change password"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
