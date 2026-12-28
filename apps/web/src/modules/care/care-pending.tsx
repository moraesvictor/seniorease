import { RetryButton } from "@/components/load-button";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";

export function CarePending({ title, error, onRetry }: { title: string; error: string | null; onRetry: () => unknown }) {
  return (
    <PageContainer>
      <h1>{title}</h1>
      {error ? (
        <>
          <p role="alert" className="se-alert">
            {error}
          </p>
          <div className="se-actions">
            <RetryButton onRetry={onRetry} />
          </div>
        </>
      ) : (
        <Waiting label="Carregando o seu dia" shape="today" />
      )}
    </PageContainer>
  );
}
