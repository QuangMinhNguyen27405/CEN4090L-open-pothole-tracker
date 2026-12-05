# Software Requirements and Design Report

**Project:** Open Pothole Tracker

**Version:** Final
**Authors:** Linh Nguyen, Thien Le, Vinh Do, Hoang Vu, Quang Minh Nguyen

## 1. Overview and scope

Open Pothole Tracker is a mobile-friendly web app for finding and reporting potholes. A signed-in user can turn on camera mode, which checks about one camera frame per second for potholes and pins each one it finds on a shared map with its GPS location. People can see new reports, confirm whether a pothole is still there, and plan a route with nearby pothole warnings. Users get in-app notifications about their reports and can download or delete their data. Administrators review reports and manage who is an administrator, and visitors can find links to pothole claim resources, the privacy policy, and the terms of use.

**Actors:** A visitor is not signed in. A registered user is signed in, and an administrator can also do everything a registered user can do. The detection service checks submitted images. In this report, a "report" is a saved pothole record, while a "detection" is the result of checking an image.

## 2. Functional requirements

| ID | Priority | Functional requirement | Lead module / member | Supporting module(s) |
| --- | --- | --- | --- | --- |
| FR-01 | High | Visitors shall be able to create an account with a username, unique email, and a password of at least 8 characters after confirming they are at least 13 and accept the Terms of Use and Privacy Policy. Registered users shall be able to sign in with email and password or configured Google sign-in, sign out, and edit their own username. Email/password users shall be able to change their email or password by entering the current password; a password change shall sign out their other sessions. Google users manage their password with Google. | Authentication and accounts - Hoang Vu | Backend API - Linh Nguyen |
| FR-02 | High | Anyone shall be able to see the latest 100 non-rejected pothole reports on a public map. Selecting a marker shall show the report's location, detection details, photos, and community feedback when available. | Frontend and map - Thien Le | Geospatial - Vinh Do; backend API - Linh Nguyen |
| FR-04 | High | Signed-in users shall be able to turn camera mode on and off from the map. While it is on, the app shall show the live camera in a corner of the screen and send about one frame per second, with the current device location, accuracy, and capture time, for pothole detection only when the reported GPS accuracy is 10 meters or better. Each saved pothole shall be counted on screen with its confidence and location. A safety notice shall appear the first time camera mode is turned on. | Camera, GPS, and geospatial - Vinh Do | Frontend - Thien Le |
| FR-05 | High | The system shall check submitted JPEG or PNG images for potholes. It shall return a result, say when no pothole meets the threshold, or return a clear error. A prediction meets the threshold when its confidence is at least 0.6. | AI detection - Quang Minh Nguyen | Camera/GPS - Vinh Do; backend API - Linh Nguyen |
| FR-06 | High | For each detection that meets the threshold, the system shall create a pothole report or update the nearest report within 10 meters. It shall save the detection's location, confidence, capture time, and image. Non-rejected reports shall be available on the public map. | Backend, database, and APIs - Linh Nguyen | AI detection - Quang Minh Nguyen; geospatial - Vinh Do |
| FR-09 | High | Signed-in users shall be able to say whether a non-rejected pothole is still there. They shall be able to change their answer without adding another vote. Anyone shall be able to see the totals for both answers. | Crowdsourcing - Linh Nguyen | Frontend - Thien Le |
| FR-10 | High | Administrators shall be able to filter reports by pending, verified, or rejected status. They shall be able to inspect each report's photos, detections, and confirmation totals, then verify or reject it. | Administration - Hoang Vu | Backend/API - Linh Nguyen; frontend - Thien Le |
| FR-11 | High | The system shall restrict account, confirmation, and administrative actions according to user identity and role. | Authentication and authorization - Hoang Vu | Backend API - Linh Nguyen |
| FR-07 | Medium | The system shall return non-rejected pothole reports near a supplied location within a requested radius and merge a qualifying detection with the nearest report within 10 meters, if one exists. | Geospatial - Vinh Do | Backend/database - Linh Nguyen |
| FR-08 | Medium | An open map shall receive a report-update event after a successful detection write or administrative review, refresh its report list, and offer manual refresh when live updates are unavailable. | Real-time backend - Linh Nguyen | Frontend and map - Thien Le |
| FR-03 | Low | Visitors shall be able to find insurance and transportation-agency resources for pothole claims. | Public frontend - Thien Le | - |
| FR-12 | Medium | Anyone shall be able to search for a starting point and destination, or tap a place on the map and get directions to it from the current location, choose a driving route, and start or stop map following. When device location is available, the app shall show it as a location dot with an accuracy circle and heading, and warn about nearby potholes. |
| FR-13 | Medium | Signed-in users shall receive in-app notifications when an administrator reviews their report, when someone confirms their report, and when their role changes. They shall be able to mark notifications read and turn the report notifications on or off. | Notifications - Hoang Vu | - |
| FR-14 | High | Administrators shall be able to search users and make a user an administrator or remove administrator access after confirming. The system shall keep at least one administrator, record each role change with who made it and when, and notify the affected user. | Administration - Hoang Vu | - |
| FR-15 | High | Anyone shall be able to read the Privacy Policy and Terms of Use. Signed-in users shall be able to download their data and delete their account; deletion shall remove their account data and keep their pothole reports on the map without a link to them. | Privacy and accounts - Hoang Vu | - | Frontend and map - Thien Le | GPS/geospatial - Vinh Do; backend API - Linh Nguyen; Google Maps |

