"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Brand } from "@/components/ui/Brand";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ListIcon, SlidersIcon, UserIcon } from "@/components/ui/icons";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Painel", Icon: SlidersIcon },
  { href: "/tasks", label: "Atividades", Icon: ListIcon },
  { href: "/profile", label: "Perfil", Icon: UserIcon },
];

/**
 * Navegação previsível (requisito obrigatório): a mesma barra, nos mesmos 4
 * destinos no máximo, em toda tela autenticada — nunca uma tela "solta"
 * sem forma de chegar às outras.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!window.localStorage.getItem("seniorease:token")) {
      router.replace("/login");
    }
  }, [router]);

  function handleLogout() {
    window.localStorage.removeItem("seniorease:token");
    router.replace("/login");
  }

  return (
    <div className="se-shell">
      <header className="se-topbar">
        <Brand />
        <nav aria-label="Navegação principal" className="se-nav">
          {NAV_ITEMS.map(({ href, label, Icon }) => (
            <ButtonLink key={href} href={href} variant="secondary" aria-current={pathname === href ? "page" : undefined}>
              <Icon />
              {label}
            </ButtonLink>
          ))}
          <Button variant="secondary" className="se-nav-exit" onClick={handleLogout}>
            Sair
          </Button>
        </nav>
      </header>
      {children}
    </div>
  );
}
