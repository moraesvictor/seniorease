"use client";

import { ButtonLink } from "@/components/ui/ButtonLink";
import { PhoneIcon } from "@/components/ui/icons";
import { useCaredPerson } from "./family-context";
import { useConnectedPhones } from "./use-connected-phones";

export function ConnectPhoneNotice() {
  const { person } = useCaredPerson();
  const { phones } = useConnectedPhones();
  if (phones?.length !== 0) return null;

  return (
    <section className="fam-notice" aria-labelledby="connect-heading">
      <h2 id="connect-heading" className="fam-notice-title">
        <PhoneIcon />
        <span>O celular de {person.name} ainda não está conectado</span>
      </h2>
      <p>Depois de conectar, os remédios do dia aparecem nele.</p>
      <div className="se-actions">
        <ButtonLink href="/family/device">Conectar agora</ButtonLink>
      </div>
    </section>
  );
}
