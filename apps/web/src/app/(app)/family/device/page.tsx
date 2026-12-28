"use client";

import type { PairedDevice } from "@seniorease/domain";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TrashIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { useCaredPerson } from "@/modules/care/family/family-context";
import { formatDateTime } from "@/modules/care/family/format";
import { LinkPhone } from "@/modules/care/family/link-phone";
import { ConfirmAction, ErrorNote, focusMainHeading, LoadError, PageTitle } from "@/modules/care/family/ui";
import { useLoaded } from "@/modules/care/family/use-loaded";

function DeviceManager() {
  const { person, notify, explain } = useCaredPerson();
  const { data: devices, setData: setDevices, error, reload } = useLoaded(careClient.devices);
  const [toRemove, setToRemove] = useState<PairedDevice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const cancelRemoval = useCallback(() => setToRemove(null), []);

  async function remove(device: PairedDevice) {
    setToRemove(null);
    setActionError(null);
    try {
      await careClient.removeDevice(person.personId, device.id);
      setDevices((current) => current?.filter(({ id }) => id !== device.id) ?? null);
      notify(`Celular removido: ${device.label}.`);
      focusMainHeading({ preventScroll: true });
    } catch (cause) {
      setActionError(explain(cause));
    }
  }

  return (
    <>
      {error && <LoadError message={error} onRetry={reload} />}
      {actionError && <ErrorNote>{actionError}</ErrorNote>}
      {!devices && !error && <Waiting label="Carregando celulares" shape="list" />}
      {devices && (
        <section className="se-section" aria-labelledby="devices-heading">
          <h2 id="devices-heading">Celulares conectados</h2>
          {devices.length === 0 && <p>Nenhum celular conectado ainda.</p>}
          {devices.length > 0 && (
            <ul className="se-list">
              {devices.map((device) => (
                <Card as="li" key={device.id} className="se-section">
                  <h3>{device.label}</h3>
                  <div>
                    <p>
                      {device.lastSeenAt ? `Usado por último: ${formatDateTime(device.lastSeenAt)}` : "Ainda não foi usado"}
                    </p>
                    <p className="se-muted">Conectado: {formatDateTime(device.pairedAt)}</p>
                  </div>
                  <div className="se-actions">
                    <Button
                      variant="danger-quiet"
                      aria-label={`Remover ${device.label}`}
                      onClick={() => setToRemove(device)}
                    >
                      <TrashIcon />
                      Remover
                    </Button>
                  </div>
                </Card>
              ))}
            </ul>
          )}
        </section>
      )}

      {devices && <LinkPhone personId={person.personId} name={person.name} onLinked={setDevices} />}

      {toRemove && (
        <ConfirmAction
          title="Remover celular"
          description={`${toRemove.label} deixa de mostrar o dia de ${person.name} na hora. Remédios, atividades e histórico continuam guardados.`}
          confirmLabel="Remover"
          onConfirm={() => void remove(toRemove)}
          onCancel={cancelRemoval}
        />
      )}
    </>
  );
}

export default function FamilyDevicePage() {
  const { person, canEdit } = useCaredPerson();
  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Celular de {person.name}</PageTitle>
        <p className="se-lead">
          {canEdit
            ? "Perdeu ou trocou de celular? Remova o antigo e conecte o novo."
            : "Só quem é responsável pode conectar ou remover celulares."}
        </p>
      </div>
      {canEdit && <DeviceManager />}
    </PageContainer>
  );
}
