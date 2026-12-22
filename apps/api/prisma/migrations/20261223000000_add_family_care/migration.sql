ALTER TABLE "users" ADD COLUMN     "careConsentAt" TIMESTAMP(3),
ADD COLUMN     "timeZone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
ALTER COLUMN "email" DROP NOT NULL;

CREATE TABLE "care_memberships" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "delayMinutes" INTEGER NOT NULL DEFAULT 15,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_memberships_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_invites" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "relationship" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedById" TEXT,

    CONSTRAINT "care_invites_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_pairing_codes" (
    "personId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_pairing_codes_pkey" PRIMARY KEY ("personId")
);

CREATE TABLE "care_devices" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "pairedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "care_devices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_attempts" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "windowStartedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "care_attempts_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "care_medications" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "care_medications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_medication_versions" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "times" TEXT[],
    "weekdays" INTEGER[],
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveUntil" TIMESTAMP(3),

    CONSTRAINT "care_medication_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_dose_records" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "time" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "confirmedById" TEXT,
    "confirmedByName" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "claimedById" TEXT,
    "claimedByName" TEXT,
    "claimedAt" TIMESTAMP(3),
    "snoozeCount" INTEGER NOT NULL DEFAULT 0,
    "snoozedAt" TIMESTAMP(3),

    CONSTRAINT "care_dose_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "care_events" (
    "id" TEXT NOT NULL,
    "sequence" BIGSERIAL NOT NULL,
    "personId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "actorIsPerson" BOOLEAN NOT NULL,
    "subject" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3),

    CONSTRAINT "care_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "care_memberships_userId_idx" ON "care_memberships"("userId");

CREATE UNIQUE INDEX "care_memberships_personId_userId_key" ON "care_memberships"("personId", "userId");

CREATE UNIQUE INDEX "care_invites_codeHash_key" ON "care_invites"("codeHash");

CREATE INDEX "care_invites_inviterId_idx" ON "care_invites"("inviterId");

CREATE INDEX "care_invites_personId_idx" ON "care_invites"("personId");

CREATE UNIQUE INDEX "care_pairing_codes_codeHash_key" ON "care_pairing_codes"("codeHash");

CREATE INDEX "care_pairing_codes_createdById_idx" ON "care_pairing_codes"("createdById");

CREATE INDEX "care_devices_personId_idx" ON "care_devices"("personId");

CREATE INDEX "care_attempts_windowStartedAt_idx" ON "care_attempts"("windowStartedAt");

CREATE INDEX "care_medications_personId_idx" ON "care_medications"("personId");

CREATE INDEX "care_medication_versions_medicationId_idx" ON "care_medication_versions"("medicationId");

CREATE UNIQUE INDEX "care_dose_records_medicationId_scheduledFor_key" ON "care_dose_records"("medicationId", "scheduledFor");

CREATE UNIQUE INDEX "care_events_sequence_key" ON "care_events"("sequence");

CREATE INDEX "care_events_personId_sequence_idx" ON "care_events"("personId", "sequence");

ALTER TABLE "care_memberships" ADD CONSTRAINT "care_memberships_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_memberships" ADD CONSTRAINT "care_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_invites" ADD CONSTRAINT "care_invites_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_invites" ADD CONSTRAINT "care_invites_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_pairing_codes" ADD CONSTRAINT "care_pairing_codes_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_pairing_codes" ADD CONSTRAINT "care_pairing_codes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_devices" ADD CONSTRAINT "care_devices_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_medications" ADD CONSTRAINT "care_medications_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_medication_versions" ADD CONSTRAINT "care_medication_versions_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "care_medications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_dose_records" ADD CONSTRAINT "care_dose_records_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "care_medications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "care_events" ADD CONSTRAINT "care_events_personId_fkey" FOREIGN KEY ("personId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "care_memberships" ADD CONSTRAINT "care_memberships_role_check" CHECK ("role" IN ('responsible', 'supporter'));
ALTER TABLE "care_memberships" ADD CONSTRAINT "care_memberships_not_self_check" CHECK ("personId" <> "userId");
ALTER TABLE "care_invites" ADD CONSTRAINT "care_invites_role_check" CHECK ("role" IN ('responsible', 'supporter'));
CREATE UNIQUE INDEX "care_medication_versions_current_key" ON "care_medication_versions"("medicationId") WHERE "effectiveUntil" IS NULL;

CREATE FUNCTION "care_events_refuse_update"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'care_events is append only';
END;
$$;
CREATE TRIGGER "care_events_append_only" BEFORE UPDATE ON "care_events" FOR EACH ROW EXECUTE FUNCTION "care_events_refuse_update"();
