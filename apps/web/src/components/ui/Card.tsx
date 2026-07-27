import { createElement, type ComponentPropsWithoutRef, type ReactNode } from "react";

type CardTag = "div" | "li" | "section";

export interface CardProps extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  as?: CardTag;
  children: ReactNode;
}

/** Container com borda/raio/espaçamento padrão — a "caixa" usada em formulários, itens de lista, etc. */
export function Card({ as: tag = "div", className, children, ...rest }: CardProps) {
  console.log('teste de ci')
  return createElement(tag, { className: `se-card${className ? ` ${className}` : ""}`, ...rest }, children);
}
