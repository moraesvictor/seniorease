"use client";

import { timeZoneLabel, type CaredPerson } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { newAttemptId, savedPerson } from "@/lib/attempt";
import { careClient } from "@/modules/care/care-client";
import { useFamily } from "@/modules/care/family/family-context";
import { LinkPhone, requestPairingCode, type PairingCode } from "@/modules/care/family/link-phone";
import { forgetPersonDraft, readPersonDraft, savePersonDraft, type PersonDraft } from "@/modules/care/family/person-draft";
import { markReadyPerson, readReadyPerson } from "@/modules/care/family/ready-person";
import { browserTimeZone, CHOOSE_PLACE, TimeZoneField } from "@/modules/care/family/time-zone-field";
import { ErrorNote, focusMainHeading, PageTitle } from "@/modules/care/family/ui";
import { hasToken } from "@/modules/care/session";

interface CreatedPerson {
  person: CaredPerson;
  code: PairingCode | null;
  codeError: string | null;
  wasLinked?: boolean;
}

const emptyDraft = () => ({ name: "", relationship: "", timeZone: browserTimeZone(), attemptId: newAttemptId() });

export default function NewPersonPage() {
  const router = useRouter();
  const { overview, applyOverview, selectPerson, explain } = useFamily();
  const accountId = overview?.personId ?? "";
  const [restored, setRestored] = useState(() => readPersonDraft(accountId));
  const [draft, setDraft] = useState(() => ({ ...emptyDraft(), ...restored }));
  const { name, relationship, timeZone, attemptId } = draft;
  const [isChoosingPlace, setIsChoosingPlace] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hasConsent, setHasConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [created, setCreated] = useState<CreatedPerson | null>(() => readReadyPerson(overview?.caringFor));
  const [isLinked, setIsLinked] = useState(false);
  const [alreadySaved, setAlreadySaved] = useState<CaredPerson | null>(null);

  useEffect(() => {
    if (created) focusMainHeading();
  }, [created]);

  const hasPhone = isLinked || created?.wasLinked === true;

  useEffect(() => {
    if (created) markReadyPerson(created.person.personId, hasPhone);
  }, [created, hasPhone]);

  function change(changes: Partial<PersonDraft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    if (hasToken()) savePersonDraft(accountId, next);
  }

  function startOver() {
    forgetPersonDraft(accountId);
    setDraft(emptyDraft());
    setIsChoosingPlace(false);
    setAttempt((current) => current + 1);
    setHasConsent(false);
    setError(null);
    setRestored(null);
    setAlreadySaved(null);
    focusMainHeading();
  }

  function addToFamily(person: CaredPerson) {
    if (!overview) return;
    forgetPersonDraft(accountId);
    const others = overview.caringFor.filter(({ personId }) => personId !== person.personId);
    applyOverview({ ...overview, caringFor: [...others, person] });
    selectPerson(person.personId);
  }

  function openSaved(person: CaredPerson) {
    addToFamily(person);
    router.push("/family/person");
  }

  function createAnother() {
    change({ attemptId: newAttemptId() });
    setAlreadySaved(null);
    focusMainHeading();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving || !overview) return;
    if (!name.trim()) return setError("Escreva o nome da pessoa.");
    if (!relationship.trim()) return setError("Escreva o que você é dela, como filha ou vizinha.");
    if (isChoosingPlace) return setError(CHOOSE_PLACE);
    if (!hasConsent) return setError("Converse com a pessoa e marque que ela sabe e concorda.");

    setError(null);
    setAlreadySaved(null);
    setIsSaving(true);
    if (hasToken()) savePersonDraft(accountId, draft);
    try {
      const person = await careClient.createPerson({
        name: name.trim(),
        relationship: relationship.trim(),
        consentConfirmed: true,
        timeZone,
        attemptId,
      });
      addToFamily(person);
      const result = await requestPairingCode(person.personId).then(
        (code) => ({ code, codeError: null }),
        (cause: unknown) => ({ code: null, codeError: explain(cause) }),
      );
      setCreated({ person, ...result });
    } catch (cause) {
      const saved = savedPerson(cause);
      if (saved) setAlreadySaved(saved);
      else setError(explain(cause));
    } finally {
      setIsSaving(false);
    }
  }

  if (created) {
    return (
      <PageContainer>
        <div className="se-page-intro">
          <PageTitle>Cadastro de {created.person.name} pronto</PageTitle>
          {!hasPhone && <p className="se-lead">Agora conecte o celular dessa pessoa.</p>}
          {!hasPhone && (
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
          wasLinked={created.wasLinked}
          onLinked={() => setIsLinked(true)}
        />
        <div className="se-actions">
          <ButtonLink href="/family/medications" variant={hasPhone ? "primary" : "secondary"}>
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
      {restored && (
        <section className="fam-notice" aria-labelledby="restored-heading">
          <h2 id="restored-heading" className="fam-notice-title">
            Guardamos o que você já escreveu
          </h2>
          <p role="status">Confira os dados abaixo e continue. Falta marcar que a pessoa sabe e concorda.</p>
          <div className="se-actions">
            <Button variant="secondary" onClick={startOver}>
              Começar de novo
            </Button>
          </div>
        </section>
      )}
      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input
          label="Nome da pessoa"
          type="text"
          autoComplete="off"
          value={name}
          onChange={(event) => change({ name: event.target.value })}
        />
        <Input
          label="Você é o quê dela? Por exemplo: filha, neto, vizinha"
          type="text"
          autoComplete="off"
          value={relationship}
          onChange={(event) => change({ relationship: event.target.value })}
        />
        <TimeZoneField
          key={attempt}
          question="A pessoa está no mesmo horário que você?"
          value={timeZone}
          isChoosing={isChoosingPlace}
          onChange={(next) => change({ timeZone: next })}
          onChoosingChange={setIsChoosingPlace}
        />
        <label className="fam-check">
          <input type="checkbox" checked={hasConsent} onChange={(event) => setHasConsent(event.target.checked)} />
          <span>A pessoa sabe que a rede de apoio vai ver e organizar os remédios e as atividades dela, e concorda.</span>
        </label>
        {error && <ErrorNote>{error}</ErrorNote>}
        {alreadySaved && (
          <section className="fam-notice" aria-labelledby="saved-heading">
            <h2 id="saved-heading" className="fam-notice-title">
              {alreadySaved.name} já está no cadastro
            </h2>
            <p role="alert">
              A tentativa anterior foi salva, mas a resposta não chegou aqui. O que você mudou depois não foi salvo.
            </p>
            <p>
              Está salvo assim: {alreadySaved.name}, você é {alreadySaved.relationship}, {timeZoneLabel(alreadySaved.timeZone)}.
            </p>
            <div className="se-actions">
              <Button onClick={() => openSaved(alreadySaved)}>Abrir o cadastro de {alreadySaved.name}</Button>
              <Button variant="secondary" onClick={createAnother}>
                É outra pessoa
              </Button>
            </div>
          </section>
        )}
        <div className="se-actions">
          <Button type="submit" aria-disabled={isSaving}>
            {isSaving ? "Cadastrando..." : "Cadastrar e conectar o celular"}
          </Button>
          <ButtonLink href="/family" variant="secondary" onClick={() => forgetPersonDraft(accountId)}>
            Cancelar
          </ButtonLink>
        </div>
      </form>
    </PageContainer>
  );
}
