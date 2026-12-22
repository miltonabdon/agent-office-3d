# Roadmap visual — "elenco" estilo Silicon Valley (paródia)

Documento de tarefas para novas sessões. Para retomar, abra uma sessão em `~/IA-Arch/agent-office-3d`, branch
`feat/pied-piper-hooli`, e diga: "siga docs/visual-roadmap.md, começando pela T1 (3 arquétipos) e T3". Marque os
checkboxes ao concluir cada tarefa e atualize o `HANDOFF.md`.

Regras gerais:

- **Paródia original**: nada de logos, rostos, roteiros ou assets oficiais; nomes de personagens **não** aparecem na UI por padrão
  (usar "arquétipos": Fundador, Guru, Cético, Otimista, Executivo...). Exceção opt-in: o setting `castNames` (desligado por padrão) mostra só o primeiro nome (`src/state/castNames.ts`) no cartão de elenco e na etiqueta expandida. Manter o disclaimer em `ATTRIBUTIONS.md` e nos READMEs.
- Easter eggs ficam **só no fork**; o PR ao upstream (`feat/roles-vr-datacenter`) não inclui nada daqui.
- `layout.ts` é a fonte única de coordenadas; testar com `npx vitest run --no-file-parallelism`.
- Validação visual por debug scenes (`#/office?demo=1&debug=roles|props&focus=...`). Cada tarefa nova de visual
  deve ganhar um preset de debug.
- Commits pequenos por tarefa; atualizar `CHANGELOG.md` ([Unreleased]) e `HANDOFF.md`.

Arquivos-chave: `src/office/characters/look.ts` (visual determinístico), `Character.tsx` (1009 linhas, modelo e animação),
`src/state/roles.ts` (papéis), `src/data/debug.ts` (cenas de debug), `src/office/textures.ts`.

---

## Estimativa de custo (itens 1 e 2)

Estimativa aproximada (sujeita a variar com o que o código real exigir):

| Item | Tempo de sessão | Tokens (aprox.) | Risco |
|---|---|---|---|
| 1. Arquétipos (figurino/silhueta) | 2–3 h | 150–250 mil | Médio: `Character.tsx` é grande e geometria nova pode colidir com animações |
| 2. Poses/animações por arquétipo | 3–4 h | 200–350 mil | Médio–alto: depende do sistema de animação atual e de ajuste visual iterativo |
| Total 1+2 | 5–7 h | 350–600 mil | Maior custo está na iteração visual (screenshot → ajuste) |

Reduzir custo: fazer 1 primeiro com 3 arquétipos (Fundador, Guru, Executivo), validar o estilo, depois expandir.

---

## T1 — Arquétipos de personagem (figurino e silhueta)  [prioridade 1]

Objetivo: cada papel (`RoleId`) tem uma silhueta reconhecível, ligada ao papel e não ao hash do agente.

- [x] T1.1 Estender `Look`/`lookFor` com `archetype` opcional e campos novos: `beard`, `glasses` (estilos), `outfit`
      (hoodie, cardigan, suit, tee, vest), `hairStyle` extras (`longStraight`, `swept`, `buzz`). Testes em `look`.
- [x] T1.2 Tabela `ARCHETYPES: Record<RoleId, ArchetypeLook>` (em arquivo novo `archetypes.ts`) com paleta e peças por papel.
      Sugestão: dev=colar+camisa estampada; devops=cabelo longo+óculos+preto; architect=barba cheia+camiseta;
      pm=cardigã+prancheta; designer=gorro+óculos redondos; security=capuz escuro; analyst=colete;
      gavin=terno+óculos+pose de palestrante.
- [x] T1.3 Implementar peças em `Character.tsx`: capuz/hoodie, cardigã, terno/colete, barba, óculos (3 formatos),
      cabelo longo liso. Reaproveitar geometrias (instancing) para não pesar com muitos agentes.
