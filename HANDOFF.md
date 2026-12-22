# Handoff — 2026-12-22 (atualizado: nomes da série, terminal Matrix, shareCommands)

## 1. Contexto

Fork local do Agent Office 3D (escritório 3D que mostra sessões do Claude Code como bonecos). Upstream: https://github.com/vitormenoli/agent-office-3d. Fork: https://github.com/miltonabdon/agent-office-3d.

Objetivos do usuário: papéis/nomes editáveis para agentes, canto PS5/VR, datacenter e, depois, deixar a versão local parecida com a série *Silicon Valley* (paródia, sem assets oficiais).

## 2. Estado atual

Branch de trabalho: `feat/pied-piper-hooli` (contém T1–T7 e o trabalho de 2026-12-22; enviada a `origin` = fork miltonabdon). `feat/archetypes-t2` ficou para trás. `feat/archetypes-t2` e `feat/pied-piper-hooli` estão em `eba553a` e enviadas ao `origin`, assim como `feat/t4-scenery`, `t5-cameras`, `t6-effects` e `t7-skins` (só histórico, já incluídas no t2). Lint, typecheck e testes passam (542 passed, 2 skipped). Serviço local na 4317 serve `dist/` do disco: após `npm run build` basta recarregar a página (sem reiniciar).

### Done
- **2026-12-22 — nomes da série**: `FRIENDLY_NAMES` (`shared/engine.ts`) agora vem do elenco de Silicon Valley (só primeiros nomes; Yang/Amir trocados por Aly/Dan, **conferir se são mesmo da série**). Setting opt-in `castNames` (desligado) mostra um nome por papel no cartão de elenco e na etiqueta expandida (`src/state/castNames.ts`). `presentation.ts` mantém o visual coerente com o nome (nome feminino sem barba/corte masculino; masculino sem coque/cabelo longo e liso). (`c09f4b8`, `52a5ee0`, `f5eae8c`, `6e99a05`)
- **2026-12-22 — terminal Matrix** no painel do agente (`src/app/MatrixTerminal.tsx`, `matrix.ts`): chuva de glifos + últimas ações, linha nova digitada; parado com reduced-motion/animações off. Funciona para qualquer agente. (`6e99a05`)
- **2026-12-22 — `shareCommands` (opt-in, privacidade)**: no `~/.agent-office-3d/config.json`, `"summary"` (recomendado; só programa + subcomando de lista fixa, ex. `git commit …`) ou `true` (primeira linha, 160 chars, segredos mascarados no melhor esforço). Só em `PreToolUse` de Bash/PowerShell; fica em memória; descartado no servidor com `--allow-remote`. Passou por 5 rodadas de revisão de segurança; a máscara por regex **nunca será completa**, por isso o modo resumo. **Ativo na máquina do usuário em `"summary"`**; hook reinstalado em escopo de usuário (`npm run hooks:install -- --scope user --yes` após qualquer mudança em `hook.mjs`). (`e532341`…`0462059`)
- **2026-12-22 — validação visual parcial**: fumaça do datacenter visível mas sutil (faíscas não distinguíveis); skins Hooli e Raviga coerentes; reações de erro por papel distintas. FPS no painel embutido: ~41 (cena `cast`) e ~25 (`cast&state=error`) com 9 agentes (pode ser GL por software); 60 fps com 12 agentes **não confirmado**. Franja/óculos de `mop`/`shaggy`/`crown` **não** conferidos.
- Editor de agente (nome, papel, cargo) e 8 papéis com cor e acessórios; papel automático pela ferramenta em uso (histerese 4 s) ou fixado à mão. (`ccc0e78`)
- Canto PS5/VR (atividade `vr`) e datacenter de vidro com 2 fileiras de racks. (`ccc0e78`)
- Letreiro "Pied Piper", banner "Hooli" e whiteboard "middle-out" + curva Weissman. (`9328807`)
- Perfis por projeto ("aplicar a futuros sessões do projeto"), papel `gavin`, canto de meditação (`meditate`), debug scenes `#/office?demo=1&debug=vr|roles|meditate`. (`1ffc671`)
- Pizza na ilha da cozinha (`eat`), troféu no credenza, 7 conquistas paródia (off por padrão), frases rotativas no rodapé e notificações opt-in de `waiting`. (`68c4a50`)
- README e CHANGELOG ([Unreleased]) cobrem as funcionalidades acima.
- Disclaimer de paródia (EN/PT-BR) em `ATTRIBUTIONS.md` e nos READMEs; slogan do banner Hooli reescrito. (`8ff49b4`)
- Teste de timing do hook relaxado (2,5 s → 5 s) e majors do TypeScript ignoradas no `dependabot.yml`. (`fd5dc48`)
- Letreiro Pied Piper e banner Hooli elevados (não colidem mais com bandejas/TV); aura de meditação menor. (`5c36198`)
- Cena `#/office?demo=1&debug=props&focus=pizza|trophy|datacenter|whiteboard|sign|banner`: sem agentes, câmera enquadra um prop. (`6fa9eda`)
- Validação visual feita (debug scenes vr/roles/meditate, datacenter, pizza, troféu, letreiro, banner, quadro): sem bugs graves. Screenshots em `/private/tmp/claude-501/s/839569442148/scratchpad/visual/` (podem sumir).
- Cena `props` corrigida: o simulador demo não é mais iniciado nela (antes ainda apareciam 3 agentes). Todos os 6 presets enquadram o prop. (`useDataSource.ts`)
- Son of Anton (efeito de `error`, opt-in), Weissman score ao vivo (derivado do throughput real, `src/state/weissman.ts`), tablet Seefood na cozinha (`focus=seefood`) e balões de frases por papel (opt-in, `src/state/quotes.ts`). Já no CHANGELOG/README.
- Release checklist local: lint, typecheck, build, `build:pages`, `npm audit` (0 vulnerabilidades) OK.

