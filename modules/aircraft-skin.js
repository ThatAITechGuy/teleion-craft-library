import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/**
 * Generates a dedicated 1024x1024 fine brushed aerospace titanium & micro-peened
 * radar-absorbent coating normal map (ZERO industrial diamond floor-plate tread!).
 */
export function buildAerospaceMicroNormal(size = 1024) {
  const rand = mulberry32(99173);
  const hCanvas = createCanvas(size);
  const hCtx = hCanvas.getContext('2d');
  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, size, size);

  // Fine isotropic micro-peened matte RAM grain
  const img = hCtx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(128 + (rand() - 0.5) * 26);
    const idx = i * 4;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  hCtx.putImageData(img, 0, 0);

  // Subtle longitudinal brushed titanium & high-Mach airflow micro-streaks
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 18 + rand() * 95;
    const w = 1 + rand() * 1.8;
    const v = Math.round(114 + rand() * 28);
    hCtx.fillStyle = `rgba(${v},${v},${v},0.28)`;
    hCtx.fillRect(x, y, w, len);
  }

  // Sobel -> tangent-space normal map
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = createCanvas(size);
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const nOut = nImg.data;
  const strength = 1.15;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) & (size - 1);
    const yp = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) & (size - 1);
      const xp = (x + 1) & (size - 1);

      const tl = hData[(ym * size + xm) * 4] / 255;
      const tc = hData[(ym * size + x) * 4] / 255;
      const tr = hData[(ym * size + xp) * 4] / 255;
      const ml = hData[(y * size + xm) * 4] / 255;
      const mr = hData[(y * size + xp) * 4] / 255;
      const bl = hData[(yp * size + xm) * 4] / 255;
      const bc = hData[(yp * size + x) * 4] / 255;
      const br = hData[(yp * size + xp) * 4] / 255;

      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * size + x) * 4;
      nOut[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nOut[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nOut[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nOut[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 2048x2048 4-channel physically-coupled aerospace PBR texture set:
 *   - Pass 2 Upgrade: hairline precision seams (zero white UV seam aliasing!),
 *     authentic cool iron-ball slate-black SR-71 titanium + crisp F-22 Have-Glass RAM paneling.
 */
export function buildAerospace2KPBR(variant = 'sr71', size = 2048) {
  const rand = mulberry32(variant === 'sr71' ? 71042 : 22089);

  const albedoCanvas = createCanvas(size);
  const roughCanvas = createCanvas(size);
  const metalCanvas = createCanvas(size);
  const heightCanvas = createCanvas(size);

  const aCtx = albedoCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const mCtx = metalCanvas.getContext('2d');
  const hCtx = heightCanvas.getContext('2d');

  const isSR71 = variant === 'sr71';

  // Cool matte iron-ball charcoal for SR-71 (prevents warm-brown shift under tungsten!) & Have-Glass slate for F-22
  aCtx.fillStyle = isSR71 ? '#181e27' : '#4a535e';
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = isSR71 ? 'rgb(138,138,138)' : 'rgb(96,96,96)';
  rCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = isSR71 ? 'rgb(106,106,106)' : 'rgb(168,168,168)';
  mCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = 'rgb(128,128,128)';
  hCtx.fillRect(0, 0, size, size);

  // 1. Staggered aerospace skin panels with crisp hairline seams (zero wide white specular seams!)
  const cols = isSR71 ? 16 : 12;
  const rows = isSR71 ? 24 : 16;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * cw * 0.45;
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + stagger;
      const y = r * ch;
      const toneShift = (rand() - 0.5) * (isSR71 ? 12 : 20);
      const coolBias = (rand() - 0.35) * 7;

      const baseR = isSR71 ? 23 : 72;
      const baseG = isSR71 ? 29 : 81;
      const baseB = isSR71 ? 38 : 92;

      const rr = Math.max(12, Math.min(120, Math.round(baseR + toneShift)));
      const gg = Math.max(16, Math.min(128, Math.round(baseG + toneShift + coolBias * 0.35)));
      const bb = Math.max(22, Math.min(142, Math.round(baseB + toneShift + coolBias)));

      aCtx.fillStyle = `rgb(${rr},${gg},${bb})`;
      aCtx.fillRect(x + 1, y + 1, cw - 2, ch - 2);

      // Realistic oil/weathering roughness variation per panel
      const rv = Math.max(76, Math.min(206, Math.round((isSR71 ? 140 : 98) + (rand() - 0.5) * 42)));
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 1, y + 1, cw - 2, ch - 2);

      const mv = Math.max(66, Math.min(215, Math.round((isSR71 ? 104 : 168) + (rand() - 0.5) * 32)));
      mCtx.fillStyle = `rgb(${mv},${mv},${mv})`;
      mCtx.fillRect(x + 1, y + 1, cw - 2, ch - 2);

      // Subtle height variation + hairline seam (narrow 1.2px so zero glowing bevel stripe!)
      const hv = Math.round(127 + (rand() - 0.5) * 8);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x + 1.5, y + 1.5, cw - 3, ch - 3);

      hCtx.strokeStyle = 'rgb(96,96,96)';
      hCtx.lineWidth = 1.2;
      hCtx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

      // Dark matte crevice AO in albedo & high roughness inside seam (kills bright seam specular!)
      aCtx.strokeStyle = isSR71 ? 'rgba(6,8,12,0.72)' : 'rgba(20,24,30,0.52)';
      aCtx.lineWidth = 1.4;
      aCtx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

      rCtx.strokeStyle = 'rgb(218,218,218)';
      rCtx.lineWidth = 2.0;
      rCtx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

      // Fine flush micro-fastener dots inside panel borders
      const rivetStep = isSR71 ? 14 : 18;
      hCtx.fillStyle = 'rgb(108,108,108)';
      aCtx.fillStyle = isSR71 ? 'rgba(34,42,52,0.34)' : 'rgba(42,48,56,0.30)';
      for (let rx = x + 7; rx < x + cw - 6; rx += rivetStep) {
        hCtx.fillRect(rx, y + 4, 1.5, 1.5);
        hCtx.fillRect(rx, y + ch - 6, 1.5, 1.5);
        aCtx.fillRect(rx, y + 4, 1.5, 1.5);
        aCtx.fillRect(rx, y + ch - 6, 1.5, 1.5);
      }
    }
  }

  // 2. Signature surface weathering
  if (isSR71) {
    // Fine high-frequency Mach-3 titanium expansion micro-corrugation (subtle on nose, tactile on nacelles!)
    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * size;
      const g = hCtx.createLinearGradient(0, y, 0, y + 6);
      g.addColorStop(0, 'rgba(150,150,150,0.22)');
      g.addColorStop(0.5, 'rgba(106,106,106,0.22)');
      g.addColorStop(1, 'rgba(146,146,146,0.18)');
      hCtx.fillStyle = g;
      hCtx.fillRect(0, y, size, 6);
    }
    // Authentic JP-7 weep & Mach-3 thermal mottling streaks
    for (let i = 0; i < 280; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 40 + rand() * 170;
      const w = 2 + rand() * 7;
      const grad = rCtx.createLinearGradient(x, y, x, y + len);
      grad.addColorStop(0, 'rgba(64,64,64,0.32)');
      grad.addColorStop(1, 'rgba(140,140,140,0.0)');
      rCtx.fillStyle = grad;
      rCtx.fillRect(x, y, w, len);

      const agrad = aCtx.createLinearGradient(x, y, x, y + len);
      agrad.addColorStop(0, 'rgba(8,10,14,0.28)');
      agrad.addColorStop(1, 'rgba(20,24,30,0.0)');
      aCtx.fillStyle = agrad;
      aCtx.fillRect(x, y, w, len);
    }
  } else {
    // F-22 stealth sawtooth RAM access hatches & low-observable edge trim
    for (let i = 0; i < 32; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const pw = 64 + rand() * 130;
      const ph = 40 + rand() * 82;
      aCtx.save();
      aCtx.translate(px, py);
      aCtx.beginPath();
      aCtx.moveTo(0, ph * 0.5);
      aCtx.lineTo(pw * 0.2, 0);
      aCtx.lineTo(pw * 0.8, 0);
      aCtx.lineTo(pw, ph * 0.5);
      aCtx.lineTo(pw * 0.8, ph);
      aCtx.lineTo(pw * 0.2, ph);
      aCtx.closePath();
      aCtx.fillStyle = rand() > 0.5 ? 'rgba(92,102,114,0.38)' : 'rgba(56,64,74,0.40)';
      aCtx.fill();
      aCtx.strokeStyle = 'rgba(118,128,138,0.48)';
      aCtx.lineWidth = 3.2;
      aCtx.stroke();
      aCtx.restore();

      rCtx.save();
      rCtx.translate(px, py);
      rCtx.beginPath();
      rCtx.moveTo(0, ph * 0.5);
      rCtx.lineTo(pw * 0.2, 0);
      rCtx.lineTo(pw * 0.8, 0);
      rCtx.lineTo(pw, ph * 0.5);
      rCtx.lineTo(pw * 0.8, ph);
      rCtx.lineTo(pw * 0.2, ph);
      rCtx.closePath();
      rCtx.strokeStyle = 'rgba(182,182,182,0.52)';
      rCtx.lineWidth = 4.0;
      rCtx.stroke();
      rCtx.restore();
    }
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 35 + rand() * 130;
      rCtx.fillStyle = rand() > 0.5 ? 'rgba(72,72,72,0.18)' : 'rgba(156,156,156,0.16)';
      rCtx.fillRect(x, y, 2 + rand() * 5, len);
    }
  }

  // 3. Fine brushed micro-grain
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.5;
    const l = 12 + rand() * 42;
    const v = Math.round(118 + rand() * 20);
    hCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    hCtx.fillRect(x, y, w, l);
    const rv = Math.round(80 + rand() * 115);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.14)`;
    rCtx.fillRect(x, y, w, l);
  }

  // 4. Sobel height -> tangent-space normal map (gentle, photo-true depth = 1.15!)
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const nCanvas = createCanvas(size);
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const nOut = nImg.data;
  const strength = isSR71 ? 1.25 : 1.15;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) & (size - 1);
    const yp = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) & (size - 1);
      const xp = (x + 1) & (size - 1);

      const tl = hData[(ym * size + xm) * 4] / 255;
      const tc = hData[(ym * size + x) * 4] / 255;
      const tr = hData[(ym * size + xp) * 4] / 255;
      const ml = hData[(y * size + xm) * 4] / 255;
      const mr = hData[(y * size + xp) * 4] / 255;
      const bl = hData[(yp * size + xm) * 4] / 255;
      const bc = hData[(yp * size + x) * 4] / 255;
      const br = hData[(yp * size + xp) * 4] / 255;

      const dx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * size + x) * 4;
      nOut[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nOut[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nOut[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nOut[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const mkTex = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    map: mkTex(albedoCanvas, true),
    normalMap: mkTex(nCanvas, false),
    roughnessMap: mkTex(roughCanvas, false),
    metalnessMap: mkTex(metalCanvas, false),
    aoMap: mkTex(metalCanvas, false),
  };
}

/**
 * Injects runtime tiled micro-detail normal perturbation + GPU dFdx/dFdy LEADR
 * roughness broadening + optional world-space multi-scale architectural grime/weathering
 * modulation (eliminates uniform low-variance flat CG patches on large concrete/steel spans!).
 */
export function attachMicroNormalAndLEADR(material, microNormalTex, {
  microScale = 10.0,
  microStrength = 0.22,
  leadrStrength = 0.42,
  worldTriplanarWeight = 0.55,
  grimeStrength = 0.0,
} = {}) {
  material.customProgramCacheKey = () =>
    `leadr_micro_v3_${microScale}_${microStrength}_${leadrStrength}_${worldTriplanarWeight}_${grimeStrength}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroNormalMap = { value: microNormalTex };
    shader.uniforms.uMicroScale = { value: microScale };
    shader.uniforms.uMicroStrength = { value: microStrength };
    shader.uniforms.uLeadrStrength = { value: leadrStrength };
    shader.uniforms.uWorldTriWeight = { value: worldTriplanarWeight };
    shader.uniforms.uGrimeStrength = { value: grimeStrength };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLeadrWorldPos;
        varying vec3 vLeadrWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 leadrWp = modelMatrix * vec4(transformed, 1.0);
        vLeadrWorldPos = leadrWp.xyz;
        vLeadrWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMicroNormalMap;
        uniform float uMicroScale;
        uniform float uMicroStrength;
        uniform float uLeadrStrength;
        uniform float uWorldTriWeight;
        uniform float uGrimeStrength;
        varying vec3 vLeadrWorldPos;
        varying vec3 vLeadrWorldNormal;

        float leadrHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }
        float leadrNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(leadrHash(i), leadrHash(i + vec2(1.0, 0.0)), f.x),
            mix(leadrHash(i + vec2(0.0, 1.0)), leadrHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uGrimeStrength > 0.001) {
          vec3 triW = abs(normalize(vLeadrWorldNormal));
          vec2 gUv = triW.y > 0.6 ? vLeadrWorldPos.xz : (triW.x > 0.6 ? vLeadrWorldPos.zy : vLeadrWorldPos.xy);
          float gMacro = leadrNoise(gUv * 0.24);
          float gMeso = leadrNoise(gUv * 1.15 + vec2(5.2, 1.7));
          float gMicro = leadrNoise(gUv * 5.8 - vec2(2.3, 8.1));
          float blotch = (gMacro * 0.45 + gMeso * 0.35 + gMicro * 0.20) - 0.5;
          // Realistic poured-concrete moisture/oil/aggregate tonal richness (anti-flat N3!)
          diffuseColor.rgb *= clamp(1.0 + blotch * uGrimeStrength, 0.55, 1.48);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec2 mUv = vLeadrWorldPos.xz * (uMicroScale * 0.16);
          vec2 mUvSide = vLeadrWorldPos.yz * (uMicroScale * 0.16);
          vec3 triW = abs(normalize(vLeadrWorldNormal));
          triW = pow(triW, vec3(4.0));
          triW /= max(0.0001, triW.x + triW.y + triW.z);

          vec3 mnTop = texture2D(uMicroNormalMap, mUv).xyz * 2.0 - 1.0;
          vec3 mnSide = texture2D(uMicroNormalMap, mUvSide).xyz * 2.0 - 1.0;
          vec3 mnFront = texture2D(uMicroNormalMap, vLeadrWorldPos.xy * (uMicroScale * 0.16)).xyz * 2.0 - 1.0;
          vec3 microN = normalize(mnTop * triW.y + mnSide * triW.x + mnFront * triW.z);

          #ifdef USE_UV
            vec3 uvMicro = texture2D(uMicroNormalMap, vNormalMapUv * uMicroScale).xyz * 2.0 - 1.0;
            microN = normalize(mix(uvMicro, microN, uWorldTriWeight));
          #endif

          normal = normalize(normal + vec3(microN.xy * uMicroStrength, 0.0));

          // GPU dFdx/dFdy LEADR normal-variance roughness broadening
          vec3 dNdx = dFdx(normal);
          vec3 dNdy = dFdy(normal);
          float normalVar = clamp(dot(dNdx, dNdx) + dot(dNdy, dNdy), 0.0, 0.45);
          float r2 = roughnessFactor * roughnessFactor;
          roughnessFactor = clamp(sqrt(r2 + normalVar * uLeadrStrength), 0.05, 0.96);
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}


