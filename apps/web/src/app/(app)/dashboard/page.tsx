"use client";

import { useContext } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";
import { ToggleButton } from "@/components/ui/ToggleButton";
import { AlarmCard } from "@/modules/app-bridge/alarm-card";
import { CareContext } from "@/modules/care/care-provider";
import { ProfileType } from "@/modules/care/profile-type";
import { type DashboardOption, useDashboard } from "@/modules/dashboard/use-dashboard";
import { InstallSection } from "@/modules/install/install-invite";

function OptionSection({ id, title, options }: { id: string; title: string; options: DashboardOption[] }) {
  return (
    <Card as="section" className="se-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div role="group" aria-labelledby={id} className="se-options">
        {options.map((option) => (
          <Button key={option.key} pressed={option.selected} onClick={option.onSelect}>
            {option.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const {
    isSaving,
    fontOptions,
    contrastOptions,
    spacingOptions,
    interfaceModeOptions,
    reinforcedFeedback,
    requireExtraConfirmation,
    reducedMotion,
  } = useDashboard();

  const care = useContext(CareContext);
  const isDevice = care?.access === "device";
  const overview = care?.overview;

  return (
    <PageContainer>
      <div className="se-page-intro">
        <h1>{isDevice ? "Ajustes" : "Painel de Personalização"}</h1>
        <p className="se-lead">
          Ajuste a experiência do jeito que for mais confortável para você. As mudanças são aplicadas na hora.
        </p>
      </div>

      {isDevice && <AlarmCard />}

      <OptionSection id="font-size-heading" title="Tamanho da fonte" options={fontOptions} />
      <OptionSection id="contrast-heading" title="Nível de contraste" options={contrastOptions} />
      {!isDevice && (
        <>
          <OptionSection id="spacing-heading" title="Espaçamento entre elementos" options={spacingOptions} />
          <OptionSection id="mode-heading" title="Modo de navegação" options={interfaceModeOptions} />

          <Card as="section" className="se-section" aria-labelledby="feedback-heading">
            <h2 id="feedback-heading">Feedback e confirmações</h2>
            <div className="se-stack">
              {[reinforcedFeedback, requireExtraConfirmation, reducedMotion].map((toggle) => (
                <ToggleButton key={toggle.key} pressed={toggle.active} onClick={toggle.onToggle}>
                  {toggle.label}
                </ToggleButton>
              ))}
            </div>
          </Card>
        </>
      )}

      {overview?.access === "device" && (
        <Card as="section" className="se-section" aria-labelledby="phone-owner-heading">
          <h2 id="phone-owner-heading">Sobre este celular</h2>
          <dl className="se-details">
            <ProfileType access={overview.access} />
            <div>
              <dt>Nome</dt>
              <dd>{overview.name}</dd>
            </div>
          </dl>
        </Card>
      )}

      {isDevice && <InstallSection />}

      {isSaving && (
        <p className="feedback-banner" role="status">
          Salvando suas preferências...
        </p>
      )}
    </PageContainer>
  );
}
