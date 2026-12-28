# CI/CD

## Visão geral

Quatro workflows no GitHub Actions (`.github/workflows/`), cada um com uma responsabilidade única:

```mermaid
graph LR
    PR[Pull Request / push em qualquer branch] --> CI[ci.yml<br/>lint + typecheck + test + build]
    CI -->|push em main| CDWEB[cd-web-api.yml<br/>build imagem → GHCR → deploy Render]
    CI -->|push em main| CDMOB[mobile-cd.yml<br/>eas build --profile preview]
    PR -->|mudou apps/mobile| LAB[android-app.yml<br/>testes em emuladores]
```

## 1. `ci.yml` — Integração Contínua (todo push e PR)

Roda em qualquer branch/PR. Usa Turborepo para executar, com cache, apenas o que mudou:

1. `pnpm install --frozen-lockfile`
2. `pnpm turbo run lint typecheck test build`

Em paralelo, o job `e2e` sobe um Postgres temporário, a API e o Web já construídos e roda os testes de ponta a ponta de `apps/e2e` no Chromium. Quando falha, o relatório fica nos artefatos da execução por 7 dias. O deploy de Web e API espera os dois jobs. Na máquina, `pnpm e2e` faz o mesmo com Docker e limpa tudo no fim.

Isso cobre os três apps e os dois pacotes num único job matricial por padrão; falha aqui **bloqueia o merge** (branch protection recomendada em `main`).

## 2. `cd-web-api.yml` — Entrega Contínua de Web + API (push em `main`)

1. Build da imagem Docker de `apps/web` e `apps/api` (multi-stage, ver Dockerfiles).
2. Push das duas imagens para o **GitHub Container Registry** (`ghcr.io/<org>/seniorease-web`, `ghcr.io/<org>/seniorease-api`), tags `latest` e `sha-<commit>`.
3. Chamada HTTP ao *Deploy Hook* do Render de cada serviço — o Render está configurado (`render.yaml`) para reimplantar puxando a imagem `latest` do GHCR.

**Por que Deploy Hook e não a integração automática do Render com o GitHub?**
Porque assim o deploy só acontece **depois** que a imagem passou pelo build do CI e foi publicada — o Render nunca builda a partir do código-fonte diretamente, ele só recebe a imagem já pronta e testada.

### Secrets necessários (Settings → Secrets and variables → Actions)

| Secret | Uso |
|---|---|
| `GHCR_TOKEN` (ou usa `GITHUB_TOKEN` padrão) | Push de imagens no GitHub Container Registry |
| `RENDER_DEPLOY_HOOK_WEB` | URL de deploy hook do serviço Web no Render |
| `RENDER_DEPLOY_HOOK_API` | URL de deploy hook do serviço API no Render |

## 3. `mobile-cd.yml`: aplicativo Android assinado (push em `main` ou manual)

1. `pnpm install`
2. `eas build --platform android --profile preview --non-interactive`
3. O EAS gera um APK assinado com a chave guardada na conta Expo e mostra o link e o QR code para instalar.

**Assinatura:** o Android só instala por cima do aplicativo antigo se a chave e o pacote (`br.com.seniorease.app`) forem os mesmos. A chave fica no EAS e nunca entra no repositório. O APK de teste do GitHub usa outra chave e não serve para instalar no celular da família.

**Versão:** `version` vem de `apps/mobile/package.json`. O `versionCode` fica no EAS (`appVersionSource: remote`) e aumenta a cada build. O valor de `app.config.ts` só vale para builds locais.

### Secrets necessários

| Secret | Uso |
|---|---|
| `EXPO_TOKEN` | Autenticação da Action com a conta Expo/EAS |

## 4. `android-app.yml`: alarme testado em emuladores

Roda quando `apps/mobile` muda. Compila um APK de teste, roda os testes de unidade em Kotlin e abre emuladores com Android 11, 14 e 16. O roteiro fica em `apps/mobile/scripts/alarm-lab`:

- `server.mjs`: site e API falsos, que seguem o mesmo contrato. Nada fala com os endereços publicados.
- `phone.mjs`: comandos do emulador.
- `lab.mjs`: cenários e conferências.

O sono profundo exige dois cuidados: o Android não entra nele quando há um alarme nos próximos minutos, então o teste reduz `min_time_to_alarm`; e a bateria é simulada como fora da tomada, com a tela apagada. O próprio Android sai do sono profundo um pouco antes de um despertador, em um momento sorteado. Por isso o teste exige 20 segundos seguidos de sono profundo com o alarme marcado, e não o sono até o último segundo. Nos testes de soneca e de lista antiga, o relógio do emulador é adiantado.

Prints e o resumo de cada versão ficam nos artefatos da execução por 14 dias. Os cenários são divididos em cinco partes que rodam em paralelo.

## 5. Ambiente local (`docker-compose.yml`)

Para desenvolvimento, sem depender de nenhum serviço externo:

```bash
docker compose up -d postgres   # só o banco
pnpm dev                        # web + api + mobile em modo dev, com hot reload
```

O `docker-compose.yml` completo (web + api + postgres, todos containerizados) serve para validar que as imagens de produção funcionam antes do push — útil para reproduzir localmente exatamente o que roda no Render.

## 6. Produção (Render)

`render.yaml` na raiz descreve os serviços como *Blueprint*:
- `seniorease-api` — Web Service a partir de imagem Docker (GHCR), variáveis `DATABASE_URL`, `JWT_SECRET` como secrets do Render.
- `seniorease-web` — Web Service a partir de imagem Docker (GHCR), com `NEXT_PUBLIC_API_URL` definida no build da imagem (variável do GitHub Actions; sem ela, vale `https://seniorease-api.onrender.com`).
- Banco: Postgres fora do Blueprint. O endereço vai em `DATABASE_URL`, direto no painel do Render. As migrações rodam sempre que a API inicia.

Ver instruções de primeira configuração em `docs/SETUP.md#deploy`.
