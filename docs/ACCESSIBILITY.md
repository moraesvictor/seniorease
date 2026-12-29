# Acessibilidade para Idosos — Requisito → Implementação

Este documento mapeia cada exigência **obrigatória** do briefing para uma decisão técnica concreta, para que qualquer pessoa do time saiba exatamente onde e como implementar/verificar cada item.

## 1. Ajustes reais de legibilidade (fonte, contraste, espaçamento)

- **Fonte:** escala de tamanho em passos discretos (não um slider livre, que exige mais precisão motora): `pequeno (100%) / médio (125%) / grande (150%) / muito grande (200%)`. Implementado como variável CSS `--font-scale` no Web (`apps/web/src/accessibility`).
- **Contraste:** três níveis (`normal`, `alto`, `altíssimo`), cada um mapeado a um par de tokens de cor (texto/fundo) com contraste mínimo AA (4.5:1) e AAA (7:1) no nível mais alto — validado com a mesma fórmula/checklist da skill de *dataviz* para paletas.
- **Espaçamento:** `--spacing-scale` controla `padding`/`gap` de todos os componentes base (multiplicador 1x/1.25x/1.5x), nunca espaçamento fixo em px hardcoded nos componentes de tela.
- **Família de fonte:** no Web, uma única família em todas as telas, a Atkinson Hyperlegible Next, criada para baixa visão. O arquivo fica no repositório (`apps/web/src/app/fonts`) e é servido pelo próprio app, sem pedido a terceiros.
- **Opção selecionada:** no Web, aparece com preenchimento, negrito e ícone de confirmação, além de `aria-pressed`, nunca só pela cor.
- Todos os três controles vivem na entidade `AccessibilitySettings` (`packages/domain/src/entities/accessibility-settings.ts`) e são aplicados globalmente pelo `AccessibilityProvider`, nunca configurados por tela isoladamente — garante consistência.

## 2. Botões e áreas clicáveis ampliadas

- Alvo mínimo de toque: **48x48dp** (Android/Material) / **44x44pt** (iOS) mesmo no modo "normal"; no modo avançado de acessibilidade, mínimo sobe para 56px/gap maior.
- Definido como um único componente-base `<TouchTarget>`/`<Pressable>` compartilhado por tela — nenhuma tela cria botão "cru" com padding próprio, evitando regressões.

## 3. Feedback claro após cada ação

- Toda ação (salvar preferência, concluir tarefa, criar tarefa) dispara um retorno visível: mensagem de texto simples ("Alterações salvas") + ícone, nunca só uma cor sutil ou um toast que desaparece rápido demais.
- Quando "feedback visual reforçado" está ativo (uma das opções do painel), o retorno passa a incluir uma animação maior + manter a mensagem visível por mais tempo antes de sumir.

## 4. Redução de complexidade visual

- **Modo básico vs. avançado** (`AccessibilitySettings.interfaceMode`): o modo básico esconde configurações avançadas/menos usadas e reduz o número de ações visíveis por tela a no máximo 3–4 opções primárias.
- Hierarquia visual: um título grande e uma ação primária por tela sempre que possível; ações secundárias/destrutivas ficam visualmente subordinadas.

## 5. Navegação previsível

- Navegação sempre com o mesmo padrão em todas as telas: barra inferior/lateral fixa com no máximo 4 destinos (Painel, Tarefas, Perfil, Ajuda), sem gestos escondidos (swipe-to-delete, long-press) como única forma de executar uma ação — toda ação também tem um botão visível equivalente.
- Botão de "voltar" sempre no mesmo lugar e com o mesmo rótulo.

## 6. Fluxos guiados passo a passo

- Toda atividade no Organizador de Atividades é modelada como uma lista de `steps` (ver `Task.steps` em `packages/domain/src/entities/task.ts`), renderizada **uma etapa por vez**, com indicador "Passo 2 de 4" e botões grandes de Próximo/Voltar — nunca um formulário longo de uma vez só.
- Ações irreversíveis (excluir tarefa, encerrar conta) exigem uma tela de confirmação dedicada quando `requireExtraConfirmation` está ativo — não um `window.confirm()`/alert nativo genérico.

## 7. Animações suaves e controláveis

- Todas as transições usam easing suave (`ease-out`, 200–300ms), nunca abruptas.
- Um toggle no Painel de Personalização (`AccessibilitySettings.reducedMotion`) controla isso: zera `--transition-duration` (usado pela transição de fundo/cor e pelo fade-in do `feedback-banner`).

## 8. Onde isso é testado

- Testes de unidade dos casos de uso garantem que valores inválidos de acessibilidade (ex.: escala de fonte fora do intervalo permitido) são rejeitados na camada de domínio, independente da UI.
- Recomenda-se rodar `axe-core`/`eslint-plugin-jsx-a11y` no Web e o linter de acessibilidade do React Native (`eslint-plugin-react-native-a11y`) como parte do `pnpm lint` — já configurados em `packages/config`.

## 9. Tela do alarme no Android

- Nome do remédio com letra de 34 dp, que cresce com a letra do sistema até 1,25 vez, para os dois botões continuarem na tela. Uma palavra comprida diminui um pouco em vez de quebrar no meio.
- No primeiro toque há um botão só, "Meus remédios": ele para o som e abre a tela Hoje. Parar o som nunca conta como ter tomado.
- Do segundo toque em diante, ou depois de um adiamento, a tela pergunta "Você já tomou este remédio?", com duas respostas: "Sim, já tomei", amarelo e cheio, e "Ainda não", só contorno. É um remédio por vez. Entre um e outro, a tela mostra por 5 segundos o que foi respondido, para ninguém responder duas vezes sem perceber.
- A pergunta não traz outros avisos. O aviso de que o mesmo remédio foi tomado nas últimas 4 horas aparece só no primeiro toque, antes de a pessoa tomar outro.
- No TalkBack, cada botão diz o nome e o horário do remédio, e a confirmação é anunciada.
- Os botões de volume silenciam o toque atual sem baixar o volume do próximo alarme.
- Toques no primeiro segundo, ou logo depois de a tela mudar, são ignorados.
