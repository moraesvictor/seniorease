import type { ComponentPropsWithoutRef } from "react";

export interface PageContainerProps extends ComponentPropsWithoutRef<"main"> {
  maxWidth?: number;
}

/** Container de página padrão — largura máxima e espaçamento consistentes entre todas as telas. */
export function PageContainer({ maxWidth = 720, style, children, ...rest }: PageContainerProps) {
  return (
    <main className="se-page" style={{ maxWidth, ...style }} {...rest}>
      {children}
    </main>
  );
}