A new detection is matched with the nearest report within 10 meters. UC-4 explains how administrators review reports.

## 3. Non-functional requirements

| ID | Property | Criterion and verification |
| --- | --- | --- |
| NFR-01 | Security | Use HTTPS for production traffic and HttpOnly, Secure session cookies. Require sign-in for detections and confirmation changes. Require the account owner or an administrator for account changes and image attachments, and an administrator for review and role actions. Limit repeated sign-in, sign-up, account, and role-change requests. Send security headers and hide internal error details. Anyone may read the public map and confirmation totals. Check access with signed-out and cross-user requests. |
| NFR-02 | Privacy | Explain why the app needs camera and location access before asking for it. Use location for detections, routes, or centering the map. Keep only frames that contain a pothole, never other frames or the camera stream. Publish a privacy policy that matches what the app stores and shares. Check what happens when permission is granted or denied and what data is saved. |
| NFR-03 | Data integrity | Reject latitude outside −90 to 90, longitude outside −180 to 180, and confidence outside 0 to 1. Keep only one confirmation per user and report; a new response from that user shall replace the old one. Check API validation and the unique database constraint. |
| NFR-04 | Performance | At least 95% of public recent-report list requests shall complete within 2 seconds for a defined test data set and operating environment. Measure `GET /api/potholes?limit=100` at the API boundary. |
| NFR-05 | Update latency | An accepted report shall appear on an open map within 10 seconds under a working network connection. Measure end-to-end. |
| NFR-06 | Reliability | If the detection service fails, the API must stay running, must not create a confirmed pothole, and must show an error the user can recover from. Check by simulating a service failure. |
| NFR-07 | Accessibility | People shall be able to use the main account, map, and reporting tasks with a keyboard. Important images and status messages shall be available to assistive technology. Check with a keyboard and screen reader. |
| NFR-08 | Compatibility | Support the OS and browser versions in section 6 when they provide camera and location access. Explain what is unavailable when a device lacks either feature. Check the listed browser and device combinations. |
| NFR-09 | Visual consistency | Preserve the agreed page layout, typography, colors, marker animations, popup/image presentation, and responsive behavior throughout the application. Compare rendered screens using the same viewport, theme, map configuration, location, and data. |

## 4. Use cases

The diagram groups use cases into public access, accounts, and reporting. It was drawn before UC-11 and UC-12 were added, so those two appear only in the text. Some actors appear more than once to keep the lines easy to follow. Anyone can use public features, and administrators can use registered-user features. A person with an account is a visitor while signed out. Dashed `include` arrows show the steps used when submitting a detection. Each use case is described below.

![Open Pothole Tracker use case diagram](use-case-diagram.svg)

**UC-1 Detect potholes with camera mode**

- **Actors and requirements:** Registered user; browser camera/location services; detection service. FR-04, FR-05, FR-06, FR-07, FR-08; NFR-02, NFR-03, NFR-06.
- **Trigger and preconditions:** A signed-in user selects the camera button on the map. The browser must allow camera and location access in a secure context. A signed-out visitor sees a sign-in link instead.
- **Main flow:** (1) The first time, show a safety notice (set up before driving, point at the road, photos with potholes are public) and continue only after the user accepts. (2) Start the rear camera through UC-8 and show the live video in a corner of the map. (3) Once per second, take a frame up to 640 pixels wide with the map's current location, accuracy, and time. (4) Execute UC-9. (5) If a pothole qualifies, match it within 10 meters or create a report, save the frame, and publish an update. (6) Show the count of potholes found, the latest confidence and location, and refresh the map.
- **Alternatives and errors:** Without a location fix, frames are not sent and the overlay says it is waiting for GPS. When the latest fix has invalid coordinates or accuracy worse than 10 meters, frames are not sent and the overlay asks for a more accurate fix. A frame taken within 10 meters and 30 seconds of the last saved pothole is skipped. A temporary detection error keeps scanning and says so. An expired session or a missing detection service stops camera mode with a message. A denied camera permission shows how to fix it. Turning camera mode off stops the camera and ignores any response still in flight.
- **Postconditions:** Each qualifying frame stores a report, detection, and photo. Frames without a qualifying prediction are not stored.

