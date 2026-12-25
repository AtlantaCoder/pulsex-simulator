import {randomBytes,randomUUID} from "node:crypto";
import {PrismaClient} from "@prisma/client";
import {expect,it} from "vitest";
import {STUDIO_ATTENTION_STORAGE_BYTES} from "../engine/src/studio";
import {makeApp} from "./src/app";
import type {Progress} from "./src/contract";

it("full byte archive is an explicit atomic error, not a count quota; exact retries still work",async()=>{
  const url=process.env.PULSE_TEST_DATABASE_URL;
  if(!url)throw Error("Explicit disposable PostgreSQL required");
  const db=new PrismaClient({datasources:{db:{url}}}),origin="https://private-byte-budget.test";
  const now=Date.now(),username="wave_"+randomBytes(6).toString("hex");
  const app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});
  try {
    const register=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
    expect(register.statusCode).toBe(200);
    const id=register.json().user.id,headers={origin,cookie:String(register.headers["set-cookie"]).split(";")[0],"x-pulsex-actor":id};
    const post=(payload:object)=>app.inject({method:"POST",url:"/api/progress",headers,payload});
    const created=await post({action:"createToken",requestId:randomUUID(),name:"Silver Arcade",ticker:"SVRC",description:"A fictional circuit.",theme:"classic"});
    expect(created.statusCode).toBe(200);
    const original={action:"pump",requestId:randomUUID(),coinId:created.json<Progress>().studio.coins[0].id};
    const first=await post(original);expect(first.statusCode).toBe(200);
    const receipt=first.json<Progress>().studio.attention![0];
    // UUIDs have fixed UTF-8 length. This many complete records is the
    // maximum for this particular payload; other valid records have different sizes.
    const n=Math.floor((STUDIO_ATTENTION_STORAGE_BYTES-1)/(Buffer.byteLength(JSON.stringify(receipt),"utf8")+1));
    expect(n).toBeGreaterThan(512);
    const rows=Array.from({length:n},(_,i)=>i?{...receipt,id:"sw-"+randomUUID(),requestId:randomUUID()}:receipt);
    expect(Buffer.byteLength(JSON.stringify(rows))).toBeLessThanOrEqual(STUDIO_ATTENTION_STORAGE_BYTES);
    await db.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,'{studio,attention}',${JSON.stringify(rows)}::jsonb) WHERE "playerId"=${id}::uuid`;
    const native=async()=>(await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${id}::uuid`)[0].data;
    const before=await native();
    const denied=await post({...original,requestId:randomUUID()});expect(denied.statusCode).toBe(409);expect(denied.json().error).toBe("STUDIO_STORAGE_FULL");
    const retry=await post(original);expect(retry.statusCode).toBe(200);expect(retry.json<Progress>().studio.attention).toHaveLength(n);
    expect(await native()).toBe(before);
  } finally {await app.close();await db.player.deleteMany({where:{username}});await db.$disconnect();}
});
