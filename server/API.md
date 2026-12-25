# PulseX HTTP and WebSocket contract

Same-origin JSON. Public market clock: `GET /api/market` returns `{seed:string,tick:number,count:number,revision:1}`. `/ws` opens with that full clock as `{type:'snapshot',...clock}`, then `{type:'tick',...clock}` each second; no coin arrays over the wire. Reconnect obtains fresh snapshot. Each seed/tick is reconstructible using shared engine. `GET /healthz` returns 200 when API and PostgreSQL are ready.

`GET /api/me` → `{user:null,progress:null}` for anonymous or `{user:{id,username},progress}` for signed-in. `POST /api/auth/register` and `/api/auth/login` with `{username,password}` return same signed-in response and set HttpOnly cookie. `POST /api/auth/logout` with `{}` returns `{ok:true}`. Username 3–32 ASCII letters/digits/underscore/hyphen, password 10–128 chars. No email. Reads/writes never use another user's ID. JSON POST mutations require `Content-Type: application/json`, same origin (also enforced on WS when browser supplies Origin); clients use same-origin relative URLs. The application sends an optional `X-PulseX-Actor` assertion on account mutations to prevent a stale browser tab from changing another active session. It is not a credential and never replaces the cookie. A mismatch returns HTTP 409 and the UI reloads the current identity.

`GET /api/progress` → progress; `POST /api/progress` → updated progress for these shapes (union):

- `{action:'watch'|'portfolio',coinId:string,enabled:boolean}`
- `{action:'note',coinId:string,text:string}` (empty removes note, max 1000)
- `{action:'study',coinId:string}` (once)
- `{action:'investigate',caseId:string,optionIndex:number}` (first answer recorded, server marks correct, once; option index matches engine case choices)
- `{action:'saveReplay',label:string,seed:string,tick:number}` and `{action:'deleteReplay',id:string}`
- `{action:'settings',language:'ru'|'en',lowPower:boolean,layout:'default'|'compact'|'wide'}`
- `{action:'tutorial',complete:true}`
- `{action:'trade',id,revision,coinId,side,amount,limitPrice?}` — fictional buy/sell, detailed below.

Progress: `{watchlist:string[],portfolio:{coinId:string,initialPrice:number,addedTick:number}[],notes:Record<string,string>,studied:string[],investigations:{caseId:string,correct:boolean,xp:number,at:string}[],replays:{id:string,label:string,seed:string,tick:number}[],settings:{language:'ru'|'en',lowPower:boolean,layout:'default'|'compact'|'wide'},xp:number,level:number,tutorial:boolean}`. Level = 1+floor(xp/100). API errors `{error:string}` with appropriate HTTP status. No public admin, real token, payment or account export APIs.

## Persistence, deployment and testing

The world seed and wall-clock start are stored once in PostgreSQL. Restarts reuse both and a tick is the elapsed whole second; the deterministic engine supports random access up to 2³¹−1. Offline guests can reconstruct the market but cannot upload local XP. Live replay tick cannot exceed the current clock; custom/preset replay seeds accept at most 604800. Each saved investigation also records its verified kind for historical achievements.

Run `npm run db:generate` and `npm run db:migrate` with DATABASE_URL set before starting the API. Use a private database/application role, HTTPS at the reverse proxy and exact APP_ORIGIN. HTTP is accepted only for local testing. The web service never takes a client-supplied identity. Sessions last seven days; logout revokes the hashed token in the database. The unique normalized username has no recovery channel; do not enter personal information or reuse a real password.

Integration tests need an isolated, real PostgreSQL database with this schema migrated. Set PULSE_TEST_DATABASE_URL explicitly and run `npx vitest run server/backend.integration.test.ts`; the suite raises an error if it is not set and removes only its own generated players. A production database must not be used for tests.

**Shared browser identity changes.** The client sends `X-PulseX-Actor: <current player UUID>` on signed-in progress writes and logout. It is an optional consistency assertion, never a credential or a choice of player. A current cookie identifying a different player returns `409 {"error":"Account changed"}` without changing either account; obtain a new view with `GET /api/me`. Requests with no authenticated cookie cannot read or change private progress.

The rate limiter distinguishes the framework-matched public static handler from the API. Public asset reads have a separate bounded per-IP budget; account and WebSocket requests do not receive that exemption. Only successful content-hashed Vite assets are immutable; account state remains non-cacheable.

## Paper trading (v1.1)

Players get **500 nonredeemable SIM credits once**, not on each login or refresh. Running the new additive PostgreSQL migration preserves all existing watchlists, notes, XP and replays and initializes trading only for existing v1 records without that key. Registration initializes the same balance. A damaged trading record fails closed, not reset. No deposits, withdrawals, transfers, wallet addresses or real market integrations exist. Pages guests use a separate browser-local game, never uploaded into an authenticated account.

`GET /api/progress` includes `trading: {version, revision, cash, realized, fees, positions, history}`. Amounts shown as SIM dollars are fictional. Position `cost` is the remaining total cost basis. History is newest first, bounded to 100 fills. A receipt records amount, quantity, reference price, execution price, virtual fee, impact in basis points, realized P&L, and simulation time. The ordinary observation-only `portfolio` list remains separate.

Send `POST /api/progress` with `{action:"trade",id:"<unique order UUID>",revision:0,coinId:"<active simulated project>",side:"buy",amount:25,limitPrice:2.5}`. The example's 25 SIM includes the fee. For `side:"sell"`, amount is token quantity, up to 6 decimals, not value in dollars. Omit optional `limitPrice` for market execution. A supplied limit is only a guard: maximum execution price for a buy, minimum for a sale. The server independently computes the canonical virtual quote, liquidity impact and fee from its live world.

Successful accepted orders return the updated whole Progress. The PostgreSQL player lock and unique receipt index make confirmation atomic. Reusing an identical order ID and original intent is a no-op returning current progress even after eviction from visible history; changing that intent is a conflict. An order for a stale ledger revision is not executed. Get current state and ask the player to reconfirm instead of blindly resending. Buys require a currently listed project. An already-owned, archived position may be sold against its simulated terminal market reference.

Errors: 400 invalid or too-small order, 401 unauthenticated, 403 disallowed origin, 404 unavailable project, 409 conflicting ID/revision, insufficient balance, quantity, liquidity or price guard, 429 rate limit. Unexpected/unreadable account or market state is not silently repaired. Neither user-supplied prices, cash, ownership, world timestamps nor target player IDs are accepted.
