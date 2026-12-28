import type { CareRole } from "../entities/care";

export type CareAction = "read" | "manage" | "administer" | "history" | "claim" | "confirm" | "snooze";

export type CareRelation =
  | { kind: "self"; managed: boolean }
  | { kind: "member"; role: CareRole }
  | { kind: "stranger" };

export type CareDecision = "allowed" | "forbidden" | "hidden";

export function decideCareAccess(relation: CareRelation, action: CareAction): CareDecision {
  if (relation.kind === "stranger") return "hidden";
  if (action === "read" || action === "confirm") return "allowed";
  if (relation.kind === "self") {
    return action === "snooze" || (action === "manage" && !relation.managed) ? "allowed" : "forbidden";
  }
  if (action === "snooze") return "forbidden";
  return action === "claim" || action === "history" || relation.role === "responsible" ? "allowed" : "forbidden";
}

export function canRemoveMember(relation: CareRelation, isOwnMembership: boolean): boolean {
  return relation.kind === "member" && (isOwnMembership || relation.role === "responsible");
}

export function canUndoConfirmation(relation: CareRelation, isOwnConfirmation: boolean): boolean {
  return relation.kind === "self" ? !relation.managed : canRemoveMember(relation, isOwnConfirmation);
}
