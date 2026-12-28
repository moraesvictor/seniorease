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

---

## ADR 0007 — Camada de componentes de UI (`components/ui`) por plataforma, sem `react-native-web`

**Contexto:** o briefing lista "Componentização" explicitamente em "Arquitetura", e trata "Botões e áreas clicáveis ampliadas" como requisito obrigatório de acessibilidade. Uma auditoria do código encontrado no meio do desenvolvimento mostrou que nenhuma das duas plataformas tinha componentes de botão/input/card — cada tela reimplementava esses elementos com estilos inline duplicados, o que já tinha causado inconsistências reais: inputs sem cor ligada aos tokens de contraste (ficavam com a cor nativa do sistema mesmo em modo alto contraste) e links de ação no mobile ("Remover" etapa) sem a área mínima de toque exigida.

**Decisão:** criar `apps/web/src/components/ui/{Button,Input,Card,PageContainer}.tsx` e `apps/mobile/src/components/ui/{Button,Input,Card}.tsx` — dois conjuntos de componentes, um por plataforma, mas com a mesma API de props (`variant`, `pressed`, `label`/`error`) e a mesma linguagem visual, cada um lendo dos tokens de acessibilidade já existentes na sua plataforma (`--color-*`/`--min-touch-target` no CSS da Web, `useAccessibility().tokens` no Mobile).

**Alternativas consideradas:**
- Um design system único compartilhado via `react-native-web` — daria componentes literalmente idênticos entre Web e Mobile, mas adicionaria uma dependência de build cruzado nova (e o próprio Next.js precisaria de configuração extra para consumi-la) num momento avançado do hackathon, com risco de regressão maior que o benefício.
- Continuar sem componentização e só corrigir os bugs pontuais (input sem cor, link sem touch target) — resolveria os sintomas encontrados, mas não a causa (duplicação), deixando a próxima tela nova livre para reintroduzir os mesmos problemas.

**Consequências:** toda tela de ambas as plataformas passa a consumir esses componentes em vez de `<button>`/`<input>`/`<div style={...}>` cru; qualquer ajuste futuro de acessibilidade (ex: aumentar ainda mais a área de toque) passa a ser feito em um único lugar por plataforma.

---

## ADR 0008 — Lógica de dados extraída para `modules/{dashboard,tasks,profile}` na Web

**Contexto:** os três `page.tsx` da Web (Painel, Atividades, Perfil) misturavam três responsabilidades no mesmo arquivo: chamada HTTP/repositório, estado de formulário e regras de negócio (ex: quando pedir confirmação extra antes de excluir), e a árvore JSX em si. Isso ia contra o item "Componentização" do briefing e, na prática, tornava cada `page.tsx` grande demais para ler de cima a baixo — o problema só ficaria pior à medida que novas telas fossem adicionadas.

**Decisão:** criar `apps/web/src/modules/{dashboard,tasks,profile}/`, cada um com hooks que concentram toda a lógica da sua tela (`use-dashboard`, `use-tasks` + `use-task-form`, `use-profile`). Cada `page.tsx` correspondente passa a ser só composição: chama o(s) hook(s) do seu módulo e renderiza o retorno com os componentes de `components/ui`. `use-tasks` (dados: listar/criar/concluir/excluir) e `use-task-form` (estado do formulário "Nova atividade") ficam separados porque são responsabilidades diferentes — o formulário não precisa saber como a tarefa é persistida, só recebe um `onCreate` para chamar.

**Alternativas consideradas:**
- Um hook único por tela cobrindo dado + formulário (ex: um `useTasks` gigante) — mais simples de achar, mas mistura de novo duas responsabilidades que mudam por razões diferentes.
- Mover para `modules` também `login`/`register` — fora do escopo desta decisão, que segue a mesma divisão de três módulos já usada no restante da documentação (Painel, Atividades, Perfil); pode ser revisitado se essas telas ganharem lógica própria.

**Consequências:** os adaptadores HTTP específicos de tela (ex: `HttpTasksRepository`) migraram para dentro do módulo correspondente (`modules/tasks/http-tasks-repository.ts`); o que é infraestrutura cross-módulo (`HttpProfileRepository`, usado também pelo `AccessibilityProvider` global) continua em `lib/`. Os testes existentes (`dashboard-page.test.tsx`) continuam válidos sem alteração, pois verificam o DOM renderizado, não a implementação interna.

---

## ADR 0009 — Painel de Personalização completo no Mobile + animação controlável de verdade

**Contexto:** uma auditoria linha a linha do briefing contra o código encontrou dois itens **obrigatórios** implementados só parcialmente:
1. O `DashboardScreen` do Mobile só expunha 4 dos 6 controles pedidos no item 1 do briefing — faltavam "Simplificação da interface (modo básico/avançado)" e "Confirmação adicional antes de ações críticas". Os dois campos (`interfaceMode`, `requireExtraConfirmation`) já existiam no domínio e já eram *lidos* por outras telas do Mobile (`TasksScreen` decide se mostra `Alert.alert` de confirmação com base em `requireExtraConfirmation`; `ProfileScreen` só mostra "Lembretes e notificações" se `interfaceMode === "advanced"`), mas o usuário do app Mobile nunca tinha como *alterar* esses dois valores — ficavam travados nos padrões (`basic` / `true`), o que também deixava a seção de lembretes do Perfil Mobile inacessível na prática.
2. "Animações suaves e controláveis" (acessibilidade obrigatória): o campo `reducedMotion` existia no domínio/API desde o início, e a Web já tinha o mecanismo de CSS (`--transition-duration` zerado via `data-reduced-motion`), mas nenhuma tela de nenhuma plataforma tinha um controle para o usuário efetivamente ligar/desligar isso — e não havia nenhuma animação de fato na Web usando essa variável, nem no Mobile.