**UC-2 View public pothole map**

- **Actors and requirements:** Visitor or registered user. FR-02, FR-06; NFR-07, NFR-08, NFR-09.
- **Trigger and preconditions:** Open `/map`. No account is required. Google Maps configuration and public API access are needed for the complete map.
- **Main flow:** (1) Obtain location or use the fallback center. (2) Request `GET /api/potholes?limit=100`. (3) Validate the response and normalize IDs. (4) Render the latest reports as markers. (5) Select a marker to view coordinates, date, confidence, count, verification state, and photos. (6) Read public aggregate feedback through `GET /api/potholes/:id/confirmations`; display nonzero totals when available. (7) Open and navigate photos, then close the viewer or details.
- **Alternatives and errors:** If the map is not configured, the page explains that it is unavailable. If location access is denied, the map uses its fallback center. An empty map has a different message from a failed or invalid response. On an error, the user can retry and previously loaded markers stay visible. Missing photos show a placeholder. Keyboard users can see which marker has focus, open markers, move through dialog controls, close with Escape, and return to the control they used.
- **Postconditions:** Public information is displayed without a write. The list contains the latest 100 reports globally, rather than a viewport-bounds search.

**UC-3 Confirm existing report**

- **Actors and requirements:** Registered user. FR-09, FR-11; NFR-01, NFR-03.
- **Trigger and preconditions:** Open an existing report and select Still There or Not There. An active authenticated session is required to submit a confirmation; reading aggregate totals is public.
- **Main flow:** (1) Choose Still There or Not There. (2) Disable the buttons while saving. (3) Send the report ID and `stillThere` value. (4) Save the response, replacing an earlier response from the same user if needed. (5) Show the new totals for both answers.
- **Alternatives and errors:** Visitors receive a sign-in link. Expired sessions, missing reports, validation failures, and network failures do not display a success result and allow recovery. A repeat submission updates the existing response instead of adding a second vote.
- **Postconditions:** Each user has at most one response per report. The summary returns `still_there`, `not_there`, and `my_response`; the last value is null for visitors or users who have not answered. Reports with no responses show zero totals. Missing or rejected reports return 404. When details are opened again, the popup reloads the totals and the user's answer. A failed read offers Retry instead of showing zero. The app cancels an earlier read before saving a response so old totals cannot replace new ones. Confirmation changes do not send SSE updates.

**UC-4 Review and verify or reject report**

- **Actors and requirements:** Administrator. FR-10, FR-11; NFR-01, NFR-03.
- **Trigger and preconditions:** An authenticated administrator opens the review dashboard. Required database migrations are applied.
- **Main flow:** (1) Filter the queue by pending, verified, or rejected. (2) Inspect location, photos, detections, and community feedback. (3) Verify or reject the report. (4) Enforce administrator access and save status, reviewer, and review time. (5) Publish a pothole update and refresh the queue/map.
- **Alternatives and errors:** Unauthenticated and non-admin callers are denied. Invalid decisions and missing reports return errors. Rejected reports are hidden from public list, detail, nearby, and along-route reads. A new nearby detection reopens a rejected report as pending and clears its prior review.
- **Postconditions:** The latest decision is stored; a full decision history is not retained.

**UC-5 Find claim resources**

- **Actors and requirements:** Visitor or registered user. FR-03; NFR-07, NFR-08.
- **Trigger and preconditions:** Open `/`; no login is required.
- **Main flow:** (1) View the agency/insurer resource cards. (2) Select a resource. (3) Open the provider's website or form in a new tab. (4) Consult that provider's instructions.
- **Alternatives and errors:** An unavailable external website or provider login is handled by that website; the application's resource page remains available. The user may return and select another resource.
- **Postconditions:** No claim is submitted or reimbursement guaranteed by this application. External resource content and eligibility are controlled by the respective providers.

**UC-6a Sign up**

- **Actors and requirements:** Visitor. FR-01; NFR-01, NFR-03.
- **Trigger and preconditions:** Open `/signup` without an existing session and provide registration details.
- **Main flow:** (1) Enter username, email, and a password of at least 8 characters. (2) Confirm being at least 13 and accept the Terms of Use and Privacy Policy. (3) Submit. (4) Validate fields, consent, and email uniqueness. (5) Hash the password, create the account, and record the accepted terms version. (6) Present the registration result and continue to account access.
- **Alternatives and errors:** Invalid fields, an existing email, and a service failure show an error; the user corrects inputs or retries. Do not report account creation until the API confirms it.
- **Postconditions:** A valid registration creates an account. Google sign-in states that continuing accepts the same terms and records the version on first sign-in.

**UC-6b Log in**

