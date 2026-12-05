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
| Google Maps JavaScript API and `@vis.gl/react-google-maps` | Show the map and markers, search addresses, and display driving routes. |
| Browser camera, geolocation, orientation, and Canvas APIs | Capture a road photo, attach its location, and use device heading during driving. |
| Firebase Authentication and Firebase Admin SDK | Support Google sign-in. Email/password accounts use the local database. |
| JWT, bcrypt, and HttpOnly cookies | Manage sessions and protect local passwords. |
| Sharp and Roboflow inference API | Prepare submitted images and check them for potholes. |
| Server-Sent Events (SSE) | Tell open maps when report data changes. |
| Python 3.12, Ultralytics YOLO11, PyTorch, Roboflow SDK, and python-dotenv | Prepare datasets, train and evaluate models, and upload weights outside the running app. |

For local development, Vite forwards `/api` requests to the backend on port 8000. The app needs configured Google Maps, Firebase, and Roboflow services for their related features. The backend accepts pothole predictions with confidence at least 0.6 and matches a new detection to the nearest report within 10 meters. The public map requests the latest 100 non-rejected reports; driving warnings use a separate nearby search.

## 3. Execution-Based Functional Testing

We tested the API with Node's test runner, built and checked the frontend with TypeScript/Vite, and ran a separate test against a real PostGIS database. The backend suite passed **81 tests**; the frontend suite passed **6 tests**. Backend type checking and the frontend build passed. ESLint finished with no errors. The table names source review where a feature was checked without running its full user flow. In the frontend revision `f1650a0`, all 6 frontend tests and 32 Playwright browser tests passed. The browser tests used Edge with desktop and mobile emulation and substituted Maps, API, camera, and location responses. The production build also passed using Node 24.21.0 and npm 11.19.0.

The PostGIS test passed. It created a temporary database, loaded the project schema, started the API, checked the responses and saved rows, and removed the database afterward. Earlier team testing also used the local API, a PostGIS container, and headless Chrome to check account, admin, and confirmation flows.

| RD requirement | How we checked it and what happened |
| --- | --- |
| FR-01 Accounts | Backend tests covered signup, login, logout, invalid input, duplicate email, password changes, sessions, and profile updates. Browser checks showed the expected error messages for invalid login and signup. |
| FR-02 Public map | The PostGIS test saved a report and checked that the public list and detail endpoints returned its location and photo. A local production preview in Chrome displayed two synthetic reports from PostGIS on Google Maps. Marker selection, closing details, and refreshing the map page worked. |
| FR-03 Claim resources | We opened all six links on the public page and checked their destinations, including the FDOT claim page and form, State Farm, GEICO, Progressive, and Allstate. |
| FR-04 Camera and GPS | We reviewed the capture flow for the Start camera action, JPEG preview, location request, discard option, permission messages, and camera cleanup. The frontend build and type check passed. |
| FR-05 Detection | Backend tests used controlled detector results to check qualifying predictions, no-detection responses, invalid coordinates, and image-save failures. |
| FR-06 Save reports | The PostGIS test created a detection, uploaded an image, and retrieved the saved report and photo through the API. |
| FR-07 Nearby search and merging | Backend tests checked query validation. The PostGIS test confirmed that a detection inside 10 meters merged with a report, one outside 10 meters created another report, and nearby and route searches returned the expected records. |
| FR-08 Live updates | An automated SSE test connected a client and received a report-update event. A team API check received an event after an admin decision. In two headless Chrome runs, an open Google map displayed a new report marker after the API saved it. |
| FR-09 Confirmations | The PostGIS test submitted a response, changed it, and confirmed that one response per user was stored and the totals were correct. A browser check used the marker interface with a stubbed map library. |
| FR-10 Admin review | Backend tests checked admin access, queue filters, report details, decisions, and update events. Team API/browser checks covered verify and reject actions and saved reviewer details. |
| FR-11 Access control | Backend tests checked missing, invalid, expired, and wrongly signed tokens, inactive accounts, user ownership, and admin-only actions. Team API checks also confirmed denied requests. |
| FR-12 Directions and warnings | Browser tests with substituted Google services covered route selection and driving controls. Backend tests checked the nearby API used by warnings. Live address search failed because the configured Google project did not enable the legacy API used by the app. Live routing and driving still need to be checked after the configuration issue is resolved. |

