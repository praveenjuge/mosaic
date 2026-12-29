-- Accounts and sessions, which used to live in Clerk. The tables and columns
-- are Better Auth's own (`src/server/auth.ts`), so their names follow its
-- schema rather than the rest of this database. sites.user_id holds user.id:
-- accounts imported from Clerk keep their Clerk id, so no site row changes.
CREATE TABLE "user" (
  "id"            TEXT    NOT NULL PRIMARY KEY,
  "name"          TEXT    NOT NULL,
  "email"         TEXT    NOT NULL UNIQUE,
  "emailVerified" INTEGER NOT NULL,
  "image"         TEXT,
  "createdAt"     DATE    NOT NULL,
  "updatedAt"     DATE    NOT NULL
);

CREATE TABLE "session" (
  "id"        TEXT NOT NULL PRIMARY KEY,
  "expiresAt" DATE NOT NULL,
  "token"     TEXT NOT NULL UNIQUE,
  "createdAt" DATE NOT NULL,
  "updatedAt" DATE NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId"    TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
);
CREATE INDEX "session_userId_idx" ON "session" ("userId");

CREATE TABLE "account" (
  "id"                    TEXT NOT NULL PRIMARY KEY,
  "accountId"             TEXT NOT NULL,
  "providerId"            TEXT NOT NULL,
  "userId"                TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "accessToken"           TEXT,
  "refreshToken"          TEXT,
  "idToken"               TEXT,
  "accessTokenExpiresAt"  DATE,
  "refreshTokenExpiresAt" DATE,
  "scope"                 TEXT,
  "password"              TEXT,
  "createdAt"             DATE NOT NULL,
  "updatedAt"             DATE NOT NULL
);
CREATE INDEX "account_userId_idx" ON "account" ("userId");

-- Pending sign-in codes, stored hashed.
CREATE TABLE "verification" (
  "id"         TEXT NOT NULL PRIMARY KEY,
  "identifier" TEXT NOT NULL,
  "value"      TEXT NOT NULL,
  "expiresAt"  DATE NOT NULL,
  "createdAt"  DATE NOT NULL,
  "updatedAt"  DATE NOT NULL
);
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");

-- Better Auth's per-IP request limits.
CREATE TABLE "rateLimit" (
  "id"          TEXT    NOT NULL PRIMARY KEY,
  "key"         TEXT    NOT NULL UNIQUE,
  "count"       INTEGER NOT NULL,
  "lastRequest" BIGINT  NOT NULL
);

-- Sign-in codes requested per inbox and sent by the whole service
-- (`src/server/sign-in-limits.ts`). limit_key is a hash of the address, so
-- addresses without an account are never stored.
CREATE TABLE sign_in_code_limits (
  scope        TEXT    NOT NULL,
  limit_key    TEXT    NOT NULL,
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL CHECK (count >= 0),
  PRIMARY KEY (scope, limit_key)
);
