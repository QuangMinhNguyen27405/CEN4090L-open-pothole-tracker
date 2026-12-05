# Software Implementation and Testing Document

**Project:** Open Pothole Tracker

**Version:** Final

**Authors:** Linh Nguyen, Thien Le, Vinh Do, Hoang Vu, Quang Minh Nguyen

## 1. Programming Languages

| Language | Where we used it | Why we chose it |
| --- | --- | --- |
| TypeScript | Backend API, database models, middleware, tests, and React frontend. | It lets us use one language across the app and catches type errors before the code runs. |
| SQL | Database schema, migrations, and PostGIS queries. | It handles stored records, constraints, and location searches. |
| Python | Dataset preparation and model training scripts in `training/`. | The YOLO, PyTorch, and Roboflow training tools are available in Python. |
| JavaScript | Frontend lint configuration and the code Vite builds for browsers. | Browsers run JavaScript; we write most application code in TypeScript. |

We also use HTML for the page shell and CSS/Tailwind for styling. The Python scripts run separately from the web app.

## 2. Platforms, APIs, Databases, and Other Technologies Used

| Technology | Where we used it |
| --- | --- |
| Node.js 24 or later and Express 5 | Backend HTTP API for accounts, detection, reports, confirmations, reviews, and updates. |
| PostgreSQL 17, PostGIS 3.5, and `pg` | Store app data and search for nearby reports using geographic coordinates. |
| Docker Compose | Run PostGIS locally and load the schema into a new database. |
| React 19, React Router 7, and Vite 7 | Build the frontend pages and navigation, and load page code when needed. |
| Playwright | Run automated browser tests with desktop and mobile browser settings. |
| Tailwind CSS 4, Radix UI, Headless UI, Heroicons, and Lucide | Style the interface and provide controls and icons. |
| Axios, TanStack Query, and Zod | Make API calls, manage frontend data, and check input and responses. |
| Google Maps JavaScript API, Places API (New), Routes API, and `@vis.gl/react-google-maps` | Show the map, markers, and location dot, search addresses, and draw driving routes. Google no longer enables the older Autocomplete and Directions services for new projects, so the app uses the newer ones. |
| Browser camera, geolocation, orientation, and Canvas APIs | Stream the camera in camera mode, grab one frame per second, attach its location, and use device heading on the map. |
| Firebase Authentication and Firebase Admin SDK | Support Google sign-in. Email/password accounts use the local database. |
| JWT, bcrypt, and HttpOnly cookies | Manage sessions and protect local passwords. |
| Sharp and Roboflow inference API | Prepare submitted images and check them for potholes. |
| Server-Sent Events (SSE) | Tell open maps when report data changes. |
| Cloudflare R2 and `@aws-sdk/client-s3` | Store pothole photos in production, where the server's disk is wiped on each deploy. Local development stores them in `backend/uploads`. |
| Docker, Vercel, Koyeb, and Neon | Package the backend and host the frontend, backend, and database on free plans, as described in `docs/DEPLOYMENT.md`. |
| Python 3.12, Ultralytics YOLO11, PyTorch, Roboflow SDK, and python-dotenv | Download and merge datasets, train the detection model, and upload its weights to Roboflow outside the running app. Ultralytics measures each epoch on the validation images. |

For local development, Vite forwards `/api` requests to the backend on port 8000. The app needs configured Google Maps, Firebase, and Roboflow services for their related features. The backend accepts pothole predictions with confidence at least 0.6 and matches a new detection to the nearest report within 10 meters. The public map requests the latest 100 non-rejected reports; driving warnings use a separate nearby search.

## 3. Execution-Based Functional Testing

We tested the API with Node's test runner, built and checked the frontend with TypeScript/Vite, and ran separate tests against real PostGIS databases. Before the Increment 3 GPS accuracy change, the backend unit suite passed **119 tests**, the four PostGIS integration suites passed **11 tests**, the frontend unit suite passed **34 tests**, and the Playwright browser suite passed **32 tests**, run with Chrome. Repeated five times, the browser suite passed 160 of 160. One earlier run had a single browser test failure that did not happen again in the 192 runs after it. Earlier, the backend suite passed 81 tests and the frontend suite 6. Backend type checking and the frontend build passed. ESLint finished with no errors. The table names source review where a feature was checked without running its full user flow. In the frontend revision `f1650a0`, all 6 frontend tests and 32 Playwright browser tests passed. The browser tests used Edge with desktop and mobile emulation and substituted Maps, API, camera, and location responses. The production build also passed using Node 24.21.0 and npm 11.19.0. On December 4, 2026, with Vinh's GPS accuracy change, **34 frontend unit tests and 36 Playwright browser tests passed**, using Node 24.22.2 and Edge desktop and Pixel 7 emulation. The production build and TypeScript check passed; ESLint reported no errors and two existing login-page hook warnings.