We also ran the offline Python scripts. The dataset preparation run produced **7,848 training images, 2,635 validation images, 1,327 test images, and 29,209 boxes**. A one-epoch CPU training run saved model weights. Checks of invalid settings, simulated evaluation results, sample predictions, and upload settings completed as recorded. These runs checked the scripts; they did not measure the accuracy of a fully trained pothole model.

## 4. Execution-Based Non-Functional Testing

We used API tests, a real PostGIS test, and browser checks to examine qualities that affect the whole app. For performance, we ran two local checks on Windows 11 with Node 24.18.0 and temporary PostGIS 17/3.5 databases. Each check loaded 1,000 reports and timed 100 sequential requests to the running API on the same computer, without concurrent load. We also timed the map update twice with an open Google map in headless Chrome, the Vite frontend, the local API, and a temporary PostGIS database.

| RD requirement | How we tested it and what happened |
| --- | --- |
| NFR-01 Security | We sent requests without a session, with invalid tokens, as another user, and as a non-admin. The protected API routes rejected requests that lacked permission. |
| NFR-03 Data integrity | API tests rejected invalid coordinates. The PostGIS test checked 10-meter matching and confirmed that changing an answer kept one confirmation row for that user and report. |
| NFR-04 Performance | All 200 `GET /api/potholes?limit=100` requests finished within two seconds. The 95th percentiles were 34 ms and 29 ms; the slowest requests were 134 ms and 80 ms. The list test met the RD's two-second target in the stated local setup. |
| NFR-05 Update latency | A signed-in test request saved a report while the Google map was open in headless Chrome. The new marker became visible after 781 ms and 1,065 ms in two runs. Both met the RD's ten-second target in the local setup. Separate API/SSE checks took 130 ms and 139 ms. |
| NFR-06 Reliability | A backend test simulated an image-write failure and confirmed that a broken photo URL was not saved. Other tests checked the no-detection result. |
| NFR-07 Accessibility | We checked keyboard navigation, marker activation, dialog dismissal and focus return in Chrome, and checked navigation and dialog labels with Windows Narrator. We fixed the missing visible keyboard focus on markers and checked it in the production preview. The mobile menu also has an accessible name. These checks cover selected tasks, not all accessibility requirements. |
| NFR-08 Compatibility | Team browser checks exercised account and admin flows in headless Chrome. We also checked the desktop layout and Chrome iPhone 12 Pro emulation, including navigation, map controls, details, the directions drawer, and the capture dialog. Live address search and physical mobile devices were not verified in these checks. |
| NFR-09 Visual consistency | We checked the desktop and emulated mobile layouts and kept the existing page styling. A full matched-screen comparison was not performed. |

We also timed 100 sequential local requests to `GET /api/potholes` with two visible synthetic reports, using Windows, Node 24.21.0, and PostGIS 17/3.5. All returned HTTP 200 within two seconds. The average was 13.35 ms, the 95th percentile was 18.46 ms, and the slowest request took 107.14 ms. This is a small local check without concurrent load, separate from the 1,000-report tests above.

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
| Training and inference | The app calls a hosted Roboflow model. The offline training scripts prepare weights separately, so the configured hosted model determines what the app uses. |
| NFR-02 Privacy | We reviewed the capture code for its permission explanation, camera-track cleanup, and submitted-image handling. |
| NFR-07 Accessibility | We reviewed keyboard controls, dialog focus handling, status messages, and image fallback text in the frontend. |
| NFR-09 Visual consistency | We reviewed shared components, light/dark theme styles, marker presentation, and responsive layout rules. |