- **Roadmap T1 + T3 (arquétipos de elenco)**: `Character.tsx` dividido em `mats.ts` e `parts/` (Hair, Face, Outfit, HeadGear, TorsoGear, `outfitParts.ts`); `archetypes.ts` (tabela por papel + `applyArchetype`); novos cabelos (`longStraight`, `swept`, `buzz`), barbas, óculos e roupas (hoodie, cardigan, suit, tee, vest); setting `archetypes` (padrão ligado; off = visual aleatório antigo); cena `#/office?demo=1&debug=cast[&archetypes=0|1]`; cartão de elenco 3D no editor (`CastCard`/`PortraitFigure`, lazy, parado com `prefers-reduced-motion`, fallback sem WebGL). Feito com 6 agentes em paralelo (worktrees) e mesclado. (`06da115`…`3728a35`)
- Torso e mangas tingidos com a cor da roupa (hoodie/tee/cardigan/suit; colete usa a cor da camisa) para os papéis se distinguirem à distância; docs/CHANGELOG/roadmap (T1.1–T1.7 e T3.1–T3.3 marcados). (`e43041c`)
- Branch `feat/archetypes-t1` enviada ao fork, working tree limpo; lint, typecheck e testes verdes (33 arquivos, 459 passed, 2 skipped). **Ainda não mesclada em `feat/pied-piper-hooli`** (que está em `8c06d60`).

- **Roadmap T2 (poses por arquétipo)**: módulo puro `src/office/characters/poses/` (`types`, `idle`, `work`, `reactions`, `index`) somado à pose base `Q` em `Character.tsx` só com o setting `archetypes` ligado; mapa da animação documentado no topo de `Character.tsx`. Idle, gestos de trabalho e reações (`error`/`waiting`/`done`) distintos para os 9 papéis; `error` segue a janela do Son of Anton. Preset `#/office?demo=1&debug=cast&state=error|waiting|done|working|unknown` (agentes fixados derivam a atividade do estado, em `crowd.ts`). Feito com 4 subagentes em paralelo. **Falta**: olhar as poses de perto (facepalm/mãos no rosto) numa câmera mais próxima; só validei números e a silhueta geral. Checar 60 fps com 12 agentes.

