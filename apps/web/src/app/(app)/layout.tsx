"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Painel" },
  { href: "/tasks", label: "Atividades" },
  { href: "/profile", label: "Perfil" },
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
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <nav
        aria-label="Navegação principal"
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "calc(var(--base-spacing) * var(--spacing-scale) * 1.5) calc(var(--base-spacing) * var(--spacing-scale) * 2)",
          borderBottom: "2px solid var(--color-border)",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href}>
              <button type="button" aria-current={pathname === item.href ? "page" : undefined}>
                {item.label}
              </button>
            </Link>
          ))}
        </div>
        <button type="button" onClick={handleLogout}>
          Sair
        </button>
      </nav>
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}
