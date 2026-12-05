import express from "express";
import { router } from "./routes/index.ts";
import { errorHandler } from "./middleware/error.middleware.ts";
import { securityHeaders } from "./middleware/security-headers.middleware.ts";
import { UPLOAD_DIR } from "./storage.ts";

export const app = express();

app.disable("x-powered-by");
// Behind a reverse proxy, rate limits must key on the client address, not the proxy's.
if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY);
app.use(securityHeaders);
app.use(express.json({ limit: "100kb" }));
app.use(
  "/api/uploads",
  express.static(UPLOAD_DIR, {
    setHeaders: (res) => res.set("X-Content-Type-Options", "nosniff"),
  }),
);
app.use("/api", router);
app.use(errorHandler);
