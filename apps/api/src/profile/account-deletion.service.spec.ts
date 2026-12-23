import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import type { CareAttemptsService } from "../care/care-attempts.service";
import type { CareNetworkService } from "../care/care-network.service";
import type { PrismaService } from "../prisma/prisma.service";
import { AccountDeletionService } from "./account-deletion.service";

const passwordHash = bcrypt.hashSync("senha-da-ana", 4);
const withPassword = { email: "ana@example.com", passwordHash, googleSub: null };
const withGoogle = { email: "Ana@example.com", passwordHash: null, googleSub: "g-1" };
const membership = (personId: string, role = "responsible") => ({
  id: `m-${personId}`,
  personId,
  role,
  user: { name: "Ana" },
  person: { name: personId },
});

function setup(user: object | null, memberships: object[] = [], shared: object[] = []) {
  const tx = {
    $queryRaw: jest.fn(),
    careMembership: { findMany: jest.fn().mockResolvedValueOnce(memberships).mockResolvedValue(shared) },
    careAttempt: { deleteMany: jest.fn() },
    user: { deleteMany: jest.fn() },
  };
  const known = jest.fn().mockResolvedValue(memberships);
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue(user) },
    careMembership: { findMany: known },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const attempts = { count: jest.fn() };
  const network = { detach: jest.fn() };
  const service = new AccountDeletionService(
    prisma as unknown as PrismaService,
    attempts as unknown as CareAttemptsService,
    network as unknown as CareNetworkService,
  );
  return { service, tx, known, attempts, network };
}

describe("AccountDeletionService", () => {
  it("exige a senha certa e não aceita o email no lugar", async () => {
    const { service, tx, attempts } = setup(withPassword);
    for (const proof of [{}, { password: "errada" }, { email: "ana@example.com" }]) {
      await expect(service.delete("ana", proof)).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
    await service.delete("ana", { password: "senha-da-ana" });
    expect(tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: "ana" } });
    expect(attempts.count).toHaveBeenCalledWith("delete:ana", 5);
  });

  it("pede o email quando a conta é só do Google", async () => {
    const { service, tx } = setup(withGoogle);
    for (const proof of [{}, { email: "outra@example.com" }, { password: "ana@example.com" }]) {
      await expect(service.delete("ana", proof)).rejects.toBeInstanceOf(ForbiddenException);
    }
    await service.delete("ana", { email: " ana@EXAMPLE.com " });
    expect(tx.user.deleteMany).toHaveBeenCalled();
  });

  it("nunca exclui uma pessoa sem conta nem uma conta que não existe", async () => {
    const person = setup({ email: null, passwordHash: null, googleSub: null });
    await expect(person.service.delete("lucia", { email: "" })).rejects.toBeInstanceOf(ForbiddenException);
    const missing = setup(null);
    await expect(missing.service.delete("ana", {})).rejects.toBeInstanceOf(NotFoundException);
  });

  it("diz quem ficaria sem responsável e não muda nada", async () => {
    const memberships = [membership("Lúcia"), membership("Jorge"), membership("Rita"), membership("Davi", "supporter")];
    const { service, tx, network } = setup(withPassword, memberships, [{ personId: "Rita" }]);
    const failure = await service.delete("ana", { password: "senha-da-ana" }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ConflictException);
    expect((failure as ConflictException).getResponse()).toMatchObject({
      message: expect.stringContaining("Lúcia e Jorge"),
      people: [
        { personId: "Lúcia", name: "Lúcia" },
        { personId: "Jorge", name: "Jorge" },
      ],
    });
    expect(network.detach).not.toHaveBeenCalled();
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });

  it("sai de cada rede antes de excluir", async () => {
    const { service, tx, network } = setup(withPassword, [membership("Davi", "supporter")]);
    await service.delete("ana", { password: "senha-da-ana" });
    expect(network.detach).toHaveBeenCalledWith(tx, "ana", expect.objectContaining({ personId: "Davi" }));
  });

  it("tenta de novo quando uma pessoa é cadastrada no meio do caminho", async () => {
    const { service, tx, known } = setup(withPassword, [membership("Lúcia")]);
    known.mockResolvedValue([]);
    tx.careMembership.findMany.mockReset().mockResolvedValue([membership("Lúcia")]);
    await expect(service.delete("ana", { password: "senha-da-ana" })).rejects.toBeInstanceOf(ConflictException);
    expect(known).toHaveBeenCalledTimes(3);
    expect(tx.user.deleteMany).not.toHaveBeenCalled();
  });
});
