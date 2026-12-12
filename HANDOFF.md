# Handoff — 2026-12-12

## 1. Contexto

Fork local do Agent Office 3D (escritório 3D que mostra sessões do Claude Code como bonecos). Upstream: https://github.com/vitormenoli/agent-office-3d. Fork: https://github.com/miltonabdon/agent-office-3d.

Objetivos do usuário: papéis/nomes editáveis para agentes, canto PS5/VR, datacenter e, depois, deixar a versão local parecida com a série *Silicon Valley* (paródia, sem assets oficiais).

## 2. Estado atual

Branch de trabalho: `feat/pied-piper-hooli` (HEAD `68c4a50`, enviada ao fork e com tracking em `fork/feat/pied-piper-hooli`). Lint, typecheck e testes passam (411 passed, 2 skipped).

### Done
- Editor de agente (nome, papel, cargo) e 8 papéis com cor e acessórios; papel automático pela ferramenta em uso (histerese 4 s) ou fixado à mão. (`ccc0e78`)
- Canto PS5/VR (atividade `vr`) e datacenter de vidro com 2 fileiras de racks. (`ccc0e78`)
- Letreiro "Pied Piper", banner "Hooli" e whiteboard "middle-out" + curva Weissman. (`9328807`)
- Perfis por projeto ("aplicar a futuros sessões do projeto"), papel `gavin`, canto de meditação (`meditate`), debug scenes `#/office?demo=1&debug=vr|roles|meditate`. (`1ffc671`)
- Pizza na ilha da cozinha (`eat`), troféu no credenza, 7 conquistas paródia (off por padrão), frases rotativas no rodapé e notificações opt-in de `waiting`. (`68c4a50`)
- README e CHANGELOG ([Unreleased]) já cobrem as funcionalidades acima.

### In progress
- Nada em andamento.

### Blocked
- Validação visual: só há testes de lógica para pose de VR, interior do datacenter, acessórios dos papéis/Gavin, meditação, pizza e troféu. O demo quase nunca deixa agente ocioso.

## 3. Próximos passos

1. Subir o app e conferir as debug scenes (`vr`, `roles`, `meditate`) com screenshots; considerar debug scenes para pizza e troféu — ~30 min
2. Revisar `ATTRIBUTIONS.md`/README quanto a "Pied Piper" e "Hooli" (disclaimer de paródia) — ~10 min
3. Rodar `docs/release-checklist.md` — ~20 min
4. Decidir o PR para o upstream (ver decisões) — ~10 min
5. Ideias opcionais: Son of Anton no estado `error`, Weissman score ligado ao throughput real, Seefood do Jian-Yang — ~1–2 h cada

## 4. Decisões pendentes

- **PR para o upstream**: se abrir, separar uma branch só com roles + VR + datacenter (`feat/roles-vr-datacenter`) e manter os easter eggs de Silicon Valley apenas no fork.
- **Remote `origin`**: ainda aponta para vitormenoli; o fork é o remote `fork`. Trocar `origin` (push direto) vs. manter (facilita pull do upstream).
- **Dependabot**: o fork tem branches `dependabot/*` abertas (ex.: typescript 7.0.2, @types/node 26) — avaliar antes de aceitar; TypeScript 7 pode quebrar o typecheck.

## 5. Armadilhas conhecidas

- O repo fica dentro do repo git `IA-Arch`; rodar git sempre dentro de `agent-office-3d` (a raiz mostra muito ruído alheio).
- `npx vitest run` em paralelo gera 2 timeouts espúrios → usar `--no-file-parallelism`.
- `layout.ts` é a fonte única de coordenadas; nova mobília exige também obstáculos e POIs, e `src/office/nav/nav.test.ts` valida alcance. `"// Ping-pong spectators"` aparece em duas listas (obstáculos e POIs) — conferir qual foi editada.
- Edição de `store.ts` por busca de texto: `"  pushActivity:"` casa primeiro com a interface; localizar após `export const useOfficeStore`.
- macOS: `sed -i` exige `sed -i ''`.
- Em `roles.ts`, a sanitização de nomes colapsa espaços antes de remover controles — manter essa ordem.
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

Leitura recomendada: `src/office/layout.ts`, `src/state/roles.ts`, `src/state/store.ts`, `src/office/characters/Character.tsx`.

## Referências

- Fork: https://github.com/miltonabdon/agent-office-3d (branches `feat/roles-vr-datacenter`, `feat/pied-piper-hooli`)
- Upstream: https://github.com/vitormenoli/agent-office-3d
