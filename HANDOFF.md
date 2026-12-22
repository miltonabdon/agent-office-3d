# Handoff — 2026-12-22 (atualizado: casa-incubadora como segundo cenário)

## 1. Contexto

Fork local do Agent Office 3D (escritório 3D que mostra sessões do Claude Code como bonecos). Upstream: https://github.com/vitormenoli/agent-office-3d. Fork: https://github.com/miltonabdon/agent-office-3d.

Objetivos do usuário: papéis/nomes editáveis para agentes, canto PS5/VR, datacenter e, depois, deixar a versão local parecida com a série *Silicon Valley* (paródia, sem assets oficiais).

**Foco atual:** o usuário achou o escritório muito distante do que espera da série ("referências muito inferiores"). Diagnóstico: era um coworking genérico e as skins só trocam cores. Resposta: um segundo cenário, a casa-incubadora (paródia original), aprovado como protótipo ("sim, pode evoluir"). **O usuário ainda não viu/avaliou a versão com agentes andando** e não mandou imagens de referência do nível esperado.

## 2. Estado atual

Branch de trabalho: `feat/pied-piper-hooli`. A casa-incubadora está commitada localmente (`feat: add the incubator house…`), **ainda não enviada** ao `origin` (fork miltonabdon). `.claude/` não rastreado (worktrees antigos): não commitar. Lint, typecheck, testes (665 passed, 2 skipped), `build` e `build:pages` passam. O serviço na 4317 serve o `dist/` já reconstruído com a casa.

### Done
- **Casa-incubadora** (Configurações → Cenário, `settings.map`, padrão `office`; demo: `#/office?demo=1&map=house`): sala-escritório com 10 mesas, cozinha, garagem com racks, quintal com piscina e carro. Agentes entram pela porta, andam, sentam, passeiam, são selecionáveis e "Focar" funciona. Silhuetas por papel (`BUILDS`). Em `src/office/house/`; `Crowd`, `NavGrid` e `CameraRig` agora recebem o mapa (`CrowdLayout` / `Framing`, padrão = escritório). Conferido na tela em demo: render, caminhada, seleção, foco e troca de cenário nos dois sentidos. **Não testado**: dados reais (ao vivo), zoom/rotação/pan pelos botões na casa, 10 agentes na tela, FPS.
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
- Branch `feat/archetypes-t1` enviada ao fork, working tree limpo; lint, typecheck e testes verdes (33 arquivos, 459 passed, 2 skipped). Depois mesclada em `feat/pied-piper-hooli`.

- **Roadmap T2 (poses por arquétipo)**: módulo puro `src/office/characters/poses/` (`types`, `idle`, `work`, `reactions`, `index`) somado à pose base `Q` em `Character.tsx` só com o setting `archetypes` ligado; mapa da animação documentado no topo de `Character.tsx`. Idle, gestos de trabalho e reações (`error`/`waiting`/`done`) distintos para os 9 papéis; `error` segue a janela do Son of Anton. Preset `#/office?demo=1&debug=cast&state=error|waiting|done|working|unknown` (agentes fixados derivam a atividade do estado, em `crowd.ts`). Feito com 4 subagentes em paralelo. **Falta**: olhar as poses de perto (facepalm/mãos no rosto) numa câmera mais próxima; só validei números e a silhueta geral. Checar 60 fps com 12 agentes.

- **T4 cenário** (garagem Pied Piper + sala Hooli com cubo "Nucleus", `focus=garage|nucleus`), **T5 câmeras** (modo documentário e abertura estilo título, ambos opt-in), **T6 efeitos** (fumaça/brilho/faíscas no datacenter em `error` e faíscas no Weissman, opt-in "Efeitos de eventos"; presets `debug=props&focus=datacenter&state=error` e `focus=whiteboard&fx=score`) e **T7 skins** (Padrão/Pied Piper/Hooli/Raviga, `?skin=hooli`). Feitos por subagentes em worktrees e mesclados.
- `Character.tsx` agora usa `portraitSpec` (fim da duplicação com `portrait.ts`); analista troca `labcoat` por colete (`dropGear`).
- Validação visual feita: skin Hooli, garagem, sala Hooli/Nucleus. **Fraca**: a fumaça do datacenter é pouco legível (sobe contra o vazio preto; o brilho vermelho nos racks aparece). Não vi o modo documentário, a abertura nem as faíscas do Weissman na tela.