- [x] T1.4 (troca instantânea de materiais ao mudar o papel efetivo; sem fade) Papel manual vs automático: o arquétipo segue o papel efetivo (com a histerese de 4 s) sem "piscar" ao trocar;
      avaliar transição (fade/troca instantânea) para não causar flicker.
- [x] T1.5 Opção em Settings: "Arquétipos de série" ligado/desligado (off = visual atual). Persistir.
- [x] T1.6 Debug scene `#/office?demo=1&debug=cast` com os 9 papéis lado a lado + testes de snapshot/estrutura.
- [x] T1.7 Docs: CHANGELOG, README (EN/PT-BR), disclaimer revisado.

Critério de aceite: cada papel é distinguível a 3 m de distância na câmera padrão; 60 fps com 12 agentes; testes verdes.

## T2 — Poses e animações por arquétipo  [prioridade 2, depende de T1]

- [x] T2.1 Mapear o sistema de animação atual (idle, walk, work, vr, meditate, eat) em `Character.tsx`/`crowd.ts` e listar
      pontos de extensão; documentar no topo do arquivo.
- [x] T2.2 Idle por arquétipo: ajustes de postura (curvado, peito aberto, braços cruzados) e micro-movimentos.
- [x] T2.3 Gestos de trabalho: digitar agressivo (devops), apontar para o ar (architect), mexer na prancheta (pm).
- [x] T2.4 Reação a `error`: facepalm (cético), olhar para o céu (guru), pânico (executivo). Integrar com Son of Anton.
- [x] T2.5 Reação a conquistas/`waiting`: comemoração e impaciência por arquétipo.
- [x] T2.6 Testes: lógica de seleção de pose pura e testada (como `anton.ts`/`quotes.ts`); sem lógica em componentes.
- [x] T2.7 Debug preset para forçar estados (`debug=cast&state=error`).

## T3 — Cartão de elenco com retrato 3D no editor de agente  [prioridade 1b, junto com T1]

- [x] T3.1 Mini-viewport (R3F `View`/segundo canvas leve) no editor com o boneco girando devagar.
- [x] T3.2 Seleção de papel mostra a prévia do arquétipo ao vivo; mostrar frase-assinatura do papel (`quotes.ts`).
- [x] T3.3 Acessibilidade (teclado/foco, `prefers-reduced-motion` para parar a rotação) e fallback sem WebGL.

## T4 — Cenário temático  [prioridade 3]

- [x] T4.1 Garagem do Pied Piper como zona própria (sofá, mesas de dev, caixas de pizza, quadro).
- [x] T4.2 Sala Hooli corporativa polida (piso, parede de vidro, logo-paródia já existente, "Nucleus" como cubo de vidro).
- [x] T4.3 Atualizar `layout.ts` + obstáculos + POIs; `nav.test.ts` deve validar alcance.

## T5 — Câmeras e cenas temáticas  [prioridade 4]

- [x] T5.1 Modo "documentário": letterbox + legendas curtas ao seguir um agente.
- [x] T5.2 Abertura estilo título ao carregar o escritório (opt-in, pulável, respeita reduced-motion).

## T6 — Efeitos de evento  [prioridade 4]

- [x] T6.1 Fumaça/faíscas no datacenter quando há `error`.
- [x] T6.2 Partículas no Weissman score ao subir; confete de conquista já existe (`Confetti.tsx`) — reaproveitar.

## T7 — Skins de escritório  [prioridade 5]

- [x] T7.1 Seletor Pied Piper (garagem) / Hooli / Raviga: paleta, iluminação e props de uma vez.
- [x] T7.2 Persistir escolha; não quebrar o tema claro/escuro.

---

## Decisões em aberto

- Paródia reconhecível (silhuetas/figurino inspirados) vs. genérica: reconhecível fica só no fork; o upstream recebe
  apenas roles + VR + datacenter.
- Migrar o modelo dos bonecos para GLB? Não recomendado agora: o custo é alto e a geometria procedural atual já suporta T1/T2.