Each PostGIS test created a temporary database, loaded the project schema, started the API, checked the responses and saved rows, and removed the database afterward. The PostGIS suites cover reports and merging, account deletion, notifications, and administrator role changes. Earlier team testing also used the local API, a PostGIS container, and headless Chrome to check account, admin, and confirmation flows. For the final features we also drove the running app in headless Chrome with a fake camera and location.

| RD requirement | How we checked it and what happened |
| --- | --- |
| FR-01 Accounts | Backend tests covered signup, login, logout, invalid input, duplicate email, password changes, sessions, and profile updates, plus the required terms consent, the 8-character minimum, the current-password check for email changes, and Google-only rules. In Chrome, the Sign up button stayed disabled until the consent box was checked, a direct API sign-up without consent returned 400, and after a password change the other session's requests returned 401 while the new password worked. |
| FR-02 Public map | The PostGIS test saved a report and checked that the public list and detail endpoints returned its location and photo. A local production preview in Chrome displayed two synthetic reports from PostGIS on Google Maps. Marker selection, closing details, and refreshing the map page worked. |
| FR-03 Claim resources | We opened all six links on the public page and checked their destinations, including the FDOT claim page and form, State Farm, GEICO, Progressive, and Allstate. |
| FR-04 Camera and GPS | Unit tests covered the one-second interval, repeat skipping within 10 meters and 30 seconds, and which errors stop camera mode. Playwright tests turned camera mode on from the keyboard, showed the safety notice once, checked that frames carried the map location and accuracy, that a detection updated the count, confidence, and map, that a repeat was skipped, that camera and location denial showed messages, that a late response after turning camera mode off was ignored, and that a temporary error kept scanning while a 503 stopped it. Increment 3 browser tests checked that unavailable camera access is explained and that no frame is sent with a 25-meter GPS reading before a 10-meter fix resumes scanning. In headless Chrome with a fake camera, the live video played and frames reached the API. Physical-device camera and GPS behavior was not verified in this run. |
| FR-05 Detection | Backend tests used controlled detector results to check qualifying predictions, no-detection responses, invalid coordinates, and image-save failures. |
| FR-06 Save reports | The PostGIS test created a detection, uploaded an image, and retrieved the saved report and photo through the API. |
| FR-07 Nearby search and merging | Backend tests checked query validation. The PostGIS test confirmed that a detection inside 10 meters merged with a report, one outside 10 meters created another report, and nearby and route searches returned the expected records. |
| FR-08 Live updates | An automated SSE test connected a client and received a report-update event. A team API check received an event after an admin decision. In two headless Chrome runs, an open Google map displayed a new report marker after the API saved it. |
| FR-09 Confirmations | The PostGIS test submitted a response, changed it, and confirmed that one response per user was stored and the totals were correct. A browser check used the marker interface with a stubbed map library. |
| FR-10 Admin review | Backend tests checked admin access, queue filters, report details, decisions, and update events. Team API/browser checks covered verify and reject actions and saved reviewer details. |
| FR-11 Access control | Backend tests checked missing, invalid, expired, and wrongly signed tokens, inactive accounts, user ownership, and admin-only actions. Team API checks also confirmed denied requests. |
| FR-12 Directions and warnings | Browser tests with substituted Google services covered route selection, retries, and driving controls. Backend tests checked the nearby API used by warnings. Unit tests covered address search and route distance and time formatting. After moving to the Places API (New) and Routes API, live address search and routing worked in Chrome with the team's Google project, and tapping the map dropped a pin whose Directions button loaded routes from the current location. |
| FR-13 Notifications | Backend unit tests covered listing, marking read, preferences, and that no one is notified about their own action. The PostGIS test checked that a review and a first confirmation each created one notification and a changed vote did not. In Chrome, the bell showed the unread count and the preferences dialog saved its settings. |
| FR-14 Role management | Backend unit tests covered admin-only access, search and paging, validation, and each refusal message. The PostGIS test checked the command-line bootstrap, case-insensitive search without password or Firebase data, promotion taking effect on the next request, a notification, an audit row, no change on a repeated request, demotion removing access, refusal to remove the last administrator, and audit rows that outlive deleted accounts without their email. In Chrome, an administrator promoted and demoted a test user and then removed their own access, which returned them to the dashboard. |
| FR-15 Privacy and legal | Backend tests and a PostGIS test checked data export and account deletion, including keeping reports without the user, removing their confirmations and notifications, and protecting the last administrator. In Chrome, the Privacy Policy and Terms of Use opened from the footer and sign-up page, the export downloaded, and deletion returned to the dashboard with a confirmation message. |

