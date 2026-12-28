"use client";

import type { CareMember } from "@seniorease/domain";
import { careClient } from "../care-client";
import { useCaredPerson } from "./family-context";
import { ConfirmAction } from "./ui";

export function useLeaveNetwork() {
  const { person, notify, reload } = useCaredPerson();

  return async (me: CareMember) => {
    await careClient.removeMember(person.personId, me.id);
    notify(`Você saiu da rede de ${person.name}.`);
    await reload();
  };
}

export function LeaveDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const { person } = useCaredPerson();
  return (
    <ConfirmAction
      title="Sair da rede"
      description={`Você deixa de ver o dia de ${person.name}. Para voltar, vai precisar de um novo convite.`}
      confirmLabel="Sair"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
