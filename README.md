# Open Pothole Tracker

Open Pothole Tracker is a mobile-friendly web app for finding and reporting potholes. A signed-in user turns on camera mode, and the app checks about one camera frame per second with a pothole detection model. Each pothole it finds is pinned on a shared map with its GPS location. Other people can confirm whether a pothole is still there, plan a driving route with warnings about nearby potholes, and get notified about their reports. Administrators review reports and manage who else is an administrator.

## What's in this repository

| Folder or file | What it holds |
| --- | --- |
| `backend/` | The API: Node.js 24, Express 5, and TypeScript, with the PostgreSQL/PostGIS schema and migrations in `backend/db/`. |
| `frontend/` | The web app: React 19, Vite 7, Tailwind CSS 4, and Google Maps. |
| `training/` | Python scripts that build the pothole dataset, train the YOLO11n detection model, and upload it to Roboflow. |
| `docs/` | The free deployment guide and the design decision records. |
| `RD_REPORT.md` | Requirements and design report. |
| `IT_REPORT.md` | Implementation and testing report. |

## Run it locally

You need Node.js 24 or later and Docker. For the full app you also need:

- A Google Maps API key and map ID, with the Maps JavaScript API, Places API (New), and Routes API turned on.
- A Roboflow API key and model for camera mode.
- A Firebase project, only if you want Google sign-in. Email and password sign-in works without it.

### 1. Start the database

```bash
cd backend
docker compose up -d
```

This starts PostgreSQL 17 with PostGIS 3.5 and loads `backend/db/schema.sql` into a new database. The schema loads only into a new volume. If yours was made with an older schema, apply the scripts in `backend/db/migrations/` that it is missing, in number order.

### 2. Start the backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

In `.env`, set `JWT_SECRET` and the three `ROBOFLOW_*` settings. The API runs on `http://localhost:8000`, and `http://localhost:8000/api/health` returns `{"status":"ok"}` once it can reach the database.

### 3. Start the frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

In `.env`, set `VITE_GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_ID`, plus the `VITE_FIREBASE_*` settings for Google sign-in. Leave `VITE_API_URL` blank so Vite forwards `/api` requests to the backend. Open `http://localhost:5173`.

Browsers allow the camera and location only on `localhost` or over HTTPS, so test camera mode on a phone through a deployed copy or an HTTPS tunnel.

### 4. Make yourself an administrator

Sign up in the app, then run:

```bash
cd backend
npm run make-admin -- you@example.com
```

After that, you can manage other administrators from the Users tab of the admin page.

## Tests

Backend:

```bash
cd backend
npm test            # unit tests
npm run typecheck
POSTGIS_TEST_ADMIN_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:integration
```

The integration tests need the Docker database running. Each suite creates its own temporary database, loads the schema, and drops it at the end.

Frontend:

```bash
cd frontend
npm test            # unit tests
npm run lint
npm run build
npm run test:browser
```

The browser tests use Playwright with fake Google Maps, API, camera, and location responses, so they need no API keys. They run in the installed Microsoft Edge by default; set `PLAYWRIGHT_CHANNEL=chrome` to use Chrome.

## Detection model

The backend sends camera frames to a model hosted on Roboflow and saves a report when a pothole's confidence is at least 0.6. We trained that model with the scripts in `training/`. They take no command-line arguments; every setting is in `training/.env`.

```bash
cd training
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # add ROBOFLOW_API_KEY
python download_dataset.py
python prepare_dataset.py
python train.py
python upload_model.py
```

The model the app uses is `training/runs/pothole_e200/weights/best.pt`. It reached 0.845 mAP50 and 0.564 mAP50-95 on the validation images. See section 3 of `IT_REPORT.md` for the full results.

## Deployment

`docs/DEPLOYMENT.md` explains how to put the app online on free plans: the frontend on Vercel, the backend on Koyeb, the database on Neon, and pothole photos in Cloudflare R2.

## Team

| Member | Main area |
| --- | --- |
| Linh Nguyen | Backend, database, detection reports, and live updates |
| Quang Minh Nguyen | Pothole API and the detection model |
| Thien Le | Frontend, map, and driving directions |
| Vinh Do | Camera, GPS, and nearby-pothole search |
| Hoang Vu | Accounts, administration, privacy, and deployment |
