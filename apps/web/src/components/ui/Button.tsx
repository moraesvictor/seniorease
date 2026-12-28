import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { CheckIcon, HourglassIcon } from "./icons";

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: "primary" | "secondary" | "danger" | "danger-quiet";
  /** Marca visualmente a opção selecionada (ex: botões de seleção do Painel de Personalização). */
  pressed?: boolean;
  busy?: boolean;
}

/**
 * Botão padrão do app. Centraliza tamanho mínimo de toque, contraste e o
 * estado "selecionado" — nenhuma tela deve estilizar `<button>` na mão.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", pressed, busy, className, type = "button", onClick, children, ...rest },
  ref,
) {
  const variantClass = variant === "primary" ? "" : ` se-button-${variant}`;
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={`se-button${variantClass}${className ? ` ${className}` : ""}`}
      aria-disabled={busy}
      data-busy={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...rest}
    >
      {pressed !== undefined && (
        <span className="se-button-mark" aria-hidden="true">
          {pressed && <CheckIcon />}
        </span>
      )}
      {busy && <HourglassIcon />}
      {children}
    </button>
  );
});
