"use client";

import type { CareMember, PairedDevice } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { careClient } from "@/modules/care/care-client";
import { joinNames } from "@/modules/care/care-text";
import { DeletePersonSection } from "@/modules/care/family/delete-person-section";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { LeaveDialog, useLeaveNetwork } from "@/modules/care/family/leave-network";
import { ErrorNote, LoadError, PageTitle, roleLabel, whoIsResponsible } from "@/modules/care/family/ui";
import { useConnectedPhones } from "@/modules/care/family/use-connected-phones";
import { useLoaded } from "@/modules/care/family/use-loaded";

function describePhones(phones: PairedDevice[]) {
  if (phones.length === 0) return "Nenhum celular conectado ainda.";
  return `${phones.length > 1 ? "Conectados" : "Conectado"}: ${joinNames(phones.map(({ label }) => label))}.`;
}

function PhoneSection({ members }: { members: CareMember[] }) {
  const { person, canEdit } = useCaredPerson();
  const phones = useConnectedPhones();
  return (
    <Card as="section" className="se-section" aria-labelledby="phone-heading">
      <h2 id="phone-heading">Celular conectado</h2>
      {canEdit ? (
        <>
          {phones && <p>{describePhones(phones)}</p>}
          {phones?.length !== 0 && (
            <p>
              Perdeu ou trocou de celular? Desconecte o antigo e ele para de mostrar o dia de {person.name}. Remédios e
              histórico continuam guardados.
            </p>
          )}
          <div className="se-actions">
            <ButtonLink href="/family/device" variant="secondary">
              Conectar ou desconectar celular
            </ButtonLink>
          </div>
        </>
      ) : (
        <p>{whoIsResponsible(members, "conectar ou desconectar o celular")}</p>
      )}
    </Card>
  );
}

function OnlyResponsible() {
  const { person } = useCaredPerson();
  return (
    <>
      <p>
        Você é a única pessoa responsável por {person.name}. Antes de sair, escolha outra pessoa responsável: na rede de
        apoio, toque em Mudar e escolha Responsável, ou convide alguém.
      </p>
      <p>Se ninguém vai continuar, você pode excluir {person.name}, no fim desta tela.</p>
      <div className="se-actions">
        <ButtonLink href="/family/network" variant="secondary">
          Escolher outra pessoa responsável
        </ButtonLink>
      </div>
    </>
  );
}

function LeaveSection({ members, onRefused }: { members: CareMember[]; onRefused: () => void }) {
  const { person, myUserId, explain } = useCaredPerson();
  const router = useRouter();
  const leaveNetwork = useLeaveNetwork();
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLeaving = useRef(false);
  const cancel = useCallback(() => setIsAsking(false), []);
  const me = members.find((member) => member.userId === myUserId);
  const isOnlyResponsible =
    me?.role === "responsible" && !members.some((member) => member !== me && member.role === "responsible");

  async function leave(member: CareMember) {
    setIsAsking(false);
    if (isLeaving.current) return;
    isLeaving.current = true;
    setError(null);
    try {
      await leaveNetwork(member);
      router.push("/family");
    } catch (cause) {
      setError(explain(cause));
      onRefused();
    } finally {
      isLeaving.current = false;
    }
  }

  return (
    <Card as="section" className="se-section" aria-labelledby="leave-heading">
      <h2 id="leave-heading">Parar de acompanhar</h2>
      {isOnlyResponsible ? (
        <OnlyResponsible />
      ) : (
        <>
          <p>
            Você sai da rede de apoio e deixa de ver o dia de {person.name}. Nada é apagado, e as outras pessoas da rede
            continuam acompanhando.
          </p>
          {me && (
            <div className="se-actions">
              <Button variant="secondary" onClick={() => setIsAsking(true)}>
                Sair da rede
              </Button>
            </div>
          )}
        </>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {isAsking && me && <LeaveDialog onConfirm={() => void leave(me)} onCancel={cancel} />}
    </Card>
  );
}

export default function PersonPage() {
  const { person, canEdit } = useCaredPerson();
  const { data: members, error, reload } = useLoaded(careClient.network);

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Cadastro de {person.name}</PageTitle>
        <p className="se-lead">
          Seu papel: {roleLabel(person.role)}.{" "}
          {canEdit
            ? "Aqui você conecta ou desconecta o celular, para de acompanhar ou exclui a pessoa."
            : "Aqui você pode parar de acompanhar."}
        </p>
      </div>
      {error && <LoadError message={error} onRetry={reload} />}
      {!members && !error && <p role="status">Carregando o cadastro...</p>}
      {members && (
        <>
          <PhoneSection members={members} />
          <LeaveSection members={members} onRefused={() => void reload()} />
          <DeletePersonSection members={members} />
        </>
      )}
    </PageContainer>
  );
}
