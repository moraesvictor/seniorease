import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";

export interface ButtonLinkProps extends ComponentPropsWithoutRef<typeof Link> {
  variant?: "primary" | "secondary";
}

export function ButtonLink({ variant = "primary", className, ...rest }: ButtonLinkProps) {
  const variantClass = variant === "primary" ? "" : ` se-button-${variant}`;
  return <Link className={`se-button${variantClass}${className ? ` ${className}` : ""}`} {...rest} />;
}
