ALTER TABLE "care_medication_versions" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';

ALTER TABLE "care_dose_records" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';

ALTER TABLE "care_events" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
ADD COLUMN "doseTimeZone" TEXT;

CREATE INDEX "care_events_personId_at_idx" ON "care_events"("personId", "at");

UPDATE "care_medication_versions" AS version
SET "timeZone" = person."timeZone"
FROM "care_medications" AS medication
JOIN "users" AS person ON person."id" = medication."personId"
WHERE medication."id" = version."medicationId" AND person."timeZone" <> version."timeZone";

UPDATE "care_dose_records" AS record
SET "timeZone" = person."timeZone"
FROM "care_medications" AS medication
JOIN "users" AS person ON person."id" = medication."personId"
WHERE medication."id" = record."medicationId" AND person."timeZone" <> record."timeZone";
