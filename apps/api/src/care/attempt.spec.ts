import { isUUID } from "class-validator";
import { recordId } from "./attempt";

const ATTEMPT = "3f0c2d4e-6a51-4c7b-9a52-0d5b7f1e2a34";

describe("identificador da tentativa", () => {
  it("é sempre o mesmo para a mesma tentativa do mesmo autor", () => {
    const id = recordId(ATTEMPT, "medication", "lucia", "ana");
    expect(isUUID(id)).toBe(true);
    expect(recordId(ATTEMPT.toUpperCase(), "medication", "lucia", "ana")).toBe(id);
  });

  it("muda com o autor, a pessoa e o tipo, e nunca é o número enviado", () => {
    const ids = [
      ATTEMPT,
      recordId(ATTEMPT, "medication", "lucia", "ana"),
      recordId(ATTEMPT, "medication", "lucia", "bia"),
      recordId(ATTEMPT, "medication", "jorge", "ana"),
      recordId(ATTEMPT, "task", "lucia", "ana"),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sem tentativa, sorteia um novo a cada vez", () => {
    expect(recordId(undefined, "person", "ana")).not.toBe(recordId(undefined, "person", "ana"));
  });
});
