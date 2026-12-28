"use client";

import type { CareMember } from "@seniorease/domain";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TrashIcon } from "@/components/ui/icons";
import { useCaredPerson } from "./family-context";
import { whoIsResponsible } from "./ui";

export function DeletePersonSection({ members }: { members: CareMember[] }) {
  const { person, canEdit } = useCaredPerson();
  return (
    <section className="se-section se-apart" aria-labelledby="delete-heading">
      <h2 id="delete-heading">Excluir {person.name}</h2>
      <p>{whoIsResponsible(members, `excluir ${person.name}`)}</p>
      {canEdit && (
        <>
          <p>Apaga remédios, atividades e histórico para toda a rede. A próxima tela explica antes de excluir.</p>
          <div className="se-actions">
            <ButtonLink href="/family/delete-person" className="se-button-danger-quiet">
              <TrashIcon />
              Excluir pessoa
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  );
}
