"use client";

import type { InvitePreview } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { WaitNotice } from "@/components/waiting";
import { careClient } from "@/modules/care/care-client";
import { useFamily } from "@/modules/care/family/family-context";
import { ErrorNote, focusMainHeading, PageTitle, ROLES, roleLabel } from "@/modules/care/family/ui";

export default function FamilyJoinPage() {
  const router = useRouter();
  const { overview, applyOverview, selectPerson, notify, explain } = useFamily();
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const hasPreview = preview !== null;
  const isFirstRender = useRef(true);
  const cleanCode = code.replace(/[\s-]/g, "").toUpperCase();

  useEffect(() => {
    if (!isFirstRender.current) focusMainHeading();
    isFirstRender.current = false;
  }, [hasPreview]);

  async function run(action: () => Promise<void>) {
    if (isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(explain(cause));
      setIsBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!/^[A-Z0-9]{8}$/.test(cleanCode)) {
      setError("O código tem 8 letras e números. Confira e digite de novo.");
      return;
    }
    void run(async () => {
      setPreview(await careClient.previewInvite(cleanCode));
      setIsBusy(false);
    });
  }

  function accept(invite: InvitePreview) {
    void run(async () => {
      const known = overview?.caringFor.map(({ personId }) => personId) ?? [];
      const next = await careClient.acceptInvite(cleanCode);
      const joined = next.caringFor.find(({ personId }) => !known.includes(personId));
      if (joined) selectPerson(joined.personId);
      applyOverview(next);
      notify(`Você entrou na rede de ${invite.personName}.`);
      router.push("/family");
    });
  }

  if (preview) {
    return (
      <PageContainer data-keep>
        <div className="se-page-intro">
          <PageTitle>Ajudar {preview.personName}?</PageTitle>
          <p className="se-lead">
            {preview.inviterName} convidou você para a rede de apoio de {preview.personName}.
          </p>
        </div>
        <Card>
          <dl className="fam-review">
            <div>
              <dt>Você é o quê de {preview.personName}</dt>
              <dd>{preview.relationship}</dd>
            </div>
            <div>
              <dt>Seu papel: {roleLabel(preview.role)}</dt>
              <dd>{ROLES.find(({ value }) => value === preview.role)?.description}</dd>
            </div>
          </dl>
        </Card>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <Button busy={isBusy} onClick={() => accept(preview)}>
            {isBusy ? "Entrando..." : "Aceitar convite"}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (isBusy) return;
              setError(null);
              setPreview(null);
            }}
          >
            Agora não
          </Button>
        </div>
        {isBusy && <WaitNotice label="Entrando na rede" />}
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="se-page-intro">
        <PageTitle>Entrar em uma rede</PageTitle>
        <p className="se-lead">Digite o código que alguém da rede de apoio mandou. Antes de entrar, você vê de quem é.</p>
      </div>
      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input
          label="Código do convite"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="se-actions">
          <Button type="submit" busy={isBusy}>
            {isBusy ? "Verificando..." : "Ver convite"}
          </Button>
          <ButtonLink href="/family" variant="secondary">
            Cancelar
          </ButtonLink>
        </div>
        {isBusy && <WaitNotice label="Verificando o convite" />}
      </form>
    </PageContainer>
  );
}
