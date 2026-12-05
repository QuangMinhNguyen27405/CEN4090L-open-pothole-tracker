import type { ErrorRequestHandler } from "express";
import { z } from "zod";

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues });
    return;
  }
  const status = (err as { status?: number; statusCode?: number }).status ?? (err as { statusCode?: number }).statusCode;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ message: (err as Error).message || "Bad request" });
    return;
  }
  if (res.headersSent) {
    next(err);
    return;
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};
