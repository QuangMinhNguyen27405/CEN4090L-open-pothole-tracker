import { expect, test, type Page, type Locator } from "@playwright/test";

const blockedRequests = new WeakMap<Page, string[]>();

const pothole = {
  _id: 42, latitude: 30.44, longitude: -84.28, confidenceScore: 0.9,
  detectedAt: "2026-11-09T12:00:00.000Z", verified: false, detectionCount: 2,
  images: ["/missing-test-photo.jpg"],
};

async function event(page: Page, name: string, detail?: unknown) {
  await page.evaluate(({ name, detail }) => window.dispatchEvent(new CustomEvent(name, { detail })), { name, detail });
}

test("public community totals load on opening and failed reads can be retried", async ({ page }) => {
  await page.route("**/api/auth/me", route => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/potholes/42/confirmations", route => route.fulfill({ status: 503, json: {} }));
  await page.goto("/map");
  await page.getByRole("button", { name: "View pothole 42" }).click();
  await expect(page.getByText("Community reports are unavailable.")).toBeVisible();
  await page.route("**/api/potholes/42/confirmations", route => route.fulfill({ json: { still_there: 4, not_there: 2, my_response: null } }));
  await page.getByRole("button", { name: "Retry community reports" }).click();
  await expect(page.getByLabel("Community reports").getByText("6 total")).toBeVisible();
  await expect(page.getByRole("button", { name: "Still There", exact: true })).toHaveCount(0);
});

async function chooseTrip(page: Page) {
  await page.getByRole("button", { name: "Directions", exact: true }).click();
  await expect(page.getByRole("button", { name: "Start Driving" })).toBeDisabled();
  await page.getByRole("option", { name: "Use current location" }).click();
  await page.getByLabel("To", { exact: true }).fill("Downtown");
  await page.getByRole("option", { name: "Downtown address" }).click();
}

test("directions select a route, follow driving mode, warn, and stop cleanly", async ({ page }) => {
  await page.clock.install();
  let nearbyRequests = 0;
  await page.route('**/api/potholes/nearby?*', route => {
    nearbyRequests++;
    const params = new URL(route.request().url()).searchParams;
    expect(params.get('radiusMeters')).toBe('200');
    expect(params.get('limit')).toBe('100');
    return route.fulfill({ json: [pothole] });
  });
  await page.goto("/map");
  await chooseTrip(page);
  await page.getByRole("button", { name: /Alternate Road/ }).click();
  await expect(page.getByRole("button", { name: /Alternate Road/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('html')).toHaveAttribute('data-selected-route', '1');
  await expect(page.locator('html')).toHaveAttribute('data-route-renderers', '2');
  await page.getByRole("button", { name: "Start Driving" }).click();
  await expect(page.getByRole("button", { name: "Stop driving" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-map-tilt", "65");
  await expect(page.getByRole("alert")).toContainText("POTHOLE AHEAD!");
  await page.getByRole("button", { name: "Stop driving" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-map-tilt", "0");
  const stoppedAt = nearbyRequests;
  expect(stoppedAt).toBeGreaterThan(0);
  // Advance beyond multiple polling intervals without a wall-clock sleep.
  await page.clock.runFor(6500);
  expect(nearbyRequests).toBe(stoppedAt);
});

test("failed directions can retry and editing an address clears stale routes", async ({ page }) => {
  await page.goto("/map");
  await page.evaluate(() => { document.documentElement.dataset.routeFailure = "true"; });
  await chooseTrip(page);
  await expect(page.getByText(/Could not load directions/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Start Driving" })).toBeDisabled();
  await page.evaluate(() => { document.documentElement.dataset.routeFailure = "false"; });
  await page.getByRole("button", { name: "Retry directions" }).click();
  await expect(page.getByRole("button", { name: /Main Street/ })).toBeVisible();
  await page.getByLabel("To", { exact: true }).fill("Another destination");
  await expect(page.getByRole("button", { name: "Start Driving" })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Main Street/ })).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-route-renderers', '0');
});

test.beforeEach(async ({ page, context }) => {
  const blocked: string[] = [];
  blockedRequests.set(page, blocked);
  // Fail closed: no request can reach the real backend or third-party services.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:4174' || url.pathname.startsWith('/api/')) {
      blocked.push(route.request().method() + ' ' + url.origin + url.pathname);
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "google", { value: { maps: { TravelMode: { DRIVING: "DRIVING" }, Circle: class { setMap() {} setOptions() {} } } } });
    const position = { coords: { latitude: 30.44, longitude: -84.28, accuracy: 5 }, timestamp: Date.now() };
    let watchSuccess: ((p: unknown) => void) | null = null;
    window.addEventListener("test:position", (event) => {
      const accuracy = (event as CustomEvent<number>).detail;
      position.coords.accuracy = accuracy;
      watchSuccess?.({ coords: { ...position.coords }, timestamp: Date.now() });
    });
    Object.defineProperty(navigator, "geolocation", { value: {
      watchPosition: (success: (p: unknown) => void) => { watchSuccess = success; setTimeout(() => success(position)); return 1; },
      clearWatch: () => { watchSuccess = null; },
      getCurrentPosition: (success: (p: unknown) => void) => setTimeout(() => success(position)),
    } });
    Object.defineProperty(navigator, "mediaDevices", { value: {
      getUserMedia: async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 320; canvas.height = 240;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "gray"; context.fillRect(0, 0, 320, 240);
        const stream = canvas.captureStream(10);
        const timer = setInterval(() => context.fillRect(0, 0, 320, 240), 100);
        stream.getVideoTracks()[0].addEventListener("ended", () => clearInterval(timer));
        return stream;
      },
    } });
    class TestEvents {
      onmessage: ((event: { data: string }) => void) | null = null;
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      message = (event: Event) => this.onmessage?.({ data: (event as CustomEvent).detail });
      open = () => this.onopen?.();
      error = () => this.onerror?.();
      constructor() {
        window.addEventListener("test:message", this.message);
        window.addEventListener("test:open", this.open);
        window.addEventListener("test:error", this.error);
        queueMicrotask(this.open);
      }
      close() {
        window.removeEventListener("test:message", this.message);
        window.removeEventListener("test:open", this.open);
        window.removeEventListener("test:error", this.error);
      }
    }
    Object.defineProperty(window, "EventSource", { value: TestEvents });
  });
  await page.route("**/api/auth/me", route => route.fulfill({ json: { user: { id: "1", username: "Tester", email: "test@example.test", role: "user" } } }));
  await page.route("**/api/potholes?*", route => route.fulfill({ json: { data: [pothole] } }));
  await page.route("**/api/potholes/42/confirmations", route => route.fulfill({ json: { still_there: 0, not_there: 0, my_response: null } }));
  await page.route("**/api/potholes/nearby?*", route => route.fulfill({ json: [pothole] }));
  await page.route("**/api/notifications", route => route.fulfill({ json: { data: { items: [], unreadCount: 0 } } }));
});

test.afterEach(async ({ page }, testInfo) => {
  expect(blockedRequests.get(page) || [], 'Unexpected unmocked requests').toEqual([]);
  if (testInfo.status !== testInfo.expectedStatus) {
    await testInfo.attach('focus-state', { contentType: 'application/json', body: JSON.stringify(await page.evaluate(() => ({
      active: document.activeElement?.outerHTML,
      buttons: Array.from(document.querySelectorAll('button')).filter(b => b.getClientRects().length).map(b => ({
        text: b.textContent, tabIndex: b.tabIndex, disabled: b.disabled,
        dialog: b.closest('[role="dialog"]')?.getAttribute('aria-labelledby'),
      })),
    })), null, 2) });
  }
});

test("validates data, handles a failed list, and retries without treating errors as empty", async ({ page }) => {
  await page.route("**/api/potholes?*", route => route.fulfill({ json: { data: [{ invalid: true }] } }));
  await page.goto("/map");
  await expect(page.getByRole("alert")).toContainText("Pothole information is unavailable");
  await expect(page.getByText("No potholes have been reported.", { exact: true })).toHaveCount(0);
  await page.unroute("**/api/potholes?*");
  await page.route("**/api/potholes?*", route => route.fulfill({ json: { data: [] } }));
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("No potholes have been reported.", { exact: true })).toBeAttached();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("announces updates only after refresh succeeds and recovers after disconnection", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("button", { name: "View pothole 42" })).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let requested = false;
  await page.route("**/api/potholes?*", async route => { requested = true; await held; await route.fulfill({ json: { data: [pothole] } }); });
  await event(page, "test:message", '{"type":"potholes.updated"}');
  await expect.poll(() => requested).toBe(true);
  await expect(page.getByText("Pothole information updated. Map refreshed.")).toHaveCount(0);
  release();
  await expect(page.getByText("Pothole information updated. Map refreshed.")).toBeVisible();
  await event(page, "test:error");
  await expect(page.getByRole("button", { name: "Refresh map" })).toBeVisible();
  await page.route("**/api/potholes?*", route => route.fulfill({ json: { data: [] } }));
  await event(page, "test:open");
  await expect(page.getByRole("button", { name: "Refresh map" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "View pothole 42" })).toHaveCount(0);
});

test("marker and nested photo dialogs support keyboard focus, fallback images, and viewport bounds", async ({ page }) => {
  await page.goto("/map");
  const marker = page.getByRole("button", { name: "View pothole 42" });
  await expect(marker).toBeVisible();
  await event(page, "test:message", '{"type":"potholes.updated"}');
  await expect(page.getByText("Pothole information updated. Map refreshed.")).toBeVisible();
  await tabTo(page, marker);
  await expect(marker).toBeFocused();
  await expect(marker).toHaveCSS('outline-style', 'solid');
  await expect(marker).toHaveCSS('outline-width', '2px');
  await page.keyboard.press("Enter");
  const details = page.getByRole("dialog", { name: "Pothole 42 details" });
  await expect(details).toBeVisible();
  const box = await details.boundingBox(); const viewport = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  expect(await details.evaluate(dialog => {
    const box = dialog.getBoundingClientRect();
    return dialog.contains(document.elementFromPoint(box.x + box.width / 2, Math.max(box.y + 24, Math.min(100, box.bottom - 24))));
  })).toBe(true);
  await page.screenshot({ path: test.info().outputPath("pothole-details.png"), animations: "disabled" });
  const photo = details.getByRole("button", { name: "Pothole image 1" });
  await photo.click();
  await expect(page.getByRole("dialog", { name: "Pothole photos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close photo viewer" })).toBeFocused();
  await expect(page.getByRole("dialog", { name: "Pothole photos" }).getByAltText("Pothole image 1")).toHaveAttribute("src", "/image-unavailable.svg");
  await page.keyboard.press("Escape");
  await expect(details).toBeVisible(); await expect(photo).toBeFocused();
  await page.keyboard.press("Escape"); await expect(details).toHaveCount(0); await expect(marker).toBeFocused();
});

// Reach controls through real keyboard navigation, never locator.focus() or mouse clicks.
async function tabTo(page: Page, target: Locator, dialog?: Locator) {
  for (let step = 0; step < 30; step++) {
    if (await target.evaluate(el => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
    if (dialog) await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  }
  await expect(target).toBeFocused();
}

const cameraOverlay = (page: Page) => page.getByRole("region", { name: "Camera mode" });
// The overlay has its own stop button with the same name, so the map toggle is the one that reports a pressed state.
const cameraToggle = (page: Page) => page.locator('button[aria-pressed][aria-label$="camera mode"]');

async function startCamera(page: Page) {
  await page.getByRole("button", { name: "Turn on camera mode" }).click();
  const notice = page.getByRole("dialog", { name: "Before you turn on camera mode" });
  if (await notice.isVisible().catch(() => false)) await notice.getByRole("button", { name: "I understand, turn on" }).click();
  await expect.poll(() => cameraOverlay(page).locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
}

test("camera mode turns on from the keyboard, shows the safety notice once, and turns off", async ({ page }) => {
  await page.route("**/api/detections/report?*", route => route.fulfill({ json: { detected: false } }));
  await page.goto("/map");
  const toggle = cameraToggle(page);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await tabTo(page, toggle);
  await page.keyboard.press("Enter");
  const notice = page.getByRole("dialog", { name: "Before you turn on camera mode" });
  await expect(notice).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(notice).toHaveCount(0);
  await expect(cameraOverlay(page)).toHaveCount(0);

  await toggle.click();
  await notice.getByRole("button", { name: "I understand, turn on" }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => cameraOverlay(page).locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
  await expect(cameraOverlay(page).getByRole("status")).toHaveText("Scanning. No pothole in view.");

  await cameraOverlay(page).getByRole("button", { name: "Turn off camera mode" }).click();
  await expect(cameraOverlay(page)).toHaveCount(0);
  await toggle.click();
  await expect(notice).toHaveCount(0);
  await expect(cameraOverlay(page)).toBeVisible();
});

test("live frames carry the map location and detected potholes are counted and refresh the map", async ({ page }) => {
  const reports: URLSearchParams[] = [];
  await page.route("**/api/detections/report?*", route => {
    reports.push(new URL(route.request().url()).searchParams);
    return route.fulfill({ json: { detected: true, confidence: 0.87, pothole: { ...pothole, _id: 43 } } });
  });
  await page.goto("/map");
  await expect(page.getByRole("button", { name: "View pothole 42" })).toBeVisible();
  let listReads = 0;
  await page.route("**/api/potholes?*", route => { listReads++; return route.fulfill({ json: { data: [pothole] } }); });
  await startCamera(page);
  await expect(cameraOverlay(page).getByText("1 pothole found")).toBeVisible();
  await expect(cameraOverlay(page).getByText(/Last: 87% confidence at 30\.44000, -84\.28000/)).toBeVisible();
  expect(reports[0].get("lat")).toBe("30.44");
  expect(reports[0].get("lng")).toBe("-84.28");
  expect(reports[0].get("gpsAccuracy")).toBe("5");
  await expect.poll(() => listReads).toBeGreaterThan(0);
  // A repeat at the same spot is suppressed instead of reported again.
  await expect(cameraOverlay(page).getByRole("status")).toHaveText("Pothole just saved here. Keep moving.");
  expect(reports).toHaveLength(1);
});

test("camera and location denial show recoverable messages", async ({ page }) => {
  await page.goto("/map");
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Denied", "NotAllowedError"); };
  });
  await page.getByRole("button", { name: "Turn on camera mode" }).click();
  await page.getByRole("button", { name: "I understand, turn on" }).click();
  await expect(cameraOverlay(page).getByRole("alert")).toContainText("Camera permission was denied");
  await cameraOverlay(page).getByRole("button", { name: "Turn off camera mode" }).click();

  await page.addInitScript(() => {
    navigator.geolocation.watchPosition = (_success, error) => { setTimeout(() => error?.({ code: 1, message: "Denied" } as GeolocationPositionError)); return 1; };
    navigator.geolocation.getCurrentPosition = (_success, error) => setTimeout(() => error?.({ code: 1, message: "Denied" } as GeolocationPositionError));
  });
  await page.reload();
  await startCamera(page);
  await expect(cameraOverlay(page).getByRole("status")).toContainText("Waiting for GPS");
});

test("camera mode waits for a 10-meter GPS fix before sending frames", async ({ page }) => {
  let reports = 0;
  await page.route("**/api/detections/report?*", route => {
    reports++;
    expect(new URL(route.request().url()).searchParams.get("gpsAccuracy")).toBe("10");
    return route.fulfill({ json: { detected: false } });
  });
  await page.goto("/map");
  await event(page, "test:position", 25);
  await startCamera(page);
  await expect(cameraOverlay(page).getByRole("status")).toContainText("accurate GPS fix (10 meters or better)");
  expect(reports).toBe(0);
  await event(page, "test:position", 10);
  await expect.poll(() => reports).toBeGreaterThan(0);
  await expect(cameraOverlay(page).getByRole("status")).toHaveText("Scanning. No pothole in view.");
});

test("camera mode explains unavailable camera access", async ({ page }) => {
  await page.goto("/map");
  await page.evaluate(() => { Object.assign(navigator.mediaDevices, { getUserMedia: undefined }); });
  await page.getByRole("button", { name: "Turn on camera mode" }).click();
  await page.getByRole("button", { name: "I understand, turn on" }).click();
  await expect(cameraOverlay(page).getByRole("alert")).toContainText("Camera access is not available in this browser or device");
});

test("turning camera mode off ignores a detection response that arrives later", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let submitted = false;
  await page.route("**/api/detections/report?*", async route => {
    submitted = true; await held;
    await route.fulfill({ json: { detected: true, confidence: 0.9 } }).catch(() => {});
  });
  await page.goto("/map");
  await startCamera(page);
  await expect.poll(() => submitted).toBe(true);
  await cameraOverlay(page).getByRole("button", { name: "Turn off camera mode" }).click();
  release();
  await page.route("**/api/detections/report?*", route => route.fulfill({ json: { detected: false } }));
  await startCamera(page);
  await expect(cameraOverlay(page).getByText("0 potholes found")).toBeVisible();
  await expect(cameraOverlay(page).getByRole("status")).not.toHaveText("Pothole found and pinned on the map.");
});

test("temporary detector errors keep scanning, an outage stops with a message, and panels fit the viewport", async ({ page }) => {
  let status = 500;
  await page.route("**/api/detections/report?*", route => route.fulfill({ status, json: { message: "Detector error" } }));
  await page.goto("/map");
  await startCamera(page);
  await expect(cameraOverlay(page).getByRole("status")).toHaveText("Could not check the last frame. Still trying.");
  await event(page, "test:error");
  const overlay = await cameraOverlay(page).boundingBox();
  const refresh = await page.getByRole("button", { name: "Refresh map" }).boundingBox();
  const separate = overlay!.y + overlay!.height <= refresh!.y || refresh!.y + refresh!.height <= overlay!.y;
  expect(separate, "camera panel and refresh notice overlap").toBe(true);
  for (const box of [overlay!, refresh!]) {
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  status = 503;
  await expect(cameraOverlay(page).getByRole("alert")).toHaveText("Pothole detection is not set up on the server.");
});

test("confirmation submits the chosen value and displays the returned totals", async ({ page }) => {
  await page.route("**/api/potholes/42/confirmations", async route => {
    if (route.request().method() === "GET") { await route.fulfill({ json: { still_there: 0, not_there: 0, my_response: null } }); return; }
    expect(route.request().postDataJSON()).toEqual({ stillThere: false });
    await route.fulfill({ json: { still_there: 2, not_there: 1 } });
  });
  await page.goto("/map"); await page.getByRole("button", { name: "View pothole 42" }).click();
  await page.getByRole("button", { name: "Not There", exact: true }).click();
  const summary = page.getByLabel("Community reports");
  await expect(summary.getByText("3 total", { exact: true })).toBeVisible();
  await expect(summary.getByText("2", { exact: true })).toBeVisible();
  await expect(summary.getByText("1", { exact: true })).toBeVisible();
});

test("failed live refresh never announces success; manual retry recovers", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("button", { name: "View pothole 42" })).toBeVisible();
  await page.route("**/api/potholes?*", route => route.fulfill({ status: 503, json: { error: "Unavailable" } }));
  await event(page, "test:message", '{"type":"potholes.updated"}');
  await expect(page.getByRole("alert")).toContainText("Pothole information is unavailable");
  await expect(page.getByText("Pothole information updated. Map refreshed.")).toHaveCount(0);
  await page.route("**/api/potholes?*", route => route.fulfill({ json: { data: [pothole] } }));
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("Pothole information updated. Map refreshed.")).toBeVisible();
});

test("anonymous visitors see a sign-in link instead of confirmation controls", async ({ page }) => {
  await page.route("**/api/auth/me", route => route.fulfill({ status: 401, json: { message: "Not authenticated" } }));
  await page.goto("/map"); await page.getByRole("button", { name: "View pothole 42" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("button", { name: "Still There", exact: true })).toHaveCount(0);
});

test("compass permission failures do not break map browsing", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "DeviceOrientationEvent", { value: class {
      static requestPermission() { return Promise.reject(new Error("Unavailable")); }
    } });
  });
  await page.goto("/map");
  await page.getByRole("button", { name: "Enable compass" }).click();
  await expect(page.getByText("Compass access is unavailable. You can still browse the map.")).toBeVisible();
  await expect(page.getByRole("button", { name: "View pothole 42" })).toBeVisible();
});

test("public resources use external links and fit the viewport", async ({ page }) => {
  await page.goto("/");
  const resources = page.locator('main a[target="_blank"]');
  await expect(resources).toHaveCount(6);
  expect(await resources.evaluateAll(links => links.map(link => link.getAttribute('href')).sort())).toEqual([
    'https://www.fdot.gov/legal/claims/claimshomepage.shtm',
    'https://pdl.fdot.gov/api/form/downloadAttachment/10980094',
    'https://www.statefarm.com/claims/auto', 'https://www.geico.com/claims/',
    'https://www.progressive.com/claims/', 'https://www.allstate.com/claims',
  ].sort());
  for (const link of await resources.all()) {
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAttribute("href", /^https:\/\//);
  }
  await expect(page.locator('a[href="https://www.geico.com/claims/"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("public-resources.png"), fullPage: true });
  if (page.viewportSize()!.width < 640) {
    const menu = page.getByRole('button', { name: 'Open main menu', exact: true });
    await expect(menu).toBeVisible();
    await tabTo(page, menu);
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('link', { name: 'Map', exact: true })).toBeVisible();
  }
});
