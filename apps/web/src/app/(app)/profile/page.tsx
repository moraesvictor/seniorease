"use client";

import { CONTRAST_LABELS, FONT_SCALE_LABELS, INTERFACE_MODE_LABELS } from "@/accessibility/labels";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Waiting } from "@/components/waiting";
import { useCare } from "@/modules/care/care-provider";
import { LoadError } from "@/modules/care/family/ui";
import { PeopleHelped, ProfileType } from "@/modules/care/profile-type";
import { InstallSection } from "@/modules/install/install-invite";
import { useProfile } from "@/modules/profile/use-profile";

export default function ProfilePage() {
  const { profile, error, reload } = useProfile();
  const { overview } = useCare();

  if (!profile) {
    return (
      <PageContainer>
        <h1>Meu Perfil</h1>
        {error ? <LoadError message={error} onRetry={reload} /> : <Waiting label="Carregando perfil" shape="profile" />}
      </PageContainer>
    );
  }

  const { accessibilitySettings } = profile;

  return (
    <PageContainer>
      <h1>Meu Perfil</h1>

      <Card as="section" aria-label="Dados da conta">
        <dl className="se-details">
          <div>
            <dt>Nome</dt>
            <dd>{profile.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{profile.email}</dd>
          </div>
          {overview?.access === "account" && (
            <>
              <ProfileType access={overview.access} />
              <PeopleHelped caringFor={overview.caringFor} />
            </>
          )}
        </dl>
      </Card>

      <Card as="section" className="se-section" aria-labelledby="preferences-heading">
        <h2 id="preferences-heading">Preferências de acessibilidade</h2>
        <dl className="se-details">
          <div>
            <dt>Tamanho da fonte</dt>
            <dd>{FONT_SCALE_LABELS[accessibilitySettings.fontScale]}</dd>
          </div>
          <div>
            <dt>Contraste</dt>
            <dd>{CONTRAST_LABELS[accessibilitySettings.contrastLevel]}</dd>
          </div>
          <div>
            <dt>Modo</dt>
            <dd>{INTERFACE_MODE_LABELS[accessibilitySettings.interfaceMode]}</dd>
          </div>
          <div>
            <dt>Confirmação extra</dt>
            <dd>{accessibilitySettings.requireExtraConfirmation ? "Sim" : "Não"}</dd>
          </div>
        </dl>
        <p className="se-muted">Para ajustar isso, vá até o Painel.</p>
      </Card>

      <InstallSection />

      <section className="se-section se-apart" aria-labelledby="delete-heading">
        <h2 id="delete-heading">Excluir minha conta</h2>
        <p>Apaga seu acesso ao SeniorEase. A próxima tela explica antes de excluir.</p>
        <div className="se-actions">
          <ButtonLink href="/profile/delete" className="se-button-danger-quiet">
            Excluir minha conta
          </ButtonLink>
        </div>
      </section>
    </PageContainer>
  );
}
