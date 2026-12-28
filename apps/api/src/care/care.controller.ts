import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser, type RequestUser } from "../auth/current-user.decorator";
import { DeviceAllowed } from "../auth/device-allowed.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CareDevicesService } from "./care-devices.service";
import { CareDosesService } from "./care-doses.service";
import { CareEventsService } from "./care-events.service";
import { CareIdPipe } from "./care-id.pipe";
import { CareInvitesService } from "./care-invites.service";
import { CareMedicationsService } from "./care-medications.service";
import { CareNetworkService } from "./care-network.service";
import { CareTasksService } from "./care-tasks.service";
import { CareTaskDto } from "./dto/care-task.dto";
import { ConfirmDoseDto, DoseKeyDto } from "./dto/dose.dto";
import { CodeDto, CreateInviteDto } from "./dto/invite.dto";
import { CreateMedicationDto, MedicationDto } from "./dto/medication.dto";
import { ReorderNetworkDto, UpdateMemberDto } from "./dto/network.dto";
import { ChangeTimeZoneDto, CreatePersonDto } from "./dto/person.dto";

type Actor = Pick<RequestUser, "userId">;

@Controller("care")
@UseGuards(JwtAuthGuard)
export class CareController {
  constructor(
    private readonly network: CareNetworkService,
    private readonly devices: CareDevicesService,
    private readonly invites: CareInvitesService,
    private readonly medications: CareMedicationsService,
    private readonly doses: CareDosesService,
    private readonly tasks: CareTasksService,
    private readonly events: CareEventsService,
  ) {}

  @Get("me")
  @DeviceAllowed()
  overview(@CurrentUser() actor: RequestUser) {
    return this.network.overview(actor.userId, actor.access);
  }

  @Post("people")
  createPerson(@CurrentUser() actor: Actor, @Body() dto: CreatePersonDto) {
    return this.network.createPerson(actor.userId, dto);
  }

  @Patch("people/:personId/time-zone")
  changeTimeZone(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: ChangeTimeZoneDto,
  ) {
    return this.network.changeTimeZone(actor.userId, personId, dto);
  }

  @Delete("people/:personId")
  @HttpCode(204)
  async deletePerson(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    await this.network.deletePerson(actor.userId, personId);
  }

  @Post("people/:personId/devices/pairing")
  createPairingCode(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    return this.devices.createCode(actor.userId, personId);
  }

  @Get("people/:personId/devices")
  listDevices(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    return this.devices.list(actor.userId, personId);
  }

  @Delete("people/:personId/devices/:deviceId")
  @HttpCode(204)
  async removeDevice(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("deviceId", CareIdPipe) deviceId: string,
  ) {
    await this.devices.remove(actor.userId, personId, deviceId);
  }

  @Post("invites")
  createInvite(@CurrentUser() actor: Actor, @Body() dto: CreateInviteDto) {
    return this.invites.create(actor.userId, dto);
  }

  @Post("invites/preview")
  @HttpCode(200)
  previewInvite(@CurrentUser() actor: Actor, @Body() dto: CodeDto) {
    return this.invites.preview(actor.userId, dto.code);
  }

  @Post("invites/accept")
  @HttpCode(200)
  acceptInvite(@CurrentUser() actor: Actor, @Body() dto: CodeDto) {
    return this.invites.accept(actor.userId, dto.code);
  }

  @Get("people/:personId/network")
  listNetwork(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    return this.network.network(actor.userId, personId);
  }

  @Patch("people/:personId/network")
  reorderNetwork(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: ReorderNetworkDto,
  ) {
    return this.network.reorder(actor.userId, personId, dto.memberIds);
  }

  @Patch("people/:personId/members/:memberId")
  updateMember(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("memberId", CareIdPipe) memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.network.updateMember(actor.userId, personId, memberId, dto);
  }

  @Delete("people/:personId/members/:memberId")
  @HttpCode(204)
  async removeMember(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("memberId", CareIdPipe) memberId: string,
  ) {
    await this.network.removeMember(actor.userId, personId, memberId);
  }

  @Get("people/:personId/medications")
  listMedications(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    return this.medications.list(actor.userId, personId);
  }

  @Post("people/:personId/medications")
  createMedication(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: CreateMedicationDto,
  ) {
    return this.medications.create(actor.userId, personId, dto);
  }

  @Put("people/:personId/medications/:medicationId")
  updateMedication(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("medicationId", CareIdPipe) medicationId: string,
    @Body() dto: MedicationDto,
  ) {
    return this.medications.update(actor.userId, personId, medicationId, dto);
  }

  @Delete("people/:personId/medications/:medicationId")
  @HttpCode(204)
  async removeMedication(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("medicationId", CareIdPipe) medicationId: string,
  ) {
    await this.medications.remove(actor.userId, personId, medicationId);
  }

  @Get("people/:personId/day")
  @DeviceAllowed()
  day(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Query("date") date?: string,
  ) {
    return this.doses.day(actor.userId, personId, date);
  }

  @Get("people/:personId/alarms")
  @DeviceAllowed()
  alarms(
    @CurrentUser() actor: RequestUser,
    @Param("personId", CareIdPipe) personId: string,
    @Query("days") days?: string,
  ) {
    return this.doses.alarms(actor, personId, days);
  }

  @Post("people/:personId/doses/confirm")
  @DeviceAllowed()
  @HttpCode(200)
  confirmDose(
    @CurrentUser() actor: RequestUser,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: ConfirmDoseDto,
  ) {
    return this.doses.confirm(actor, personId, dto);
  }

  @Post("people/:personId/doses/snooze")
  @DeviceAllowed()
  @HttpCode(200)
  snoozeDose(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: DoseKeyDto,
  ) {
    return this.doses.snooze(actor.userId, personId, dto);
  }

  @Get("people/:personId/history")
  history(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Query("cursor") cursor?: string,
  ) {
    return this.events.history(actor.userId, personId, cursor);
  }

  @Post("people/:personId/doses/undo")
  @HttpCode(200)
  undoDose(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: DoseKeyDto,
  ) {
    return this.doses.undo(actor.userId, personId, dto);
  }

  @Post("people/:personId/doses/claim")
  @HttpCode(200)
  claimDose(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: DoseKeyDto,
  ) {
    return this.doses.claim(actor.userId, personId, dto);
  }

  @Get("people/:personId/tasks")
  listTasks(@CurrentUser() actor: Actor, @Param("personId", CareIdPipe) personId: string) {
    return this.tasks.list(actor.userId, personId);
  }

  @Post("people/:personId/tasks")
  createTask(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Body() dto: CareTaskDto,
  ) {
    return this.tasks.create(actor.userId, {
      ownerId: personId,
      title: dto.title,
      stepInstructions: dto.stepInstructions,
      reminderAt: dto.reminderAt ? new Date(dto.reminderAt) : null,
      attemptId: dto.attemptId,
    });
  }

  @Delete("people/:personId/tasks/:taskId")
  @HttpCode(204)
  async removeTask(
    @CurrentUser() actor: Actor,
    @Param("personId", CareIdPipe) personId: string,
    @Param("taskId", CareIdPipe) taskId: string,
  ) {
    await this.tasks.remove(actor.userId, personId, taskId);
  }
}
