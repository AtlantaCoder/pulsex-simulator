CREATE TABLE "Player" ("id" uuid NOT NULL, "username" varchar(32) NOT NULL, "passwordHash" varchar(256) NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Player_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Player_username_key" ON "Player"("username");
CREATE TABLE "PlayerState" ("playerId" uuid NOT NULL, "data" jsonb NOT NULL, CONSTRAINT "PlayerState_pkey" PRIMARY KEY ("playerId"), CONSTRAINT "PlayerState_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE);
CREATE TABLE "Session" ("digest" char(64) NOT NULL, "playerId" uuid NOT NULL, "expiresAt" timestamp(3) NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Session_pkey" PRIMARY KEY ("digest"), CONSTRAINT "Session_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE);
CREATE INDEX "Session_playerId_idx" ON "Session"("playerId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE TABLE "World" ("id" varchar(32) NOT NULL, "seed" varchar(64) NOT NULL, "startedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "World_pkey" PRIMARY KEY ("id"));
