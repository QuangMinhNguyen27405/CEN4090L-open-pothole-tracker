# 1. Admin role management

Date: 2026-12-04

## Status

Accepted

## Context

Admins were only created with `npm run make-admin`, which needs server access. Admins had no way to promote or demote each other, and no record of who changed a role.

## Decision

- The command-line script stays as the bootstrap path for the first admin.
- Admins manage roles on the admin page (Users tab) through `GET /api/admin/users`, `PATCH /api/admin/users/:id/role`, and `GET /api/admin/role-changes`.
- Every role change, including the command-line one, goes through `UserAdminModel.changeRole`. It runs in one transaction that locks all admin rows, refuses to remove the last active admin, writes a `role_changes` audit row, and sends the affected user a `role_changed` notification that ignores notification preferences.
- Role checks read the role from the database on every request, so a change applies on the next request without a new sign-in.
- Audit rows keep user ids, not emails. When an account is deleted its id becomes NULL, so the log keeps no personal data for deleted users.
- Role changes are rate limited to 20 per admin per 15 minutes.

## Consequences

- There is no recent-password check before a role change. Google accounts have no password here, so that would need a Google re-authentication step.
- Only two roles exist. More granular permissions would need a permissions table instead of the `role` column.
