import { Button } from "@/components/ui/Button";
import { PageContainer } from "@/components/ui/PageContainer";
import { Waiting } from "@/components/waiting";

export function CarePending({ title, error, onRetry }: { title: string; error: string | null; onRetry: () => void }) {
  return (
    <PageContainer>
      <h1>{title}</h1>
      {error ? (
        <>
          <p role="alert" className="se-alert">
            {error}
          </p>
          <div className="se-actions">
            <Button onClick={onRetry}>Tentar de novo</Button>
          </div>
        </>
      ) : (
        <Waiting label="Carregando o seu dia" shape="today" />
      )}
    </PageContainer>
  );
}