- **Actors and requirements:** Signed-out visitor, including a returning account holder; Firebase for Google sign-in. FR-01, FR-11; NFR-01.
- **Trigger and preconditions:** Open `/login`; an email/password account or configured Google sign-in is available.
- **Main flow:** (1) Submit credentials or complete the Google popup. (2) Verify credentials/token and account status. (3) Issue the session cookie. (4) Load the user's identity and expose authenticated actions.
- **Alternatives and errors:** Invalid credentials, inactive accounts, cancelled popups, missing provider configuration, or network errors leave the user signed out and show an appropriate failure.
- **Postconditions:** A successful login establishes a session; failure does not grant access.

**UC-6c Log out**

- **Actors and requirements:** Signed-in user. FR-01; NFR-01.
- **Trigger and preconditions:** Select logout with an active session.
- **Main flow:** (1) Request logout. (2) Clear the session cookie on the server response. (3) Clear frontend user state. (4) Return to public access.
- **Alternatives and errors:** If the request fails, avoid claiming the server session has been cleared; allow recovery. An already-expired session must not trigger recursive logout requests.
- **Postconditions:** After success, protected actions require authentication again.

**UC-6d Manage own profile**

- **Actors and requirements:** Registered user. FR-01, FR-11; NFR-01, NFR-03.
- **Trigger and preconditions:** Open `/profile` with an active session.
- **Main flow:** (1) Load the user's profile. (2) Edit the username or email, change a local password, set notification preferences, download personal data, or delete the account. (3) Validate ownership, values, and the current password when changing an email or password. (4) Save and show the result.
- **Alternatives and errors:** Duplicate email, invalid fields, incorrect current password, expired session, or failed requests show errors. Google accounts cannot change a local password or their email here; the app links to Google's account settings. Deleting an account needs the password, or the account email for Google accounts. The last administrator cannot delete their account.
- **Postconditions:** Successful edits affect only the signed-in user's account data. A password change signs out the user's other sessions. Deletion removes the account, confirmations, and notifications and keeps the user's reports on the map without a link to them. Stored detection counts are displayed.

**UC-7 Receive detection updates**

- **Actors and requirements:** Visitor or registered user viewing the map. FR-08; NFR-05, NFR-06, NFR-07.
- **Trigger and preconditions:** The map subscribes to `/api/events`; the backend publishes `potholes.updated` after a detection write.
- **Main flow:** (1) Receive and validate the event type. (2) Fetch the latest pothole list. (3) Replace displayed records after validation. (4) Announce that the map refreshed only after the fetch succeeds.
- **Alternatives and errors:** Ignore malformed or unrelated events. When the stream fails, show an unavailable notice and manual Refresh map control; EventSource retries automatically. On reconnection, refetch because missed events are not replayed. A failed list refresh shows Retry and does not announce success.
- **Postconditions:** The map reflects the successfully fetched snapshot. SSE delivery is in-process and has no cross-server distribution or replay.

**UC-8 Grant camera and location access**

- **Actors and requirements:** User and browser permission services. Included by UC-1. FR-04; NFR-02, NFR-08.
- **Trigger and preconditions:** Turn on camera mode while signed in; the browser supports camera and location in its current security context.
- **Main flow:** (1) After the safety notice, request the rear camera and start the live video. (2) Reuse the map's location updates, which the map requested when it opened. (3) Attach coordinates, accuracy, and capture time to each frame.
- **Alternatives and errors:** Unsupported camera APIs, an insecure connection, denied permissions, a camera in use by another app, or a missing camera show a recoverable explanation. Without location or with reported accuracy worse than 10 meters, camera mode waits for a usable GPS fix and sends nothing. Turning camera mode off stops the camera tracks. Map browsing still works without these permissions.
- **Postconditions:** A frame is sent only when the image and a location with reported accuracy of 10 meters or better are available.

**UC-9 Analyze camera input**

- **Actors and requirements:** Detection service, called by the application's backend for UC-1. FR-05; NFR-03, NFR-06.
- **Trigger and preconditions:** Receive a nonempty supported JPEG/PNG, bounded coordinates, timestamp, and optional accuracy; Roboflow configuration is available.
- **Main flow:** (1) Validate input. (2) Preprocess the image and call Roboflow. (3) Validate predictions. (4) Select the highest-confidence pothole prediction meeting the current 0.6 threshold. (5) Return the outcome to UC-1 for persistence or a no-detection result.
- **Alternatives and errors:** Missing configuration returns 503; inference failure returns 502; invalid inputs are rejected. A valid result without a qualifying prediction returns `detected: false` and does not create a report.
- **Postconditions:** Analysis provides an accepted candidate, no candidate, or a distinguishable error.

**UC-10 Plan a route and use driving mode**

