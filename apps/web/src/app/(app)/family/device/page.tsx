"use client";

import type { PairedDevice } from "@seniorease/domain";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatDateTime } from "@/modules/care/family/format";
import { LinkedNote, LinkPhone } from "@/modules/care/family/link-phone";
import { ConfirmAction, ErrorNote, focusMainHeading, LoadError, PageTitle } from "@/modules/care/family/ui";
import { useConnectedPhones } from "@/modules/care/family/use-connected-phones";

function describe(name: string, canEdit: boolean, phones: PairedDevice[] | null) {
  if (!canEdit) return "Só quem é responsável pode conectar ou desconectar o celular.";
  if (!phones) return `Aqui fica o celular que mostra o dia de ${name}.`;
  if (phones.length === 0) return "Nenhum celular conectado.";
  if (phones.length === 1) return "Para trocar de celular, desconecte este. A opção de conectar outro aparece em seguida.";
  return "Para conectar outro celular, desconecte todos estes. A opção de conectar aparece em seguida.";
}

function useNewlyLinked(phones: PairedDevice[] | null) {
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(phones);

  useEffect(() => {
    if (previous.current?.length === 0 && phones?.[0]) setLinkedId(phones[0].id);
    previous.current = phones;
  }, [phones]);

  useEffect(() => {
    if (linkedId !== null) heading.current?.focus();
  }, [linkedId]);

  return { linked: phones?.find(({ id }) => id === linkedId), heading };
}

export default function FamilyDevicePage() {
  const { person, canEdit, notify, explain } = useCaredPerson();
  const { phones, error, show, refresh } = useConnectedPhones();
  const { linked, heading } = useNewlyLinked(phones);
  const [selected, setSelected] = useState<PairedDevice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const cancel = useCallback(() => setSelected(null), []);
  const toDisconnect = phones?.find(({ id }) => id === selected?.id);

  async function disconnect(phone: PairedDevice) {
    setSelected(null);
    setActionError(null);
    try {
      await careClient.removeDevice(person.personId, phone.id);
      show((phones ?? []).filter(({ id }) => id !== phone.id));
      notify(`Celular desconectado: ${phone.label}.`);
      focusMainHeading({ preventScroll: true });
    } catch (cause) {
      setActionError(explain(cause));
    }
    void refresh();
  }

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Celular de {person.name}</PageTitle>
        <p className="se-lead">{describe(person.name, canEdit, phones)}</p>
      </div>

      {error && <LoadError message={error} onRetry={refresh} />}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}
      {canEdit && !phones && !error && <Waiting label="Carregando celulares" shape="list" />}

      {phones?.length === 0 && <LinkPhone personId={person.personId} name={person.name} onLinked={show} />}

      {phones && phones.length > 0 && (
        <section className="se-section" aria-labelledby="devices-heading">
          <h2 id="devices-heading" tabIndex={-1} ref={heading} className="fam-title">
            {phones.length > 1 ? "Celulares conectados" : "Celular conectado"}
          </h2>
          {linked && <LinkedNote label={linked.label} name={person.name} />}
          <ul className="se-list">
            {phones.map((phone) => (
              <Card as="li" key={phone.id} className="se-section">
                <h3>{phone.label}</h3>
                <div>
                  <p>{phone.lastSeenAt ? `Usado por último: ${formatDateTime(phone.lastSeenAt)}` : "Ainda não foi usado"}</p>
                  <p className="se-muted">Conectado: {formatDateTime(phone.pairedAt)}</p>
                </div>
                <div className="se-actions">
                  <Button
                    variant="danger-quiet"
                    aria-label={`Desconectar ${phone.label}`}
                    onClick={() => setSelected(phone)}
                  >
                    Desconectar
                  </Button>
                </div>
              </Card>
            ))}
          </ul>
        </section>
      )}

      {toDisconnect && (
        <ConfirmAction
          title="Desconectar celular"
          description={`${toDisconnect.label} deixa de mostrar o dia de ${person.name} na hora. Remédios, atividades e histórico continuam guardados.`}
          confirmLabel="Desconectar"
          onConfirm={() => void disconnect(toDisconnect)}
          onCancel={cancel}
        />
      )}
    </PageContainer>
  );
}
