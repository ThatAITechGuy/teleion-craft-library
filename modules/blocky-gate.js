/** Blocky gate: measures a Three.js object and says why it looks like a toy.
 *
 *   import { inspect } from './blocky-gate.js';
 *   const r = inspect(model);          // { pass, score, faults: [...], numbers: {...} }
 *
 * It reads geometry and materials only. It can't judge taste, proportions or accuracy, so a person still has to look. */
import * as THREE from 'three';
export const LIMITS = { boxShare: .25, sharpShare: .35, axisShare: .72, minParts: 12, minTriangles: 8000, minSurfaces: 4, bareShare: .5 };
export function inspect(root, limits = {}) {
  const L = { ...LIMITS, ...limits }, faults = []; let tris = 0, parts = 0, area = 0, boxArea = 0, axisArea = 0, sharp = 0, edges = 0, bare = 0; const surfaces = new Set(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Matrix4();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const g = o.geometry, P = g.attributes.position, I = g.index, count = (I ? I.count : P.count) / 3, copies = o.isInstancedMesh ? o.count : 1; tris += count * copies; parts += copies;
    for (const t of [o.material].flat()) if (t) { surfaces.add([t.color?.getHexString(), t.roughness?.toFixed(1), t.metalness?.toFixed(1)].join()); }
    const plain = [o.material].flat().every(t => !t?.map && !t?.normalMap && !t?.roughnessMap && !t?.bumpMap); const step = Math.max(1, Math.floor(count / 4000)), seen = new Map(); let own = 0, axis = 0; m.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new THREE.Matrix4(); o.getMatrixAt(0, q); m.multiply(q); }
    const near = v => `${Math.round(v.x * 2e3)},${Math.round(v.y * 2e3)},${Math.round(v.z * 2e3)}`;
    for (let i = 0; i < count; i += step) {
      const k = [0, 1, 2].map(j => I ? I.getX(i * 3 + j) : i * 3 + j); a.fromBufferAttribute(P, k[0]).applyMatrix4(m); b.fromBufferAttribute(P, k[1]).applyMatrix4(m); c.fromBufferAttribute(P, k[2]).applyMatrix4(m);
      n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const s = n.length() / 2 * step; if (!(s > 0)) continue; n.normalize(); own += s; if (Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) > .998) axis += s;
      if (step === 1) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const e = [near(p), near(q)].sort().join('|'), f = seen.get(e); if (f) { edges++; if (f.dot(n) < .3) sharp++; } else seen.set(e, n.clone()); }
    }
    own *= copies; axis *= copies; area += own; axisArea += axis; if (g.type === 'BoxGeometry' || count <= 12) boxArea += own; if (plain) bare += own;
  });
  const N = { triangles: Math.round(tris), parts, surfaces: surfaces.size, boxShare: area ? boxArea / area : 1, axisShare: area ? axisArea / area : 1, sharpShare: edges ? sharp / edges : 0, bareShare: area ? bare / area : 1 };
  const say = (bad, text, cost) => { if (bad) faults.push({ text, cost }); }, pc = v => `${Math.round(v * 100)}%`;
  say(N.boxShare > L.boxShare, `${pc(N.boxShare)} of the surface is plain boxes. Bevel, loft or replace them.`, 30);
  say(N.axisShare > L.axisShare, `${pc(N.axisShare)} of the surface faces straight along an axis. Real objects taper and curve.`, 20);
  say(N.sharpShare > L.sharpShare, `${pc(N.sharpShare)} of edges are razor sharp. Add small bevels so they catch light.`, 15);
  say(N.parts < L.minParts, `Only ${N.parts} parts. Add seams, fasteners, brackets and openings.`, 15);
  say(N.triangles < L.minTriangles, `Only ${N.triangles} triangles. A close-up needs more shape.`, 15);
  say(N.surfaces < L.minSurfaces, `Only ${N.surfaces} different surfaces. Vary roughness and metal between parts.`, 10);
  say(N.bareShare > L.bareShare, `${pc(N.bareShare)} of the surface has no texture or bump. Add fine detail.`, 15);
  const score = Math.max(0, 100 - faults.reduce((s, f) => s + f.cost, 0)); return { pass: score >= 70, score, faults: faults.map(f => f.text), numbers: Object.fromEntries(Object.entries(N).map(([k, v]) => [k, +v.toFixed(3)])) };
}
