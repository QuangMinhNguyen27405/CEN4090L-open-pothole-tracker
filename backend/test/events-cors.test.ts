import assert from "node:assert/strict";
import { once } from "node:events";
import { after, test } from "node:test";
import express from "express";

process.env.FRONTEND_ORIGIN = "https://openpotholemap.vercel.app";
const { eventsRouter } = await import("../src/routes/events.routes.ts");

const app = express();
app.use("/api/events", eventsRouter);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
if (!address || typeof address === "string") throw new Error("Expected a TCP address");
const url = `http://127.0.0.1:${address.port}/api/events`;
after(() => server.close());

const openStream = async (origin?: string) => {
  const controller = new AbortController();
  const response = await fetch(url, { headers: origin ? { origin } : {}, signal: controller.signal });
  controller.abort();
  return response;
};

test("the configured frontend may open the live update stream from another origin", async () => {
  const response = await openStream("https://openpotholemap.vercel.app");
  assert.equal(response.headers.get("access-control-allow-origin"), "https://openpotholemap.vercel.app");
  assert.equal(response.headers.get("vary"), "Origin");
});

test("other origins get no CORS grant", async () => {
  const response = await openStream("https://evil.example");
  assert.equal(response.headers.get("access-control-allow-origin"), null);
});
