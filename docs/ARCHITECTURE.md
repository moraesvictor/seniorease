# Arquitetura

## 1. Visão geral do monorepo

O SeniorEase é um **monorepo** (pnpm workspaces + Turborepo) com três aplicações deployáveis e dois pacotes compartilhados:

```mermaid
graph TD
    subgraph Apps deployáveis
        WEB[apps/web<br/>Next.js]
        MOB[apps/mobile<br/>Android: site e alarme]
        API[apps/api<br/>NestJS]
    end

    subgraph Pacotes compartilhados
        DOM[packages/domain<br/>Entidades + Casos de Uso]
        CFG[packages/config<br/>tsconfig / eslint base]
    end

    DB[(PostgreSQL)]

    WEB -->|usa| DOM
    API -->|usa| DOM
    WEB -->|HTTP/JSON| API
    MOB -->|mostra por dentro| WEB
    MOB -->|alarmes: HTTP/JSON| API
    API -->|Prisma| DB
    WEB -.->|dev config| CFG
    MOB -.->|dev config| CFG
    API -.->|dev config| CFG
```

**Por que compartilhar `domain`?**
Web e API seguem as mesmas regras (horários dos remédios, fusos, permissões, configurações). Com um pacote só, a regra é escrita uma vez.

A API usa as mesmas entidades e casos de uso e implementa as portas com Prisma. Persistência, autenticação e a conferência de quem é o dono de cada tarefa ficam só nela.

## 2. Clean Architecture — camadas

Aplicada de forma consistente nos três lugares onde há regra de negócio (`packages/domain`, e dentro de cada módulo de `apps/api`):

```mermaid
graph LR
    UI[UI / Controllers<br/>páginas, telas, endpoints] --> UC[Casos de Uso<br/>application layer]
    UC --> ENT[Entidades<br/>domain layer]
    UC --> PORT[Portas / Interfaces<br/>Repository, Gateway]
    PORT -.implementado por.-> ADAPT[Adaptadores<br/>Prisma, fetch/HTTP]
```

- **Entidades** (`entities/`): objetos e invariantes de negócio puros, sem nenhuma dependência de framework (ex.: `AccessibilitySettings`, `Task`, `UserProfile`).
- **Casos de uso** (`use-cases/`): uma classe/função por intenção do usuário (`UpdateAccessibilitySettings`, `CreateTask`, `CompleteTask`). Recebem as dependências (repositórios) via injeção de construtor — **nunca importam React, Next.js, Nest ou Prisma diretamente**.
- **Portas** (`ports/`): interfaces que os casos de uso dependem (`ProfileRepository`, `TasksRepository`). Definem o *contrato*, não a implementação.
- **Adaptadores**: cada app implementa as portas do jeito que faz sentido pra ele —
  - `apps/web`: `HttpProfileRepository` (fetch para a API) + cache em `localStorage`.
  - `apps/api`: `PrismaProfileRepository`, que implementa a porta análoga do lado do servidor usando Postgres.

Essa inversão de dependência é o que permite testar todo caso de uso com um repositório *fake* em memória, sem subir banco nem UI (ver `packages/domain/src/use-cases/**/*.test.ts`).

## 3. Módulos (bounded contexts)

Conforme pedido no briefing ("separação clara entre módulos: painel, tarefas, perfil, configurações"):

| Módulo | Responsabilidade | Onde vive |
|---|---|---|
| **Profile & Settings** | Autenticação, dados do usuário, preferências de acessibilidade (fonte, contraste, espaçamento, modo, confirmações, lembretes) | `domain/entities/user-profile.ts`, `domain/entities/accessibility-settings.ts`, `api/src/profile`, `api/src/auth` |
| **Tasks (Organizador de Atividades)** | Lista de tarefas, etapas guiadas, histórico, feedback de conclusão | `domain/entities/task.ts`, `api/src/tasks` |

O "Painel de Personalização" (item 1 do briefing) **não é um módulo de domínio próprio** — é a superfície de UI (em `apps/web/src/app/(app)/dashboard`) que edita, em tempo real, as `AccessibilitySettings` do módulo Profile. Elas são a mesma entidade citada no item 3 (Perfil + Configurações Persistentes): o painel edita, o perfil persiste.

