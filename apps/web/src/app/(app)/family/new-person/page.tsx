"use client";

import type { CaredPerson } from "@seniorease/domain";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { careClient } from "@/modules/care/care-client";
import { useFamily } from "@/modules/care/family/family-context";
import { LinkPhone, requestPairingCode, type PairingCode } from "@/modules/care/family/link-phone";
import { browserTimeZone, TimeZoneField } from "@/modules/care/family/time-zone-field";
import { ErrorNote, focusMainHeading, PageTitle } from "@/modules/care/family/ui";

interface CreatedPerson {
  person: CaredPerson;
  code: PairingCode | null;
  codeError: string | null;
}

export default function NewPersonPage() {
  const { overview, applyOverview, selectPerson, explain } = useFamily();
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [timeZone, setTimeZone] = useState(browserTimeZone);
  const [hasConsent, setHasConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [created, setCreated] = useState<CreatedPerson | null>(null);
  const [isLinked, setIsLinked] = useState(false);

  useEffect(() => {
    if (created) focusMainHeading();
  }, [created]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving || !overview) return;
    if (!name.trim()) return setError("Escreva o nome da pessoa.");
    if (!relationship.trim()) return setError("Escreva o que você é dela, como filha ou vizinha.");
    if (!hasConsent) return setError("Converse com a pessoa e marque que ela sabe e concorda.");

    setError(null);
    setIsSaving(true);
    try {
      const person = await careClient.createPerson({
        name: name.trim(),
        relationship: relationship.trim(),
        consentConfirmed: true,
        timeZone,
      });
      applyOverview({ ...overview, caringFor: [...overview.caringFor, person] });
      selectPerson(person.personId);
      const result = await requestPairingCode(person.personId).then(
        (code) => ({ code, codeError: null }),
        (cause: unknown) => ({ code: null, codeError: explain(cause) }),
      );
      setCreated({ person, ...result });
    } catch (cause) {
      setError(explain(cause));
    } finally {
      setIsSaving(false);
    }
  }

  if (created) {
    return (
      <PageContainer>
        <div className="se-page-intro">
          <PageTitle>Cadastro de {created.person.name} pronto</PageTitle>
          <p className="se-lead">Agora conecte o celular dessa pessoa.</p>
          {!isLinked && (
            <p className="se-lead">
              Não dá para fazer agora? O cadastro já está salvo. Depois, abra a tela Família e toque em &quot;Conectar
              agora&quot; para criar outro código.
            </p>
          )}
        </div>
        <LinkPhone
          personId={created.person.personId}
          name={created.person.name}
          initialCode={created.code}
          initialError={created.codeError}
          onLinked={() => setIsLinked(true)}
        />
        <div className="se-actions">
          <ButtonLink href="/family/medications" variant={isLinked ? "primary" : "secondary"}>
            Cadastrar remédios
          </ButtonLink>
          <ButtonLink href="/family" variant="secondary">
            Ver o dia
          </ButtonLink>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Cadastrar uma pessoa</PageTitle>
        <p className="se-lead">Você faz tudo por aqui. A pessoa não precisa de conta nem de senha.</p>
      </div>
      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input label="Nome da pessoa" type="text" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
        <Input
          label="Você é o quê dela? Por exemplo: filha, neto, vizinha"
          type="text"
          autoComplete="off"
          value={relationship}
          onChange={(event) => setRelationship(event.target.value)}
        />
        <TimeZoneField label="Horário do lugar onde a pessoa mora" value={timeZone} onChange={setTimeZone} />
        <label className="fam-check">
          <input type="checkbox" checked={hasConsent} onChange={(event) => setHasConsent(event.target.checked)} />
          <span>A pessoa sabe que a rede de apoio vai ver e organizar os remédios e as atividades dela, e concorda.</span>
        </label>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <Button type="submit" aria-disabled={isSaving}>
            {isSaving ? "Cadastrando..." : "Cadastrar e conectar o celular"}
          </Button>
          <ButtonLink href="/family" variant="secondary">
            Cancelar
          </ButtonLink>
        </div>
      </form>
    </PageContainer>
  );
}
