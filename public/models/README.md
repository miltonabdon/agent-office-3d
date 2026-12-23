# Ready-made models

From the **Ultimate Modular Men Pack** by Quaternius, via Poly Pizza
(https://poly.pizza/bundle/Ultimate-Modular-Men-Pack-ZiH8muWqwQ). License: CC0 1.0 (public domain).

| File | Original name | Size (original → here) |
|------|---------------|------------------------|
| `casual.glb` | Casual Character | 1397 → 146 KB |
| `hoodie.glb` | Hoodie Character | 1423 → 154 KB |
| `suit.glb` | Business Man | 1493 → 157 KB |

The files here are **generated**: the originals are in `assets-src/models/` and `npm run models`
(`scripts/optimize-models.mjs`) rebuilds them (parts welded into one mesh, 62 → 22 bones, three clips,
quantized and `EXT_meshopt_compression`).

The app decodes them with `src/vendor/meshoptDecoder.js` (plain JavaScript), not the usual WebAssembly decoder:
the service's Content-Security-Policy (`script-src 'self'`) blocks WebAssembly.

Each role's look (hair, beard, glasses, clothes, build) is created on top of these in
`src/office/characters/cast/` (`costumes.ts` is the table). Dev preview of all of them:
`/scripts/gallery.html?role=dev,qa` on the Vite server. Frame benchmark: `scripts/bench-frame.js`.