We also ran the offline Python scripts. The dataset preparation run merged the two Roboflow datasets (2,771 and 9,240 images), removed 201 duplicate images, and produced **7,848 training images, 2,635 validation images, 1,327 test images, and 29,209 boxes**. A one-epoch CPU run first checked that `train.py` saves weights. We then fine-tuned YOLO11n on a CUDA GPU with 640-pixel images, batches of 16, and seed 0, once for 50 epochs and once for 200 epochs. Both runs are saved in `training/runs/` with their settings, per-epoch metrics, plots, and weights. The table shows the saved best weights of each run on the 2,635 validation images.

| Run | Epochs | Training time | Precision | Recall | mAP50 | mAP50-95 |
| --- | --- | --- | --- | --- | --- | --- |
| `pothole` | 50 | 47 minutes | 0.790 | 0.715 | 0.788 | 0.467 |
| `pothole_e200` | 200 (best at epoch 198) | 2 hours 59 minutes | 0.856 | 0.763 | 0.845 | 0.564 |

The 200-epoch run was better on every measure; mAP50-95 rose from 0.467 to 0.564. Early stopping (15 epochs without improvement) never triggered, but mAP50-95 rose only from 0.553 to 0.564 over the last 50 epochs. Training also used the validation images to pick the best weights, so these numbers are somewhat optimistic. We have not recorded results on the test images, with the backend's 640×480 resizing and 0.6 threshold, or on the app's own phone captures.

We ran `upload_model.py` with placeholder Roboflow settings. It packaged the 200-epoch weights as `yolov11n` with the one `Pothole` class, asked for confirmation, uploaded nothing when we answered no, and left no files in the run folder. It stopped with a clear message for missing Roboflow settings, a model version that is not a number, and command-line arguments. We uploaded the 200-epoch model to Roboflow and pointed the backend's `ROBOFLOW_PROJECT_ID` and `ROBOFLOW_MODEL_VERSION` to it.

