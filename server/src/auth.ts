import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import type { FastifyRequest, FastifyReply } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { checkedProgress } from "./game-trades.js";
import { emptyProgress } from "./contract.js";
import { Problem } from "./validation.js";

const TTL_SECONDS = 7 * 24 * 60 * 60,
  MAX_HASH_JOBS = 4;
const DUMMY =
  "s2:" +
  Buffer.alloc(16, 143).toString("hex") +
  ":" +
  Buffer.alloc(64, 51).toString("hex");
let runningHashes = 0;
async function derive(
  input: string,
  salt: Buffer,
  parallelism = 3,
): Promise<Buffer> {
  if (runningHashes >= MAX_HASH_JOBS)
    throw new Problem(429, "Authentication busy; retry shortly");
  runningHashes++;
  try {
    return await new Promise<Buffer>((resolve, reject) =>
      scrypt(
        input,
        salt,
        64,
        { N: 32768, r: 8, p: parallelism, maxmem: 64 * 1024 * 1024 },
        (err, key) => (err ? reject(err) : resolve(key)),
      ),
    );
  } finally {
    runningHashes--;
  }
}
async function hash(password: string) {
  const salt = randomBytes(16);
  return (
    "s2:" +
    salt.toString("hex") +
    ":" +
    (await derive(password, salt)).toString("hex")
  );
}
async function verify(password: string, encoded: string) {
  const [version, s, k] = encoded.split(":");
  const candidate = await derive(
    password,
    Buffer.from(s, "hex"),
    version === "s1" ? 1 : 3,
  );
  const expected = Buffer.from(k, "hex");
  return (
    expected.length === candidate.length && timingSafeEqual(expected, candidate)
  );
}
export function readSessionDigest(
  req: FastifyRequest,
  secure: boolean,
): string | null {
  const name = secure ? "__Host-pulsex" : "pulsex";
  const parts = (req.headers.cookie ?? "")
    .split(";")
    .map((c) => c.trim())
    .filter((c) => c.startsWith(name + "="));
  if (parts.length !== 1) return null;
  const token = parts[0].slice(name.length + 1);
  return /^[a-zA-Z0-9_-]{43}$/.test(token) ? digest(token) : null;
}
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function cookie(
  reply: FastifyReply,
  value: string,
  maxAge: number,
  secure: boolean,
) {
  const name = secure ? "__Host-pulsex" : "pulsex";
  reply.header(
    "set-cookie",
    name +
      "=" +
      value +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      maxAge +
      (secure ? "; Secure" : ""),
  );
}
export async function loginOrRegister(
  db: PrismaClient,
  reply: FastifyReply,
  secure: boolean,
  register: boolean,
  username: string,
  password: string,
  oldDigest: string | null,
) {
  const token = randomBytes(32).toString("base64url");
  const account = register
    ? null
    : await db.player.findUnique({ where: { username } });
  if (!register) {
    const verified = await verify(password, account?.passwordHash ?? DUMMY);
    if (!account || !verified)
      throw new Problem(401, "Invalid username or password");
  }
  const passwordHash = register ? await hash(password) : null;
  const result = await db.$transaction(async (tx) => {
    let id: string;
    if (register) {
      try {
        id = (
          await tx.player.create({
            data: {
              username,
              passwordHash: passwordHash!,
              state: {
                create: {
                  data: emptyProgress() as unknown as Prisma.InputJsonValue,
                },
              },
            },
          })
        ).id;
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2002"
        )
          throw new Problem(409, "Username unavailable");
        throw e;
      }
    } else id = account!.id;
    // Serialize rotation and eviction of existing sessions for this account.
    await tx.$queryRaw`SELECT id FROM "Player" WHERE id=${id}::uuid FOR UPDATE`;
    if (oldDigest)
      await tx.session.deleteMany({
        where: { digest: oldDigest, playerId: id },
      });
    await tx.session.deleteMany({
      where: { playerId: id, expiresAt: { lte: new Date() } },
    });
    const surplus = await tx.session.findMany({
      where: { playerId: id },
      orderBy: [{ createdAt: "desc" }, { digest: "asc" }],
      skip: 7,
      select: { digest: true },
    });
    if (surplus.length)
      await tx.session.deleteMany({
        where: { playerId: id, digest: { in: surplus.map((s) => s.digest) } },
      });
    await tx.session.create({
      data: {
        digest: digest(token),
        playerId: id,
        expiresAt: new Date(Date.now() + TTL_SECONDS * 1000),
      },
    });
    const state = await tx.playerState.findUniqueOrThrow({
      where: { playerId: id },
    });
    return {
      user: { id, username },
      progress: checkedProgress(state.data),
    };
  });
  cookie(reply, token, TTL_SECONDS, secure);
  return result;
}
export async function identity(
  db: PrismaClient,
  req: FastifyRequest,
  secure: boolean,
) {
  const key = readSessionDigest(req, secure);
  if (!key) return null;
  const s = await db.session.findUnique({
    where: { digest: key },
    select: {
      expiresAt: true,
      player: { select: { id: true, username: true } },
    },
  });
  return s && s.expiresAt.getTime() > Date.now() ? s.player : null;
}
export async function logout(
  db: PrismaClient,
  req: FastifyRequest,
  reply: FastifyReply,
  secure: boolean,
) {
  const d = readSessionDigest(req, secure);
  if (d) await db.session.deleteMany({ where: { digest: d } });
  cookie(reply, "", 0, secure);
  return { ok: true };
}
