import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {randomBytes} from "node:crypto";
import { makeApp } from "./src/app.js";

const testUrl = process.env.PULSE_TEST_DATABASE_URL;
if (!testUrl) throw Error("Set PULSE_TEST_DATABASE_URL to an isolated migrated test database.");
const db = new PrismaClient({datasources:{db:{url:testUrl}}});
let app: FastifyInstance;
let fixture: string;
const asset = "/assets/chunk-AbCd1234.js";
const request=(url:string,ip="192.0.2.61",method:"GET"|"HEAD"="GET",headers:Record<string,string>={})=>
 app.inject({method,url,remoteAddress:ip,headers});
describe("independent public static vs API request budget",()=>{
 beforeAll(async()=>{
   fixture=await mkdtemp(join(tmpdir(),"pulsex-quota-"));
   await mkdir(join(fixture,"assets"));
   await writeFile(join(fixture,"index.html"),"<title>PulseX fixture</title><p>public document</p>");
   await writeFile(join(fixture,asset),"window.pulsexPublicFixture=true");
   await writeFile(join(fixture,"assets/ordinary.js"),"window.pulsexOrdinaryFixture=true");
   app=await makeApp({db,distDir:fixture,origins:["https://pulsex.test"],secureCookie:true});
   await app.ready();
 });
 afterAll(async()=>{
   if(app)await app.close();await db.$disconnect();if(fixture)await rm(fixture,{recursive:true,force:true})
 });
 it("allocates separate bounded IP counters for matched static and API handlers",async()=>{
   const ip="192.0.2.62";
   const first=await request(asset,ip);expect(first.statusCode).toBe(200);expect(first.headers["x-ratelimit-limit"]).toBe("6000");
   for(let i=0;i<241;i++){expect((await request(asset,ip,"HEAD")).statusCode).toBe(200)}
   const fresh=await request("/api/market",ip);expect(fresh.statusCode).toBe(200);expect(fresh.headers["x-ratelimit-limit"]).toBe("240");
   expect(fresh.headers["x-ratelimit-remaining"]).toBe("239");
   for(let i=1;i<240;i++){const r=await request(i%2?"/api/me":"/api/market",ip);expect(r.statusCode).toBe(200)}
   const limited=await request("/api/market",ip);expect(limited.statusCode).toBe(429);expect(limited.headers["cache-control"]).toBe("no-store");
   expect((await request(asset,ip)).statusCode).toBe(200);
   expect((await request("/api/market","192.0.2.63")).statusCode).toBe(200);
 });
 it("keeps the lower authentication and progress quotas separate from public static traffic",async()=>{
   const ip="192.0.2.64";
   const post=(url:string)=>app.inject({method:"POST",url,remoteAddress:ip,headers:{origin:"https://pulsex.test","content-type":"application/json"},payload:{}});
   expect((await request(asset,ip)).statusCode).toBe(200);
   for(let i=0;i<12;i++){const r=await post("/api/auth/login");expect(r.statusCode).toBe(400);expect(r.headers["x-ratelimit-limit"]).toBe("12")}
   expect((await post("/api/auth/login")).statusCode).toBe(429);
   for(let i=0;i<7;i++){const r=await post("/api/auth/register");expect(r.statusCode).toBe(400);expect(r.headers["x-ratelimit-limit"]).toBe("7")}
   expect((await post("/api/auth/register")).statusCode).toBe(429);
   for(let i=0;i<90;i++){const r=await post("/api/progress");expect(r.statusCode).toBe(401);expect(r.headers["x-ratelimit-limit"]).toBe("90")}
   expect((await post("/api/progress")).statusCode).toBe(429);
   expect((await request(asset,ip)).statusCode).toBe(200);
 });
 it("only content-hashed public assets are immutable; HTML, API, and missing assets are not",async()=>{
   const hashed=await request(asset+"?view=preview");expect(hashed.headers["cache-control"]).toContain("immutable");
   const plain=await request("/assets/ordinary.js");expect(plain.statusCode).toBe(200);expect(plain.headers["cache-control"]??"").not.toContain("immutable");
   for(const path of ["/","/index.html","/watchlist","/api/market","/api/me","/assets/absent-AbCd1234.js"]){
      const r=await request(path,undefined,"GET",{accept:"text/html"});expect(r.headers["cache-control"]??"",path).not.toContain("immutable");
      if(path.startsWith("/api/"))expect(r.headers["cache-control"]).toBe("no-store");
   }
 });
 it("path encodings and query strings do not give API payloads the static budget",async()=>{
   const urls=["/api/market?path=/assets/chunk-AbCd1234.js","/api/%6darket","/%61pi/market","/%61pi/me","/api%2fmarket","/api//market","/api/./market","/assets/../api/market","/assets/%2e%2e/api/market","//api/market","http://pulsex.test/api/market","/api/market/","/api/me%3f","/assets/chunk-AbCd1234.js?path=/api/market"];
   for(const path of urls){
     const result=await request(path,"192.0.2.65","GET",{accept:"application/json"});
     const type=String(result.headers["content-type"]??"");
     if(result.statusCode===200&&type.includes("json")){
        expect(result.headers["x-ratelimit-limit"],path).toBe("240");
        expect(result.headers["cache-control"],path).toBe("no-store");
        const foreign=await request(path,"192.0.2.66","GET",{origin:"https://unrelated.invalid",accept:"application/json"});
        expect(foreign.statusCode,path).toBe(403);
     }
   }
 });
 it("protects authenticated writes and reads through alternate request encodings",async()=>{
   const username="sec_alias_"+randomBytes(5).toString("hex");
   const ip="192.0.2.68";
   const registration=await app.inject({method:"POST",url:"/api/auth/register",remoteAddress:ip,
     headers:{origin:"https://pulsex.test","content-type":"application/json"},
     payload:{username,password:randomBytes(24).toString("base64url")}});
   expect(registration.statusCode).toBe(200);
   try {
     const cookie=String(registration.headers["set-cookie"]).split(";")[0];
     const alias=await request("/%61pi/me",ip,"GET",{cookie,origin:"https://pulsex.test"});
     expect(alias.statusCode).toBe(200);expect(alias.json().user.username).toBe(username);
     expect(alias.headers["cache-control"]).toBe("no-store");expect(alias.headers["x-ratelimit-limit"]).toBe("240");
     expect((await request("/%61pi/me",ip,"GET",{cookie,origin:"https://unrelated.invalid"})).statusCode).toBe(403);
     const post=(origin:string, contentType:string)=>app.inject({method:"POST",url:"/%61pi/progress",remoteAddress:ip,
       headers:{cookie,origin,"content-type":contentType},payload:JSON.stringify({action:"tutorial",complete:true})});
     expect((await post("https://unrelated.invalid","application/json")).statusCode).toBe(403);
     expect((await post("https://pulsex.test","text/plain")).statusCode).toBe(415);
     expect((await request("/api/progress",ip,"GET",{cookie})).json().tutorial).toBe(false);
     expect((await post("https://pulsex.test","application/json")).statusCode).toBe(200);
     expect((await request("/api/progress",ip,"GET",{cookie})).json().tutorial).toBe(true);
   }finally{await db.player.deleteMany({where:{username}})}
 });
 it("limits the higher static budget rather than making it unlimited",async()=>{
   const ip="192.0.2.67";
   for(let n=0;n<6000;n++){
     const r=await request(asset,ip,"HEAD");
     expect(r.statusCode).toBe(200);
     if(n===5999)expect(r.headers["x-ratelimit-remaining"]).toBe("0");
   }
   expect((await request(asset,ip,"HEAD")).statusCode).toBe(429);
   expect((await request("/api/market",ip)).statusCode).toBe(200);
 },60000);
});
