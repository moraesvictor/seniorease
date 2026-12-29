import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";
import type { InstallCase } from "./detect";
import { AddSquareIcon, BrowserIcon, DotsIcon, InstallIcon, ShareIcon, SwitchOnIcon } from "./install-icons";

interface Step {
  icon: ReactNode;
  text: ReactNode;
  hint?: string;
}

const STEPS: Record<Exclude<InstallCase, "computer">, Step[]> = {
  "ios-safari": [
    {
      icon: <ShareIcon />,
      text: (
        <>
          Toque em <strong>Compartilhar</strong>, o quadrado com uma seta para cima.
        </>
      ),
      hint: "Se ele não aparecer, toque antes no botão que fica ao lado do endereço do site.",
    },
    {
      icon: <AddSquareIcon />,
      text: (
        <>
          Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.
        </>
      ),
      hint: "Se não achar, toque em Ver Mais ou vá até o fim da lista e toque em Editar Ações.",
    },
    {
      icon: <SwitchOnIcon />,
      text: (
        <>
          Se aparecer <strong>Abrir como App da Web</strong>, deixe ligado.
        </>
      ),
    },
    {
      icon: <CheckIcon />,
      text: (
        <>
          Toque em <strong>Adicionar</strong>.
        </>
      ),
    },
  ],
  "ios-other": [
    {
      icon: <ShareIcon />,
      text: (
        <>
          Toque em <strong>Compartilhar</strong>, ao lado do endereço do site.
        </>
      ),
    },
    {
      icon: <AddSquareIcon />,
      text: (
        <>
          Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.
        </>
      ),
      hint: "Também pode aparecer como Adicionar à tela inicial.",
    },
    {
      icon: <CheckIcon />,
      text: (
        <>
          Toque em <strong>Adicionar</strong>.
        </>
      ),
    },
  ],
  "android-chrome": [
    {
      icon: <DotsIcon />,
      text: (
        <>
          Toque em <strong>Mais</strong>, os três pontos ao lado do endereço do site.
        </>
      ),
    },
    {
      icon: <InstallIcon />,
      text: (
        <>
          Toque em <strong>Instalar e criar atalho</strong>.
        </>
      ),
      hint: "Também pode aparecer como Adicionar à tela inicial.",
    },
    {
      icon: <CheckIcon />,
      text: (
        <>
          Toque em <strong>Instalar</strong>.
        </>
      ),
    },
  ],
  "android-other": [
    {
      icon: <DotsIcon />,
      text: (
        <>
          Abra o <strong>menu do navegador</strong>, com três pontos ou três linhas.
        </>
      ),
    },
    {
      icon: <InstallIcon />,
      text: (
        <>
          Toque em <strong>Adicionar à tela inicial</strong>.
        </>
      ),
      hint: "Também pode aparecer como Instalar ou Adicionar página a. Se perguntar onde, escolha Tela inicial.",
    },
    {
      icon: <CheckIcon />,
      text: (
        <>
          Toque em <strong>Adicionar</strong> ou <strong>Instalar</strong>.
        </>
      ),
    },
  ],
  "in-app": [
    {
      icon: <DotsIcon />,
      text: (
        <>
          Toque nos <strong>três pontos</strong>, no canto da tela.
        </>
      ),
    },
    {
      icon: <BrowserIcon />,
      text: (
        <>
          Toque em <strong>Abrir no navegador</strong>.
        </>
      ),
      hint: "Também pode aparecer como Abrir no Chrome ou Abrir no Safari.",
    },
    {
      icon: <InstallIcon />,
      text: "Esta mesma tela abre no navegador e mostra como instalar.",
    },
  ],
};

export function InstallSteps({ way }: { way: keyof typeof STEPS }) {
  return (
    <ol className="ins-steps">
      {STEPS[way].map(({ icon, text, hint }, index) => (
        <li key={index} className="ins-step">
          <span className="ins-step-number">{index + 1}</span>
          <span className="ins-step-icon">{icon}</span>
          <div className="ins-step-text">
            <p>{text}</p>
            {hint && <p className="se-muted">{hint}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
