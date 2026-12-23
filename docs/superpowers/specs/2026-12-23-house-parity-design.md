# Casa-incubadora: paridade com o escritório

Aprovado em 2026-12-23.

**Intenção:** usar a casa no dia a dia sem perder recursos que o escritório tem.

**Escopo**
1. Fumaça/faíscas de erro sobre os racks da garagem e faíscas de pontuação no quadro branco (setting `eventEffects`).
2. Skins: piso, paredes e luz da casa seguem `settings.skin` (e o `skin=` do demo).
3. Porta da frente animada (abre quando alguém entra ou sai).
4. Cenas de debug `cast` e `props` com coordenadas próprias da casa.
5. Canto de jogos: ping-pong no quintal; arcade e espaço de VR na sala; poses `play`, `arcade` e `vr` ajustadas nos modelos prontos.

**Fora de escopo:** mudar o escritório; assets ou logos oficiais; modelos novos.

**Restrições:** `house/layout.ts` é a fonte única de coordenadas (obstáculos e POIs; `layout.test.ts` valida alcance); geometria procedural; respeitar animações desligadas; não piorar o quadro de forma perceptível (bancada `scripts/bench-frame.js`).

**Abordagem**
- Escolhida: reaproveitar os componentes do escritório, parametrizados pelas coordenadas do mapa.
- Descartada: copiar os componentes para `house/` (duas versões para manter).

**A critério de quem implementa:** posições exatas dos móveis novos.
