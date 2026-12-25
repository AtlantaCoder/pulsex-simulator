import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { makeApp } from "./src/app.js";
import { readMutation } from "./src/validation.js";

const testUrl = process.env.PULSE_TEST_DATABASE_URL;
if (!testUrl) throw Error("Set PULSE_TEST_DATABASE_URL to an isolated migrated test database.");
const db = new PrismaClient({datasources:{db:{url:testUrl}}});
const baseOrigin="https://pulsex.test";
const pass=randomBytes(24).toString("base64url");
const names=["a","b"].map(s=>"sec_"+randomBytes(6).toString("hex")+s);
const users:{id:string;cookie:string}[]=[];
let app:FastifyInstance;
const put=(path:string,body:object,headers:Record<string,string>={})=>app.inject({method:"POST",url:path,payload:body,headers:{"content-type":"application/json",origin:baseOrigin,...headers}});
const get=(path:string,headers:Record<string,string>={})=>app.inject({method:"GET",url:path,headers});
describe("independent defensive assurance on isolated PostgreSQL",()=>{
 beforeAll(async()=>{
  app=await makeApp({db,origins:[baseOrigin],secureCookie:true});
  for(const name of names){const r=await put("/api/auth/register",{username:name,password:pass});expect(r.statusCode).toBe(200);
   users.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
   expect(r.headers["set-cookie"]).toMatch(/^__Host-pulsex=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure$/)}
 });
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect()});
 it("stores different salted hashes for the same password and never exposes the raw token digest on the public profile",async()=>{
  const rows=await db.player.findMany({where:{username:{in:names}}});expect(rows).toHaveLength(2);expect(rows[0].passwordHash).not.toBe(rows[1].passwordHash);
  for(const u of users){const r=await get("/api/me",{cookie:u.cookie});expect(Object.keys(r.json().user).sort()).toEqual(["id","username"]);expect(r.body).not.toContain("passwordHash");expect(r.body).not.toContain(u.cookie.split("=")[1])}
 });
 it("only accepts the selected host-prefixed cookie and rejects duplicate session names",async()=>{
  expect((await get("/api/progress",{cookie:users[0].cookie+"; "+users[0].cookie})).statusCode).toBe(401);
  expect((await get("/api/progress",{cookie:users[0].cookie.replace("__Host-pulsex=","pulsex=")})).statusCode).toBe(401);
 });
 it("requires a current session before applying an expected-actor assertion",async()=>{
  expect((await put("/api/progress",{action:"tutorial",complete:true},{"x-pulsex-actor":users[0].id})).statusCode).toBe(401);
 });
 it("does not apply a stale tab write to the newly selected account",async()=>{
  const r=await put("/api/progress",{action:"tutorial",complete:true},{cookie:users[1].cookie,"x-pulsex-actor":users[0].id});expect(r.statusCode).toBe(409);expect(r.json()).toEqual({error:"Account changed"});
  for(const u of users)expect((await get("/api/progress",{cookie:u.cookie})).json().tutorial).toBe(false);
  const own=await put("/api/progress",{action:"tutorial",complete:true},{cookie:users[1].cookie,"x-pulsex-actor":users[1].id});expect(own.statusCode).toBe(200);
 });
 it("does not sign the current player out from a stale tab",async()=>{
  const r=await put("/api/auth/logout",{},{cookie:users[1].cookie,"x-pulsex-actor":users[0].id});expect(r.statusCode).toBe(409);expect(r.headers["set-cookie"]).toBeUndefined();expect((await get("/api/me",{cookie:users[1].cookie})).json().user.id).toBe(users[1].id);
 });
 it("rejects foreign browser origins and unrecognized mutable fields",async()=>{
  expect((await put("/api/progress",{action:"tutorial",complete:true},{cookie:users[0].cookie,origin:"https://other.invalid"})).statusCode).toBe(403);
  expect((await put("/api/progress",{action:"tutorial",complete:true,playerId:users[1].id},{cookie:users[0].cookie})).statusCode).toBe(400);
  const r=await get("/api/market",{origin:"https://other.invalid"});expect(r.headers["access-control-allow-origin"]).toBeUndefined();expect(r.statusCode).toBe(403);
 });
 it("serves strict browser policy and prevents private response caching",async()=>{
  const r=await get("/api/progress",{cookie:users[0].cookie});
  for(const h of ["script-src 'self'","script-src-attr 'none'","frame-ancestors 'none'","base-uri 'none'","object-src 'none'"])expect(r.headers["content-security-policy"]).toContain(h);
  expect(r.headers["content-security-policy"]).not.toContain("'unsafe-eval'");expect(r.headers["strict-transport-security"]).toContain("max-age=31536000");
  expect(r.headers["x-content-type-options"]).toBe("nosniff");expect(r.headers["referrer-policy"]).toBe("no-referrer");expect(r.headers["cache-control"]).toBe("no-store");
 });
 it("enforces text/shape bounds and gives an opaque invalid JSON response",async()=>{
  expect(()=>readMutation({action:"note",coinId:"coin-1",text:"x".repeat(1001)})).toThrow();
  expect(()=>readMutation({action:"study",coinId:"coin-1",points:2})).toThrow();
  expect(()=>readMutation({action:"settings",language:"en",layout:"unlisted",lowPower:true})).toThrow();
  const r=await app.inject({method:"POST",url:"/api/progress",headers:{origin:baseOrigin,"content-type":"application/json",cookie:users[0].cookie},payload:'{'});
  expect(r.statusCode).toBe(400);expect(Object.keys(r.json())).toEqual(["error"]);expect(r.body).not.toMatch(/stack|Prisma|postgresql:|node_modules/i);
 });
 it("does not issue cookies or change a private profile via unsupported methods",async()=>{
  for(const path of ["/api/admin","/api/wallet","/api/withdraw","/api/auth/logout","/api/auth/register"]){const r=await get(path,{cookie:users[0].cookie});expect(r.statusCode).toBe(404);expect(r.headers["set-cookie"]).toBeUndefined()}
 });
 it("expires stale sessions even before the background cleanup",async()=>{
  await db.session.updateMany({where:{playerId:users[0].id},data:{expiresAt:new Date(Date.now()-1000)}});
  expect((await get("/api/progress",{cookie:users[0].cookie})).statusCode).toBe(401);expect((await get("/api/me",{cookie:users[0].cookie})).json()).toEqual({user:null,progress:null});
 });
});