- **Variedade visual por papel** (`4d73e6d`, `de21e42`, `eba553a`): 4 cabelos novos em `parts/Hair.tsx` (`shaggy`, `mop`, `crown`, `slick`); `archetypes.ts` ganhou `hairPool` e `outfitPool` por papel (o 1º item é o visual-assinatura). `applyArchetype` sorteia, de forma determinística e independente, cabelo e roupa a partir da aparência do agente. Motivo: nas sessões reais quase todos os agentes caem no papel padrão (dev) e antes só a cor do cabelo mudava. `devops` e `security` largam capacete/boné (`dropGear`) para o cabelo aparecer. Testes novos em `archetypes.test.ts`. **Não vi o resultado na tela**: validar de perto em `#/office?demo=1&debug=cast` (óculos/olhos cobertos por franja do `mop`/`shaggy`, perfil lateral do `crown`).

### In progress

- Casa-incubadora: aguarda avaliação visual do usuário.
- Faltam na casa: fumaça/faíscas de erro, skins, cenas de debug (`debug=cast|props` usam coordenadas do escritório e são ignoradas), poses próprias de arcade/VR/ping-pong, porta animada.

### Blocked
- Nada bloqueado. Itens do release checklist que dependem de você: CI remoto, teste real com Claude Code (`npm run setup`, hooks, `uninstall`), responsivo (390/768/1280/1920), teclado/foco, screenshots em `docs/screenshots`.

## 3. Próximos passos

1. Usuário avaliar a casa (`#/office?demo=1&map=house`) e, se possível, mandar 2–3 imagens do nível esperado — define o rumo
2. Push da branch para o fork (pedir OK antes)
3. Personagens: continuam pequenos e parecidos de longe (ponto mais fraco): câmera mais próxima, rostos/posturas, ou modelos GLB
4. Testar a casa com sessão real do Claude Code e medir FPS com 10 agentes (há N8AO, custo extra)
5. Completar o que falta na casa (ver In progress)
6. Pendências anteriores: passos manuais do release checklist; Dependabot (`@types/node` e Actions sim, TypeScript 7 não); ver o terminal Matrix com comandos reais numa sessão nova; validar de perto franja/óculos de `mop`/`shaggy`/`crown`

## 4. Decisões pendentes

- **Nível de realismo**: cartoon bem feito (geometria procedural atual, barato) vs. mais realista (GLB/texturas; caro, muda o pipeline).
- **Cenário padrão**: manter `office` vs. abrir na casa (mais fiel à série, menos testada).
- **Limite de paródia** (mantido): sem logos, rostos ou assets oficiais.
- **Upstream** (decidido): nada vai para vitormenoli; sem PR.

## 5. Armadilhas conhecidas

- Coordenadas da casa: `src/office/house/layout.ts` é a fonte única (cena e navegação). Mexeu em móvel/POI, rode `layout.test.ts`: a grade tem células de 0,2 m e raio 0,25 m, então destino a menos de ~0,4 m de um obstáculo pode cair em célula bloqueada (aconteceu com cadeiras e banquetas).
- Cabos, pisos e placas da casa são posicionados à mão (`build.ts`, `HouseScene.tsx`) e não seguem o layout automaticamente.
- Parâmetros da URL (`map`, `skin`, `debug`) são lidos na montagem: trocar só o hash não aplica; recarregue a página.
- No painel embutido a tela pode ficar preta por ~10–20 s após recarregar (causa não investigada; o painel oculto roda como aba em segundo plano). Espere antes de concluir que quebrou.
- O chunk `OfficeCanvas` passou de 1600 kB (N8AO) e o Vite avisa; é só aviso.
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
git status            # a casa está commitada, sem push
npm run lint && npm run typecheck && npx vitest run --no-file-parallelism
npm run build && npm start -- --no-open   # http://127.0.0.1:4317/#/office
npm run dev                               # desenvolvimento (Vite 5173 + serviço)
# casa: http://127.0.0.1:4317/#/office?demo=1&map=house
```

Skills sugeridas: `superpowers:brainstorming` se a direção visual mudar.

Leitura recomendada: `src/office/house/layout.ts`, `HouseScene.tsx`, `src/data/debug.ts` (cenas e presets de props), `src/office/layout.ts`, `src/state/roles.ts`, `src/state/store.ts`, `src/office/characters/Character.tsx`, `archetypes.ts`, `parts/`, `docs/visual-roadmap.md`.

## Referências

- Fork (`origin`): https://github.com/miltonabdon/agent-office-3d (branches `feat/roles-vr-datacenter`, `feat/pied-piper-hooli`, `feat/archetypes-t1`; `feat/archetypes-t2` e `t4`–`t7` só locais)
- Upstream (só referência, não configurado como remote): https://github.com/vitormenoli/agent-office-3d
