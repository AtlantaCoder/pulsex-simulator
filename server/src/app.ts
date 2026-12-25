import Fastify, { LogController, type FastifyRequest } from "fastify";
import helmet from "@fastify/helmet";
import limit from "@fastify/rate-limit";
import files from "@fastify/static";
import websocket from "@fastify/websocket";
import { WebSocket } from "ws";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";
import { realNewsService, type RealNewsService } from "./real-news.js";
import { activeWorld } from "./world.js";
import {
  identity,
  loginOrRegister,
  logout,
  readSessionDigest,
} from "./auth.js";
import { changeProgress, readProgress } from "./progress.js";
import { Problem, readCredentials, readMutation } from "./validation.js";

export interface AppOptions {
  db?: PrismaClient;
  origins?: string[];
  secureCookie?: boolean;
  seed?: string;
  distDir?: string;
  log?: boolean;
  now?: () => number;
  realNews?:RealNewsService;
}
function defaults() {
  const primary = process.env.APP_ORIGIN || "http://localhost:4000";
  const origin = new URL(primary);
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    origin.origin !== primary ||
    origin.username ||
    origin.password
  )
    throw Error("APP_ORIGIN must be an exact HTTP(S) origin with no path");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(
    origin.hostname,
  );
  if (origin.protocol !== "https:" && !loopback)
    throw Error("Non-loopback deployments require an HTTPS APP_ORIGIN");
  const dev = process.env.NODE_ENV !== "production";
  const origins = [
    primary,
    ...(dev
      ? [
          "http://localhost:5173",
          "http://127.0.0.1:5173",
          "http://localhost:4173",
          "http://127.0.0.1:4173",
          "http://127.0.0.1:4000",
        ]
      : []),
  ];
  return { origins, secureCookie: origin.protocol === "https:" };
}
export async function makeApp(opts: AppOptions = {}) {
  const def = defaults(),
    secure = opts.secureCookie ?? def.secureCookie;
  const allowed = new Set(opts.origins ?? def.origins);
  const db = opts.db ?? new PrismaClient({ log: [] });
  const worldRow = await db.world.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      seed: opts.seed ?? process.env.MARKET_SEED ?? "pulsex-orbital-01",
    },
    update: {},
  });
  const world = activeWorld(worldRow.seed, worldRow.startedAt, opts.now);
  const publicNews=opts.realNews??realNewsService();
  const app = Fastify({
    logger: opts.log
      ? {
          redact: [
            "req.headers.cookie",
            "req.headers.authorization",
            'res.headers["set-cookie"]',
          ],
        }
      : false,
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 8192,
    requestTimeout: 15000,
    connectionTimeout: 15000,
    keepAliveTimeout: 5000,
    trustProxy: false,
    ajv: { customOptions: { removeAdditional: false } },
  });
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        baseUri: ["'none'"],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: secure ? [] : null,
      },
    },
    strictTransportSecurity: secure ? { maxAge: 31536000 } : false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: "no-referrer" },
  });
  // Classify by the handler Fastify matched, never by client-provided path text.
  // Entry documents, JS, split route chunks, icons and font subsets shouldn't
  // consume the API's request budget when several tabs share the same IP.
  const staticRequest = (req: FastifyRequest) =>
    req.routeOptions.url === "/*" && (req.method === "GET" || req.method === "HEAD");
  // Fastify normalizes some encoded request targets before routing. Apply
  // origin/content-type/cache policy to the matched API route too, not only
  // the raw URL (which is kept for conservative handling of unknown endpoints).
  const guardedPath = (path: string | undefined) =>
    path !== undefined && (path.startsWith("/api/") || path.startsWith("/ws") ||
      path.startsWith("/healthz"));
  const protectedBoundary = (req: FastifyRequest) =>
    guardedPath(req.routeOptions.url) || guardedPath(req.url);
  await app.register(limit, {
    global: true,
    keyGenerator: (req) => (staticRequest(req) ? "static:" : "api:") + req.ip,
    max: (req) => staticRequest(req) ? 6000 : 240,
    timeWindow: "1 minute",
    cache: 5000,
  });
  app.addHook("onSend", (req, reply, payload, done) => {
    // Successful content-hashed Vite files alone can be cached permanently;
    // HTML and all API responses retain their separate, conservative policies.
    if (protectedBoundary(req)) {
      // Include responses rejected by earlier onRequest hooks, e.g. API 429s.
      reply.header("Cache-Control", "no-store");
    } else if (reply.statusCode === 200 && staticRequest(req) &&
        /^\/assets\/[A-Za-z0-9._-]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2)(?:\?|$)/.test(req.url)) {
      reply.header("Cache-Control", "public, max-age=31536000, immutable");
    }
    done(null, payload);
  });
  await app.register(websocket, {
    options: { maxPayload: 1024, perMessageDeflate: false },
  });
  const closedWorld = async () => {
    if (!opts.db) await db.$disconnect();
  };
  app.addHook("onClose", closedWorld);
  app.addHook("onRequest", (req, reply, done) => {
    if (protectedBoundary(req)) {
      reply.header("Cache-Control", "no-store");
      const origin = req.headers.origin;
      if (origin !== undefined && !allowed.has(origin))
        return done(new Problem(403, "Origin not allowed"));
      if (req.headers["sec-fetch-site"] === "cross-site")
        return done(new Problem(403, "Cross-site request denied"));
      if (
        req.method === "POST" &&
        !/^application\/json\s*(;|$)/i.test(req.headers["content-type"] ?? "")
      )
        return done(new Problem(415, "Use application/json"));
    }
    done();
  });
  app.setErrorHandler((err, req, reply) => {
    const raw = err as Error & { statusCode?: number };
    const known = raw instanceof Problem;
    const dbFailure = raw instanceof Prisma.PrismaClientKnownRequestError;
    const code = known
      ? raw.statusCode
      : raw.statusCode && raw.statusCode >= 400 && raw.statusCode <= 499
        ? raw.statusCode
        : dbFailure
          ? 503
          : 500;
    if (code >= 500) req.log.warn({ status: code }, "Request failed");
    const message = known
      ? raw.message
      : code === 429
        ? "Too many requests"
        : code === 413
          ? "Request body too large"
          : code === 415
            ? "Unsupported media type"
            : code === 400
              ? "Invalid request"
              : code >= 500
                ? "Service unavailable"
                : "Request rejected";
    return reply.code(code).send({ error: message });
  });
  // The cookie is the only credential. The optional expected-actor assertion prevents
  // a stale UI in a second tab from editing the newly signed-in account on this browser.
  // Non-browser clients without the assertion still cannot select any other principal.
  const assertCurrentActor = (req: FastifyRequest, actual: string | null) => {
    const expected = req.headers["x-pulsex-actor"];
    if (expected !== undefined && expected !== actual)
      throw new Problem(409, "Account changed");
  };
  const mustPlayer = async (req: FastifyRequest) => {
    const user = await identity(db, req, secure);
    if (!user) throw new Problem(401, "Sign in required");
    assertCurrentActor(req, user.id);
    return user;
  };
  app.get("/healthz", async (_req, reply) => {
    await db.$queryRaw`SELECT 1`;
    return reply
      .header("Cache-Control", "no-store")
      .send({ status: "ok", mode: "fictional" });
  });
  app.get("/api/market", async () => world.clock());
  app.get("/api/real-news",{config:{rateLimit:{max:12,timeWindow:"1 minute"}}},async(req)=>{
    if(new URL(req.url,"http://localhost").search)throw new Problem(400,"No news query parameters accepted");
    return publicNews.get();
  });
  app.get("/api/me", async (req) => {
    const u = await identity(db, req, secure);
    return u
      ? { user: u, progress: await readProgress(db, u.id) }
      : { user: null, progress: null };
  });
  for (const path of ["register", "login"] as const) {
    app.post(
      "/api/auth/" + path,
      {
        config: {
          rateLimit: {
            max: path === "login" ? 12 : 7,
            timeWindow: "10 minutes",
          },
        },
      },
      async (req, reply) => {
        const { username, password } = readCredentials(req.body);
        return loginOrRegister(
          db,
          reply,
          secure,
          path === "register",
          username,
          password,
          readSessionDigest(req, secure),
        );
      },
    );
  }
  app.post("/api/auth/logout", async (req, reply) => {
    if (req.headers["x-pulsex-actor"] !== undefined)
      assertCurrentActor(req, (await identity(db, req, secure))?.id ?? null);
    return logout(db, req, reply, secure);
  });
  app.get("/api/progress", async (req) =>
    readProgress(db, (await mustPlayer(req)).id),
  );
  app.post(
    "/api/progress",
    { config: { rateLimit: { max: 90, timeWindow: "1 minute" } } },
    async (req) => {
      const u = await mustPlayer(req);
      return changeProgress(db, u.id, readMutation(req.body), world);
    },
  );
  const sockets = new Map<WebSocket, { ip: string; alive: boolean }>();
  const counts = new Map<string, number>();
  let ticks = 0;
  app.get("/ws", { websocket: true }, (socket, req) => {
    if (sockets.size >= 300 || (counts.get(req.ip) ?? 0) >= 12) {
      socket.close(1013, "Capacity exceeded");
      return;
    }
    const entry = { ip: req.ip, alive: true };
    sockets.set(socket, entry);
    counts.set(req.ip, (counts.get(req.ip) ?? 0) + 1);
    socket.on("error", () => socket.terminate());
    socket.on("message", () => socket.close(1008, "Read-only clock"));
    socket.on("pong", () => {
      entry.alive = true;
    });
    socket.on("close", () => {
      if (sockets.delete(socket)) {
        const n = (counts.get(entry.ip) ?? 1) - 1;
        if (n) counts.set(entry.ip, n);
        else counts.delete(entry.ip);
      }
    });
    socket.send(JSON.stringify({ type: "snapshot", ...world.clock() }));
  });
  const timer = setInterval(() => {
    ticks++;
    const check = ticks % 20 === 0;
    const msg = JSON.stringify({ type: "tick", ...world.clock() });
    for (const [s, entry] of sockets) {
      if (s.readyState !== WebSocket.OPEN) continue;
      if (s.bufferedAmount > 4096 || (check && !entry.alive)) {
        s.terminate();
        continue;
      }
      if (check) {
        entry.alive = false;
        s.ping();
      }
      s.send(msg);
    }
  }, 1000);
  timer.unref();
  // Prune expired records without adding work to ordinary reads.
  const gc = setInterval(() => {
    void db.session
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch(() => app.log.warn("Session cleanup postponed"));
  }, 3600000);
  gc.unref();
  app.addHook("preClose", async () => {
    clearInterval(timer);
    clearInterval(gc);
    for (const socket of sockets.keys()) socket.terminate();
  });
  const dist = opts.distDir ?? resolve("client/dist");
  if (existsSync(resolve(dist, "index.html"))) {
    await app.register(files, {
      root: dist,
      prefix: "/",
      index: "index.html",
      maxAge: 0,
      decorateReply: true,
    });
    app.setNotFoundHandler((req, reply) => {
      const path = req.url.split("?")[0];
      if (
        req.method === "GET" &&
        !path.startsWith("/api") &&
        !path.startsWith("/ws") &&
        !path.includes(".") &&
        (req.headers.accept ?? "").includes("text/html")
      )
        return reply.sendFile("index.html");
      return reply.code(404).send({ error: "Not found" });
    });
  } else
    app.setNotFoundHandler((_req, reply) =>
      reply.code(404).send({ error: "Not found" }),
    );
  return app;
}
