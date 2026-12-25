import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { WebSocket } from "ws";
import { makeApp } from "./src/app.js";
import { createMarket } from "../engine/src/index.js";
import type { Clock, Progress } from "./src/contract.js";

const url = process.env.PULSE_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Backend integration tests require an explicitly selected, migrated, isolated PULSE_TEST_DATABASE_URL.",
  );
const db = new PrismaClient({ datasources: { db: { url } } }),
  prefix = "it_" + randomBytes(7).toString("hex");
const pwd = randomBytes(20).toString("base64url");
const username = (suffix: string) => prefix + "_" + suffix;
let app: FastifyInstance;
let a = "",
  b = "",
  coinId = "",
  archivedId = "",
  caseId = "",
  right = 0,
  base = "",
  wsBase = "",
  world: Clock;
let players: string[] = [];
const header = (c: string) => ({
  cookie: c,
  origin: "http://localhost:4000",
  "content-type": "application/json",
});
const read = (path: string, cookie?: string) =>
  app.inject({ method: "GET", url: path, headers: cookie ? { cookie } : {} });
// This HTTP test helper deliberately sends both valid and malformed JSON.
const act = (cookie: string, body: Record<string, unknown>) =>
  app.inject({
    method: "POST",
    url: "/api/progress",
    headers: header(cookie),
    payload: body,
  });
const auth = (
  path: string,
  name: string,
  password: string = pwd,
  cookie = "",
) =>
  app.inject({
    method: "POST",
    url: "/api/auth/" + path,
    headers: header(cookie),
    payload: { username: name, password },
  });
const cookieOf = (r: { headers: Record<string, unknown> }) =>
  String(r.headers["set-cookie"]).split(";")[0];
async function snapshotWs() {
  const ws = new WebSocket(wsBase + "/ws", { origin: "http://localhost:4000" });
  const [raw] = await once(ws, "message");
  return { ws, value: JSON.parse(String(raw)) };
}