## 4. Comunicação entre módulos / "microapps"

Dentro do site, os módulos se comunicam via:
- **Contexto de Acessibilidade** (`AccessibilityProvider`), que expõe as configurações atuais para qualquer tela via hook (`useAccessibility()`), sem acoplar Tasks a Profile diretamente.
- **Casos de uso compartilhados** de `packages/domain`, que já encapsulam a única forma correta de ler/alterar cada entidade.

O site e o aplicativo Android conversam por mensagens curtas entre a página e o WebView (seção 6). O alarme fala direto com a API.

## 5. Fluxo de dados (exemplo: mudar contraste)

```mermaid
sequenceDiagram
    participant U as Usuário
    participant UI as Painel (Web)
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

## 6. Aplicativo Android

O aplicativo é uma casca com duas partes independentes:

- **Site por dentro** (`apps/mobile/src`): um WebView que só navega no endereço do site. Endereços de fora abrem no navegador. O aplicativo tem três telas próprias: espera, sem internet e ajustes do alarme.
- **Alarme** (`apps/mobile/modules/medication-alarm`): módulo em Kotlin que não depende da tela nem do JavaScript.

```mermaid
graph LR
    SITE[Site no WebView] -->|session, doses-changed| JS[Casca React Native]
    JS -->|doses-changed, alarm-status| SITE
    JS --> CENTER[AlarmCenter]
    CENTER --> STORE[(Alarmes e fila<br/>no aparelho)]
    CENTER --> CLOCK[AlarmManager<br/>setAlarmClock]
    CLOCK --> RING[AlarmService<br/>som e tela cheia]
    RING -->|abrir remédios, já tomei, ainda não| CENTER
    SYNC[SyncEngine e WorkManager] <-->|alarms, confirm, snooze| API[API]
    SYNC <--> CENTER
```

| Arquivo | Papel |
|---|---|
| `Plan.kt` | Regras puras: o que toca, quando repete, como juntar a lista nova com a do aparelho. Tem testes de unidade |
| `AlarmCenter.kt` | Único lugar que muda o estado. Cada mudança grava e remarca os alarmes |
| `SyncEngine.kt` | Entrega a fila e depois busca a lista, sempre nessa ordem e uma vez por vez |
| `AlarmService.kt`, `AlarmActivity.kt` | Som, vibração e tela de resposta |
| `Vault.kt` | Acesso do celular, cifrado com chave do Android Keystore |
| `Readiness.kt` | Confere os ajustes do celular e abre a tela certa |

**Ciclo do toque:** toca por 1 minuto, para por 2 e repete até 10 vezes. O primeiro toque só oferece "Meus remédios", que para o som e abre a tela Hoje. Sem resposta, ele volta 3 minutos depois com a pergunta "Você já tomou seu remédio?". "Ainda não" adia por 10 minutos. Remédios do mesmo horário tocam juntos e, a pergunta é feita de um remédio por vez. Três minutos antes de cada horário, o aplicativo consulta o servidor: isso acorda a hospedagem gratuita e evita tocar algo já confirmado. Na hora, o toque começa sem esperar a resposta.

**Quando a lista é atualizada:** ao abrir, quando o site avisa mudança, de hora em hora, antes de cada alarme, quando a internet volta e depois de reiniciar. São guardados 14 dias. Falha do servidor nunca apaga alarmes. Depois de 24 horas sem atualizar, a tela do alarme avisa. Depois de 48 horas, aparece uma notificação.

**Onde ficam os dados:** nomes e horários ficam na área do aparelho que o Android libera antes da senha, porque o alarme precisa tocar depois de uma reinicialização. O acesso fica cifrado e só abre depois da senha. Nada entra em backup.

## 7. Decisões

Todas as decisões de arquitetura (por que monorepo, por que Next.js, por que NestJS+Postgres, por que Expo, por que JWT, por que Render+EAS) estão documentadas com contexto e alternativas consideradas em [`DECISIONS.md`](./DECISIONS.md).