- **Actors and requirements:** Visitor or registered user; Google Places API (New) and Routes API; browser location/heading services. FR-02, FR-07, FR-12; NFR-02, NFR-06, NFR-07, NFR-08, NFR-09.
- **Trigger and preconditions:** Select Directions on the map. Address search and routing require enabled Google services and a working connection. Live map following and nearby warnings require an actual device location; the fallback map center is not treated as a device position.
- **Main flow:** (1) Open the From/To drawer, or tap a place on the map and choose Directions to route there from the current location. (2) Select a starting address or current location and a destination. (3) Request driving-route alternatives and display route summaries, distances, and durations. (4) Select a route. (5) Start Driving once a route is available. (6) Follow location updates at zoom 17 with a tilted map. (7) Query the nearby-pothole API within 200 meters, using travel or compass heading when available to filter warnings ahead. (8) Display a warning for the closest qualifying report. (9) Stop driving to end warning polling and restore the map's normal tilt.
- **Alternatives and errors:** Failed address or route requests show an explanation; directions can be retried. Editing an address clears the previous routes and stops driving. A failed nearby lookup shows an unavailable notice and retries automatically. Missing location pauses following/warnings and explains the limitation. A user can dismiss a warning. No detection-provider request is needed for this workflow.
- **Postconditions:** Route selection is held in browser state and does not create a pothole record. Nearby queries use a radius of 200 meters and a limit of 100; the next query is scheduled three seconds after completion of the previous one. A warning is visible for up to six seconds, with a nine-second interval between repeated warnings for the same report.

**UC-11 Manage administrator roles**

- **Actors and requirements:** Administrator. FR-14, FR-11, FR-13; NFR-01.
- **Trigger and preconditions:** An administrator opens the Users tab on the admin page. The first administrator is created on the server with `npm run make-admin -- <email>`.
- **Main flow:** (1) Search users by name or email. (2) Select Make admin or Remove admin. (3) Read what the change allows and confirm. (4) The server locks the administrator rows, changes the role, records who changed it and when, and notifies the user. (5) Show the result and the updated role change history.
- **Alternatives and errors:** Removing the last active administrator, changing a deactivated account, or an unknown user is refused with an explanation. Removing your own access warns first and returns you to the dashboard. More than 20 role changes in 15 minutes by one administrator are refused.
- **Postconditions:** The new role applies on the user's next request. The history keeps the change after either account is deleted, without the deleted account's email.

**UC-12 View notifications**

- **Actors and requirements:** Registered user. FR-13; NFR-07.
- **Trigger and preconditions:** A signed-in user opens the bell in the navigation bar. The app checks for new notifications every minute.
- **Main flow:** (1) Show the unread count on the bell. (2) Open the list of recent notifications. (3) Mark one or all as read.
- **Alternatives and errors:** A failed load shows an error and keeps the earlier list. Users who turned off a report notification type do not receive new ones of that type. Role change notifications are always sent.
- **Postconditions:** Read notifications stay in the list without the unread mark.

## 5. Design and interaction diagrams

The backend uses TypeScript models and services. The class diagram shows the main records and how they relate. The methods name the actions the system performs. `deactivate`, `create`, and `summarize` are model methods, and `review` maps to `PotholeReviewModel.recordDecision`. `updateProfile`, `findNearby`, and `record` stand for the profile update, nearby search, and detection save operations.

```mermaid
classDiagram
  class User {
    +int id
    +string email
    +string username
    +Role role
    +bool isActive
    +updateProfile()
    +deactivate()
  }
  class Pothole {
    +int id
    +Point location
    +float confidence
    +int detectionCount
    +bool verified
    +ReviewStatus reviewStatus
    +int? reviewedBy
    +Date? reviewedAt
    +string[] imageUrls
    +create()
    +findNearby()
    +review()
  }
  class Detection {
    +int id
    +Point location
    +float confidence
    +string modelVersion
    +float? gpsAccuracy
    +string? imagePath
    +Date capturedAt
    +record()
  }
  class Confirmation {
    +int userId
    +int potholeId
    +bool stillThere
    +Date createdAt
    +findViewerSummary()
    +summarize()
  }
  User "0..1" --> "0..*" Pothole : reports
  User "0..1" --> "0..*" Pothole : reviews
  User "0..1" --> "0..*" Detection : submits
  Pothole "1" --> "0..*" Detection : has
  class Notification {
    +int id
    +string type
    +string message
    +int? potholeId
    +Date? readAt
    +notifyReporter()
    +markRead()
  }
  class RoleChange {
    +int id
    +int? userId
    +int? changedBy
    +Role oldRole
    +Role newRole
    +Date createdAt
    +changeRole()
  }
  User "1" --> "0..*" Confirmation : submits
  Pothole "1" --> "0..*" Confirmation : receives
  User "1" --> "0..*" Notification : receives
  User "0..1" --> "0..*" RoleChange : subject or actor
```

