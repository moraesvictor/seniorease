import { type ComponentPropsWithoutRef, useId } from "react";

export interface InputProps extends ComponentPropsWithoutRef<"input"> {
  label: string;
  error?: string;
}

/**
 * Input padrão do app: sempre com rótulo visível, tamanho mínimo de toque e
 * cores ligadas aos tokens de contraste — nunca um `<input>` cru na tela.
 */
export function Input({ label, error, id, className, ...rest }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="se-field">
      <label htmlFor={inputId}>
        {label}
        <input id={inputId} className={`se-input${className ? ` ${className}` : ""}`} {...rest} />
      </label>
      {error && (
        <p role="alert" className="se-alert">
          {error}
        </p>
      )}
    </div>
  );
}
