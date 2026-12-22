import type { ReactNode } from "react";
import { Brand } from "./ui/Brand";
import { PageContainer } from "./ui/PageContainer";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="se-auth">
      <header className="se-auth-brand">
        <svg className="se-auth-scene" viewBox="0 0 600 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
          <circle cx="410" cy="150" r="82" fill="#f4bd55" />
          <path d="M0 190c110-70 210-60 320-10s200 40 280-20v160H0z" fill="#2f7f7a" />
          <path d="M0 250c130-50 230-30 330 5s190 20 270-25v90H0z" fill="#8fc1b1" />
        </svg>
        <Brand />
        <p>Seus remédios e tarefas do dia, bem organizados.</p>
      </header>
      <PageContainer maxWidth={560}>{children}</PageContainer>
    </div>
  );
}
