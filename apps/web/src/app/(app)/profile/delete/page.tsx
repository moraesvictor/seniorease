"use client";

import type { UserProfile } from "@seniorease/domain";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { errorText, joinNames } from "@/modules/care/care-text";
import { LoadError } from "@/modules/care/family/ui";
import { chooseFamilyPerson, forgetAccount } from "@/modules/care/session";
import { deleteAccount, peopleInNeed, type PersonInNeed } from "@/modules/profile/delete-account";
import { useProfile } from "@/modules/profile/use-profile";

function PeopleFirst({ people, onRetry }: { people: PersonInNeed[]; onRetry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const names = joinNames(people.map(({ name }) => name));

  useEffect(() => heading.current?.focus(), []);

  return (
    <>
      <section className="se-section" aria-labelledby="people-heading" data-keep>
        <h2 id="people-heading" ref={heading} tabIndex={-1} className="pe-focus">
          Sua conta ainda não foi excluída
        </h2>
        <p>Só você é responsável por {names}. Resolva isso primeiro:</p>
        <ul className="se-list">
          {people.map(({ personId, name }) => (
            <Card as="li" key={personId} className="se-section">
              <h3>{name}</h3>
              <p>Outra pessoa pode assumir. Na rede de apoio, toque em Mudar e escolha Responsável, ou convide alguém.</p>
              <div className="se-actions">
                <ButtonLink href="/family/network" onClick={() => chooseFamilyPerson(personId)}>
                  Escolher responsável por {name}
                </ButtonLink>
                <ButtonLink
                  href="/family/delete-person"
                  className="se-button-danger-quiet"
                  onClick={() => chooseFamilyPerson(personId)}
                >
                  Excluir {name}
                </ButtonLink>
              </div>
            </Card>
          ))}
        </ul>
      </section>
      <div className="se-actions">
        <Button variant="secondary" onClick={onRetry}>
          Já resolvi, continuar
        </Button>
      </div>
    </>
  );
}

function DeleteAccountForm({ profile }: { profile: UserProfile }) {
  const router = useRouter();
  const [proof, setProof] = useState("");
  const [people, setPeople] = useState<PersonInNeed[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { hasPassword } = profile;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isDeleting) return;
    if (!proof.trim()) {
      setError(hasPassword ? "Digite sua senha para excluir a conta." : "Digite o email da conta para excluir.");
      return;
    }
    setError(null);
    setIsDeleting(true);
    try {
      await deleteAccount(hasPassword ? { password: proof } : { email: proof });
      forgetAccount();
      router.replace("/account-deleted");
    } catch (failure) {
      const waiting = peopleInNeed(failure);
      setPeople(waiting);
      setProof("");
      if (waiting.length === 0) setError(errorText(failure, "Não foi possível excluir agora. Tente de novo."));
      setIsDeleting(false);
    }
  }

  if (people.length > 0) return <PeopleFirst people={people} onRetry={() => setPeople([])} />;

  return (
    <>
      <section className="se-section" aria-labelledby="lost-heading">
        <h2 id="lost-heading">O que acontece</h2>
        <ul className="se-plain-list">
          <li>Sua conta, seu email e suas preferências deixam de existir.</li>
          <li>Você sai de todas as redes de apoio.</li>
          <li>Quem você ajuda continua no SeniorEase, com as outras pessoas da rede.</li>
          <li>Seu nome continua no histórico das pessoas que você ajudou.</li>
        </ul>
        <p className="se-alert">Não dá para desfazer.</p>
      </section>

      <form onSubmit={handleSubmit} className="se-form" noValidate>
        <Input
          key={hasPassword ? "password" : "email"}
          label={hasPassword ? "Para confirmar, digite sua senha" : `Para confirmar, digite o email da conta: ${profile.email}`}
          type={hasPassword ? "password" : "email"}
          autoComplete={hasPassword ? "current-password" : "off"}
          value={proof}
          onChange={(event) => setProof(event.target.value)}
        />
        {error && (
          <p role="alert" className="se-alert">
            {error}
          </p>
        )}
        <div className="se-actions">
          <ButtonLink href="/profile" variant="secondary">
            Não excluir
          </ButtonLink>
          <Button type="submit" variant="danger" aria-disabled={isDeleting}>
            {isDeleting ? "Excluindo..." : "Excluir minha conta"}
          </Button>
        </div>
      </form>
    </>
  );
}

export default function DeleteAccountPage() {
  const { profile, error, reload } = useProfile();
  return (
    <PageContainer>
      <h1>Excluir minha conta</h1>
      {error && <LoadError message={error} onRetry={reload} />}
      {!profile && !error && <Waiting label="Carregando" shape="form" />}
      {profile && <DeleteAccountForm profile={profile} />}
    </PageContainer>
  );
}
