"use client";

import type { CareMember } from "@seniorease/domain";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { ApiError } from "@/lib/api-client";
import { careClient } from "@/modules/care/care-client";
import { joinNames } from "@/modules/care/care-text";
import { useCaredPerson, useFamily } from "@/modules/care/family/family-context";
import { sameName } from "@/modules/care/family/format";
import { ErrorNote, LoadError, PageTitle, whoIsResponsible } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";

function DeletePersonForm({ others }: { others: CareMember[] }) {
  const { person, explain } = useCaredPerson();
  const { overview, applyOverview, setDeletedPerson } = useFamily();
  const [typedName, setTypedName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { personId, name } = person;

  async function hasDisappeared(cause: unknown) {
    if (!(cause instanceof ApiError) || cause.status !== 404) return false;
    const current = await careClient.overview().catch(() => null);
    if (!current || current.caringFor.some((candidate) => candidate.personId === personId)) return false;
    setDeletedPerson({ name, byMe: false });
    applyOverview(current);
    return true;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isDeleting) return;
    if (!sameName(typedName, name)) {
      setError(`O nome não confere. Digite ${name} para excluir.`);
      return;
    }
    setError(null);
    setIsDeleting(true);
    try {
      await careClient.deletePerson(personId);
      setDeletedPerson({ name, byMe: true });
      if (overview) {
        const caringFor = overview.caringFor.filter((candidate) => candidate.personId !== personId);
        applyOverview({ ...overview, caringFor });
      }
    } catch (cause) {
      if (await hasDisappeared(cause)) return;
      setError(explain(cause));
      setIsDeleting(false);
    }
  }

  return (
    <>
      <section className="se-section" aria-labelledby="lost-heading">
        <h2 id="lost-heading">O que deixa de existir</h2>
        <ul className="fam-steps">
          <li>Remédios e horários</li>
          <li>Atividades</li>
          <li>Todo o histórico</li>
          <li>A rede de apoio e os convites</li>
          <li>O dia no celular de {name}</li>
        </ul>
        <p>
          {others.length > 0
            ? `${joinNames(others.map((member) => member.name))} também ${others.length > 1 ? "perdem" : "perde"} o acesso.`
            : "Ninguém mais acompanha esta pessoa."}
        </p>
        <p className="se-alert">Não dá para desfazer.</p>
      </section>

      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input
          label={`Para confirmar, digite o nome: ${name}`}
          type="text"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={typedName}
          onChange={(event) => setTypedName(event.target.value)}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <ButtonLink href="/family/person" variant="secondary">
            Não excluir
          </ButtonLink>
          <Button type="submit" variant="danger" aria-disabled={isDeleting}>
            {isDeleting ? "Excluindo..." : `Excluir ${name}`}
          </Button>
        </div>
      </form>
    </>
  );
}

export default function DeletePersonPage() {
  const { person, myUserId, canEdit } = useCaredPerson();
  const { data: members, error, reload } = useLoaded(careClient.network);

  return (
    <PageContainer>
      <PageTitle>Excluir {person.name}</PageTitle>
      {error && <LoadError message={error} onRetry={reload} />}
      {!members && !error && <Waiting label="Carregando" shape="form" />}
      {members && canEdit && <DeletePersonForm others={members.filter((member) => member.userId !== myUserId)} />}
      {members && !canEdit && (
        <>
          <p>{whoIsResponsible(members, `excluir ${person.name}`)}</p>
          <div className="se-actions">
            <ButtonLink href="/family/person" variant="secondary">
              Voltar para o cadastro
            </ButtonLink>
          </div>
        </>
      )}
    </PageContainer>
  );
}
