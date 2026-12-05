# 2. Free hosting on Vercel, Koyeb, Neon, and Cloudflare R2

Date: 2026-12-04

## Status

Accepted

## Context

The app needs public hosting at no cost and with no trial end date. The backend keeps photos on local disk, and the sign-in cookie is first-party with SameSite=Lax. The live update stream is a long-lived server-sent events connection.

## Decision

- Frontend on Vercel. `frontend/vercel.ts` proxies `/api/*` to the backend, so the cookie stays first-party. It reads the backend address from `BACKEND_URL` at build time.
- Backend on a Koyeb free instance, built from `backend/Dockerfile`. Render's free Postgres is deleted after 30 days, and Oracle's always-free machines can be reclaimed when idle.
- Database on Neon's free plan, which includes PostGIS.
- Photos in Cloudflare R2 when the `R2_*` variables are set, because free container disks are wiped on redeploy. Local development keeps using `backend/uploads`. All photos are served through `GET /api/uploads/:file`, which only accepts generated detection file names.
- The live update stream connects to the backend directly through `VITE_EVENTS_URL`, because Vercel's proxy closes requests after 120 seconds. The backend allows only `FRONTEND_ORIGIN` to open it from another origin.

## Consequences

- The first request after an hour with no traffic waits a few seconds for Koyeb to wake.
- The backend must run as a single instance, since rate limits and stream subscribers are kept in memory.
- Moving to paid tiers on the same providers needs configuration changes only.
