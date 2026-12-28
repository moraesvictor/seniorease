import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { LoginDto } from "../auth/dto/login.dto";
import { RegisterDto } from "../auth/dto/register.dto";
import { deviceLabel } from "./device-label";
import { CareTaskDto } from "./dto/care-task.dto";
import { ConfirmDoseDto, DoseKeyDto } from "./dto/dose.dto";
import { CodeDto } from "./dto/invite.dto";
import { MedicationDto } from "./dto/medication.dto";
import { UpdateMemberDto } from "./dto/network.dto";
import { ChangeTimeZoneDto, CreatePersonDto } from "./dto/person.dto";

const ID = "3f0c2d4e-6a51-4c7b-9a52-0d5b7f1e2a34";

function invalidFields<T extends object>(type: new () => T, input: object): string[] {
  return validateSync(plainToInstance(type, input)).map((error) => error.property);
}

describe("entrada de remédios", () => {
  const valid = { name: " Losartana ", instructions: "Com água", times: ["08:00", "20:30"], weekdays: [0, 6] };

  it("aceita e limpa o texto", () => {
    expect(invalidFields(MedicationDto, valid)).toEqual([]);
    expect(plainToInstance(MedicationDto, valid).name).toBe("Losartana");
  });

  it.each([
    ["name", { name: "   " }],
    ["name", { name: "a".repeat(81) }],
    ["instructions", { instructions: "a".repeat(301) }],
    ["times", { times: [] }],
    ["times", { times: ["24:00"] }],
    ["times", { times: ["8:00"] }],
    ["times", { times: ["08:00", "08:00"] }],
    ["times", { times: "08:00" }],
    ["weekdays", { weekdays: [] }],
    ["weekdays", { weekdays: [7] }],
    ["weekdays", { weekdays: [1.5] }],
    ["weekdays", { weekdays: ["1"] }],
  ])("recusa %s inválido %j", (field, change) => {
    expect(invalidFields(MedicationDto, { ...valid, ...change })).toEqual([field]);
  });
});

describe("entrada da conta", () => {
  const valid = { name: " Ana ", email: " Ana@Example.com ", password: "senha-ficticia" };

  it("limpa o nome e o email", () => {
    expect(invalidFields(RegisterDto, valid)).toEqual([]);
    expect(plainToInstance(RegisterDto, { ...valid, name: "A\u0000na" })).toMatchObject({
      name: "Ana",
      email: "Ana@Example.com",
    });
    expect(plainToInstance(LoginDto, valid).email).toBe("Ana@Example.com");
  });

  it.each([
    ["name", "   "],
    ["name", "\u0000\u0000\u0000"],
    ["name", "a".repeat(81)],
    ["name", ["Ana"]],
    ["email", "ana"],
    ["email", `${"a".repeat(300)}@example.com`],
    ["password", "curta"],
    ["password", "a".repeat(73)],
    ["password", "senha\u0000ficticia"],
  ])("recusa %s inválido", (field, value) => {
    expect(invalidFields(RegisterDto, { ...valid, [field]: value })).toEqual([field]);
  });

  it("recusa senha longa demais ao entrar", () => {
    expect(invalidFields(LoginDto, { ...valid, password: "a".repeat(1001) })).toEqual(["password"]);
  });
});

describe("outras entradas", () => {
  it("exige o consentimento da pessoa", () => {
    const person = { name: "Maria", relationship: "Mãe" };
    expect(invalidFields(CreatePersonDto, { ...person, consentConfirmed: true })).toEqual([]);
    expect(invalidFields(CreatePersonDto, { ...person, consentConfirmed: "true" })).toEqual(["consentConfirmed"]);
    expect(invalidFields(CreatePersonDto, person)).toEqual(["consentConfirmed"]);
  });

  it("usa o horário de Brasília quando nenhum fuso é informado e recusa o que não existe", () => {
    const person = { name: "Maria", relationship: "Mãe", consentConfirmed: true };
    expect(plainToInstance(CreatePersonDto, person).timeZone).toBe("America/Sao_Paulo");
    expect(invalidFields(CreatePersonDto, { ...person, timeZone: "America/Manaus" })).toEqual([]);
    expect(invalidFields(CreatePersonDto, { ...person, timeZone: "Marte" })).toEqual(["timeZone"]);
    expect(invalidFields(ChangeTimeZoneDto, {})).toEqual(["timeZone"]);
  });

  it("entende o código com espaços, traços e letras minúsculas", () => {
    expect(plainToInstance(CodeDto, { code: " abcd-ef23 " }).code).toBe("ABCDEF23");
    expect(invalidFields(CodeDto, { code: "abc" })).toEqual(["code"]);
    expect(invalidFields(CodeDto, { code: ["ABCDEF23"] })).toEqual(["code"]);
  });

  it("recusa horário de dose impossível", () => {
    const dose = (scheduledFor: string) => invalidFields(DoseKeyDto, { medicationId: ID, scheduledFor });
    expect(dose("2026-12-22T11:00:00.000Z")).toEqual([]);
    expect(dose("2026-13-22T11:00:00.000Z")).toEqual(["scheduledFor"]);
    expect(dose("amanhã")).toEqual(["scheduledFor"]);
  });

  it("aceita a hora em que a pessoa tomou, e só se for uma hora de verdade", () => {
    const confirm = (takenAt?: unknown) =>
      invalidFields(ConfirmDoseDto, { medicationId: ID, scheduledFor: "2026-12-22T11:00:00.000Z", takenAt });
    expect(confirm()).toEqual([]);
    expect(confirm(null)).toEqual([]);
    expect(confirm("2026-12-22T11:05:00.000Z")).toEqual([]);
    for (const invalid of ["", "agora", "2026-12-22", "2026-13-22T11:00:00.000Z", 1, ["2026-12-22T11:05:00.000Z"]]) {
      expect(confirm(invalid)).toEqual(["takenAt"]);
    }
  });

  it("limita a espera e o papel", () => {
    expect(invalidFields(UpdateMemberDto, { delayMinutes: 0 })).toEqual([]);
    expect(invalidFields(UpdateMemberDto, { role: "supporter" })).toEqual([]);
    expect(invalidFields(UpdateMemberDto, {})).toEqual(["delayMinutes"]);
    expect(invalidFields(UpdateMemberDto, { role: null })).toContain("role");
    expect(invalidFields(UpdateMemberDto, { delayMinutes: 1441 })).toEqual(["delayMinutes"]);
  });

  it("recusa atividade sem etapa escrita", () => {
    expect(invalidFields(CareTaskDto, { title: "Caminhar", stepInstructions: ["Calçar o tênis"] })).toEqual([]);
    expect(invalidFields(CareTaskDto, { title: "Caminhar", stepInstructions: [" "] })).toEqual(["stepInstructions"]);
    expect(invalidFields(CareTaskDto, { title: "Caminhar", stepInstructions: [] })).toEqual(["stepInstructions"]);
  });

  it.each([
    ["Mozilla/5.0 (Linux; Android 14; SM-A15) Mobile Safari", "Celular Android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", "iPhone"],
    ["Mozilla/5.0 (X11; Linux x86_64)", "Computador"],
    [undefined, "Celular"],
  ])("dá um nome ao aparelho %s", (agent, label) => {
    expect(deviceLabel(agent)).toBe(label);
  });
});