The next diagram shows how the frontend, backend, database, and outside services work together.

```mermaid
flowchart LR
  User[Visitor or registered user] --> Browser[Web browser and React frontend]
  Admin[Administrator] --> Browser
  Browser --> Maps[Google Maps]
  Browser --> API[Backend API]
  API --> Auth[Authentication and account services]
  API --> Detection[Pothole detection integration]
  API --> Reports[Pothole reports and confirmations]
  Detection --> Model[Roboflow detection service]
  Training[Model training pipeline] -->|weights uploaded separately| Model
  Auth --> Firebase[Firebase Authentication]
  Reports --> DB[(PostgreSQL and PostGIS)]
  Detection --> DB
```

### Sequence diagram - detect and report

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant API
  participant Detector
  participant DB
  User->>Browser: Turn on camera mode and grant permissions
  loop About once per second while camera mode is on
    Browser->>API: Frame with location, accuracy, and time
    API->>API: Authenticate user and validate submission
    API->>Detector: Analyze frame
    Detector-->>API: Result and confidence
    opt Pothole meets the threshold
      API->>DB: Match or create report and save the frame
      DB-->>API: Stored report
    end
    API-->>Browser: Detected or not, with confidence
    Browser-->>User: Update count, status, and map
  end
```

**Camera and GPS (FR-04):** Camera mode shows a safety notice the first time and then starts the rear camera in a small panel on the map. Every second it draws the current video frame at up to 640 pixels wide, encodes it as JPEG, and sends it to `POST /api/detections/report` with the map's latest location, GPS accuracy, and capture time. It waits for a reported GPS accuracy of 10 meters or better before sending a frame; this matches the backend's 10-meter duplicate-match radius. The panel shows a LIVE badge, how many potholes were found, the latest confidence and coordinates, and the current status. Frames within 10 meters and 30 seconds of the last saved pothole are skipped, because the backend would only merge them into the same report. An expired session or a missing detection service stops camera mode; other errors keep it scanning.

Camera mode reuses the map's location watcher, because a second watcher on some devices stays silent until the device moves. If the user moves or GPS is inaccurate, the saved location may differ from the photo's location. The 10-meter rule uses the browser's estimate and cannot guarantee that the stored point is within 10 meters of the pothole. The app saves the reported GPS accuracy with each detection.

### Sequence diagram - view map

```mermaid
sequenceDiagram
  actor Visitor
  participant Browser
  participant API
  participant DB
  Visitor->>Browser: Open public map
  Browser->>API: GET /api/potholes?limit=100
  API->>DB: Read latest reports ordered by last detection
  DB-->>API: Public reports
  API-->>Browser: Locations and details
  Browser-->>Visitor: Render markers and detail view
```

**Sequence diagram - live map updates and recovery**

```mermaid
sequenceDiagram
  participant Writer as Detection controller
  participant Events as SSE stream
  participant Browser as Open map
  participant API as Pothole API
  Writer->>Events: Publish potholes.updated after save
  Events-->>Browser: Update event
  Browser->>API: GET /api/potholes?limit=100
  alt Valid response
    API-->>Browser: data array
    Browser->>Browser: Replace markers and announce refresh
  else Request or validation failure
    API-->>Browser: Error or invalid payload
    Browser->>Browser: Retain prior markers and offer Retry
  end
  opt Stream disconnected
    Browser->>Browser: Show unavailable notice and manual refresh
    Browser->>Events: Automatic reconnection
    Events-->>Browser: Connected
    Browser->>API: Refetch snapshot to recover missed updates
  end
```

**Sequence diagram - route and nearby warnings**

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant Maps as Google Maps services
  participant GPS as Device location
  participant API as Nearby pothole API
  User->>Browser: Choose origin and destination
  Browser->>Maps: Search/geocode addresses and request routes
  Maps-->>Browser: Route alternatives or error
  User->>Browser: Select route and start driving
  GPS-->>Browser: Location and available travel heading
  loop While driving, with location available
    Browser->>API: GET nearby (radiusMeters=200, limit=100)
    API-->>Browser: Nearby reports or error
    Browser->>Browser: Filter by distance/heading, then warn or show unavailable status
  end
  User->>Browser: Stop driving
  Browser->>Browser: Cancel polling, dismiss warning, restore map tilt
```

### Sequence diagram - confirm report

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant API
  participant DB
  User->>Browser: Open report details
  Browser->>API: GET /api/potholes/:id/confirmations (public)
  API->>DB: Aggregate confirmations for an existing report
  DB-->>API: Counts or missing report
  API-->>Browser: Totals or 404
  Browser-->>User: Display feedback or retry state
  User->>Browser: Confirm report status
  Browser->>API: Submit confirmation with session
  API->>DB: Upsert one response per user and report
  DB-->>API: Saved response and aggregate counts
  API-->>Browser: Updated summary or error
  Browser-->>User: Show result
