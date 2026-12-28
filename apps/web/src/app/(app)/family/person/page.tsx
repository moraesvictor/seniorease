"use client";

import type { CareMember } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { joinNames } from "@/modules/care/care-text";
import { DeletePersonSection } from "@/modules/care/family/delete-person-section";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { LeaveDialog, useLeaveNetwork } from "@/modules/care/family/leave-network";
import { ErrorNote, LoadError, PageTitle, roleLabel, whoIsResponsible } from "@/modules/care/family/ui";
import { useConnectedPhones } from "@/modules/care/family/use-connected-phones";
import { useLoaded } from "@/modules/care/family/use-loaded";

type ConnectedPhones = Pick<ReturnType<typeof useConnectedPhones>, "phones" | "error">;

function phoneTask({ phones }: ConnectedPhones) {
  if (!phones) return "cuida do celular";
  if (phones.length === 0) return "conecta o celular";
  return phones.length > 1 ? "desconecta os celulares" : "desconecta o celular";
}

function PhoneStatus({ phones, error }: ConnectedPhones) {
  const { person } = useCaredPerson();
  if (!phones) return error ? <p>Não deu para conferir o celular agora.</p> : null;
  if (phones.length === 0) return <p>Nenhum celular conectado.</p>;
  return (
    <>
      <p>
        {phones.length > 1 ? "Conectados" : "Conectado"}: {joinNames(phones.map(({ label }) => label))}.
      </p>
      <p>
        {phones.length > 1
          ? `O celular desconectado para de mostrar o dia de ${person.name}. Para conectar outro, desconecte todos.`
          : `Perdeu ou vai trocar de celular? Desconecte este e ele para de mostrar o dia de ${person.name}. A opção de conectar outro aparece em seguida.`}
      </p>
    </>
  );
}

function PhoneLink({ phones, error }: ConnectedPhones) {
  if (!phones && !error) return null;
  let label = "Ver celular";
  if (phones) label = phones.length === 0 ? "Conectar celular" : phones.length > 1 ? "Desconectar celulares" : "Desconectar celular";
  return (
    <div className="se-actions">
      <ButtonLink href="/family/device" variant="secondary">
        {label}
      </ButtonLink>
    </div>
  );
}

function PhoneSection({ members, ...connected }: ConnectedPhones & { members: CareMember[] }) {
  const { person, canEdit } = useCaredPerson();
  return (
    <Card as="section" className="se-section" aria-labelledby="phone-heading">
      <h2 id="phone-heading">Celular de {person.name}</h2>
      {canEdit ? (
        <>
          <PhoneStatus {...connected} />
          <PhoneLink {...connected} />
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
  const { phones, error: phonesError } = useConnectedPhones();
  const { data: members, error, reload } = useLoaded(careClient.network);
  const isReady = members !== null && (!canEdit || phones !== null || phonesError !== null);

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Cadastro de {person.name}</PageTitle>
        <p className="se-lead">
          Seu papel: {roleLabel(person.role)}.{" "}
          {canEdit
            ? `Aqui você ${phoneTask({ phones, error: phonesError })}, para de acompanhar ou exclui a pessoa.`
            : "Aqui você pode parar de acompanhar."}
        </p>
      </div>
      {error && <LoadError message={error} onRetry={reload} />}
      {!isReady && !error && <Waiting label="Carregando o cadastro" shape="list" />}
      {isReady && (
        <>
          <PhoneSection members={members} phones={phones} error={phonesError} />
          <LeaveSection members={members} onRefused={() => void reload()} />
          <DeletePersonSection members={members} />
        </>
      )}
    </PageContainer>
  );
}
