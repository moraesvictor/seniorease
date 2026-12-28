import { describe, expect, it } from "vitest";
import {
  canRemoveMember,
  canUndoConfirmation,
  decideCareAccess,
  type CareAction,
  type CareDecision,
  type CareRelation,
} from "./care-permissions";

const stranger: CareRelation = { kind: "stranger" };
const managed: CareRelation = { kind: "self", managed: true };
const unmanaged: CareRelation = { kind: "self", managed: false };
const responsible: CareRelation = { kind: "member", role: "responsible" };
const supporter: CareRelation = { kind: "member", role: "supporter" };

const actions: CareAction[] = ["read", "manage", "administer", "history", "claim", "confirm", "snooze"];

function access(allowed: CareAction[], otherwise: CareDecision = "hidden"): Record<CareAction, CareDecision> {
  const entries = actions.map((action) => [action, allowed.includes(action) ? "allowed" : otherwise]);
  return Object.fromEntries(entries) as Record<CareAction, CareDecision>;
}

describe("decideCareAccess", () => {
  it.each<[string, CareRelation, Record<CareAction, CareDecision>]>([
    ["desconhecido", stranger, access([])],
    ["pessoa cuidada", managed, access(["read", "confirm", "snooze"], "forbidden")],
    ["pessoa sem responsável", unmanaged, access(["read", "confirm", "snooze", "manage"], "forbidden")],
    ["responsável", responsible, access(["read", "confirm", "claim", "history", "manage", "administer"], "forbidden")],
    ["apoio", supporter, access(["read", "confirm", "claim", "history"], "forbidden")],
  ])("%s", (_name, relation, expected) => {
    for (const [action, decision] of Object.entries(expected)) {
      expect(decideCareAccess(relation, action as CareAction)).toBe(decision);
    }
  });

  it("deixa a pessoa desfazer só quando ninguém é responsável por ela, e nunca mexer na rede", () => {
    expect(canRemoveMember(managed, false)).toBe(false);
    expect(canUndoConfirmation(managed, true)).toBe(false);
    expect(canUndoConfirmation(managed, false)).toBe(false);
    expect(canUndoConfirmation(unmanaged, true)).toBe(true);
  });

  it("deixa quem é responsável desfazer a confirmação de qualquer pessoa", () => {
    expect(canUndoConfirmation(responsible, false)).toBe(true);
  });

  it("limita o apoio ao que é dele", () => {
    expect(canRemoveMember(supporter, true)).toBe(true);
    expect(canRemoveMember(supporter, false)).toBe(false);
    expect(canUndoConfirmation(supporter, true)).toBe(true);
    expect(canUndoConfirmation(supporter, false)).toBe(false);
    expect(canRemoveMember(stranger, true)).toBe(false);
  });
});
