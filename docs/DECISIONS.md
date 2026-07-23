# Registro de Decisões de Arquitetura (ADRs)

Formato: Contexto → Decisão → Alternativas consideradas → Consequências.
Cada ADR corresponde a uma decisão discutida e fechada em conjunto durante o planejamento do projeto.

---

## ADR 0001 — Monorepo único para Web, Mobile, API e domínio compartilhado

**Contexto:** o briefing permite separar os repositórios, mas exige que Web e Mobile mantenham "coerência visual e cognitiva", além de arquitetura com "separação clara entre módulos" e possível "comunicação entre microapps".

**Decisão:** um único repositório (pnpm workspaces + Turborepo), com `apps/web`, `apps/mobile`, `apps/api` e `packages/domain` compartilhado entre os clientes.

**Alternativas consideradas:**
- Repositórios separados por app — descartado porque duplicaria a camada de domínio (regras de acessibilidade, validação de tarefas) em dois lugares, com risco real de web e mobile divergirem em comportamento.

**Consequências:** um único pipeline de CI cobre tudo; versionamento e releases ficam acoplados (aceitável no escopo de hackathon); `packages/domain` vira a garantia estrutural de paridade entre plataformas.

---

## ADR 0002 — Next.js como framework Web

**Contexto:** briefing permite React, Angular ou Next.js.

**Decisão:** Next.js (App Router) com TypeScript.

**Alternativas consideradas:**
- React puro com Vite — mais simples, mas sem SSR e com build Docker menos direto (precisaria de um servidor estático à parte).
- Angular — stack mais pesada e sem reaproveitamento de tipos/lógica TS com o React Native.

**Consequências:** `next build` com `output: "standalone"` gera uma imagem Docker enxuta; App Router permite organizar rotas por módulo (`/dashboard`, `/tasks`, `/profile`) espelhando a separação de módulos exigida.

---

## ADR 0003 — Backend próprio (NestJS + PostgreSQL) em vez de persistência só local

**Contexto:** o item 3 do briefing pede "Configurações Persistentes" e o curso avalia "Testes, CI/CD e boas práticas" — um backend real dá suporte a um pipeline de CD completo (build, teste, deploy) e permite sincronizar preferências entre Web e Mobile.

**Decisão:** API própria em NestJS, com PostgreSQL via Prisma, seguindo Clean Architecture no lado servidor (controllers → services/use-cases → repositório Prisma).

**Alternativas consideradas:**
- Persistência 100% local (`localStorage` / `AsyncStorage`) — mais rápida de implementar, mas não atende ao caso de uso real de um idoso trocar de dispositivo e manter as mesmas preferências, e reduz a superfície de CI/CD de backend.

**Consequências:** precisa de um banco em Docker (dev) e Postgres gerenciado (produção, Render free tier); exige um caso de uso de autenticação (ver ADR 0005).

---

## ADR 0004 — Expo (gerenciado) para o React Native

**Contexto:** o app mobile precisa ser gerado e testado dentro do prazo do hackathon, idealmente com um pipeline de CI/CD que não dependa de máquinas com Android Studio/Xcode configurados.

**Decisão:** Expo + EAS Build.

**Alternativas consideradas:**
- React Native CLI (bare) — mais controle nativo, mas exige runners de CI com SDKs Android/iOS completos, o que é lento e frágil para o prazo disponível.

**Consequências:** builds de instalação (APK/IPA) são gerados na nuvem via `eas build`, disparado pelo CD (ver `docs/CI_CD.md`); qualquer biblioteca nativa custom precisa ser compatível com Expo ou usar um dev client customizado.

---

## ADR 0005 — Autenticação simples (email + senha, JWT)

**Contexto:** "Perfil do Usuário" precisa ser uma entidade real, não um perfil único fixo, para que as configurações persistam por pessoa e entre dispositivos.

**Decisão:** cadastro/login com email + senha, tokens JWT (access token), endpoints dedicados no módulo `auth` da API.

**Alternativas consideradas:**
- Sem login (perfil único local) — mais simples, mas não sustenta multi-dispositivo nem a ideia de "perfil" pedida no briefing.

**Consequências:** o fluxo de login precisa seguir os mesmos princípios de acessibilidade do resto do app (poucos campos, mensagens de erro claras, texto grande) — ver `docs/ACCESSIBILITY.md`.

---

## ADR 0006 — Deploy real via Render (Web + API + Postgres) e EAS Build para o Mobile

**Contexto:** por ser um hackathon avaliado por "completude", um CD que só publica imagem Docker sem subir nada de fato demonstra menos do que um deploy funcionando de ponta a ponta — e é isso que o vídeo de demonstração precisa mostrar.

**Decisão:**
- Web e API: build da imagem Docker → push para o GitHub Container Registry (GHCR) → Render puxa a imagem publicada e reimplanta automaticamente via *deploy hook*.
- Mobile: não existe "deploy" para uma URL pública (app nativo); o equivalente é o CD publicar, a cada push relevante, um **build instalável via EAS** (APK com QR code de instalação), o que já demonstra pipeline de entrega contínua adequado à plataforma.

**Alternativas consideradas:**
- Apenas build + push de imagem, sem deploy ao vivo — mais simples e sem dependências externas, mas demonstra CI e não CD de fato, e enfraquece a nota de "completude".
- Fly.io / Railway no lugar do Render — considerados, mas Render foi escolhido por não exigir cartão de crédito no free tier e ter integração simples com deploy a partir de imagem em registry.

**Consequências:** exige secrets no GitHub Actions (`RENDER_DEPLOY_HOOK_WEB`, `RENDER_DEPLOY_HOOK_API`, `EXPO_TOKEN`) — ver `docs/CI_CD.md`; o vídeo de demonstração mostra tanto o pipeline rodando quanto o resultado (URL viva + instalação real do app via QR code, capturada com `scrcpy` + OBS).
