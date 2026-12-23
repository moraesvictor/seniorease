# Setup — Rodando o SeniorEase localmente

## Pré-requisitos

- Node.js 20+ (`nvm use`, já há um `.nvmrc`)
- pnpm 9+ (`corepack enable && corepack prepare pnpm@9.7.0 --activate`)
- Docker + Docker Compose
- Expo Go instalado no celular (para testar o mobile sem build nativo) — [Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779)

## 1. Instalar dependências

```bash
pnpm install
```

## 2. Subir o banco de dados

```bash
docker compose up -d postgres
```

## 3. Configurar variáveis de ambiente

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
```

Ajuste `DATABASE_URL` e `JWT_SECRET` em `apps/api/.env` se necessário (os valores padrão já funcionam com o `docker-compose.yml`).

`TRUSTED_PROXIES` diz quantos proxies ficam na frente da API. Deixe vazio no desenvolvimento local e no Render, que já informa o endereço de quem chama. Em outra hospedagem, use o número de proxies dela.

**Testando no celular físico:** troque `EXPO_PUBLIC_API_URL` em `apps/mobile/.env` para o IP da sua máquina na rede local (`hostname -I` no Linux) — `localhost` no `.env` só funciona em emulador rodando na mesma máquina; um celular físico não enxerga isso. Depois de editar, reinicie o `expo start` (variáveis `EXPO_PUBLIC_*` são lidas na subida do processo, não recarregam sozinhas).

## 4. Rodar as migrações do banco

```bash
pnpm --filter @seniorease/api exec prisma migrate dev
```

## 5. Rodar tudo em modo desenvolvimento

```bash
pnpm dev
```

Isso sobe, em paralelo (via Turborepo):
- **API** em `http://localhost:3333`
- **Web** em `http://localhost:3000`
- **Mobile** via Expo (Metro bundler) — escaneie o QR code exibido no terminal com o app **Expo Go**

## 6. Rodar tudo em Docker (paridade com produção)

```bash
docker compose up --build
```

Sobe `postgres`, `api` e `web` como containers, usando os mesmos `Dockerfile` que o CD publica em produção. (O mobile não roda em Docker — apps nativos não fazem sentido containerizados; use Expo diretamente ou instale um build gerado pelo EAS.)

## Testes

```bash
pnpm test          # todos os workspaces
pnpm --filter @seniorease/domain test   # só os casos de uso de domínio
```

## Deploy

Ver o passo a passo completo de infraestrutura em [`CI_CD.md`](./CI_CD.md). Resumo da primeira configuração:

1. Criar conta no [Render](https://render.com) e aplicar o Blueprint (`render.yaml`) — cria `seniorease-api` e `seniorease-web`. Criar um banco Postgres (por exemplo, no [Neon](https://neon.tech)) e informar o endereço em `DATABASE_URL`.
2. Copiar as URLs dos *Deploy Hooks* de `seniorease-api` e `seniorease-web` (Settings → Deploy Hook) e salvar como secrets `RENDER_DEPLOY_HOOK_API` / `RENDER_DEPLOY_HOOK_WEB` no GitHub.
3. Criar uma conta em [expo.dev](https://expo.dev), gerar um token de acesso (`eas login` + `eas whoami` / Access Tokens no dashboard) e salvar como secret `EXPO_TOKEN` no GitHub.
4. Dar push em `main` — os workflows de CD cuidam do resto.
