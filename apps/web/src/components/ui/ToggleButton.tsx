import type { ComponentPropsWithoutRef } from "react";
import { CheckIcon } from "./icons";

export interface ToggleButtonProps extends ComponentPropsWithoutRef<"button"> {
  pressed: boolean;
}

export function ToggleButton({ pressed, children, ...rest }: ToggleButtonProps) {
  return (
    <button type="button" className="se-toggle" aria-pressed={pressed} {...rest}>
      <span className="se-toggle-track" aria-hidden="true">
        <span className="se-toggle-thumb">{pressed && <CheckIcon />}</span>
      </span>
      <span className="se-toggle-label">{children}</span>
    </button>
  );
}