```

### Sequence diagram: review report

```mermaid
sequenceDiagram
  actor Admin as Administrator
  participant Browser
  participant API
  participant DB
  participant Map as Open maps
  Admin->>Browser: Open review queue
  Browser->>API: Request reports by status with session
  API->>API: Check authentication and admin role
  API->>DB: Read reports and confirmation counts
  DB-->>API: Review queue
  API-->>Browser: Reports
  Admin->>Browser: Verify or reject a report
  Browser->>API: Submit decision
  API->>DB: Save status, reviewer, and time
  DB-->>API: Updated report
  API-->>Map: Pothole update event
  API-->>Browser: Updated report
```

### Frontend component overview

| Component | Responsibility |
| --- | --- |
| `App.tsx`, `appLayout.tsx`, `navbar.tsx` | Define routes and the shared navigation/provider layout. Load page components when needed and provide an accessible name for the mobile menu. |
| `vite.config.ts` | Configure the frontend build and separate React and Firebase code into their own chunks. |
| `context/theme.tsx` and shared UI/styles | Apply light/dark themes and consistent desktop/mobile presentation. |
| `homePage.tsx`, `utils/greeting.ts` | Greet signed-in users by first name with quick links to the map, profile, and admin page, show sign-in options to visitors, and list claim resources. |
| `legal/privacyPage.tsx`, `legal/termsPage.tsx`, `siteFooter.tsx` | Show the Privacy Policy and Terms of Use and link to them from every page except the map. |
| `profilePage.tsx`, `changePasswordDialog.tsx`, `notificationPreferencesDialog.tsx`, `privacyDialog.tsx` | Edit the profile, change a password, set notification preferences, download data, and delete the account. |
| `notificationBell.tsx`, `services/notificationService.ts` | Show the unread count and the notification list, and mark notifications read. |
| `mapPage.tsx`, `authHook.ts`, `compassMarker.tsx` | Request browser location/orientation, render Google Maps and the location dot with its accuracy circle and heading, and manage pothole requests and status. The last location and pothole list are kept in memory so the map opens at once on return. |
| `cameraMode.tsx`, `cameraSafetyDialog.tsx`, `utils/liveDetection.ts` | Run camera mode: show the safety notice, stream the camera, send one frame per second, and skip repeats. |
| `droppedPin.tsx` | Mark a tapped place and offer directions to it. |
| `services/potholeService.ts` | Fetch and validate recent/nearby reports and viewer-aware confirmation summaries; submit authenticated detections and votes. |
| `potholeMarker.tsx`, `imageViewer.tsx` | Display keyboard-operable markers with visible focus, report details, community confirmation counts, the user's earlier answer, image thumbnails, and full-screen photo viewing. |
| `adminPage.tsx`, `userManagement.tsx`, `services/adminService.ts` | Provide the Reports tab (review queue, evidence, verify/reject) and the Users tab (search, role changes, and role change history). |
| `mapNavigation.tsx`, `locationDrawer.tsx`, `direction.tsx`, `utils/addressSearch.ts` | Search addresses with the Places API (New), request routes with the Routes API, draw route alternatives, manage driving mode and nearby warning queries, and handle service failures. |
| `potholeToast.tsx`, `geoUtils.ts` | Display nearby warnings and calculate distance/bearing for warning candidates. |
| `use-dialog-focus.ts` | Manage focus trapping, Escape dismissal, and focus restoration for report and photo dialogs. |

### Model training pipeline

The Python scripts in `training/` prepare data and train the model offline. The app itself does not run them. For image checks, the backend calls a hosted Roboflow model. Trained weights must be uploaded separately, and the backend must point to that model version.

| Component | Responsibility |
| --- | --- |
| `download_dataset.py` | Download a Roboflow Universe dataset in YOLO format into `training/datasets/`. |
| `prepare_dataset.py` | Merge the downloaded datasets into `datasets/combined`, remove duplicate images (keeping the test, then validation, then training copy), and convert polygon labels to boxes. |
| `train.py` | Fine-tune a pretrained YOLO11n model on 640-pixel images in batches of 16 (50 epochs by default, stopping early after 15 epochs without improvement) and save the best weights. |
| `upload_model.py` | Package the best weights of the training run set in `UPLOAD_RUN` (`runs/pothole_e200` for the current model) as a YOLO11n model and, after the user confirms, upload them to a Roboflow dataset version. It stops with an error if Roboflow refuses the upload or the version already has a model. |
| `utils.py` and `training/.env` | Share configuration and label parsing; hold local settings for the scripts. |
| `training/runs/` | Keep each training run's settings, per-epoch metrics, plots, and weights. `runs/pothole_e200/weights/best.pt` is the 200-epoch model, which the backend uses through Roboflow. |

The scripts for evaluating the model the way the backend uses it and running it on pictures (pull requests #71 and #72) are on the `feat/training-deploy` branch and are not merged into main.

## 6. Operating environment

- **Hardware platform:** The backend runs on a general-purpose computer or server. Users need a desktop or mobile device, and photo detection needs a camera and location access. The project does not set minimum CPU, memory, or storage sizes.
- **Operating systems:** The client baseline is Windows 11, macOS 15 or later, Android 14 or later, and iOS 17 or later, using Chrome, Edge, or Firefox 120 or later, or Safari 17 or later where available. The backend and database run on Windows 11 with Docker Desktop or Ubuntu 24.04 LTS with Docker Engine and Compose.
- **Backend software:** The API uses Node.js 24 or later with Express 5 and TypeScript. It reads `PORT`, `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV`, `TRUST_PROXY`, and the Roboflow and Firebase settings from environment variables. In production it also reads `FRONTEND_ORIGIN` and the Cloudflare R2 settings that hold pothole photos.
- **Database software:** Docker Compose runs PostgreSQL 17 with PostGIS 3.5. On a fresh database, it loads the schema from `backend/db/schema.sql`.
- **Client software:** The app runs in a desktop or mobile browser from the list above. Photo detection needs camera and location APIs in a secure context. The frontend uses React 19, TypeScript, Vite 7, and Tailwind CSS 4. Google Maps needs `VITE_GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_ID`. In development, a blank `VITE_API_URL` sends `/api` requests to `http://localhost:8000` through the Vite proxy. Other environments need the same routing or an API URL.
- **Model training software:** The scripts in `training/` use Python 3.12 with Ultralytics YOLO and PyTorch; dataset downloads also use the Roboflow package. Dependencies are listed in `training/requirements.txt`. The scripts read local settings from `training/.env`. A CUDA GPU is recommended for full training; CPU training works but is slow. The 200-epoch run took about 3 hours on a CUDA GPU.
- **Other components:** Google login needs Firebase Authentication, Firebase Admin, and valid project credentials. The backend needs a connection to PostgreSQL.
- **Hosting:** `docs/DEPLOYMENT.md` describes a free deployment: the frontend on Vercel, which forwards `/api` to the backend, the backend on a Koyeb free instance built from `backend/Dockerfile`, the database on Neon with PostGIS, and photos in Cloudflare R2.

