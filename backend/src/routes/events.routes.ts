import { Router } from "express";
import { subscribeToPotholeUpdates } from "../services/pothole-events.service.ts";

export const eventsRouter = Router();

// Vercel's proxy closes requests after 120 seconds, so the deployed frontend opens this stream on the backend directly.
// The stream is public and carries no cookies, so allowing the one frontend origin is enough.
eventsRouter.get("/", (req, res) => {
  const frontendOrigin = process.env.FRONTEND_ORIGIN;
  if (frontendOrigin && req.get("origin") === frontendOrigin) {
    res.set({ "Access-Control-Allow-Origin": frontendOrigin, Vary: "Origin" });
  }
  res.set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  subscribeToPotholeUpdates(res);
});
