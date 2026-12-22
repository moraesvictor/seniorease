import { type ComponentPropsWithoutRef, forwardRef } from "react";
import { CheckIcon } from "./icons";

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: "primary" | "secondary" | "danger" | "danger-quiet";
  /** Marca visualmente a opção selecionada (ex: botões de seleção do Painel de Personalização). */
  pressed?: boolean;
}

/**
 * Botão padrão do app. Centraliza tamanho mínimo de toque, contraste e o
 * estado "selecionado" — nenhuma tela deve estilizar `<button>` na mão.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", pressed, className, type = "button", children, ...rest },
  ref,
) {
  const variantClass = variant === "primary" ? "" : ` se-button-${variant}`;
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={`se-button${variantClass}${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {pressed !== undefined && (
        <span className="se-button-mark" aria-hidden="true">
          {pressed && <CheckIcon />}
        </span>
      )}
      {children}
    </button>
  );
});
