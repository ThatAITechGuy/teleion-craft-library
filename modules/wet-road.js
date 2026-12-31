import * as THREE from 'three';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileableNoise2D(u, v, freq) {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const p00 = hash2(((x0 % freq) + freq) % freq, ((y0 % freq) + freq) % freq);
  const p10 = hash2((((x0 + 1) % freq) + freq) % freq, ((y0 % freq) + freq) % freq);
  const p01 = hash2(((x0 % freq) + freq) % freq, (((y0 + 1) % freq) + freq) % freq);
  const p11 = hash2((((x0 + 1) % freq) + freq) % freq, (((y0 + 1) % freq) + freq) % freq);
  const nx0 = p00 + (p10 - p00) * sx;
  const nx1 = p01 + (p11 - p01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmTileable(u, v, baseFreq, octaves) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileableNoise2D(u, v, freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * Generates a realistic world-mapped rain-puddle distribution texture for the 14m x 64m road deck.
 * Channel R = standing puddle mask (0 = coarse damp asphalt, 1 = smooth rainwater mirror puddle)
 * Channel G = wet darkening rim around puddles (capillary asphalt dampness)
 * Channel B = micro drainage variation
 */
export function createRoadPuddleMask(size = 512) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const worldZ = (v - 0.5) * 64.0;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const worldX = (u - 0.5) * 14.0;

      const nMacro = fbmTileable(u, v, 4, 4);
      const nMicro = fbmTileable(u + 0.37, v + 0.19, 16, 3);
      let field = nMacro * 0.70 + nMicro * 0.30;

      const rutL = Math.exp(-Math.pow((worldX + 1.25) / 1.4, 2)) * 0.15;
      const rutR = Math.exp(-Math.pow((worldX - 1.25) / 1.4, 2)) * 0.15;
      const gutter = Math.min(1.0, Math.pow(Math.abs(worldX) / 5.0, 2.3)) * 0.18;
      field += rutL + rutR + gutter;

      // Sculpted rainwater pools organically framing front 3/4, rocker flanks, and rear quad taillights
      const pFront34 = Math.exp(-((worldX + 1.55) ** 2 / 4.8 + (worldZ + 3.2) ** 2 / 5.8)) * 0.38;
      const pFlankL = Math.exp(-((worldX + 2.25) ** 2 / 3.0 + (worldZ - 0.1) ** 2 / 4.5)) * 0.28;
      const pRearTail = Math.exp(-((worldX - 0.75) ** 2 / 5.8 + (worldZ - 3.4) ** 2 / 6.2)) * 0.42;
      const pCenterLead = Math.exp(-((worldX + 0.2) ** 2 / 3.2 + (worldZ + 6.8) ** 2 / 8.0)) * 0.22;
      // Preserve tactile coarse damp tarmac islands so puddles contrast unmistakably against textured asphalt
      const dryIslandR = Math.exp(-((worldX - 2.9) ** 2 / 2.8 + (worldZ + 1.5) ** 2 / 4.2)) * 0.32;
      const dryIslandMid = Math.exp(-((worldX + 3.5) ** 2 / 2.2 + (worldZ - 3.8) ** 2 / 3.5)) * 0.28;

      field = field + pFront34 + pFlankL + pRearTail + pCenterLead - dryIslandR - dryIslandMid;

      const puddle = Math.max(0, Math.min(1, (field - 0.56) / 0.13));
      const smoothPuddle = puddle * puddle * (3 - 2 * puddle);
      const dampRim = Math.max(0, Math.min(1, (field - 0.40) / 0.22));
      const streak = Math.max(0, Math.min(1, nMicro));

      const idx = (y * size + x) * 4;
      data[idx + 0] = Math.round(smoothPuddle * 255);
      data[idx + 1] = Math.round(dampRim * 255);
      data[idx + 2] = Math.round(streak * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

