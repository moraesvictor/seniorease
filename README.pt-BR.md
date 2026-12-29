# SeniorEase

[English](README.md) | Português

> **Nota (dezembro de 2026):** este é o texto da entrega do curso, mantido como foi escrito. O que mudou ou difere do código:
>
> - O projeto mudou de foco: hoje a família organiza os remédios e o celular do idoso só mostra e confirma. O [README em inglês](README.md) descreve a versão atual.
> - O site está em https://seniorease-web.onrender.com. O primeiro acesso pode demorar cerca de 1 minuto.
> - Na seção Começando, copie antes os arquivos `.env.example` (passo 3 do [`docs/SETUP.md`](docs/SETUP.md)).
> - O pacote `packages/domain` é usado também pela API, não só por Web e Mobile.
> - O banco de produção agora fica fora do Render, e as migrações rodam sempre que a API inicia.
> - A opção de lembretes saiu da tela, porque nenhum lembrete é enviado ainda.
>
> Licença: [MIT](LICENSE).

Plataforma de acessibilidade digital para idosos — projeto final (Hackathon) da Pós Tech FIAP, trilha Front-End Engineering.

O SeniorEase permite que a pessoa idosa personalize a experiência (fonte, contraste, espaçamento, modo simplificado), organize atividades com fluxos guiados passo a passo, e mantenha um perfil com preferências persistentes — tudo com coerência visual e cognitiva entre a versão Web e a versão Mobile, nas duas plataformas.

## Funcionalidades (os 3 itens obrigatórios do briefing)

1. **Painel de Personalização** — 7 controles com efeito real e imediato na interface: tamanho da fonte, nível de contraste, espaçamento entre elementos, modo básico/avançado, feedback visual reforçado, confirmação extra antes de ações críticas e redução de animações.
2. **Organizador de Atividades** — lista de tarefas com etapas guiadas (uma por vez, nunca um formulário longo), aviso de conclusão com feedback positivo, confirmação antes de excluir e histórico simples das atividades já concluídas.
3. **Perfil + Configurações Persistentes** — dados do usuário e todas as preferências acima salvas no backend (não só no dispositivo), incluindo preferências de lembretes e notificações.

Ver `docs/ACCESSIBILITY.md` para o mapeamento completo de cada requisito de acessibilidade do briefing → implementação, e `docs/DECISIONS.md` para o porquê de cada decisão (9 ADRs).

## Sumário da documentação

| Documento | Conteúdo |
|---|---|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Estrutura do monorepo, Clean Architecture, diagramas |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | ADRs — todas as decisões tomadas e o porquê |
| [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | Requisitos de acessibilidade → implementação |
| [`docs/SETUP.md`](docs/SETUP.md) | Como rodar localmente (Docker, pnpm, Expo) |
| [`docs/CI_CD.md`](docs/CI_CD.md) | Pipelines, secrets necessários, estratégia de deploy |

## Stack

- **Web:** Next.js (App Router) + TypeScript
- **Android:** Expo + WebView com o site, e alarme nativo em Kotlin
- **API:** NestJS + Prisma + PostgreSQL
- **Domínio compartilhado:** `packages/domain` (entidades e casos de uso reaproveitados por Web e API)
- **Componentização:** camada de componentes de UI (`Button`, `Input`, `Card`, ...) própria por plataforma, com a mesma API de props — ver ADR 0007
- **Monorepo:** pnpm workspaces + Turborepo
- **Infra:** Docker / docker-compose, deploy em Render (Web + API + Postgres), builds mobile via EAS Build

## Estrutura

```
seniorease/
├── apps/
│   ├── api/      → NestJS (backend, Clean Architecture própria, Postgres via Prisma)
│   ├── web/      → Next.js
│   │   ├── src/components/ui/  → Button, Input, Card, PageContainer (compartilhados entre telas)
│   │   └── src/modules/        → hooks de dados por tela (dashboard, tasks, profile) — ver ADR 0008
│   └── mobile/   → aplicativo Android: o site por dentro e o alarme nativo
│       └── src/components/ui/  → Button, Input, Card (equivalentes aos da Web)
├── packages/
│   ├── domain/   → Entidades + casos de uso compartilhados entre web e API
│   └── config/   → tsconfig e eslint compartilhados
└── docs/         → Documentação do projeto
```

## Começando

Veja o passo a passo completo em [`docs/SETUP.md`](docs/SETUP.md). Resumo:

```bash
pnpm install
docker compose up -d postgres
pnpm --filter @seniorease/api exec prisma migrate dev
pnpm dev
```

## Deploy

- **API:** https://seniorease-api.onrender.com
- **Web:** https://seniorease-web.onrender.com
- **Mobile:** builds instaláveis gerados via EAS a cada push relevante em `main` (ver `docs/CI_CD.md`)

> Nota: o serviço Web no Render pode apresentar instabilidade pontual de infraestrutura da própria plataforma (não é um problema do código — a mesma imagem Docker publicada roda normalmente em local). Se a URL não responder, use `pnpm dev` para rodar tudo localmente.

Deploy de Web/API é automático a cada push em `main` (build da imagem → GHCR → deploy hook do Render). Após a primeira aplicação do Blueprint (`render.yaml`), é necessário rodar `prisma migrate deploy` uma vez contra o banco de produção — o plano free do Render não roda um "Pre-Deploy Command" automaticamente.

## Entregáveis do Hackathon

- [x] Repositório único no GitHub com Web, Mobile, API e domínio compartilhado
- [x] Clean Architecture (entidades, casos de uso, portas, adaptadores) — compartilhada entre Web/Mobile e replicada na API
- [x] Componentização de UI por plataforma + módulos de hooks na Web
- [x] Os 3 itens obrigatórios do briefing implementados e testados nas duas plataformas
- [x] Acessibilidade obrigatória (fonte/contraste/espaçamento reais, botões ampliados, feedback claro, navegação previsível, fluxos guiados, animações controláveis)
- [x] CI (lint/typecheck/test/build bloqueando merge) + CD (Web/API no Render, Mobile via EAS)
- [x] Deploy real (Render + EAS), não só build local