- **T4 cenário** (garagem Pied Piper + sala Hooli com cubo "Nucleus", `focus=garage|nucleus`), **T5 câmeras** (modo documentário e abertura estilo título, ambos opt-in), **T6 efeitos** (fumaça/brilho/faíscas no datacenter em `error` e faíscas no Weissman, opt-in "Efeitos de eventos"; presets `debug=props&focus=datacenter&state=error` e `focus=whiteboard&fx=score`) e **T7 skins** (Padrão/Pied Piper/Hooli/Raviga, `?skin=hooli`). Feitos por subagentes em worktrees e mesclados.
- `Character.tsx` agora usa `portraitSpec` (fim da duplicação com `portrait.ts`); analista troca `labcoat` por colete (`dropGear`).
- Validação visual feita: skin Hooli, garagem, sala Hooli/Nucleus. **Fraca**: a fumaça do datacenter é pouco legível (sobe contra o vazio preto; o brilho vermelho nos racks aparece). Não vi o modo documentário, a abertura nem as faíscas do Weissman na tela.

- **Variedade visual por papel** (`4d73e6d`, `de21e42`, `eba553a`): 4 cabelos novos em `parts/Hair.tsx` (`shaggy`, `mop`, `crown`, `slick`); `archetypes.ts` ganhou `hairPool` e `outfitPool` por papel (o 1º item é o visual-assinatura). `applyArchetype` sorteia, de forma determinística e independente, cabelo e roupa a partir da aparência do agente. Motivo: nas sessões reais quase todos os agentes caem no papel padrão (dev) e antes só a cor do cabelo mudava. `devops` e `security` largam capacete/boné (`dropGear`) para o cabelo aparecer. Testes novos em `archetypes.test.ts`. **Não vi o resultado na tela**: validar de perto em `#/office?demo=1&debug=cast` (óculos/olhos cobertos por franja do `mop`/`shaggy`, perfil lateral do `crown`).

### In progress
- Nada em andamento.

### Blocked
- Nada bloqueado. Itens do release checklist que dependem de você: CI remoto, teste real com Claude Code (`npm run setup`, hooks, `uninstall`), responsivo (390/768/1280/1920), teclado/foco, screenshots em `docs/screenshots`.

## 3. Próximos passos

1. Dependabot no GitHub: aceitar `@types/node` 26 (ou fixar `^22`) e as 5 Actions (`@dependabot rebase` antes; `upload-pages-artifact` + `deploy-pages` juntas, com CI verde); **não** aceitar TypeScript 7 (typescript-eslint ainda não suporta) — ~15 min
2. Passos manuais do release checklist (ver Blocked) — ~1 h
3. ~~Decidir o PR para o upstream~~ — decidido: **sem PR**, tudo fica só em `miltonabdon`
4. Opcional: afastar o quadro rolante ~0,3 m se incomodar — ~5 min (presets `trophy`, `datacenter`, `whiteboard`, `banner` já checados)
5. ~~Mesclar `feat/archetypes-t1` e `feat/archetypes-t2` em `feat/pied-piper-hooli`~~ — feito (fast-forward, lint/typecheck/539 testes OK)
6. **Roadmap visual** (cabelo/roupa já variam por agente; ver bullet acima): T1–T7 concluídas (ver `docs/visual-roadmap.md`). Falta validar visualmente T5/T6 e novos itens. **Nomes de personagens feitos** como setting opt-in `castNames` (desligado por padrão; `src/state/castNames.ts`). Analista: `dropGear: ['labcoat']` já aplicado, retrato mostra colete sem jaleco. Medi FPS no painel embutido (pode ser GL por software): ~41 fps na cena `cast` e ~25 fps em `cast&state=error` com 9 agentes; 60 fps com 12 agentes **não confirmado**. Franja/óculos de `mop`/`shaggy`/`crown` **não** conferidos de perto (câmera/retrato pequenos demais). Pendente de T1: afinar visual (analista: `labcoat` cobre o colete, talvez `dropGear`), checar 60 fps com 12 agentes e animações com cabelo longo; `portrait.ts` duplica a lógica de vestir de `Character.tsx` (manter em sincronia). T4 e T5 seguem abertas
7. Ver o terminal com comandos reais numa **sessão nova** do Claude Code (ainda não visto de ponta a ponta; só testes) — ~2 min
8. Opcional: validação visual das 4 novidades acima (Seefood, Weissman, Anton, balões) e novos easter eggs — ~1 h

