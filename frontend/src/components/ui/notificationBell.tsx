import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/context/auth";
import { notificationService, type AppNotification } from "@/services/notificationService";

const POLL_MS = 60_000;

function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationBell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const inbox = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: notificationService.inbox,
    enabled: Boolean(user),
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
  const markRead = useMutation({ mutationFn: (item: AppNotification) => notificationService.markRead(item.id), onSuccess: refresh });
  const markAll = useMutation({ mutationFn: notificationService.markAllRead, onSuccess: refresh });

  if (!user) return null;
  const unread = inbox.data?.unreadCount ?? 0;
  const items = inbox.data?.items ?? [];

  return (
    <Popover className="relative">
      <PopoverButton
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex h-8 w-8 items-center justify-center rounded-full border bg-background shadow-xs hover:bg-accent dark:border-input dark:bg-input/30 dark:hover:bg-input/50 outline-2 outline-offset-2 outline-solid outline-[var(--primary)] text-foreground">
        <Bell className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 min-w-[1.1rem] rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold leading-[1.1rem] text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverButton>
      <PopoverPanel anchor={{ to: "bottom end", gap: 12 }}
        className="z-50 w-[min(22rem,calc(100vw-1rem))] rounded-md border border-border bg-popover text-popover-foreground shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unread > 0 && (
            <button type="button" className="text-xs text-primary hover:underline disabled:opacity-50" disabled={markAll.isPending} onClick={() => markAll.mutate()}>
              Mark all read
            </button>
          )}
        </div>
        {inbox.isError ? (
          <p role="alert" className="px-3 py-4 text-sm text-destructive">Notifications are unavailable right now.</p>
        ) : items.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">{inbox.isLoading ? "Loading..." : "You have no notifications."}</p>
        ) : (
          <ul className="max-h-[60dvh] overflow-y-auto py-1">
            {items.map((item) => (
              <li key={item.id}>
                <button type="button" disabled={item.read} onClick={() => markRead.mutate(item)}
                  className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent">
                  <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-primary"}`} />
                  <span className="min-w-0 flex-1">
                    <span className={item.read ? "text-muted-foreground" : ""}>{item.message}</span>
                    <span className="block text-xs text-muted-foreground">{timeAgo(item.createdAt)}{item.read ? "" : " · unread"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-border px-3 py-2">
          <Link to="/profile#settings" className="text-xs text-primary hover:underline">Notification settings</Link>
        </div>
      </PopoverPanel>
    </Popover>
  );
}
