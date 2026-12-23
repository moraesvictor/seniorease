"use client";

import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { PageContainer } from "@/components/ui/PageContainer";
import { useFamily } from "./family-context";
import { LoadError } from "./ui";

const HOME = "/family";
const SETUP_PATHS = ["/family/new-person", "/family/join"];
const SECTIONS = [
  { href: "/family", label: "Hoje" },
  { href: "/family/medications", label: "Remédios" },
  { href: "/family/activities", label: "Atividades" },
  { href: "/family/network", label: "Rede de apoio" },
  { href: "/family/history", label: "Histórico" },
];

export function FamilyShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { overview, error, person, selectPerson, reload } = useFamily();
  const isSetup = SETUP_PATHS.includes(pathname);
  const isDevice = overview?.access === "device";
  const destination = isDevice ? "/today" : overview && !person && !isSetup && pathname !== HOME ? HOME : null;

  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router]);

  if (!overview && error) {
    return (
      <PageContainer>
        <h1>Quem você ajuda</h1>
        <LoadError message={error} onRetry={reload} />
      </PageContainer>
    );
  }

  if (!overview || destination) {
    return (
      <PageContainer>
        <p role="status">Carregando...</p>
      </PageContainer>
    );
  }

  return (
    <>
      {person && (
        <div className="fam-bar">
          <nav aria-label="Cuidado da família" className="fam-nav">
            {SECTIONS.map(({ href, label }) => (
              <ButtonLink key={href} href={href} variant="secondary" aria-current={pathname === href ? "page" : undefined}>
                {label}
              </ButtonLink>
            ))}
          </nav>
          {overview.caringFor.length > 1 && !isSetup && (
            <section aria-labelledby="fam-picker" className="fam-picker">
              <h2 id="fam-picker" className="fam-picker-title">
                Quem você quer ver
              </h2>
              <div role="group" aria-labelledby="fam-picker" className="se-options">
                {overview.caringFor.map((candidate) => (
                  <Button
                    key={candidate.personId}
                    pressed={candidate.personId === person.personId}
                    onClick={() => selectPerson(candidate.personId)}
                  >
                    {candidate.name}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      <Fragment key={isSetup ? pathname : person?.personId}>{children}</Fragment>
    </>
  );
}