**Decisão:**
- Adicionadas as duas seções que faltavam em `apps/mobile/src/screens/DashboardScreen.tsx` (`Button` de Modo de navegação e de Confirmação extra), espelhando exatamente os labels já usados na Web.
- Adicionado o controle "Reduzir animações" no Painel de ambas as plataformas (`use-dashboard.ts` na Web, `DashboardScreen.tsx` no Mobile).
- Para o controle ter efeito real (não só salvar uma preferência inerte): `.feedback-banner` na Web ganhou uma animação `@keyframes se-fade-in` cuja duração é `var(--transition-duration)` (já zerada quando `reducedMotion` está ativo); o `FeedbackBanner` do Mobile passou a usar `Animated.Value` com fade-in de 250ms, caindo para 0ms quando `settings.reducedMotion` é `true`.

**Alternativas consideradas:**
- Adicionar o toggle de `reducedMotion` sem nenhuma animação real para controlar — rejeitado por criar uma configuração decorativa, sem efeito observável, o que não cumpre de fato "animações... controláveis".

**Consequências:** o Painel de Personalização agora tem paridade completa de funcionalidade entre Web e Mobile (as 6 opções do item 1 do briefing nas duas plataformas); a seção de lembretes do Perfil Mobile volta a ser alcançável assim que o usuário liga o modo avançado. `FeedbackBanner` (Mobile) e chamadas em `TasksScreen`/`ProfileScreen` precisaram passar a receber `reducedMotion` como prop.

---

## ADR 0010: Aplicativo Android com o site por dentro

**Contexto:** as telas do aplicativo copiavam as do site e ficaram para trás. O celular da pessoa idosa precisa de telas atuais sem instalar uma versão nova a cada mudança.

**Decisão:** o aplicativo abre o site em um WebView e só mantém como código próprio o que o site não consegue fazer: alarme, espera, tela sem internet e ajustes do celular. Substitui a parte Mobile dos ADRs 0007 e 0009. O iPhone fica de fora: o alarme usa recursos do Android.

**Alternativas consideradas:**
- Manter telas nativas: exige fazer tudo duas vezes.
- Atualizar o JavaScript a distância: mantém as telas duplicadas.
- Site instalado pelo navegador (PWA): não consegue tocar um alarme com o celular bloqueado e sem internet.

**Consequências:** mudar o site muda o aplicativo na hora. Mudanças no alarme ou nas mensagens entre os dois exigem instalar uma versão nova. O aplicativo só aceita mensagens vindas do endereço do site. O login com Google não funciona dentro do WebView, por regra do Google.

---

## ADR 0011: Alarme nativo que não depende de tela, rede ou servidor

**Contexto:** o site não toca com o celular bloqueado. A hospedagem gratuita pode levar 1 minuto para responder. Um alarme perdido é pior que um alarme repetido.

**Decisão:**
- Guardar 14 dias no aparelho e marcar todos com `setAlarmClock`, que toca até no sono profundo.
- Tocar primeiro e conferir com o servidor ao mesmo tempo.
- Gravar o "Já tomei" no aparelho antes de enviar e reenviar até o servidor responder. Uma recusa definitiva vira aviso para a pessoa, nunca silêncio, e a mesma dose não toca de novo: a pessoa disse que já tomou.
- Um botão por remédio. A notificação só confirma direto quando há um remédio só.
- Ignorar toques no primeiro segundo da tela, para um toque sem querer não confirmar.
- Mostrar o nome e a instrução do remédio na tela bloqueada só enquanto o alarme espera resposta. A pessoa precisa saber qual remédio tomar, e exigir a senha nessa hora atrapalha mais do que protege. Avisos posteriores escondem o nome na tela bloqueada.
- Quando a família desconecta o celular, apagar alarmes, acesso, remédios e fila, e avisar que os alarmes pararam. Respostas ainda não enviadas se perdem, porque o servidor já não aceita aquele acesso. Ao sair pelo site, há uma última tentativa de envio.

**Alternativas consideradas:**
- Notificação enviada pelo servidor: depende de internet, do servidor acordado e pode atrasar.
- `expo-notifications`: não repete até a resposta nem abre a tela sobre o bloqueio do mesmo jeito.

**Consequências:** uma mudança de horário feita com o celular sem internet só chega depois. Para reduzir o risco de repetir um remédio, a tela avisa quando a lista está velha e quando o mesmo remédio foi confirmado nas últimas 4 horas. "Forçar parada" nos ajustes do Android cancela os alarmes até o aplicativo ser aberto de novo.
