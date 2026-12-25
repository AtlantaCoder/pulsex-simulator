import { applyStudioMutation } from "./studio.js";
import { randomUUID } from "node:crypto";
import { type PrismaClient } from "@prisma/client";
import { checkedProgress, executePaperOrder, savePaperLedger } from "./game-trades.js";
import type { Mutation } from "./contract.js";
import { Problem } from "./validation.js";
import type { World } from "./world.js";

export async function readProgress(db: PrismaClient, id: string) {
  const rec = await db.playerState.findUniqueOrThrow({
    where: { playerId: id },
    select: { data: true },
  });
  return checkedProgress(rec.data);
}
const capacity = (count: number, limit: number) => {
  if (count >= limit) throw new Problem(409, "Collection limit reached");
};
export async function changeProgress(
  db: PrismaClient,
  id: string,
  m: Mutation,
  world: World,
) {
  return db.$transaction(
    async (tx) => {
      // PostgreSQL row lock is per player; racing tabs cannot lose a write or earn twice.
      const row = await tx.$queryRaw<
        { data: unknown }[]
      >`SELECT data FROM "PlayerState" WHERE "playerId"=${id}::uuid FOR UPDATE`;
      if (!row[0]) throw new Problem(401, "Session no longer available");
      const p = checkedProgress(row[0].data);
      if (m.action === "createToken" || m.action === "publishNews" || m.action === "pump" || m.action === "dump") {
        const nextStudio = applyStudioMutation(p, m, world);
        if (nextStudio !== p.studio) {
          // Append the one validated immutable receipt under the account lock.
          // Preserve prior native JSONB values (including old numeric spellings)
          // instead of sending the entire archive and wallet through JS again.
          const lane=m.action==="createToken"?"coins":m.action==="publishNews"?"posts":"attention";
          const receipt=nextStudio[lane]?.at(-1);
          if (!receipt || receipt.requestId!==m.requestId) throw new Problem(503,"Studio unavailable");
          const encoded=JSON.stringify([receipt]);
          await tx.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,ARRAY['studio',${lane}::text],
            COALESCE(data->'studio'->(${lane}::text),'[]'::jsonb)||${encoded}::jsonb)
            WHERE "playerId"=${id}::uuid`;
        }
        const saved=await tx.playerState.findUniqueOrThrow({where:{playerId:id},select:{data:true}});
        return checkedProgress(saved.data);
      } else if (m.action === "trade") {
        const changed=await executePaperOrder(tx, id, p, m, world);
        // A retry never reserializes or rewrites prior state. Read the same
        // Prisma projection used for a new receipt so response numbers agree.
        if (changed) await savePaperLedger(tx,id,p);
        const saved=await tx.playerState.findUniqueOrThrow({where:{playerId:id},select:{data:true}});
        return checkedProgress(saved.data);
      } else if ("coinId" in m) {
        const coin = world.personalQuote(m.coinId,p.trading.marketFlow??[],p.studio).market;
        if (
          !coin &&
          !((m.action === "watch" || m.action === "portfolio") && !m.enabled) &&
          !(m.action === "note" && !m.text)
        )
          throw new Problem(404, "Unknown or unavailable coin");
        switch (m.action) {
          case "watch":
            if (!m.enabled)
              p.watchlist = p.watchlist.filter((x) => x !== m.coinId);
            else if (!p.watchlist.includes(m.coinId)) {
              capacity(p.watchlist.length, 250);
              p.watchlist.push(m.coinId);
            }
            break;
          case "portfolio":
            if (!m.enabled)
              p.portfolio = p.portfolio.filter((x) => x.coinId !== m.coinId);
            else if (!p.portfolio.some((x) => x.coinId === m.coinId)) {
              capacity(p.portfolio.length, 250);
              p.portfolio.push({
                coinId: m.coinId,
                initialPrice: coin!.price,
                addedTick: world.clock().tick,
              });
            }
            break;
          case "study":
            if (!p.studied.includes(m.coinId)) {
              capacity(p.studied.length, 1000);
              p.studied.push(m.coinId);
              p.xp += 2;
            }
            break;
          case "note":
            if (!m.text) delete p.notes[m.coinId];
            else {
              if (!Object.hasOwn(p.notes, m.coinId))
                capacity(Object.keys(p.notes).length, 100);
              p.notes[m.coinId] = m.text;
            }
            break;
        }
      } else
        switch (m.action) {
          case "investigate": {
            if (p.investigations.some((x) => x.caseId === m.caseId)) break;
            const grade = world.grade(m.caseId, m.optionIndex);
            if (!grade) throw new Problem(400, "Case is unavailable");
            capacity(p.investigations.length, 1000);
            const xp = grade.correct ? 25 : 0;
            p.investigations.push({
              caseId: m.caseId,
              kind: world.kind(m.caseId) ?? "unknown",
              correct: grade.correct,
              xp,
              at: new Date().toISOString(),
            });
            p.xp += xp;
            break;
          }
          case "saveReplay":
            if (m.seed !== world.clock().seed && m.tick > 604800)
              throw new Problem(400, "Replay exceeds scenario horizon");
            if (m.seed === world.clock().seed && m.tick > world.clock().tick)
              throw new Problem(400, "Replay is after the live clock");
            if (
              !p.replays.some(
                (r) =>
                  r.seed === m.seed && r.tick === m.tick && r.label === m.label &&
                  (r.model??"crowd-2")===(m.model??"crowd-2") &&
                  r.npcLaunches===m.npcLaunches,
              )
            ) {
              capacity(p.replays.length, 60);
              p.replays.push({
                id: randomUUID(),
                seed: m.seed,
                tick: m.tick,
                label: m.label,
                ...(m.model?{model:m.model}:{}),
                ...(m.npcLaunches?{npcLaunches:true as const}:{}),
              });
            }
            break;
          case "deleteReplay":
            p.replays = p.replays.filter((r) => r.id !== m.id);
            break;
          case "settings":
            p.settings = {
              language: m.language,
              lowPower: m.lowPower,
              layout: m.layout,
            };
            break;
          case "tutorial":
            p.tutorial = true;
            break;
        }
      p.level = 1 + Math.floor(p.xp / 100);
      const rest=Object.fromEntries(Object.entries(p).filter(([key])=>key!=="trading"&&key!=="studio"));
      await tx.$executeRaw`UPDATE "PlayerState" SET data=data||${JSON.stringify(rest)}::jsonb WHERE "playerId"=${id}::uuid`;
      const saved=await tx.playerState.findUniqueOrThrow({where:{playerId:id},select:{data:true}});
      // The persisted projection is the single authoritative response, including
      // JSONB/Prisma numeric canonicalization. Retry and reload return identical data.
      return checkedProgress(saved.data);
    },
    { maxWait: 3500, timeout: 5000 },
  );
}
