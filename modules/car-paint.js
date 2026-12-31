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
 * Generates a fine automotive metallic-flake + subtle paint orange-peel tangent-space normal map.
 */
export function createCarPaintMicroNormal(size = 512) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const hC = fbmTileable(u, v, 8, 3) * 0.55 + hash2(x * 1.13, y * 1.71) * 0.45;
      const hR = fbmTileable((x + 1) / size, v, 8, 3) * 0.55 + hash2(((x + 1) % size) * 1.13, y * 1.71) * 0.45;
      const hU = fbmTileable(u, (y + 1) / size, 8, 3) * 0.55 + hash2(x * 1.13, ((y + 1) % size) * 1.71) * 0.45;
      const dx = (hC - hR) * 0.65;
      const dy = (hC - hU) * 0.65;
      const nz = Math.sqrt(Math.max(0.0, 1.0 - dx * dx - dy * dy));
      const idx = (y * size + x) * 4;
      data[idx + 0] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function attachLeadrRoughnessBroadening(material, strength = 0.48) {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      {
        vec3 _dndu = dFdx( normal );
        vec3 _dndv = dFdy( normal );
        float _leadrVar = clamp( dot( _dndu, _dndu ) + dot( _dndv, _dndv ), 0.0, 0.28 );
        roughnessFactor = sqrt( clamp( roughnessFactor * roughnessFactor + _leadrVar * ${strength.toFixed(3)}, 0.002, 1.0 ) );
      }`
    );
  };
  material.customProgramCacheKey = () => `leadr_aa_${strength.toFixed(3)}`;
  return material;
}

