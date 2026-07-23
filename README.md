# SeniorEase

Plataforma de acessibilidade digital para idosos — projeto final (Hackathon) da Pós Tech FIAP, trilha Front-End Engineering.

O SeniorEase permite que a pessoa idosa personalize a experiência (fonte, contraste, espaçamento, modo simplificado), organize atividades com fluxos guiados passo a passo, e mantenha um perfil com preferências persistentes — tudo com coerência visual e cognitiva entre a versão Web e a versão Mobile.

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
- **Mobile:** React Native com Expo + TypeScript
- **API:** NestJS + Prisma + PostgreSQL
- **Domínio compartilhado:** `packages/domain` (entidades e casos de uso reaproveitados por Web e Mobile)
- **Monorepo:** pnpm workspaces + Turborepo
- **Infra:** Docker / docker-compose, deploy em Render (Web + API + Postgres), builds mobile via EAS

## Estrutura

```
seniorease/
├── apps/
│   ├── api/      → NestJS (backend, Clean Architecture própria, Postgres via Prisma)
│   ├── web/      → Next.js (Painel, Tarefas, Perfil)
│   └── mobile/   → Expo/React Native (mesmas telas, mesma lógica de domínio)
├── packages/
│   ├── domain/   → Entidades + casos de uso compartilhados entre web e mobile
│   └── config/   → tsconfig e eslint compartilhados
└── docs/         → Documentação do projeto
```

## Começando

Veja o passo a passo completo em [`docs/SETUP.md`](docs/SETUP.md). Resumo:

```bash
pnpm install
docker compose up -d postgres
pnpm --filter @seniorease/api prisma migrate dev
pnpm dev
```

## Entregáveis do Hackathon

- [x] Repositório único no GitHub com Web, Mobile, API e domínio compartilhado
- [ ] Vídeo explicativo (≤ 15min) — roteiro de gravação em `VIDEO_GUIDE.md` (local, fora do git)
