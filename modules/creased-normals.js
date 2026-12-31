import * as THREE from 'three';

/**
 * Position-welded crease-preserving smooth normal recomputer for real CAD GLBs.
 * Smooths coincident curved hull vertices across UV seams (zero low-poly faceting!)
 * while preserving sharp stealth chines, intake lips, and wing trailing edges (> creaseDeg).
 */
export function computeSmoothCreasedNormals(geometry, creaseDeg = 46) {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;
  const idx = geometry.index;
  const vertCount = pos.count;
  const triCount = idx ? idx.count / 3 : Math.floor(vertCount / 3);

  const faceNormals = new Float32Array(triCount * 3);
  const vertToFaces = new Map();
  const keyOf = (i) => {
    const x = Math.round((pos.getX(i) + 64) * 200);
    const y = Math.round((pos.getY(i) + 64) * 200);
    const z = Math.round((pos.getZ(i) + 64) * 200);
    return (x * 32768 + y) * 32768 + z;
  };

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const vertFaceRef = new Int32Array(vertCount).fill(-1);

  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    vA.fromBufferAttribute(pos, i0);
    vB.fromBufferAttribute(pos, i1);
    vC.fromBufferAttribute(pos, i2);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    fn.crossVectors(e1, e2); // Area-weighted face normal
    const len = fn.length();
    if (len > 1e-10) {
      faceNormals[t * 3] = fn.x;
      faceNormals[t * 3 + 1] = fn.y;
      faceNormals[t * 3 + 2] = fn.z;
    }

    for (const vi of [i0, i1, i2]) {
      if (vertFaceRef[vi] === -1) vertFaceRef[vi] = t;
      const k = keyOf(vi);
      let list = vertToFaces.get(k);
      if (!list) {
        list = [];
        vertToFaces.set(k, list);
      }
      list.push(t);
    }
  }

  const cosThresh = Math.cos((creaseDeg * Math.PI) / 180);
  const outNormals = new Float32Array(vertCount * 3);
  const refN = new THREE.Vector3();
  const candN = new THREE.Vector3();
  const sumN = new THREE.Vector3();

  for (let i = 0; i < vertCount; i++) {
    const f0 = vertFaceRef[i];
    if (f0 < 0) {
      outNormals[i * 3 + 1] = 1;
      continue;
    }
    refN.set(faceNormals[f0 * 3], faceNormals[f0 * 3 + 1], faceNormals[f0 * 3 + 2]);
    const refLen = refN.length();
    if (refLen < 1e-10) {
      outNormals[i * 3 + 1] = 1;
      continue;
    }
    refN.divideScalar(refLen);
    sumN.set(0, 0, 0);

    const list = vertToFaces.get(keyOf(i)) || [f0];
    for (let j = 0; j < list.length; j++) {
      const ft = list[j];
      candN.set(faceNormals[ft * 3], faceNormals[ft * 3 + 1], faceNormals[ft * 3 + 2]);
      const cLen = candN.length();
      if (cLen < 1e-10) continue;
      if ((candN.dot(refN) / cLen) >= cosThresh) {
        sumN.add(candN);
      }
    }
    if (sumN.lengthSq() < 1e-10) sumN.copy(refN);
    sumN.normalize();
    outNormals[i * 3] = sumN.x;
    outNormals[i * 3 + 1] = sumN.y;
    outNormals[i * 3 + 2] = sumN.z;
  }

  geometry.setAttribute('normal', new THREE.BufferAttribute(outNormals, 3));
  geometry.attributes.normal.needsUpdate = true;
  return geometry;
}

