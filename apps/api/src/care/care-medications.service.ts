import { GoneException, Injectable, NotFoundException } from "@nestjs/common";
import type { CareMedicationVersion, Prisma } from "@prisma/client";
import {
  dayBounds,
  DOSE_NOW_MINUTES,
  localDate,
  resumeInTimeZone,
  type Medication,
  type MedicationInput,
} from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";
import { alreadySaved, recordId } from "./attempt";
import { CareAccessService } from "./care-access.service";
import { CareEventsService } from "./care-events.service";

@Injectable()
export class CareMedicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CareAccessService,
    private readonly events: CareEventsService,
  ) {}

  async list(actorId: string, personId: string): Promise<Medication[]> {
    await this.access.check(actorId, personId, "read");
    const versions = await this.prisma.careMedicationVersion.findMany({
      where: { effectiveUntil: null, medication: { personId, removedAt: null } },
      orderBy: [{ medication: { createdAt: "asc" } }, { medicationId: "asc" }],
    });
    return versions.map((version) => this.toMedication(personId, version));
  }

  async create(
    actorId: string,
    personId: string,
    { attemptId, ...input }: MedicationInput & { attemptId?: string },
  ): Promise<Medication> {
    return this.access.change(actorId, personId, "manage", async (tx, { person }) => {
      const id = recordId(attemptId, "medication", personId, actorId);
      const saved = attemptId ? await tx.careMedication.findFirst({ where: { id, personId } }) : null;
      if (saved?.removedAt) {
        throw new GoneException("Este remédio já tinha sido salvo e foi removido depois. Cancele e cadastre de novo.");
      }
      if (saved) {
        const current = await this.current(tx, personId, id);
        if (this.isSame(current, input)) return this.toMedication(personId, current);
        throw alreadySaved("Este remédio já tinha sido salvo com outros dados.", { savedId: id });
      }
      await tx.careMedication.create({ data: { id, personId } });
      const effectiveFrom = new Date(Date.now() - DOSE_NOW_MINUTES * 60_000);
      await this.events.record(tx, { personId, actorId }, "medication_created", input.name);
      return this.toMedication(personId, await this.addVersion(tx, id, input, person.timeZone, effectiveFrom));
    });
  }

  async update(actorId: string, personId: string, id: string, input: MedicationInput): Promise<Medication> {
    return this.access.change(actorId, personId, "manage", async (tx, { person }) => {
      const current = await this.current(tx, personId, id);
      if (this.isSame(current, input)) return this.toMedication(personId, current);

      const now = new Date();
      await tx.careMedicationVersion.update({ where: { id: current.id }, data: { effectiveUntil: now } });
      await this.events.record(tx, { personId, actorId }, "medication_updated", input.name);
      return this.toMedication(personId, await this.addVersion(tx, id, input, person.timeZone, now));
    });
  }

  async remove(actorId: string, personId: string, id: string): Promise<void> {
    await this.access.change(actorId, personId, "manage", async (tx, { person }) => {
      const current = await this.current(tx, personId, id);
      const now = new Date();
      const today = localDate(now, person.timeZone);
      await tx.careMedication.update({ where: { id }, data: { removedAt: now } });
      const versions = await tx.careMedicationVersion.findMany({ where: { medicationId: id } });
      for (const { id: versionId, timeZone, effectiveUntil } of versions) {
        const { start } = dayBounds(today, timeZone);
        if (effectiveUntil && effectiveUntil <= start) continue;
        await tx.careMedicationVersion.update({ where: { id: versionId }, data: { effectiveUntil: start } });
      }
      await this.events.record(tx, { personId, actorId }, "medication_removed", current.name);
    });
  }

  async moveToTimeZone(tx: Prisma.TransactionClient, personId: string, timeZone: string): Promise<void> {
    const now = new Date();
    const versions = await tx.careMedicationVersion.findMany({
      where: { effectiveUntil: null, medication: { personId, removedAt: null } },
    });
    for (const { id, ...version } of versions) {
      const effectiveFrom = resumeInTimeZone(now, version.timeZone, timeZone, version.effectiveFrom);
      await tx.careMedicationVersion.update({ where: { id }, data: { effectiveUntil: now } });
      await tx.careMedicationVersion.create({ data: { ...version, timeZone, effectiveFrom } });
    }
  }

  private async current(tx: Prisma.TransactionClient, personId: string, medicationId: string) {
    const version = await tx.careMedicationVersion.findFirst({
      where: { medicationId, effectiveUntil: null, medication: { personId, removedAt: null } },
    });
    if (!version) throw new NotFoundException("Remédio não encontrado.");
    return version;
  }

  private addVersion(
    tx: Prisma.TransactionClient,
    medicationId: string,
    input: MedicationInput,
    timeZone: string,
    effectiveFrom: Date,
  ): Promise<CareMedicationVersion> {
    return tx.careMedicationVersion.create({
      data: { medicationId, ...this.normalize(input), timeZone, effectiveFrom },
    });
  }

  private isSame(current: CareMedicationVersion, input: MedicationInput): boolean {
    const { name, instructions, times, weekdays } = this.normalize(input);
    return (
      current.name === name &&
      current.instructions === instructions &&
      current.times.join() === times.join() &&
      current.weekdays.join() === weekdays.join()
    );
  }

  private normalize({ name, instructions, times, weekdays }: MedicationInput): MedicationInput {
    return { name, instructions, times: [...times].sort(), weekdays: [...weekdays].sort() };
  }

  private toMedication(personId: string, version: CareMedicationVersion): Medication {
    const { medicationId: id, name, instructions, times, weekdays } = version;
    return { id, personId, name, instructions, times, weekdays };
  }
}
