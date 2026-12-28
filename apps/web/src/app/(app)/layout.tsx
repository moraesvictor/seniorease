"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BackToStart } from "@/components/back-to-start";
import { Brand } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { SlidersIcon, UserIcon } from "@/components/ui/icons";
import { HeartIcon } from "@/components/ui/nav-icons";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";
import { CareProvider, useCare } from "@/modules/care/care-provider";
import { endSession } from "@/modules/care/session";

const NAV_ITEMS = [
  { href: "/family", label: "Família", Icon: HeartIcon },
  { href: "/dashboard", label: "Ajustes", Icon: SlidersIcon },
  { href: "/profile", label: "Perfil", Icon: UserIcon },
];

const DEVICE_PATHS = ["/today", "/dashboard"];

function AccountHeader() {
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    endSession();
    router.replace("/login");
  }

  function currentState(href: string) {
    if (pathname === href) return "page";
    return pathname.startsWith(`${href}/`) ? "true" : undefined;
  }

  return (
    <header className="se-topbar">
      <Brand />
      <nav aria-label="Navegação principal" className="se-nav">
        {NAV_ITEMS.map(({ href, label, Icon }) => (
          <ButtonLink key={href} href={href} variant="secondary" aria-current={currentState(href)}>
            <Icon />
            {label}
          </ButtonLink>
        ))}
        <Button variant="secondary" className="se-nav-exit" onClick={handleLogout}>
          Sair
        </Button>
      </nav>
    </header>
  );
}

function DeviceHeader({ name }: { name: string | undefined }) {
  const isSettings = usePathname() === "/dashboard";
  return (
    <header className="se-topbar pe-device-bar">
      <Brand />
      <ButtonLink href={isSettings ? "/today" : "/dashboard"} variant="secondary">
        {isSettings ? "Voltar para Hoje" : "Ajustes"}
      </ButtonLink>
      {name && <span className="pe-device-name">{name}</span>}
    </header>
  );
}

function UnlinkedDevice() {
  return (
    <div className="se-shell">
      <header className="se-topbar">
        <Brand />
      </header>
      <PageContainer maxWidth={640}>
        <h1>Este celular precisa ser conectado de novo</h1>
        <p>Está tudo bem. Peça ajuda para quem cuida da sua rotina.</p>
        <p>Essa pessoa cria um código no celular dela, e o código é digitado aqui.</p>
        <div className="pe-wide">
          <ButtonLink href="/pair">Digitar o código</ButtonLink>
        </div>
        <BackToStart />
      </PageContainer>
    </div>
  );
}

function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { access, overview, error, isUnlinked } = useCare();
  const isDevice = access === "device";
  let redirect: string | null = null;
  if (isDevice && !DEVICE_PATHS.includes(pathname)) redirect = "/today";
  if (access === "account" && pathname === "/today") redirect = "/family";

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  if (isUnlinked) return <UnlinkedDevice />;

  return (
    <div className="se-shell">
      {isDevice ? (
        <DeviceHeader name={overview?.name} />
      ) : access === "account" || error ? (
        <AccountHeader />
      ) : (
        <header className="se-topbar">
          <Brand />
        </header>
      )}
      {redirect ? (
        <PageContainer>
          <Waiting label="Carregando" shape={redirect === "/today" ? "today" : "day"} withTitle />
        </PageContainer>
      ) : (
        children
      )}
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <CareProvider>
      <AppFrame>{children}</AppFrame>
    </CareProvider>
  );
}