## 4. Decisões pendentes

- **Upstream/remote** (decidido): nada vai para vitormenoli. `origin` agora aponta para `https://github.com/miltonabdon/agent-office-3d.git`; o remote `fork` foi removido e o upstream não está configurado. Sem PR para o upstream, a branch `feat/roles-vr-datacenter` separada deixa de ser necessária.
- **Dependabot**: análise feita (ver passo 1). TypeScript 7: `npm ci` falha por peer dep do typescript-eslint e o lint quebra. `@types/node` 26 passa, mas cobre APIs do Node 26 enquanto `engines` é `>=20.19`.

## 5. Armadilhas conhecidas

- O repo fica dentro do repo git `IA-Arch`; rodar git sempre dentro de `agent-office-3d` (a raiz mostra muito ruído alheio).
- `npx vitest run` em paralelo gera 2 timeouts espúrios → usar `--no-file-parallelism`.
- `layout.ts` é a fonte única de coordenadas; nova mobília exige também obstáculos e POIs, e `src/office/nav/nav.test.ts` valida alcance. `"// Ping-pong spectators"` aparece em duas listas (obstáculos e POIs) — conferir qual foi editada.
- Edição de `store.ts` por busca de texto: `"  pushActivity:"` casa primeiro com a interface; localizar após `export const useOfficeStore`.
- macOS: `sed -i` exige `sed -i ''`.
- Em `roles.ts`, a sanitização de nomes colapsa espaços antes de remover controles — manter essa ordem.
- O teste `tests/hook-script.test.ts` ("exits 0 silently and quickly") é sensível a carga da máquina; rodar agentes em paralelo pode estourar o limite mesmo com 5 s.
- Bugs visuais reportados como "quadro corta poltrona" e "estante invade rack" eram perspectiva (distâncias reais sem interseção); não "corrigir" sem medir em `layout.ts`.
- No demo, agentes quase não ficam `available`; o peso de wander do VR é 2,6 em `crowd.ts`.
- Dois serviços podem coexistir: o antigo em `~/agent-office-3d` e este. Hooks e config (`~/.agent-office-3d/config.json`, porta 4317, token) são compartilhados; sessões só aparecem após o primeiro evento.

## 6. Como retomar

```bash
cd ~/IA-Arch/agent-office-3d
git checkout feat/pied-piper-hooli
npm run lint && npm run typecheck && npx vitest run --no-file-parallelism
npm run build && npm start -- --no-open   # http://127.0.0.1:4317/#/office
npm run dev                               # desenvolvimento (Vite 5173 + serviço)
```

Leitura recomendada: `src/data/debug.ts` (cenas e presets de props), `src/office/layout.ts`, `src/state/roles.ts`, `src/state/store.ts`, `src/office/characters/Character.tsx`, `archetypes.ts`, `parts/`, `docs/visual-roadmap.md`.

## Referências

- Fork (`origin`): https://github.com/miltonabdon/agent-office-3d (branches `feat/roles-vr-datacenter`, `feat/pied-piper-hooli`, `feat/archetypes-t1`; `feat/archetypes-t2` e `t4`–`t7` só locais)
- Upstream (só referência, não configurado como remote): https://github.com/vitormenoli/agent-office-3d
