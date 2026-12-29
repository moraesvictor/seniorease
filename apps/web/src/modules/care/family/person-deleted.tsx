import { useEffect } from "react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { CheckCircleIcon } from "@/components/ui/icons";
import { PageContainer } from "@/components/ui/PageContainer";
import type { DeletedPerson } from "./family-context";
import { focusMainHeading, PageTitle } from "./ui";

export function PersonDeleted({ name, byMe }: DeletedPerson) {
  useEffect(() => focusMainHeading(), []);

  return (
    <PageContainer data-keep>
      <PageTitle>{byMe ? `${name} não está mais no SeniorEase` : `${name} não aparece mais para você`}</PageTitle>
      {byMe ? (
        <>
          <p className="fam-status fam-status-confirmed">
            <CheckCircleIcon />
            <span>Tudo foi excluído.</span>
          </p>
          <p>Remédios, atividades, histórico e rede de apoio não existem mais.</p>
          <p>O celular de {name} para de mostrar o dia. Se quiser, tire o SeniorEase desse celular.</p>
        </>
      ) : (
        <p>Outra pessoa responsável já excluiu {name} ou tirou você da rede de apoio.</p>
      )}
      <div className="se-actions">
        <ButtonLink href="/family">Voltar para Família</ButtonLink>
      </div>
    </PageContainer>
  );
}
