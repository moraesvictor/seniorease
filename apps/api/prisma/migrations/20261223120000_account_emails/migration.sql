BEGIN;

CREATE TABLE "login_origins" (
    "userId" TEXT NOT NULL,
    "originHash" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_origins_pkey" PRIMARY KEY ("userId", "originHash")
);

LOCK TABLE "users" IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE "login_origins" ADD CONSTRAINT "login_origins_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "users" AS account
SET "email" = lower(account."email" COLLATE "C")
WHERE account."email" <> lower(account."email" COLLATE "C")
  AND octet_length(account."email") = char_length(account."email")
  AND NOT EXISTS (
    SELECT 1 FROM "users" AS other
    WHERE other."id" <> account."id"
      AND lower(other."email" COLLATE "C") = lower(account."email" COLLATE "C")
  );

CREATE INDEX "users_email_lower_idx" ON "users" (lower("email" COLLATE "C"));

COMMIT;
