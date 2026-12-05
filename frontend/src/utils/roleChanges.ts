type Role = "user" | "admin";

export type RoleTarget = { id: number; username: string; email: string; role: Role };
export type RoleChangeEntry = {
  userId: number | null;
  userEmail: string | null;
  changedById: number | null;
  changedByEmail: string | null;
  oldRole: Role;
  newRole: Role;
};

export function roleChangePrompt(target: RoleTarget, currentUserId: number) {
  if (target.role === "user") {
    return {
      title: `Make ${target.username} an admin?`,
      body: `${target.username} (${target.email}) will be able to review pothole reports and change anyone's role, including yours. They will get a notification.`,
      action: "Make admin",
      leavesAdmin: false,
    };
  }
  const self = target.id === currentUserId;
  return {
    title: self ? "Remove your own admin access?" : `Remove ${target.username}'s admin access?`,
    body: self
      ? "You will lose access to this page immediately. Another admin will have to give it back."
      : `${target.username} (${target.email}) will no longer be able to review reports or manage users. They will get a notification.`,
    action: "Remove admin",
    leavesAdmin: self,
  };
}

export function describeRoleChange(entry: RoleChangeEntry): string {
  const subject = entry.userEmail ?? "A deleted account";
  const change = entry.newRole === "admin" ? "was made an admin" : "had admin access removed";
  const by = entry.changedById === null
    ? "from the server command line"
    : `by ${entry.changedByEmail ?? "a deleted account"}`;
  return `${subject} ${change} ${by}`;
}