Earlier checks of invalid settings, simulated evaluation results, sample predictions, and upload settings also completed. The evaluation and prediction scripts they covered (pull requests #71 and #72) are on the `feat/training-deploy` branch and are not merged into main. `upload_model.py` replaces the upload script from pull request #73.

## 4. Execution-Based Non-Functional Testing

We used API tests, a real PostGIS test, and browser checks to examine qualities that affect the whole app. For performance, we ran two local checks on Windows 11 with Node 24.18.0 and temporary PostGIS 17/3.5 databases. Each check loaded 1,000 reports and timed 100 sequential requests to the running API on the same computer, without concurrent load. We also timed the map update twice with an open Google map in headless Chrome, the Vite frontend, the local API, and a temporary PostGIS database.

| RD requirement | How we tested it and what happened |
| --- | --- |
| NFR-01 Security | We sent requests without a session, with invalid tokens, as another user, and as a non-admin. The protected API routes rejected requests that lacked permission. Tests also checked the sign-in and role-change rate limits, security headers, the generic error message for server errors, rejection of short JWT secrets in production, and that photo URLs only serve generated detection file names. |
| NFR-03 Data integrity | API tests rejected invalid coordinates. The PostGIS test checked 10-meter matching and confirmed that changing an answer kept one confirmation row for that user and report. An Increment 3 browser test withheld frames at 25-meter reported GPS accuracy and resumed at 10 meters. This client rule reduces imprecise submissions but does not prove that the true location is within 10 meters. |
| NFR-04 Performance | All 200 `GET /api/potholes?limit=100` requests finished within two seconds. The 95th percentiles were 34 ms and 29 ms; the slowest requests were 134 ms and 80 ms. The list test met the RD's two-second target in the stated local setup. |
| NFR-05 Update latency | A signed-in test request saved a report while the Google map was open in headless Chrome. The new marker became visible after 781 ms and 1,065 ms in two runs. Both met the RD's ten-second target in the local setup. Separate API/SSE checks took 130 ms and 139 ms. |
| NFR-06 Reliability | A backend test simulated an image-write failure and confirmed that a broken photo URL was not saved. Other tests checked the no-detection result. |
| NFR-07 Accessibility | Playwright tests turned camera mode on and off from the keyboard. The admin tabs support arrow keys, and role dialogs and notification controls have names. We also checked keyboard navigation, marker activation, dialog dismissal and focus return in Chrome, and checked navigation and dialog labels with Windows Narrator. We fixed the missing visible keyboard focus on markers and checked it in the production preview. The mobile menu also has an accessible name. These checks cover selected tasks, not all accessibility requirements. |
| NFR-08 Compatibility | A layout script loaded every page at 320x568, 375x667, 768x1024, 1024x768, 1440x900, and 1920x1080 and found no double scroll bars, no sideways scrolling, and a map that fits the screen. Team browser checks exercised account and admin flows in headless Chrome. We also checked the desktop layout and Chrome iPhone 12 Pro emulation, including navigation, map controls, details, the directions drawer, and the capture dialog. Live address search and physical mobile devices were not verified in these checks. |
| NFR-09 Visual consistency | We checked the desktop and emulated mobile layouts and kept the existing page styling. A full matched-screen comparison was not performed. |

We also timed 100 sequential local requests to `GET /api/potholes` with two visible synthetic reports, using Windows, Node 24.21.0, and PostGIS 17/3.5. All returned HTTP 200 within two seconds. The average was 13.35 ms, the 95th percentile was 18.46 ms, and the slowest request took 107.14 ms. This is a small local check without concurrent load, separate from the 1,000-report tests above.

With the device location slowed to 3 seconds in headless Chrome, returning from the dashboard to the map drew it in 122 to 130 ms, because the app keeps the last location and potholes in memory and loads the map page code in the background. The first visit took about 3.9 to 4.5 seconds, mostly waiting for location.

We split the frontend page code into separate chunks and separated the React and Firebase libraries. The largest JavaScript chunk decreased from 907.44 kB to 410.45 kB, and the Vite large-chunk warning disappeared. Total JavaScript size increased slightly from 907.44 kB to 910.85 kB; page-load speed was not measured. The build still reported third-party annotation warnings. We checked navigation, email/password login, and the populated map in the local production preview. These results apply to the tested frontend revision, not a new test of the merged main branch or deployed app.

## 5. Non-Execution-Based Testing

We used pull requests and team walkthroughs to review changes. We also compared the requirements with the routes, controllers, frontend components, database schema, migrations, and package setup. This helped us check that the pieces of the app agree with each other.

| What we reviewed | What we found |
| --- | --- |
| Requirements and routes | The code includes the account, report, confirmation, admin, nearby-search, and event routes used by the app. The report covers all FR-01 through FR-12 and NFR-01 through NFR-09 requirements. |
| Frontend and backend data | The frontend asks for `GET /api/potholes?limit=100`, and the backend returns a `data` array. The PostGIS test also retrieved a saved report and image through these endpoints. |
| Authorization and validation | Detection writes require sign-in. Image attachment checks ownership or admin access. Admin review routes require an admin. Inputs are checked before database writes. |
| Location behavior | The backend uses a 10-meter report match. Driving warnings request nearby reports within 200 meters, then use current distance and heading to choose a warning. |
| Database setup | A new Compose database loads `schema.sql`. Existing databases use the numbered migrations for later schema changes. |
| Training and inference | The app calls a hosted Roboflow model. The offline training scripts prepare weights separately, so the configured hosted model determines what the app uses. The 200-epoch weights in `training/runs/pothole_e200/` are uploaded to Roboflow, and the backend's `ROBOFLOW_PROJECT_ID` and `ROBOFLOW_MODEL_VERSION` point to that version. `training/upload_model.py` does the upload after asking for confirmation. |
| NFR-02 Privacy | We reviewed the capture code for its permission explanation, camera-track cleanup, and submitted-image handling. |
| NFR-07 Accessibility | We reviewed keyboard controls, dialog focus handling, status messages, and image fallback text in the frontend. |
| NFR-09 Visual consistency | We reviewed shared components, light/dark theme styles, marker presentation, and responsive layout rules. |
| Privacy policy and data practices | We compared the Privacy Policy with the code: what is stored for accounts, reports, notifications, and consent, what is public, which services receive data, the one sign-in cookie, and what deletion removes. |
| Deployment | We built the backend Docker image, started it against PostGIS, and checked `/api/health` and the photo route. We checked that `frontend/vercel.ts` builds the `/api` proxy from `BACKEND_URL` and refuses to build without it. The hosted deployment itself has not been run yet. |
