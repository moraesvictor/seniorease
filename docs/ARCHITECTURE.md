# Arquitetura

## 1. Visão geral do monorepo

O SeniorEase é um **monorepo** (pnpm workspaces + Turborepo) com três aplicações deployáveis e dois pacotes compartilhados:

```mermaid
graph TD
    subgraph Apps deployáveis
        WEB[apps/web<br/>Next.js]
        MOB[apps/mobile<br/>Expo / React Native]
        API[apps/api<br/>NestJS]
    end

    subgraph Pacotes compartilhados
        DOM[packages/domain<br/>Entidades + Casos de Uso]
        CFG[packages/config<br/>tsconfig / eslint base]
    end

    DB[(PostgreSQL)]

    WEB -->|usa| DOM
    MOB -->|usa| DOM
    WEB -->|HTTP/JSON| API
    MOB -->|HTTP/JSON| API
    API -->|Prisma| DB
    WEB -.->|dev config| CFG
    MOB -.->|dev config| CFG
    API -.->|dev config| CFG
```

**Por que compartilhar `domain` entre Web e Mobile e não com a API?**
Web e Mobile são dois *clientes* da mesma regra de negócio de UX (ex.: como calcular a escala de fonte, quais campos um formulário de tarefa exige, o que torna uma ação "crítica" e exige confirmação extra). Compartilhar essa camada é o que garante a **coerência cognitiva** entre as duas versões pedida no briefing — sem duplicar a lógica em TypeScript duas vezes.

A API é um serviço à parte, com seu próprio ciclo de vida e seu próprio domínio (regras de persistência, autenticação, integridade de dados). Ela **replica o mesmo padrão arquitetural** (Clean Architecture) mas não compartilha código com o client — são bounded contexts diferentes (cliente vs. servidor), e forçar esse compartilhamento criaria acoplamento desnecessário entre camadas que mudam por razões diferentes.

## 2. Clean Architecture — camadas

Aplicada de forma consistente nos três lugares onde há regra de negócio (`packages/domain`, e dentro de cada módulo de `apps/api`):

```mermaid
graph LR
    UI[UI / Controllers<br/>páginas, telas, endpoints] --> UC[Casos de Uso<br/>application layer]
    UC --> ENT[Entidades<br/>domain layer]
    UC --> PORT[Portas / Interfaces<br/>Repository, Gateway]
    PORT -.implementado por.-> ADAPT[Adaptadores<br/>Prisma, fetch/HTTP, AsyncStorage]
```

- **Entidades** (`entities/`): objetos e invariantes de negócio puros, sem nenhuma dependência de framework (ex.: `AccessibilitySettings`, `Task`, `UserProfile`).
- **Casos de uso** (`use-cases/`): uma classe/função por intenção do usuário (`UpdateAccessibilitySettings`, `CreateTask`, `CompleteTask`). Recebem as dependências (repositórios) via injeção de construtor — **nunca importam React, Next.js, Nest ou Prisma diretamente**.
- **Portas** (`ports/`): interfaces que os casos de uso dependem (`ProfileRepository`, `TasksRepository`). Definem o *contrato*, não a implementação.
- **Adaptadores**: cada app implementa as portas do jeito que faz sentido pra ele —
  - `apps/web`: `HttpProfileRepository` (fetch para a API) + cache em `localStorage`.
  - `apps/mobile`: `HttpProfileRepository` equivalente + cache em `AsyncStorage`.
  - `apps/api`: `PrismaProfileRepository`, que implementa a porta análoga do lado do servidor usando Postgres.

Essa inversão de dependência é o que permite testar todo caso de uso com um repositório *fake* em memória, sem subir banco nem UI (ver `packages/domain/src/use-cases/**/*.test.ts`).

## 3. Módulos (bounded contexts)

Conforme pedido no briefing ("separação clara entre módulos: painel, tarefas, perfil, configurações"):

| Módulo | Responsabilidade | Onde vive |
|---|---|---|
| **Profile & Settings** | Autenticação, dados do usuário, preferências de acessibilidade (fonte, contraste, espaçamento, modo, confirmações, lembretes) | `domain/entities/user-profile.ts`, `domain/entities/accessibility-settings.ts`, `api/src/profile`, `api/src/auth` |
| **Tasks (Organizador de Atividades)** | Lista de tarefas, etapas guiadas, histórico, feedback de conclusão | `domain/entities/task.ts`, `api/src/tasks` |

O "Painel de Personalização" (item 1 do briefing) **não é um módulo de domínio próprio** — é a superfície de UI (em `apps/web/src/app/dashboard` e `apps/mobile/src/screens/DashboardScreen.tsx`) que edita, em tempo real, as `AccessibilitySettings` do módulo Profile. Elas são a mesma entidade citada no item 3 (Perfil + Configurações Persistentes): o painel edita, o perfil persiste.

## 4. Comunicação entre módulos / "microapps"

Dentro de um mesmo app (web ou mobile), os módulos se comunicam via:
- **Contexto de Acessibilidade** (`AccessibilityProvider`), que expõe as configurações atuais para qualquer tela via hook (`useAccessibility()`), sem acoplar Tasks a Profile diretamente.
- **Casos de uso compartilhados** de `packages/domain`, que já encapsulam a única forma correta de ler/alterar cada entidade.

Não há necessidade de um message bus entre microapps nesta fase — a app web e a mobile são processos totalmente independentes que só se "conversam" através da API (fonte da verdade compartilhada).

## 5. Fluxo de dados (exemplo: mudar contraste)

```mermaid
sequenceDiagram
    participant U as Usuário
    participant UI as Dashboard (Web/Mobile)
    participant UC as UpdateAccessibilitySettings (use case)
    participant P as ProfileRepository (porta)
    participant API as NestJS API
    participant DB as PostgreSQL

    U->>UI: Ajusta nível de contraste
    UI->>UC: execute({ contrastLevel: "high" })
    UC->>UC: valida regra de negócio
    UC->>P: save(updatedSettings)
    P->>API: PATCH /profile/settings
    API->>DB: UPDATE accessibility_settings
    API-->>P: 200 OK
    P-->>UC: settings salvas
    UC-->>UI: settings atualizadas
    UI-->>U: aplica CSS vars / estilos + feedback visual reforçado
```

## 6. Decisões

Todas as decisões de arquitetura (por que monorepo, por que Next.js, por que NestJS+Postgres, por que Expo, por que JWT, por que Render+EAS) estão documentadas com contexto e alternativas consideradas em [`DECISIONS.md`](./DECISIONS.md).
