# Deploying OpenPotholeMap for free

This guide puts the app online at no cost, using services with free plans that do not expire.

| Part | Service | Free plan limits that matter |
| --- | --- | --- |
| Frontend | Vercel (Hobby) | Static site plus a proxy for `/api`. Proxied requests time out after 120 seconds. |
| Backend API | Koyeb (Free instance) | One service, 512 MB RAM, 0.1 vCPU. Sleeps after 1 hour without traffic and wakes in a few seconds. Local disk is wiped on redeploy. |
| Database | Neon (Free) | Postgres with PostGIS, 1 GB storage, 100 compute hours a month. Sleeps when idle. |
| Pothole photos | Cloudflare R2 (Free) | 10 GB storage, no download fees. |

Free plans change. Check each provider's pricing page before you rely on these numbers.

## How the pieces fit

```
Browser ──> https://<app>.vercel.app ──(/api/* proxied)──> https://<backend>.koyeb.app ──> Neon Postgres
   │                                                               └──> Cloudflare R2 (photos)
   └──(live updates, direct)──> https://<backend>.koyeb.app/api/events
```

- The browser only talks to the Vercel address for pages and API calls. Vercel forwards `/api/*` to Koyeb, so the sign-in cookie stays on one site and browsers keep sending it.
- The live update stream skips the proxy and connects to Koyeb directly. Vercel would otherwise cut it every 2 minutes. The stream is public and uses no cookies, and the backend allows only `FRONTEND_ORIGIN` to open it.
- Photos go to R2 because Koyeb's disk is erased every time the service redeploys.

## What you need

- A GitHub account with access to this repository.
- Accounts on Vercel, Koyeb, Neon, and Cloudflare. Koyeb and Cloudflare may ask for a card to verify you, even on free plans.
- `psql` on your machine (`sudo apt install postgresql-client` on Ubuntu/WSL).
- The existing Google Maps, Firebase, and Roboflow keys the team already uses.

## 1. Database (Neon)

1. Create a Neon project with Postgres 17 in **AWS US East (N. Virginia)**, which is close to Koyeb's Washington region.
2. Copy the **direct** connection string (not the pooled one). The backend keeps its own connection pool.
3. Load the schema. It already contains every migration in `backend/db/migrations`.

   ```bash
   export NEON_URL='postgres://...neon.tech/neondb?sslmode=require'
   ```

   ```bash
   psql "$NEON_URL" -v ON_ERROR_STOP=1 -f backend/db/schema.sql
   ```

4. Neon keeps a short restore history on the free plan. Before risky changes, export a backup:

   ```bash
   pg_dump "$NEON_URL" --format=custom --file="opm-$(date +%F).dump"
   ```

## 2. Photo storage (Cloudflare R2)

1. In Cloudflare, open **R2**, create a bucket named `openpotholemap-photos`, and leave public access off. The backend serves photos itself.
2. Under **R2 > Manage API tokens**, create a token with **Object Read & Write** limited to that bucket only.
3. Keep the **Account ID**, **Access Key ID**, and **Secret Access Key**. The secret is shown only once.

## 3. Backend (Koyeb)

1. Create a **Web Service** from GitHub and pick this repository and the `main` branch.
2. Builder: **Dockerfile**. Work directory: `backend`. The Dockerfile runs the API as an unprivileged user.
3. Instance: **Free**, region **Washington, D.C.**
4. Port `8000`, protocol HTTP. Health check: HTTP on path `/api/health`.
5. Add these environment variables. Store each secret as a Koyeb **Secret**, not as plain text.

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` (turns on secure cookies, HSTS, and the JWT secret length check) |
| `DATABASE_URL` | The Neon direct connection string (secret) |
| `JWT_SECRET` | 48 random bytes, from `openssl rand -base64 48` (secret) |
| `TRUST_PROXY` | `2` (Vercel and Koyeb each add one proxy hop, so rate limits see the real visitor) |
| `FRONTEND_ORIGIN` | `https://<app>.vercel.app`, the exact Vercel address, with no trailing slash |
| `FIREBASE_APPLICATION_CREDENTIALS` | The Firebase service account JSON, base64 encoded with `base64 -w0 service-account.json` (secret) |
| `ROBOFLOW_API_KEY`, `ROBOFLOW_PROJECT_ID`, `ROBOFLOW_MODEL_VERSION` | Same values as local development (the key is a secret) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | From step 2 (the keys are secrets) |

6. Deploy and open `https://<backend>.koyeb.app/api/health`. It should return `{"status":"ok"}`.

## 4. Frontend (Vercel)

1. Import the repository and set **Root Directory** to `frontend`. Vercel reads `frontend/vercel.ts`, which sets the build, the `/api` proxy, page routing, and security headers.
2. Add these environment variables for **Production**:

| Variable | Value |
| --- | --- |
| `BACKEND_URL` | `https://<backend>.koyeb.app`. The build fails on purpose if this is missing. |
| `VITE_EVENTS_URL` | `https://<backend>.koyeb.app/api/events` |
| `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_ID` | Same as local development |
| `VITE_FIREBASE_*` | Same as local development |

   Leave `VITE_API_URL` unset so API calls go through the same-site proxy.
3. Deploy. If the Vercel address is different from what you put in `FRONTEND_ORIGIN`, update that on Koyeb and redeploy the backend.

## 5. Lock down the keys

The `VITE_*` values are built into the public JavaScript, so anyone can read them. Restrict them so they are useless anywhere else.

- **Google Maps key** (Google Cloud Console, Credentials):
  - Application restriction: **Websites**. Allow `https://<app>.vercel.app/*` and `http://localhost:5173/*`.
  - API restriction: only **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
  - Set a billing budget with email alerts so unexpected usage is caught before it costs money.
- **Firebase**: in Authentication, Settings, **Authorized domains**, add `<app>.vercel.app`. Google sign-in fails on any domain not listed there.
- **Roboflow, R2, JWT, database, Firebase service account**: these stay on Koyeb only. Never put them in a `VITE_` variable or in Git.

## 6. First admin

Grant the first admin from your machine against the production database. The change is recorded in the role change log. After that, admins manage roles on the admin page under **Users**.

```bash
cd backend && DATABASE_URL="$NEON_URL" npm run make-admin -- you@example.com
```

## 7. Check the deployment

- The site loads at `https://<app>.vercel.app`, and a page refresh on `/map` or `/privacy` still works.
- Signing up, signing in, and Google sign-in all keep you signed in after a refresh.
- The map loads potholes, and the live update notice does not appear while the page is open.
- Camera mode saves a detection, and its photo still loads after you redeploy the backend.
- `https://<app>.vercel.app/api/health` returns `{"status":"ok"}`.

## Changing the database later

`schema.sql` is for empty databases only. For a database that is already running, apply each new migration once, in order:

```bash
psql "$NEON_URL" -v ON_ERROR_STOP=1 -f backend/db/migrations/006_role_changes.up.sql
```

Each migration has a matching `.down.sql` to undo it. Export a backup first.

## Known limits of the free setup

- After an hour with no visitors, the first request waits a few seconds while Koyeb wakes up.
- Koyeb's free instance has 0.1 vCPU. Many people running camera mode at once will queue up. Moving to a paid Koyeb instance needs no code changes.
- Rate limits and live update subscribers live in the API's memory, so the backend must stay at one instance.
- Rate limits trust two proxy hops (`TRUST_PROXY=2`). Someone who calls the Koyeb address directly can fake their address and get a fresh rate limit allowance. Moving the API behind a custom domain with Cloudflare in front would close this.