## 7. Assumptions and dependencies

- Camera and geolocation permissions, GPS accuracy, network connectivity, and browser support affect detection quality and availability.
- Google Maps is the frontend map provider. The backend image-analysis adapter uses Roboflow and requires `ROBOFLOW_API_KEY`, `ROBOFLOW_PROJECT_ID`, and `ROBOFLOW_MODEL_VERSION`.
- Firebase is required only for the Google login path; email/password login uses the local database.
- The database architecture uses PostgreSQL/PostGIS. The database must load the SQL schema before the application can use it; the mounted initialization script will not automatically migrate an existing database volume. Apply the team's reversible scripts in `backend/db/migrations/` in numeric order to existing databases.
- The initial duplicate-detection radius is 10 meters. This assumes detections within that distance may refer to the same pothole; GPS accuracy and road layout may affect whether this threshold is appropriate.

- Detection writes require sign-in. Confirmation reads remain public and optionally identify the viewer; confirmation writes require a session. Owner/admin checks protect image attachment.
- Confirmation summaries include the viewer's own response when signed in. Confirmation writes do not broadcast updated totals to other open detail views.
- Address search and directions use the Google Places API (New) and Routes API, because Google no longer enables the older services for new projects. They depend on Google service availability and project configuration. Route guidance and warnings depend on GPS accuracy and available reports; the application cannot guarantee that every road hazard is recorded or warned about.
- Inference depends on valid Roboflow configuration. Credentials must remain outside version control.
- The detection model is trained on two public Roboflow Universe pothole datasets, `pothole-jujbl` (CC BY 4.0) and `new-pothole-detection` (Public Domain), merged into one `Pothole` class. The 200-epoch model reached 0.845 mAP50 on the validation images of these datasets (see the IT report). Accuracy on the application's own phone captures may differ from accuracy on these datasets.
- The backend uses the hosted Roboflow model, so a trained model takes effect only after its weights are uploaded and `ROBOFLOW_PROJECT_ID` and `ROBOFLOW_MODEL_VERSION` point to that version. `training/upload_model.py` uploads the weights; changing the backend settings is a separate step. The 200-epoch model is uploaded, and the backend points to it.
- The backend resizes submitted images to fit within 640×480 without enlargement, encodes them as JPEG at quality 75, and applies a 0.6 reporting threshold. Model upload is a separate dependency of the hosted detection service.
