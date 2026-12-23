/* global window, performance */
// Frame cost benchmark. Run in the dev server's console (or an automated browser) on
// #/office?demo=1&map=house&debug=roles once the characters have walked in.
(async () => {
  const root = window.__r3f.get ? window.__r3f.get() : window.__r3f;
  const { gl, scene, advance } = root;
  const ctx = gl.getContext();
  const pixel = new Uint8Array(4);
  const times = [];
  let t = performance.now() / 1000;
  for (let i = 0; i < 150; i++) {
    const a = performance.now();
    advance((t += 1 / 30));
    ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel); // wait for the GPU
    if (i >= 30) times.push(performance.now() - a);
  }
  gl.info.autoReset = false;
  gl.info.reset();
  advance(t + 1 / 30);
  const { calls, triangles } = gl.info.render;
  gl.info.autoReset = true;
  times.sort((x, y) => x - y);
  let skinned = 0;
  let characterMeshes = 0;
  const geometries = new Set();
  let bytes = 0;
  scene.getObjectByName('characters')?.traverseVisible((o) => {
    if (!o.isMesh) return;
    characterMeshes++;
    if (o.isSkinnedMesh) skinned++;
    geometries.add(o.geometry);
  });
  for (const g of geometries) {
    for (const k in g.attributes) bytes += (g.attributes[k].data?.array ?? g.attributes[k].array).byteLength;
    bytes += g.index?.array.byteLength ?? 0;
  }
  return JSON.stringify({
    frameMsMedian: +times[times.length >> 1].toFixed(2),
    frameMsP95: +times[Math.floor(times.length * 0.95)].toFixed(2),
    drawCalls: calls,
    triangles,
    characterMeshes,
    skinned,
    characterGeometryKB: Math.round(bytes / 1024),
    programs: gl.info.programs.length,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    viewport: [ctx.drawingBufferWidth, ctx.drawingBufferHeight],
  });
})();
