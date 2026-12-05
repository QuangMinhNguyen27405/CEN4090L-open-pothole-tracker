import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminService, USERS_PAGE_SIZE, type ManagedUser } from "@/services/adminService";
import { getApiErrorMessage } from "@/utils/apiError";
import { describeRoleChange, roleChangePrompt } from "@/utils/roleChanges";

const SEARCH_DELAY_MS = 300;

const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function UserManagement({ currentUserId }: { currentUserId: number }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), SEARCH_DELAY_MS);
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState<ManagedUser | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => setPage(0), [query]);

  const users = useQuery({
    queryKey: ["adminUsers", query, page],
    queryFn: () => adminService.listUsers(query, page),
    placeholderData: keepPreviousData,
  });
  const audit = useQuery({ queryKey: ["adminRoleChanges"], queryFn: adminService.roleChanges });

  const change = useMutation({
    mutationFn: (target: ManagedUser) => adminService.setRole(target.id, target.role === "admin" ? "user" : "admin"),
    onSuccess: async (updated, target) => {
      setPending(null);
      if (roleChangePrompt(target, currentUserId).leavesAdmin) {
        // A full reload re-reads the session, so the app drops admin screens everywhere at once.
        window.location.assign("/");
        return;
      }
      setAnnouncement(updated.role === "admin" ? `${updated.username} is now an admin.` : `${updated.username} is no longer an admin.`);
      await queryClient.invalidateQueries({ queryKey: ["adminUsers"] });
      await queryClient.invalidateQueries({ queryKey: ["adminRoleChanges"] });
    },
  });

  const openPrompt = (target: ManagedUser) => {
    change.reset();
    setPending(target);
  };
  const prompt = pending ? roleChangePrompt(pending, currentUserId) : null;
  const total = users.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader className="space-y-3">
          <CardTitle>Users</CardTitle>
          <div className="relative">
            <Label htmlFor="user-search" className="sr-only">Search users by name or email</Label>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="user-search" type="search" placeholder="Search by name or email" value={search}
              onChange={(event) => setSearch(event.target.value)} className="pl-9" />
          </div>
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {announcement || (users.isFetching && !users.data ? "Loading users..." : `${total} ${total === 1 ? "user" : "users"}`)}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {users.isError && (
            <div role="alert" className="space-y-2 text-sm text-destructive">
              <p>{getApiErrorMessage(users.error, "Users could not be loaded.")}</p>
              <Button size="sm" variant="outline" onClick={() => void users.refetch()}>Retry</Button>
            </div>
          )}
          <ul className="divide-y divide-border rounded-md border border-border" aria-label="Users">
            {users.data?.items.map((item) => {
              const self = item.id === currentUserId;
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-medium">
                      {item.username}{self && <span className="font-normal text-muted-foreground"> (you)</span>}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{item.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.authProvider === "google" ? "Google sign-in" : "Email sign-in"} · Joined {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!item.isActive && <Badge variant="outline">Deactivated</Badge>}
                    <Badge variant={item.role === "admin" ? "default" : "secondary"}>{item.role === "admin" ? "Admin" : "User"}</Badge>
                    <Button size="sm" variant="outline" disabled={!item.isActive} onClick={() => openPrompt(item)}
                      aria-label={item.role === "admin" ? `Remove admin access from ${item.username}` : `Make ${item.username} an admin`}>
                      {item.role === "admin" ? "Remove admin" : "Make admin"}
                    </Button>
                  </div>
                </li>
              );
            })}
            {users.data?.items.length === 0 && <li className="p-3 text-sm text-muted-foreground">No users match that search.</li>}
          </ul>
          {pages > 1 && (
            <nav aria-label="Users pages" className="flex items-center justify-between gap-2 text-sm">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <span>Page {page + 1} of {pages}</span>
              <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </nav>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent role changes</CardTitle></CardHeader>
        <CardContent>
          {audit.isError && <p role="alert" className="text-sm text-destructive">The role change history could not be loaded.</p>}
          {audit.data?.length === 0 && <p className="text-sm text-muted-foreground">No role changes yet.</p>}
          <ol className="space-y-3" aria-label="Role change history">
            {audit.data?.map((entry) => (
              <li key={entry.id} className="text-sm">
                <p className="break-words">{describeRoleChange(entry)}</p>
                <p className="text-xs text-muted-foreground"><time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time></p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Dialog open={pending !== null} onOpenChange={(open) => { if (!open && !change.isPending) setPending(null); }}>
        <DialogContent>
          {prompt && pending && (
            <>
              <DialogHeader>
                <DialogTitle>{prompt.title}</DialogTitle>
                <DialogDescription>{prompt.body}</DialogDescription>
              </DialogHeader>
              {change.isError && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(change.error, "The role could not be changed.")}</p>}
              <DialogFooter>
                <Button variant="outline" disabled={change.isPending} onClick={() => setPending(null)}>Cancel</Button>
                <Button variant={pending.role === "admin" ? "destructive" : "default"} disabled={change.isPending} onClick={() => change.mutate(pending)}>
                  {change.isPending ? "Saving..." : prompt.action}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
