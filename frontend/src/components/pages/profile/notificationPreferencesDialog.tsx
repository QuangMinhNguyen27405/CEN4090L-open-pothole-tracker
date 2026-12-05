import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { notificationService, type NotificationPreferences } from "@/services/notificationService";

const OPTIONS: Array<{ key: keyof NotificationPreferences; label: string; description: string }> = [
  { key: "reportReviewed", label: "Report reviewed", description: "When a moderator verifies or rejects a pothole you reported." },
  { key: "reportConfirmed", label: "Report confirmed", description: "When another driver says a pothole you reported is still there or fixed." },
];

export default function NotificationPreferencesDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const prefs = useQuery({ queryKey: ["notificationPreferences"], queryFn: notificationService.getPreferences, enabled: open });
  const save = useMutation({
    mutationFn: notificationService.setPreferences,
    onSuccess: (data) => queryClient.setQueryData(["notificationPreferences"], data),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full justify-start">Notification Preferences</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Notification preferences</DialogTitle>
          <DialogDescription>Choose which in-app notifications appear under the bell. Changes save right away.</DialogDescription>
        </DialogHeader>
        {prefs.isError ? (
          <p role="alert" className="text-sm text-destructive">Could not load your preferences. Close this and try again.</p>
        ) : !prefs.data ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : (
          <fieldset className="space-y-3" disabled={save.isPending}>
            <legend className="sr-only">Notify me about</legend>
            {OPTIONS.map((option) => (
              <label key={option.key} className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--primary)]"
                  checked={prefs.data[option.key]}
                  aria-describedby={`${option.key}-description`}
                  onChange={(event) => save.mutate({ [option.key]: event.target.checked })} />
                <span>
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span id={`${option.key}-description`} className="block text-xs text-muted-foreground">{option.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {save.isError && <p role="alert" className="text-sm text-destructive">Could not save that change. Please try again.</p>}
        {save.isSuccess && <p role="status" className="text-sm text-muted-foreground">Saved.</p>}
      </DialogContent>
    </Dialog>
  );
}
