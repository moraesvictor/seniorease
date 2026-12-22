import { Injectable, NotFoundException } from "@nestjs/common";
import type { CareMedicationVersion, Prisma } from "@prisma/client";
import {
  dayBounds,
  DOSE_NOW_MINUTES,
  localDate,
  type Medication,
  type MedicationInput,
} from "@seniorease/domain";
import { PrismaService } from "../prisma/prisma.service";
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

  async create(actorId: string, personId: string, input: MedicationInput): Promise<Medication> {
    return this.access.change(actorId, personId, "manage", async (tx) => {
      const { id } = await tx.careMedication.create({ data: { personId } });
      const effectiveFrom = new Date(Date.now() - DOSE_NOW_MINUTES * 60_000);
      await this.events.record(tx, { personId, actorId }, "medication_created", input.name);
      return this.toMedication(personId, await this.addVersion(tx, id, input, effectiveFrom));
    });
  }

  async update(actorId: string, personId: string, id: string, input: MedicationInput): Promise<Medication> {
    return this.access.change(actorId, personId, "manage", async (tx) => {
      const current = await this.current(tx, personId, id);
      const { name, instructions, times, weekdays } = this.normalize(input);
      const unchanged =
        current.name === name &&
        current.instructions === instructions &&
        current.times.join() === times.join() &&
        current.weekdays.join() === weekdays.join();
      if (unchanged) return this.toMedication(personId, current);

      const now = new Date();
      await tx.careMedicationVersion.update({ where: { id: current.id }, data: { effectiveUntil: now } });
      await this.events.record(tx, { personId, actorId }, "medication_updated", name);
      return this.toMedication(personId, await this.addVersion(tx, id, input, now));
    });
  }

  async remove(actorId: string, personId: string, id: string): Promise<void> {
    await this.access.change(actorId, personId, "manage", async (tx, { person }) => {
      const current = await this.current(tx, personId, id);
      const now = new Date();
      const { start } = dayBounds(localDate(now, person.timeZone), person.timeZone);
      await tx.careMedication.update({ where: { id }, data: { removedAt: now } });
      await tx.careMedicationVersion.updateMany({
        where: { medicationId: id, OR: [{ id: current.id }, { effectiveUntil: { gt: start } }] },
        data: { effectiveUntil: start },
      });
      await this.events.record(tx, { personId, actorId }, "medication_removed", current.name);
    });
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
    effectiveFrom: Date,
  ): Promise<CareMedicationVersion> {
    return tx.careMedicationVersion.create({
      data: { medicationId, ...this.normalize(input), effectiveFrom },
    });
  }

  private normalize({ name, instructions, times, weekdays }: MedicationInput): MedicationInput {
    return { name, instructions, times: [...times].sort(), weekdays: [...weekdays].sort() };
  }

  private toMedication(personId: string, version: CareMedicationVersion): Medication {
    const { medicationId: id, name, instructions, times, weekdays } = version;
    return { id, personId, name, instructions, times, weekdays };
  }
}