describe("PulseX API on real PostgreSQL and real WebSocket", () => {
  beforeAll(async () => {
    const now = Date.now();
    // Freeze the simulation clock for deterministic writes; the WS transport is real.
    app = await makeApp({
      db,
      origins: ["http://localhost:4000"],
      secureCookie: false,
      now: () => now,
      distDir: "/__pulsex_test_no_assets__",
    });
    base = await app.listen({ host: "127.0.0.1", port: 0 });
    wsBase = base.replace("http:", "ws:");
    world = (await read("/api/market")).json<Clock>();
    const engine = createMarket(world.seed, { count: world.count });
    engine.seek(world.tick);
    const snap = engine.snapshot();
    coinId = snap.coins[0].id;
    archivedId =
      snap.cases.find((c) => !snap.coins.some((k) => k.id === c.coinId))
        ?.coinId ?? "";
    caseId = snap.cases[0].id;
    right = snap.cases[0].options.findIndex(
      (_, i) => engine.grade(caseId, i)?.correct,
    );
    for (const name of ["a", "b"]) {
      const res = await auth("register", username(name));
      expect(res.statusCode).toBe(200);
      const obj = res.json();
      players.push(obj.user.id);
      if (name === "a") a = cookieOf(res);
      else b = cookieOf(res);
    }
  });
  afterAll(async () => {
    if (app) await app.close();
    if (players.length)
      await db.player.deleteMany({ where: { id: { in: players } } });
    players = [];
    await db.$disconnect();
  });
  it("readiness verifies the database and reports fictional mode", async () => {
    const r = await fetch(base + "/healthz");
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ status: "ok", mode: "fictional" });
  });
  it("anonymous access is read-only and no personal state is disclosed", async () => {
    expect((await read("/api/me")).json()).toEqual({
      user: null,
      progress: null,
    });
    expect((await read("/api/progress")).statusCode).toBe(401);
    expect((await act("", { action: "study", coinId })).statusCode).toBe(401);
  });
  it("canonical market snapshot is reproducible and is not an account endpoint", async () => {
    expect(world.count).toBe(120);
    expect(world.tick).toBeGreaterThanOrEqual(0);
    expect(world.revision).toBe(1);
    expect(Object.keys(world).sort()).toEqual(
      ["seed", "tick", "count", "revision"].sort(),
    );
  });
  it("registration uses salted password hashes and opaque hashed sessions", async () => {
    const user = await db.player.findUniqueOrThrow({
      where: { id: players[0] },
    });
    expect(user.passwordHash).toMatch(/^s2:[a-f0-9]{32}:[a-f0-9]{128}$/);
    expect(user.passwordHash).not.toContain(pwd);
    const ss = await db.session.findFirstOrThrow({
      where: { playerId: players[0] },
    });
    expect(ss.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(ss.digest).not.toEqual(a.split("=")[1]);
    expect((await read("/api/me", a)).json()).toMatchObject({
      user: { id: players[0], username: username("a") },
      progress: { xp: 0 },
    });
    const response = await auth("login", username("a"));
    expect(response.headers["set-cookie"]).toMatch(
      /HttpOnly; SameSite=Strict; Max-Age=604800/,
    );
  });
  it("normalizes usernames and rejects duplicate signup, invalid credentials", async () => {
    expect(
      (await auth("register", username("A").toUpperCase())).statusCode,
    ).toBe(409);
    expect((await auth("login", username("a"), pwd + "wrong")).statusCode).toBe(
      401,
    );
    expect((await auth("register", "bad space")).statusCode).toBe(400);
  });
  it("forbids foreign origins, cross-site requests and non-JSON writes", async () => {
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/progress",
          headers: { ...header(a), origin: "https://unrelated.invalid" },
          payload: { action: "study", coinId },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/me",
          headers: { cookie: a, "sec-fetch-site": "cross-site" },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/auth/logout",
          headers: { "content-type": "text/plain", cookie: a },
          payload: "{}",
        })
      ).statusCode,
    ).toBe(415);
  });
  it("rejects unknown fields, unknown coins and oversized body", async () => {
    expect(
      (await act(a, { action: "study", coinId, xp: 100 })).statusCode,
    ).toBe(400);
    expect(
      (await act(a, { action: "study", coinId: "not-a-coin" })).statusCode,
    ).toBe(404);
    expect(
      (await act(a, { action: "note", coinId, text: "a".repeat(10000) }))
        .statusCode,
    ).toBe(413);
  });
  it("awards study XP once under concurrent duplicate writes", async () => {
    const rs = await Promise.all(
      Array.from({ length: 6 }, () => act(a, { action: "study", coinId })),
    );
    rs.forEach((r) => expect(r.statusCode).toBe(200));
    const p = (await read("/api/progress", a)).json<Progress>();
    expect(p.xp).toBe(2);
    expect(p.studied).toEqual([coinId]);
  });
  it("watch, portfolio and notes are scoped to the session; server records baseline", async () => {
    const results = await Promise.all([
      act(a, { action: "watch", coinId, enabled: true }),
      act(a, { action: "portfolio", coinId, enabled: true }),
      act(a, { action: "note", coinId, text: "<fictional observation>" }),
    ]);
    results.forEach((r) => expect(r.statusCode).toBe(200));
    const mine = (await read("/api/progress", a)).json<Progress>();
    expect(mine.watchlist).toContain(coinId);
    expect(mine.portfolio[0].initialPrice).toBeGreaterThan(0);
    expect(mine.notes[coinId]).toBe("<fictional observation>");
    const theirs = (await read("/api/progress", b)).json<Progress>();
    expect(theirs.notes).toEqual({});
    expect(theirs.watchlist).toEqual([]);
    expect(theirs.portfolio).toEqual([]);
    expect(
      (
        await act(b, {
          action: "note",
          coinId,
          text: "new",
          userId: players[0],
        })
      ).statusCode,
    ).toBe(400);
  });
  it("investigation is graded by the server, once per player, and history survives reread", async () => {
    const rs = await Promise.all(
      Array.from({ length: 4 }, () =>
        act(a, { action: "investigate", caseId, optionIndex: right }),
      ),
    );
    rs.forEach((r) => expect(r.statusCode).toBe(200));
    const p = (await read("/api/progress", a)).json<Progress>();
    expect(p.xp).toBe(27);
    expect(p.investigations).toHaveLength(1);
    expect(p.investigations[0]).toMatchObject({ correct: true, xp: 25 });
    const first = (
      await act(b, {
        action: "investigate",
        caseId,
        optionIndex: (right + 1) % 4,
      })
    ).json<Progress>();
    expect(first.xp).toBe(0);
    expect(
      (
        await act(b, { action: "investigate", caseId, optionIndex: right })
      ).json<Progress>().xp,
    ).toBe(0);
    expect(
      (
        await act(b, {
          action: "investigate",
          caseId: "case:missing",
          optionIndex: 0,
        })
      ).statusCode,
    ).toBe(400);
  });
  it("replays are deduplicated and can be removed only from the caller collection", async () => {
    const cmd = {
      action: "saveReplay" as const,
      label: "Window",
      seed: world.seed,
      tick: world.tick,
    };
    await Promise.all([act(a, cmd), act(a, cmd)]);
    const p = (await read("/api/progress", a)).json<Progress>();
    expect(p.replays).toHaveLength(1);
    expect(
      (await act(b, { action: "deleteReplay", id: p.replays[0].id }))
        .statusCode,
    ).toBe(200);
    expect(
      (await read("/api/progress", a)).json<Progress>().replays,
    ).toHaveLength(1);
    expect((await act(a, { ...cmd, tick: world.tick + 1 })).statusCode).toBe(
      400,
    );
    expect(
      (
        await act(a, { action: "deleteReplay", id: p.replays[0].id })
      ).json<Progress>().replays,
    ).toEqual([]);
  });
  it("preferences and tutorial persist; settings reject invalid enum", async () => {
    expect(
      (
        await act(a, {
          action: "settings",
          language: "ru",
          layout: "compact",
          lowPower: true,
        })
      ).json<Progress>().settings.language,
    ).toBe("ru");
    expect(
      (
        await act(a, {
          action: "settings",
          language: "??",
          layout: "compact",
          lowPower: true,
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await act(a, { action: "tutorial", complete: true })).json<Progress>()
        .tutorial,
    ).toBe(true);
  });
  it("delivers small WS snapshots and ticks, and supplies a fresh snapshot after reconnect", async () => {
    const x = await snapshotWs();
    expect(x.value).toMatchObject({ ...world, type: "snapshot" });
    const [buf] = await once(x.ws, "message");
    expect(String(buf).length).toBeLessThan(256);
    expect(JSON.parse(String(buf)).type).toBe("tick");
    x.ws.close();
    await once(x.ws, "close");
    const y = await snapshotWs();
    expect(y.value).toEqual(x.value);
    y.ws.close();
    await once(y.ws, "close");
  });
  it("websocket is read-only; a normal client data frame ends this connection", async () => {
    const { ws } = await snapshotWs();
    const closed = once(ws, "close");
    ws.send(JSON.stringify({ type: "note" }));
    const [code] = await closed;
    expect(code).toBe(1008);
  });
  it("sets headers and does not expose admin routes or cross-origin read access", async () => {
    const r = await read("/api/me", a);
    expect(r.headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(r.headers["x-content-type-options"]).toBe("nosniff");
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.headers["access-control-allow-origin"]).toBeUndefined();
    expect((await read("/api/admin", a)).statusCode).toBe(404);
  });
  it("supports notes on archived coins without accepting nonexistent future identities", async () => {
    expect(archivedId).not.toBe("");
    expect(
      (await act(b, { action: "note", coinId: archivedId, text: "History" }))
        .statusCode,
    ).toBe(200);
    expect(
      (await read("/api/progress", b)).json<Progress>().notes[archivedId],
    ).toBe("History");
  });
  it("rejects a future preset bookmark and protects login with a finite rate budget", async () => {
    expect(
      (
        await act(b, {
          action: "saveReplay",
          label: "Window",
          seed: "px-scene:growth",
          tick: 604801,
        })
      ).statusCode,
    ).toBe(400);
    const hits = [];
    for (let i = 0; i < 14; i++) {
      hits.push(
        (
          await app.inject({
            method: "POST",
            url: "/api/auth/login",
            remoteAddress: "192.0.2.111",
            headers: header(""),
            payload: { username: "x", password: "short" },
          })
        ).statusCode,
      );
    }
    expect(hits.slice(0, 12)).toEqual(Array(12).fill(400));
    expect(hits.slice(12)).toEqual([429, 429]);
  });
  it("logout revokes the token, new login restores the same private state", async () => {
    const r = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: header(a),
      payload: {},
    });
    expect(r.statusCode).toBe(200);
    expect((await read("/api/progress", a)).statusCode).toBe(401);
    const again = await auth("login", username("a"));
    expect(again.statusCode).toBe(200);
    const p = again.json().progress as Progress;
    expect(p.xp).toBe(27);
    expect(p.tutorial).toBe(true);
    expect(cookieOf(again)).not.toBe(a);
  });
});
