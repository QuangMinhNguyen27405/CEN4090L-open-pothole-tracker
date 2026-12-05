import type { Request, RequestHandler } from "express";

type Window = { count: number; resetAt: number };
const stores = new Set<Map<string, Window>>();

export function resetRateLimits() {
  for (const store of stores) store.clear();
}

// In-memory fixed windows suit the single-process monolith; a shared store is needed only once the API scales out.
export function rateLimit({ windowMs, max, key }: {
  windowMs: number; max: number; key: (req: Request) => string;
}): RequestHandler<any, any, any, any> {
  const store = new Map<string, Window>();
  stores.add(store);
  return (req, res, next) => {
    const now = Date.now();
    if (store.size > 10_000) for (const [k, w] of store) if (w.resetAt <= now) store.delete(k);
    const id = key(req);
    let window = store.get(id);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + windowMs };
      store.set(id, window);
    }
    window.count += 1;
    if (window.count > max) {
      res.set("Retry-After", String(Math.ceil((window.resetAt - now) / 1000)));
      res.status(429).json({ message: "Too many attempts. Please wait and try again." });
      return;
    }
    next();
  };
}

const MINUTE = 60_000;
const clientIp = (req: Request) => req.ip ?? "unknown";

export const loginLimit = rateLimit({ windowMs: 15 * MINUTE, max: 10, key: (req) => `${clientIp(req)}|${String(req.body?.email ?? "")}` });
export const signupLimit = rateLimit({ windowMs: 60 * MINUTE, max: 10, key: clientIp });
export const googleLoginLimit = rateLimit({ windowMs: 15 * MINUTE, max: 20, key: clientIp });
// Role changes are rare; a burst suggests a stolen admin session, so it is capped per admin.
export const roleChangeLimit = rateLimit({ windowMs: 15 * MINUTE, max: 20, key: (req) => `role:${req.user?.id ?? clientIp(req)}` });
export const sensitiveAccountLimit = rateLimit({ windowMs: 15 * MINUTE, max: 5, key: (req) => `user:${req.user?.id ?? clientIp(req)}` });
