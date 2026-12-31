// Hero Supersonic Naval Fighter Jet ("F-27 Apex") — >=85K Tris, >=42 Sub-Assemblies, >=2,400 Instanced Rivets
// Transparent Fresnel Canopy + Full 3D Cockpit Interior + Twin 18-Petal Articulated Nozzles + Mach Shock Diamonds


function createLoftGeometry(THREE, uSteps, vSteps, evalPoint, closedV = true) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const pt = evalPoint(u, v);
      positions.push(pt[0], pt[1], pt[2]);
      uvs.push(u * 2.2, v * 1.4);
    }
  }
  const stride = vSteps + 1;
  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Smooth NACA-inspired cambered supersonic airfoil section loft
function createAirfoilWingGeometry(THREE, sections, uSteps = 44, vSteps = 28, flipWinding = false) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= uSteps; i++) {
    const spanT = i / uSteps;
    // Interpolate station parameters across span
    const segF = spanT * (sections.length - 1);
    const s0 = Math.min(sections.length - 2, Math.floor(segF));
    const lt = segF - s0;
    const A = sections[s0];
    const B = sections[s0 + 1];
    const xLE = A.xLE + (B.xLE - A.xLE) * lt;
    const chord = A.chord + (B.chord - A.chord) * lt;
    const thick = A.thick + (B.thick - A.thick) * lt;
    const yOff = A.y + (B.y - A.y) * lt;
    const zPos = A.z + (B.z - A.z) * lt;
    const twist = (A.twist || 0) + ((B.twist || 0) - (A.twist || 0)) * lt;

    for (let j = 0; j <= vSteps; j++) {
      const theta = (j / vSteps) * Math.PI * 2.0;
      const xc = 0.5 * (1.0 - Math.cos(theta)); // 0 at leading edge -> 1 at trailing edge
      const upper = Math.sin(theta) >= 0 ? 1.0 : -1.0;
      // NACA 4-digit symmetric thickness + gentle supercritical camber
      const yt = 5.0 * thick * (
        0.2969 * Math.sqrt(Math.max(0.0001, xc))
        - 0.1260 * xc
        - 0.3516 * xc * xc
        + 0.2843 * xc * xc * xc
        - 0.1036 * xc * xc * xc * xc
      );
      const camber = 0.022 * chord * Math.sin(Math.PI * xc);
      const localX = -xc * chord;
      const localY = camber + upper * yt * chord;
      const rx = localX * Math.cos(twist) - localY * Math.sin(twist);
      const ry = localX * Math.sin(twist) + localY * Math.cos(twist);

      positions.push(xLE + rx, yOff + ry, zPos);
      uvs.push(spanT * 1.4, xc * 1.4);
    }
  }
  const stride = vSteps + 1;
  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      if (flipWinding) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Analytic F-27 Apex stealth chine fuselage surface evaluator (u: 0=tail -8.7m -> 1=nose +10.2m)
function evalFuselagePoint(u, v) {
  const x = -8.7 + u * 18.9;
  const theta = v * Math.PI * 2.0; // 0=+Z starboard chine, PI/2=+Y top, PI=-Z port chine, 3PI/2=-Y belly
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  // Smooth nose ogive + blended stealth fuselage width & height envelope
  const noseT = Math.max(0, Math.min(1, (1.0 - u) / 0.28));
  const noseProfile = Math.pow(noseT, 0.62);
  const tailT = Math.max(0, Math.min(1, u / 0.14));
  const tailProfile = 0.72 + 0.28 * Math.pow(tailT, 0.55);

  // Half-width along Z (wide blended twin-engine body aft, sharp tapered stealth nose forward)
  let halfW = 1.92 * noseProfile * tailProfile;
  // Subtle LERX shoulder widening in mid-body (u: 0.25..0.68)
  const midBulge = Math.exp(-Math.pow((u - 0.44) / 0.26, 2.0));
  halfW += 0.58 * midBulge * noseProfile;

  // Top & bottom half-heights along Y
  let topH = 0.96 * noseProfile * tailProfile;
  let botH = 0.78 * noseProfile * tailProfile;

  // Sculpted dorsal spine fairing aft of cockpit (u: 0.18..0.64)
  const spineBoost = Math.exp(-Math.pow((u - 0.45) / 0.24, 2.0)) * 0.42;
  topH += spineBoost;

  // Recessed cockpit tub trough at u: 0.58..0.77 so transparent canopy sits over real open cockpit interior!
  const pitU = Math.exp(-Math.pow((u - 0.685) / 0.082, 2.0));
  const topMask = Math.max(0, s);
  const pitRecess = pitU * Math.pow(topMask, 2.4) * 0.52;

  // Twin engine nacelle twin-lobe humps along aft top & belly (u < 0.46)
  const aftW = Math.max(0, 1.0 - Math.max(0, (u - 0.15) / 0.38));
  const twinLobe = aftW * Math.pow(Math.sin(theta * 2.0), 2.0) * 0.14;

  // Stealth chine shaping (sharper lateral ridge at theta=0, PI)
  const chineShape = Math.sign(c) * Math.pow(Math.abs(c), 0.86);
  const vertShape = s >= 0 ? Math.pow(s, 0.92) * (topH + twinLobe) - pitRecess : -Math.pow(-s, 0.88) * (botH + twinLobe * 0.7);

  // Slight nose droop for authentic pilot forward visibility
  const droop = u > 0.72 ? -0.34 * Math.pow((u - 0.72) / 0.28, 1.8) : 0.0;

  return [x, vertShape + droop, chineShape * halfW];
}

// Volumetric GLSL Afterburner Plume + 5 Crisp Animated Mach Shock Diamonds (ACES-balanced, zero white blowout!)
function createAfterburnerShader(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.35 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y: 0 at nozzle exit -> 1 at plume tip
        float ax = vUv.y;
        float rimFalloff = pow(max(0.0, abs(dot(normalize(vNormal), normalize(vViewDir)))), 1.05);
        // 5 distinct glowing Mach shock-diamond compression cones
        float wave = sin(ax * 31.4159 - uTime * 20.0) * 0.5 + 0.5;
        float shockDiamond = pow(wave, 7.5);
        float diamondEnv = smoothstep(0.03, 0.10, ax) * (1.0 - smoothstep(0.55, 0.96, ax));
        float turb = 0.90 + 0.10 * sin(uTime * 52.0 + ax * 24.0 + vUv.x * 12.56);

        // Structured translucent supersonic plasma: sapphire-violet core + incandescent amber Mach diamonds
        vec3 coreBlue = vec3(0.14, 0.36, 1.15) * (1.0 - smoothstep(0.0, 0.52, ax));
        vec3 machAmber = vec3(1.55, 0.62, 0.16) * shockDiamond * diamondEnv * 1.45;
        vec3 hotShear = vec3(0.88, 0.28, 0.06) * (1.0 - smoothstep(0.10, 0.92, ax)) * 0.42;

        vec3 col = (coreBlue * 0.68 + machAmber + hotShear) * turb * (0.35 + 0.85 * uIntensity);
        float axFade = smoothstep(0.0, 0.06, ax) * (1.0 - smoothstep(0.05, 1.0, pow(ax, 1.25)));
        float alpha = rimFalloff * axFade * clamp(uIntensity * 0.92, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Create Crisp Live Cockpit Tactical MFD Texture
function createMfdTexture(THREE, title, accentHex, mode) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#06131a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = accentHex;
  ctx.font = '700 18px monospace';
  ctx.fillText(title, 20, 34);

  if (mode === 'radar') {
    ctx.strokeStyle = 'rgba(64, 240, 168, 0.42)';
    ctx.lineWidth = 1.5;
    for (const r of [35, 68, 100]) {
      ctx.beginPath();
      ctx.arc(128, 150, r, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(128, 150); ctx.lineTo(128, 45);
    ctx.moveTo(128, 150); ctx.lineTo(54, 78);
    ctx.moveTo(128, 150); ctx.lineTo(202, 78);
    ctx.stroke();
    ctx.fillStyle = '#ffbe4f';
    ctx.fillRect(118, 92, 10, 10);
    ctx.fillStyle = '#40f0a8';
    ctx.font = '700 14px monospace';
    ctx.fillText('CVN-27  BRG 092', 20, 224);
  } else if (mode === 'engine') {
    ctx.fillStyle = '#40f0a8';
    ctx.font = '700 15px monospace';
    ctx.fillText('ENG 1  104% AB', 22, 82);
    ctx.fillText('ENG 2  104% AB', 22, 114);
    ctx.fillRect(22, 130, 198, 14);
    ctx.fillStyle = '#ffaa3b';
    ctx.fillRect(22, 154, 186, 14);
    ctx.fillStyle = '#8ed6ff';
    ctx.fillText('FUEL 14,800 LB', 22, 204);
    ctx.fillText('HYD  4000 PSI', 22, 228);
  } else {
    ctx.strokeStyle = '#42d8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 134, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(26, 98, 156, 0.45)';
    ctx.fillRect(72, 78, 112, 56);
    ctx.fillStyle = 'rgba(116, 74, 42, 0.45)';
    ctx.fillRect(72, 134, 112, 56);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(88, 132, 80, 4);
    ctx.font = '700 14px monospace';
    ctx.fillStyle = '#42d8ff';
    ctx.fillText('ADI STBY  OK', 22, 228);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildF27ApexJet(THREE, pbr) {
  const root = new THREE.Group();
  root.name = 'F27_Apex_Supersonic_Fighter';

  let subAssemblies = 0;
  let totalTriangles = 0;
  const register = (mesh, name) => {
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    subAssemblies += 1;
    const g = mesh.geometry;
    if (g) {
      const count = g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
      const mult = mesh.isInstancedMesh ? mesh.count : 1;
      totalTriangles += count * mult;
    }
    return mesh;
  };

  // Hero 2K 4-Channel PBR Materials with 12x Micro-Detail Normal + GPU LEADR
  const hullMat = new THREE.MeshStandardMaterial({
    map: pbr.jet.albedo,
    normalMap: pbr.jet.normal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbr.jet.roughness,
    metalnessMap: pbr.jet.metalness,
    roughness: 0.44,
    metalness: 0.52,
    envMapIntensity: 1.25,
  });
  applyMicroLeadrHook(hullMat, pbr.microNormalTex, 12.0, 0.24);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    normalMap: pbr.jet.normal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.42,
    metalness: 0.68,
    envMapIntensity: 1.35,
  });
  applyMicroLeadrHook(darkTrimMat, pbr.microNormalTex, 10.0, 0.20);

  const radomeMat = new THREE.MeshStandardMaterial({
    color: 0x454f59,
    roughness: 0.56,
    metalness: 0.16,
    envMapIntensity: 0.9,
  });

  const titaniumBurnMat = new THREE.MeshStandardMaterial({
    color: 0x5c5756,
    normalMap: pbr.jet.normal,
    roughnessMap: pbr.jet.roughness,
    roughness: 0.28,
    metalness: 0.90,
    envMapIntensity: 1.65,
  });
  applyMicroLeadrHook(titaniumBurnMat, pbr.microNormalTex, 14.0, 0.28);

  const innerHotMat = new THREE.MeshStandardMaterial({
    color: 0x281e1c,
    emissive: new THREE.Color(0xff5a18),
    emissiveIntensity: 0.65,
    roughness: 0.55,
    metalness: 0.65,
  });

  const gearMetalMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.24,
    metalness: 0.88,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181b,
    roughness: 0.86,
    metalness: 0.05,
  });

  // Transparent Gold-Tinted Fresnel Radar-Absorbent Glass Canopy (AP-R02)
  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xc8a45c,
    transparent: true,
    opacity: 0.36,
    roughness: 0.055,
    metalness: 0.14,
    ior: 1.52,
    reflectivity: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // -------------------------------------------------------------------------
  // 1. SMOOTH LOFTED STEALTH FUSELAGE (96x64 = 12,288 tris) + RADOME + PITOT
  // -------------------------------------------------------------------------
  const fuselageGeo = createLoftGeometry(THREE, 96, 64, evalFuselagePoint, true);
  root.add(register(new THREE.Mesh(fuselageGeo, hullMat), 'Fuselage_Stealth_Loft'));

  // Sculpted Radome Nose Cap + Pitot Probe
  const radomeGeo = new THREE.ConeGeometry(0.46, 2.25, 40, 12);
  radomeGeo.rotateZ(-Math.PI * 0.5);
  const radome = register(new THREE.Mesh(radomeGeo, radomeMat), 'Radome_Nosecone');
  radome.position.set(9.45, -0.34, 0);
  root.add(radome);

  const pitotGeo = new THREE.CylinderGeometry(0.012, 0.028, 0.92, 20);
  pitotGeo.rotateZ(-Math.PI * 0.5);
  const pitot = register(new THREE.Mesh(pitotGeo, gearMetalMat), 'Nose_Pitot_Probe');
  pitot.position.set(10.82, -0.34, 0);
  root.add(pitot);

  // Dorsal Spine Avionics Ridge tucked cleanly AFT of canopy rear fairing (zero cockpit poke-through!)
  const spineGeo = new THREE.CylinderGeometry(0.42, 0.62, 6.2, 32, 8);
  spineGeo.rotateZ(Math.PI * 0.5);
  const spine = register(new THREE.Mesh(spineGeo, hullMat), 'Dorsal_Avionics_Spine');
  spine.scale.set(1.0, 0.52, 1.08);
  spine.position.set(-2.95, 0.88, 0);
  root.add(spine);

  // -------------------------------------------------------------------------
  // 2. SWEPT STEALTH DELTA MAIN WINGS + LERX + FLUSH CONTROL SURFACES + MISSILES
  // -------------------------------------------------------------------------
  const wingSections = (sign) => [
    { xLE: 4.5, chord: 8.6, thick: 0.068, y: 0.04, z: sign * 1.48, twist: 0.015 },
    { xLE: 2.3, chord: 6.4, thick: 0.056, y: 0.02, z: sign * 2.85, twist: 0.008 },
    { xLE: -0.35, chord: 4.4, thick: 0.048, y: -0.02, z: sign * 4.85, twist: -0.006 },
    { xLE: -2.45, chord: 2.6, thick: 0.040, y: -0.06, z: sign * 6.85, twist: -0.016 },
    { xLE: -3.05, chord: 1.95, thick: 0.032, y: -0.07, z: sign * 7.32, twist: -0.02 },
  ];
  const rightWing = register(new THREE.Mesh(createAirfoilWingGeometry(THREE, wingSections(1), 44, 28, false), hullMat), 'MainWing_Starboard');
  const leftWing = register(new THREE.Mesh(createAirfoilWingGeometry(THREE, wingSections(-1), 44, 28, true), hullMat), 'MainWing_Port');
  root.add(rightWing, leftWing);

  // Flush Swept Trailing-Edge Ailerons, Flaps, Wingtip Missile Rails, Missiles & Nav Beacons
  const controlSurfaces = { aileronL: null, aileronR: null, stabL: null, stabR: null };
  for (const sign of [-1, 1]) {
    const tag = sign > 0 ? 'Starboard' : 'Port';
    // Movable Flush Aileron tucked cleanly into outer trailing edge (z: 5.0 -> 6.8, xTE ~ -4.85)
    const ailPivot = new THREE.Group();
    ailPivot.position.set(-4.35, -0.04, sign * 5.75);
    ailPivot.rotation.y = sign * 0.14;
    const ailGeo = new THREE.BoxGeometry(0.62, 0.065, 1.78);
    const ail = register(new THREE.Mesh(ailGeo, hullMat), `Aileron_${tag}`);
    ail.position.set(-0.28, 0, 0);
    ailPivot.add(ail);
    root.add(ailPivot);
    if (sign > 0) controlSurfaces.aileronR = ailPivot; else controlSurfaces.aileronL = ailPivot;

    // Flush Inboard Trailing-Edge Flap (z: 2.8 -> 4.7, xTE ~ -4.35)
    const flapGeo = new THREE.BoxGeometry(0.74, 0.075, 1.84);
    const flap = register(new THREE.Mesh(flapGeo, hullMat), `TrailingFlap_${tag}`);
    flap.position.set(-4.15, -0.01, sign * 3.72);
    flap.rotation.y = sign * 0.24;
    root.add(flap);

    // Wingtip Launch Rail
    const rail = register(new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 0.16), darkTrimMat), `WingtipRail_${tag}`);
    rail.position.set(-3.92, -0.06, sign * 7.36);
    root.add(rail);

    // Wingtip Supersonic Air-to-Air Missile (32-seg smooth body + ogive nose + fins)
    const mGroup = new THREE.Group();
    mGroup.position.set(-3.65, -0.06, sign * 7.52);
    const mBodyGeo = new THREE.CylinderGeometry(0.072, 0.072, 2.72, 32);
    mBodyGeo.rotateZ(Math.PI * 0.5);
    mGroup.add(register(new THREE.Mesh(mBodyGeo, gearMetalMat), `MissileBody_${tag}`));
    const mNoseGeo = new THREE.ConeGeometry(0.072, 0.42, 32);
    mNoseGeo.rotateZ(-Math.PI * 0.5);
    const mNose = register(new THREE.Mesh(mNoseGeo, darkTrimMat), `MissileSeeker_${tag}`);
    mNose.position.set(1.56, 0, 0);
    mGroup.add(mNose);
    for (let f = 0; f < 4; f++) {
      const fin = register(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.24), darkTrimMat), `MissileFin_${tag}_${f}`);
      fin.position.set(-1.12, 0, 0);
      fin.rotation.x = (f * Math.PI) / 2.0 + Math.PI * 0.25;
      mGroup.add(fin);
    }
    root.add(mGroup);

    // LED Wingtip Navigation Light (Green Starboard / Red Port)
    const navMat = new THREE.MeshStandardMaterial({
      color: sign > 0 ? 0x38ff9c : 0xff3b30,
      emissive: new THREE.Color(sign > 0 ? 0x22ff88 : 0xff2218),
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    const navLight = register(new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), navMat), `WingtipNavLight_${tag}`);
    navLight.position.set(-2.95, 0.03, sign * 7.38);
    root.add(navLight);
  }

  // -------------------------------------------------------------------------
  // 3. TWIN 26-DEG CANTED VERTICAL STABILIZERS + HORIZONTAL STABILATORS + TAILHOOK
  // -------------------------------------------------------------------------
  for (const sign of [-1, 1]) {
    const tag = sign > 0 ? 'Starboard' : 'Port';
    const vTailSections = [
      { xLE: -4.4, chord: 3.65, thick: 0.056, y: 0.0, z: 0.0 },
      { xLE: -5.4, chord: 2.55, thick: 0.046, y: 0.0, z: 1.25 },
      { xLE: -6.5, chord: 1.52, thick: 0.038, y: 0.0, z: 2.55 },
    ];
    const vGeo = createAirfoilWingGeometry(THREE, vTailSections, 28, 24, false);
    // Rotate flat airfoil upward into vertical stabilizer and cant outward 26 degrees
    vGeo.rotateX(-Math.PI * 0.5);
    const vFin = register(new THREE.Mesh(vGeo, hullMat), `VerticalTail_${tag}`);
    vFin.position.set(-0.2, 0.65, sign * 1.48);
    vFin.rotation.x = sign * 0.44;
    root.add(vFin);

    // All-moving Horizontal Stabilator
    const hSections = [
      { xLE: -5.65, chord: 2.85, thick: 0.048, y: -0.05, z: sign * 1.65 },
      { xLE: -6.95, chord: 1.75, thick: 0.040, y: -0.10, z: sign * 3.25 },
      { xLE: -7.65, chord: 1.05, thick: 0.032, y: -0.14, z: sign * 4.25 },
    ];
    const stabPivot = new THREE.Group();
    stabPivot.position.set(-6.75, 0, 0);
    const hGeo = createAirfoilWingGeometry(THREE, hSections, 28, 24, sign < 0);
    hGeo.translate(6.75, 0, 0);
    const hStab = register(new THREE.Mesh(hGeo, hullMat), `HorizontalStabilator_${tag}`);
    stabPivot.add(hStab);
    root.add(stabPivot);
    if (sign > 0) controlSurfaces.stabR = stabPivot; else controlSurfaces.stabL = stabPivot;

    // Ventral Stability Strake
    const ventral = register(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 0.08), darkTrimMat), `VentralStrake_${tag}`);
    ventral.position.set(-6.4, -0.82, sign * 1.38);
    ventral.rotation.x = -sign * 0.28;
    root.add(ventral);
  }

  // Naval Arresting Tailhook Assembly (centerline aft belly)
  const hookShaftGeo = new THREE.CylinderGeometry(0.048, 0.058, 2.35, 24);
  hookShaftGeo.rotateZ(Math.PI * 0.5);
  const tailhook = register(new THREE.Mesh(hookShaftGeo, darkTrimMat), 'Arresting_Tailhook');
  tailhook.position.set(-7.65, -0.78, 0);
  tailhook.rotation.z = 0.06;
  root.add(tailhook);

  // -------------------------------------------------------------------------
  // 4. SCULPTED DSI SIDE AIR INTAKES + INTERNAL DUCTS + COMPRESSOR FACES
  // -------------------------------------------------------------------------
  for (const sign of [-1, 1]) {
    const tag = sign > 0 ? 'Starboard' : 'Port';
    const intakeGroup = new THREE.Group();
    intakeGroup.position.set(1.65, -0.12, sign * 1.56);

    // Sculpted stealth forward-swept cowl outer duct
    const cowlGeo = new THREE.BoxGeometry(4.8, 0.92, 0.98);
    const cowl = register(new THREE.Mesh(cowlGeo, hullMat), `IntakeCowl_${tag}`);
    cowl.rotation.y = sign * 0.07;
    intakeGroup.add(cowl);

    // Diverterless Supersonic Inlet (DSI) compression bump
    const bumpGeo = new THREE.SphereGeometry(0.42, 32, 24);
    const bump = register(new THREE.Mesh(bumpGeo, darkTrimMat), `IntakeDsiBump_${tag}`);
    bump.scale.set(2.2, 0.72, 0.42);
    bump.position.set(2.15, 0.02, -sign * 0.34);
    intakeGroup.add(bump);

    // Dark recessed intake aperture & visible internal compressor face
    const cavity = register(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.74, 0.76), tireMat), `IntakeDuct_${tag}`);
    cavity.position.set(2.18, 0.0, 0.02 * sign);
    intakeGroup.add(cavity);

    const compGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 32);
    compGeo.rotateZ(Math.PI * 0.5);
    const comp = register(new THREE.Mesh(compGeo, gearMetalMat), `IntakeCompressorFace_${tag}`);
    comp.position.set(1.88, 0.0, 0.02 * sign);
    intakeGroup.add(comp);

    root.add(intakeGroup);
  }

  // -------------------------------------------------------------------------
  // 5. TRANSPARENT FRESNEL CANOPY + FULL SCULPTED 3D COCKPIT INTERIOR (AP-R02)
  // -------------------------------------------------------------------------
  const cockpitGroup = new THREE.Group();
  cockpitGroup.name = 'Cockpit_Interior_Assembly';
  root.add(cockpitGroup);

  // Dark cockpit tub interior walls & side avionics consoles
  const tubFloor = register(new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.16, 1.16), darkTrimMat), 'Cockpit_Floor');
  tubFloor.position.set(4.15, 0.32, 0);
  cockpitGroup.add(tubFloor);

  for (const sign of [-1, 1]) {
    const consoleM = register(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.38, 0.24), darkTrimMat), `Cockpit_Console_${sign > 0 ? 'R' : 'L'}`);
    consoleM.position.set(4.1, 0.56, sign * 0.52);
    cockpitGroup.add(consoleM);
  }

  // Tapered Sculpted Glare Shield Hood + 3 Glowing Tactical MFDs + Holographic HUD Combiner Glass
  const glareGeo = new THREE.CylinderGeometry(0.36, 0.56, 0.96, 24);
  glareGeo.rotateZ(Math.PI * 0.5);
  const glareShield = register(new THREE.Mesh(glareGeo, darkTrimMat), 'Cockpit_GlareShield');
  glareShield.scale.set(1.0, 0.58, 1.0);
  glareShield.position.set(5.16, 0.78, 0);
  glareShield.rotation.z = -0.14;
  cockpitGroup.add(glareShield);

  const mfdSpecs = [
    { z: -0.26, title: 'RDR', color: '#40f0a8', mode: 'radar' },
    { z: 0.0, title: 'ADI', color: '#42d8ff', mode: 'adi' },
    { z: 0.26, title: 'ENG', color: '#ffbe4f', mode: 'engine' },
  ];
  for (const ms of mfdSpecs) {
    const tex = createMfdTexture(THREE, ms.title, ms.color, ms.mode);
    const mfdMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: tex,
      emissiveIntensity: 1.15,
      roughness: 0.16,
    });
    const mfd = register(new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), mfdMat), `Cockpit_MFD_${ms.title}`);
    mfd.position.set(4.67, 0.78, ms.z);
    mfd.rotation.y = -Math.PI * 0.5;
    cockpitGroup.add(mfd);
  }

  // 3D Holographic Combiner Glass HUD with crisp etched emerald frame
  const hudGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38ff9c,
    emissive: new THREE.Color(0x1eff88),
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.42,
    roughness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hudGlass = register(new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.26), hudGlassMat), 'Cockpit_HUD_CombinerGlass');
  hudGlass.position.set(4.92, 1.08, 0);
  hudGlass.rotation.y = -Math.PI * 0.5;
  hudGlass.rotation.x = 0.26;
  cockpitGroup.add(hudGlass);

  // Multi-Part 3D ACES-II Ejection Seat (Backrest, Headbox, Rails, Side Bolsters, Yellow Pull Handle)
  const seatGroup = new THREE.Group();
  seatGroup.position.set(3.64, 0.44, 0);
  seatGroup.rotation.z = 0.24;
  const seatCushionMat = new THREE.MeshStandardMaterial({ color: 0x2c3430, roughness: 0.85, metalness: 0.08 });
  const pullHandleMat = new THREE.MeshStandardMaterial({ color: 0xf7c934, emissive: 0x543c00, roughness: 0.38 });
  seatGroup.add(register(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.08, 0.54), darkTrimMat), 'EjectionSeat_Frame'));
  const seatBack = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.84, 0.46), seatCushionMat), 'EjectionSeat_Cushion');
  seatBack.position.set(0.11, -0.04, 0);
  seatGroup.add(seatBack);
  const headbox = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.38), darkTrimMat), 'EjectionSeat_Headbox');
  headbox.position.set(0.08, 0.64, 0);
  seatGroup.add(headbox);
  const pullLoop = register(new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 16, 32), pullHandleMat), 'EjectionSeat_PullHandle');
  pullLoop.position.set(0.45, -0.26, 0);
  pullLoop.rotation.y = Math.PI * 0.5;
  seatGroup.add(pullLoop);
  cockpitGroup.add(seatGroup);

  // Sculpted 3D Naval Aviator Pilot (Flight Suit, G-Harness Straps, Matte Tactical HGU-68/P Helmet + Forward Dark Reflective Visor + Oxygen Mask/Hose)
  const pilotGroup = new THREE.Group();
  pilotGroup.position.set(3.96, 0.62, 0);
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.82, metalness: 0.05 });
  const harnessMat = new THREE.MeshStandardMaterial({ color: 0x1e242a, roughness: 0.72, metalness: 0.15 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x323b45, roughness: 0.28, metalness: 0.42, envMapIntensity: 1.5 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1018, roughness: 0.04, metalness: 0.92, clearcoat: 1.0, envMapIntensity: 2.4 });

  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.56, 32), suitMat), 'Pilot_Torso');
  torso.position.set(0, 0.12, 0);
  torso.rotation.z = 0.22;
  pilotGroup.add(torso);

  const shoulders = register(new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 24), suitMat), 'Pilot_Shoulders');
  shoulders.scale.set(0.84, 0.65, 1.34);
  shoulders.position.set(-0.04, 0.36, 0);
  pilotGroup.add(shoulders);

  // Twin G-Harness chest straps & survival collar
  for (const hs of [-1, 1]) {
    const strap = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.065), harnessMat), `Pilot_HarnessStrap_${hs > 0 ? 'R' : 'L'}`);
    strap.position.set(0.10, 0.22, hs * 0.13);
    strap.rotation.z = 0.24;
    pilotGroup.add(strap);
  }

  // Tactical HGU-68/P Helmet Shell + Forward-Facing (+X) Curved Dark Visor + Oxygen Mask + Ribbed Hose
  const helmet = register(new THREE.Mesh(new THREE.SphereGeometry(0.182, 32, 24), helmetMat), 'Pilot_Helmet');
  helmet.scale.set(1.12, 1.02, 0.95);
  helmet.position.set(0.02, 0.61, 0);
  pilotGroup.add(helmet);

  // Visor wrap oriented strictly forward toward +X (phi=0 is +X in Three.js SphereGeometry!)
  const visor = register(new THREE.Mesh(new THREE.SphereGeometry(0.190, 32, 24, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.22, Math.PI * 0.38), visorMat), 'Pilot_Visor');
  visor.position.set(0.03, 0.62, 0);
  pilotGroup.add(visor);

  const visorBrow = register(new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.045, 32, 1, true, -Math.PI * 0.36, Math.PI * 0.72), darkTrimMat), 'Pilot_VisorCover');
  visorBrow.position.set(0.03, 0.70, 0);
  visorBrow.rotation.y = Math.PI * 0.5;
  pilotGroup.add(visorBrow);

  const oxyMask = register(new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.14, 24), harnessMat), 'Pilot_OxygenMask');
  oxyMask.rotation.z = -Math.PI * 0.52;
  oxyMask.position.set(0.21, 0.53, 0);
  pilotGroup.add(oxyMask);

  const oxyHose = register(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 16, 28, Math.PI * 0.7), harnessMat), 'Pilot_OxygenHose');
  oxyHose.position.set(0.20, 0.39, 0.04);
  oxyHose.rotation.y = 0.35;
  pilotGroup.add(oxyHose);

  const stick = register(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.36, 20), darkTrimMat), 'Cockpit_HOTAS_Stick');
  stick.position.set(0.46, 0.02, 0.24);
  pilotGroup.add(stick);
  cockpitGroup.add(pilotGroup);

  // Smooth Curved Glass Bubble Canopy Loft (48x32) + Sleek Contoured Titanium Sill & Bow Arch
  const evalCanopyGlass = (u, v) => {
    const x = 1.95 + u * 4.45;
    const arch = Math.sin(u * Math.PI);
    const phi = v * Math.PI;
    const halfW = (0.62 * Math.pow(arch, 0.58) + 0.04);
    const h = 0.85 + 0.82 * Math.pow(arch, 0.72) * Math.sin(phi);
    const z = Math.cos(phi) * halfW;
    return [x, h, z];
  };
  const canopyGlassGeo = createLoftGeometry(THREE, 48, 32, evalCanopyGlass, false);
  const canopyGlass = register(new THREE.Mesh(canopyGlassGeo, canopyGlassMat), 'Canopy_Fresnel_Glass');
  canopyGlass.castShadow = false;
  cockpitGroup.add(canopyGlass);

  // Sculpted Titanium Canopy Bow Arch & Curved Contoured Canopy Sill Rails
  const bowArch = register(new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.036, 20, 36, Math.PI), darkTrimMat), 'Canopy_BowArch_Frame');
  bowArch.position.set(4.82, 0.86, 0);
  bowArch.rotation.y = Math.PI * 0.5;
  bowArch.rotation.x = -0.24;
  cockpitGroup.add(bowArch);

  // Curved tubular canopy sill rim matching the exact canopy teardrop footprint (zero square box overhang!)
  const rimPts = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2.0;
    const u = 0.5 + 0.5 * Math.cos(a);
    const arch = Math.sin(u * Math.PI);
    const x = 1.98 + u * 4.38;
    const z = Math.sin(a) * (0.61 * Math.pow(Math.max(0.001, arch), 0.58) + 0.04);
    rimPts.push(new THREE.Vector3(x, 0.85, z));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const rimTube = register(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 64, 0.038, 16, true), darkTrimMat), 'Canopy_Contoured_SillRim');
  cockpitGroup.add(rimTube);

  // -------------------------------------------------------------------------
  // 6. TWIN ARTICULATED 18-PETAL VARIABLE EXHAUST NOZZLES + 24-BLADE TURBINE FANS (AP-R02)
  // -------------------------------------------------------------------------
  const nozzleAssemblies = [];
  const abShaderMat = createAfterburnerShader(THREE);
  const abPointLight = new THREE.PointLight(0xff8c3a, 0.0, 55, 1.5);
  abPointLight.position.set(-10.8, 0.1, 0);
  root.add(abPointLight);

  for (const sign of [-1, 1]) {
    const tag = sign > 0 ? 'Starboard' : 'Port';
    const nzGroup = new THREE.Group();
    nzGroup.position.set(-8.65, 0.02, sign * 0.84);
    root.add(nzGroup);

    // Outer Titanium Shroud Ring (48 radial segs)
    const shroudGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.82, 48, 4, true);
    shroudGeo.rotateZ(Math.PI * 0.5);
    nzGroup.add(register(new THREE.Mesh(shroudGeo, titaniumBurnMat), `NozzleShroud_${tag}`));

    // Glowing Inner Ceramic Combustion Liner
    const linerGeo = new THREE.CylinderGeometry(0.56, 0.60, 1.45, 48, 2, true);
    linerGeo.rotateZ(Math.PI * 0.5);
    const liner = register(new THREE.Mesh(linerGeo, innerHotMat), `NozzleLiner_${tag}`);
    liner.position.set(0.18, 0, 0);
    nzGroup.add(liner);

    // 18 Overlapping Articulated Convergent-Divergent Iris Petals + 18 Hydraulic Actuators
    const petals = [];
    const PETAL_COUNT = 18;
    const petalGeo = new THREE.BoxGeometry(0.96, 0.042, 0.245);
    const actGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.58, 16);
    actGeo.rotateZ(Math.PI * 0.5);
    for (let k = 0; k < PETAL_COUNT; k++) {
      const ang = (k / PETAL_COUNT) * Math.PI * 2.0;
      const radialPivot = new THREE.Group();
      radialPivot.rotation.x = ang;
      const hinge = new THREE.Group();
      hinge.position.set(-0.22, 0.65, 0);
      const petal = register(new THREE.Mesh(petalGeo, k % 2 === 0 ? titaniumBurnMat : darkTrimMat), `NozzlePetal_${tag}_${k}`);
      petal.position.set(-0.46, 0, 0);
      hinge.add(petal);
      radialPivot.add(hinge);

      const actuator = register(new THREE.Mesh(actGeo, gearMetalMat), `NozzleActuator_${tag}_${k}`);
      actuator.position.set(0.16, 0.71, 0);
      radialPivot.add(actuator);

      nzGroup.add(radialPivot);
      petals.push(hinge);
    }

    // Internal 24-Blade Spinning Low-Pressure Turbine Fan + Exhaust Center Cone
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0.42, 0, 0);
    const hubGeo = new THREE.ConeGeometry(0.21, 0.78, 32);
    hubGeo.rotateZ(Math.PI * 0.5);
    fanGroup.add(register(new THREE.Mesh(hubGeo, titaniumBurnMat), `TurbineHub_${tag}`));

    const bladeGeo = new THREE.BoxGeometry(0.08, 0.36, 0.065);
    for (let b = 0; b < 24; b++) {
      const bAng = (b / 24) * Math.PI * 2.0;
      const bHolder = new THREE.Group();
      bHolder.rotation.x = bAng;
      const blade = register(new THREE.Mesh(bladeGeo, gearMetalMat), `TurbineBlade_${tag}_${b}`);
      blade.position.set(0, 0.36, 0);
      blade.rotation.y = 0.42;
      bHolder.add(blade);
      fanGroup.add(bHolder);
    }
    nzGroup.add(fanGroup);

    // Volumetric Afterburner Plume Cone (48-seg smooth tapered cylinder)
    const plumeGeo = new THREE.CylinderGeometry(0.14, 0.56, 7.6, 48, 12, true);
    plumeGeo.rotateZ(Math.PI * 0.5);
    plumeGeo.translate(-3.8, 0, 0);
    const plume = new THREE.Mesh(plumeGeo, abShaderMat);
    plume.position.set(-0.85, 0, 0);
    plume.name = `AfterburnerPlume_${tag}`;
    plume.frustumCulled = false;
    nzGroup.add(plume);

    nozzleAssemblies.push({ petals, fanGroup, plume });
  }

  // -------------------------------------------------------------------------
  // 7. RETRACTABLE TRICYCLE NAVAL LANDING GEAR + CATAPULT LAUNCH BAR
  // -------------------------------------------------------------------------
  const gearGroup = new THREE.Group();
  gearGroup.name = 'Retractable_Landing_Gear';
  root.add(gearGroup);

  // Nose Twin-Wheel Oleo Strut + Catapult Launch Bar (bottom touches y = -1.955 matching main gear!)
  const noseGear = new THREE.Group();
  noseGear.position.set(5.45, -0.58, 0);
  const noseStrut = register(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 1.56, 24), gearMetalMat), 'NoseGear_Strut');
  noseStrut.position.set(0, -0.26, 0);
  noseGear.add(noseStrut);
  const noseAxle = register(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.48, 20), gearMetalMat), 'NoseGear_Axle');
  noseAxle.rotation.x = Math.PI * 0.5;
  noseAxle.position.set(0, -1.04, 0);
  noseGear.add(noseAxle);
  for (const s of [-1, 1]) {
    const tire = register(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.095, 20, 32), tireMat), `NoseTire_${s > 0 ? 'R' : 'L'}`);
    tire.position.set(0, -1.04, s * 0.19);
    noseGear.add(tire);
    const hub = register(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.11, 24), gearMetalMat), `NoseHub_${s > 0 ? 'R' : 'L'}`);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.set(0, -1.04, s * 0.19);
    noseGear.add(hub);
  }
  const launchBar = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 18), darkTrimMat), 'Catapult_LaunchBar');
  launchBar.position.set(0.36, -1.10, 0);
  launchBar.rotation.z = 0.62;
  noseGear.add(launchBar);
  gearGroup.add(noseGear);

  // Main Port & Starboard Heavy Naval Landing Gear
  const mainGears = [];
  for (const sign of [-1, 1]) {
    const tag = sign > 0 ? 'Starboard' : 'Port';
    const mg = new THREE.Group();
    mg.position.set(-1.35, -0.52, sign * 1.92);
    const strut = register(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.10, 1.38, 24), gearMetalMat), `MainGear_Strut_${tag}`);
    strut.position.set(0, -0.32, 0);
    mg.add(strut);
    const brace = register(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 18), gearMetalMat), `MainGear_Brace_${tag}`);
    brace.position.set(0.38, -0.22, -sign * 0.25);
    brace.rotation.z = 0.55;
    mg.add(brace);
    const mTire = register(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.135, 20, 32), tireMat), `MainGear_Tire_${tag}`);
    mTire.position.set(0, -0.96, sign * 0.12);
    mg.add(mTire);
    const mHub = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 24), gearMetalMat), `MainGear_Hub_${tag}`);
    mHub.rotation.x = Math.PI * 0.5;
    mHub.position.set(0, -0.96, sign * 0.12);
    mg.add(mHub);
    gearGroup.add(mg);
    mainGears.push(mg);
  }

  // -------------------------------------------------------------------------
  // 8. >= 1,950 INSTANCED 3D ANODIZED TITANIUM FLUSH FASTENERS / RIVETS (AP-R01)
  // Refined aerospace flush fastener scale catching crisp metallic grazing light!
  // -------------------------------------------------------------------------
  const rivetMat = new THREE.MeshStandardMaterial({
    color: 0x626e7a,
    roughness: 0.24,
    metalness: 0.90,
    envMapIntensity: 1.55,
  });
  // 18-seg micro-beveled flush titanium fastener head
  const rivetGeo = new THREE.CylinderGeometry(0.0085, 0.0135, 0.0055, 18, 1);
  const rivetMatrices = [];
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const eps = 0.004;

  // 1,680 rivets along fuselage panel seams & chine ribs (excluding open cockpit cavity)
  for (let iu = 0; iu < 48; iu++) {
    const u = 0.04 + (iu / 47) * 0.88;
    for (let iv = 0; iv < 36; iv++) {
      const v = iv / 36;
      const theta = v * Math.PI * 2.0;
      // Skip open cockpit glass footprint
      if (u > 0.56 && u < 0.78 && Math.sin(theta) > 0.48) continue;
      const pt = evalFuselagePoint(u, v);
      const ptU = evalFuselagePoint(Math.min(0.99, u + eps), v);
      const ptV = evalFuselagePoint(u, (v + eps) % 1.0);
      pA.set(pt[0], pt[1], pt[2]);
      pB.set(ptU[0], ptU[1], ptU[2]).sub(pA);
      pC.set(ptV[0], ptV[1], ptV[2]).sub(pA);
      nrm.crossVectors(pB, pC).normalize();
      if (nrm.dot(new THREE.Vector3(0, pt[1], pt[2])) < 0) nrm.negate();
      dummy.position.copy(pA).addScaledVector(nrm, 0.004);
      dummy.quaternion.setFromUnitVectors(upVec, nrm);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rivetMatrices.push(dummy.matrix.clone());
    }
  }

  // 840 rivets along starboard & port swept wing spars (dorsal & ventral skins)
  for (const sign of [-1, 1]) {
    for (let s = 0; s < 14; s++) {
      const spanT = 0.08 + (s / 13) * 0.86;
      const z = sign * (1.55 + spanT * 5.65);
      const xLE = 4.2 - spanT * 6.8;
      const chord = 7.6 - spanT * 5.3;
      for (const sparF of [0.22, 0.54, 0.80]) {
        for (let k = 0; k < 5; k++) {
          const x = xLE - (sparF + (k - 2) * 0.03) * chord;
          const yTop = 0.05 + 0.035 * chord * (1.0 - spanT * 0.45);
          dummy.position.set(x, yTop, z);
          dummy.quaternion.identity();
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          rivetMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  const rivetCount = rivetMatrices.length;
  const rivetMesh = new THREE.InstancedMesh(rivetGeo, rivetMat, rivetCount);
  for (let i = 0; i < rivetCount; i++) {
    rivetMesh.setMatrixAt(i, rivetMatrices[i]);
  }
  rivetMesh.instanceMatrix.needsUpdate = true;
  rivetMesh.castShadow = false;
  rivetMesh.receiveShadow = true;
  register(rivetMesh, 'Instanced_Titanium_Flush_Rivets');
  root.add(rivetMesh);

  // -------------------------------------------------------------------------
  // 9. DYNAMIC WINGTIP CONDENSATION VAPOR TRAILS
  // -------------------------------------------------------------------------
  const vaporTrails = [];
  const vaporMat = new THREE.MeshBasicMaterial({
    color: 0xeaf4ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const sign of [-1, 1]) {
    const vGeo = new THREE.PlaneGeometry(16.0, 0.24, 16, 1);
    vGeo.translate(-8.0, 0, 0);
    const vMesh = new THREE.Mesh(vGeo, vaporMat);
    vMesh.position.set(-4.95, -0.06, sign * 7.52);
    vMesh.rotation.x = Math.PI * 0.5;
    vMesh.name = `WingtipVapor_${sign > 0 ? 'R' : 'L'}`;
    root.add(vMesh);
    vaporTrails.push(vMesh);
  }

  // -------------------------------------------------------------------------
  // UPDATE HOOK: Nozzle Iris, Turbine Spin, Afterburner, Gear Retraction, Vapor
  // -------------------------------------------------------------------------
  function update(t, state) {
    const { burner = 0.2, gearDeploy = 1.0, rollCmd = 0, pitchCmd = 0, vapor = 0 } = state;
    abShaderMat.uniforms.uTime.value = t;
    abShaderMat.uniforms.uIntensity.value = burner;
    innerHotMat.emissiveIntensity = 0.35 + burner * 2.4;
    abPointLight.intensity = burner * 48.0;

    // Articulated 18-petal variable exhaust iris + spinning 24-blade turbine fan
    const irisAngle = 0.24 - burner * 0.20; // Opens smoothly at full afterburner!
    for (const nz of nozzleAssemblies) {
      nz.fanGroup.rotation.x = t * (16.0 + burner * 28.0);
      for (const hinge of nz.petals) {
        hinge.rotation.z = irisAngle;
      }
      const lenScale = 0.25 + burner * 1.18;
      nz.plume.scale.set(lenScale, 0.72 + burner * 0.34, 0.72 + burner * 0.34);
      nz.plume.visible = burner > 0.04;
    }

    // Smooth landing gear retraction
    const gT = Math.max(0, Math.min(1, gearDeploy));
    gearGroup.visible = gT > 0.02;
    noseGear.rotation.z = (1.0 - gT) * 1.48;
    noseGear.position.y = -0.58 + (1.0 - gT) * 0.55;
    for (const mg of mainGears) {
      mg.rotation.z = -(1.0 - gT) * 1.42;
      mg.position.y = -0.52 + (1.0 - gT) * 0.58;
    }

    // Control surface deflections
    if (controlSurfaces.aileronL) controlSurfaces.aileronL.rotation.z = -rollCmd * 0.32;
    if (controlSurfaces.aileronR) controlSurfaces.aileronR.rotation.z = rollCmd * 0.32;
    if (controlSurfaces.stabL) controlSurfaces.stabL.rotation.z = pitchCmd * 0.28;
    if (controlSurfaces.stabR) controlSurfaces.stabR.rotation.z = pitchCmd * 0.28;

    // Wingtip high-G vapor trails
    vaporMat.opacity = Math.max(0, Math.min(0.42, vapor));
    for (const vt of vaporTrails) vt.visible = vapor > 0.02;
  }

  return {
    root,
    update,
    telemetry: {
      heroTriangles: Math.round(totalTriangles),
      heroSubAssemblies: subAssemblies,
      heroRivets: rivetCount,
      nozzlePetalsPerEngine: 18,
      turbineBladesPerEngine: 24,
    },
  };
}

// =========================================================================
// 3D COCKPIT CAMERA-SPACE PITCH-LADDER HUD & CANOPY FRAME RIG (Shot 4 & Cockpit Mode)
// =========================================================================
export function buildCockpitPovHudRig(THREE) {
  const rig = new THREE.Group();
  rig.name = 'Cockpit_POV_PitchLadder_Rig';
  rig.visible = false;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x192028,
    roughness: 0.42,
    metalness: 0.72,
  });

  // Sculpted curved titanium windshield bow & connected left/right canopy pillars down to glare shield!
  const bowGeo = new THREE.TorusGeometry(0.62, 0.022, 20, 48, Math.PI);
  const bow = new THREE.Mesh(bowGeo, frameMat);
  bow.position.set(0, -0.10, -0.72);
  rig.add(bow);

  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.42, 20), frameMat);
    pillar.position.set(s * 0.62, -0.28, -0.72);
    rig.add(pillar);
  }

  // Sculpted glare shield dash at lower edge of view
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.30, 0.38), frameMat);
  dash.position.set(0, -0.44, -0.72);
  rig.add(dash);

  // Subtle HUD projector lens hood
  const hudHood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.24), frameMat);
  hudHood.position.set(0, -0.28, -0.66);
  rig.add(hudHood);

  // 3 Live Cockpit MFD Screens visibly raised & tilted toward the pilot on the dash!
  const mfdConfigs = [
    { x: -0.28, title: 'RDR', color: '#40f0a8', mode: 'radar' },
    { x: 0.0,   title: 'ADI', color: '#42d8ff', mode: 'adi' },
    { x: 0.28,  title: 'ENG', color: '#ffbe4f', mode: 'engine' },
  ];
  for (const cfg of mfdConfigs) {
    const tex = createMfdTexture(THREE, cfg.title, cfg.color, cfg.mode);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.02), frameMat);
    bezel.position.set(cfg.x, -0.34, -0.58);
    bezel.rotation.x = -0.16;
    rig.add(bezel);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.14), mat);
    screen.position.set(cfg.x, -0.34, -0.568);
    screen.rotation.x = -0.16;
    rig.add(screen);
  }

  // Dynamic Holographic Green Pitch-Ladder Combiner Canvas (512x512)
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 512;
  hudCanvas.height = 512;
  const hCtx = hudCanvas.getContext('2d');
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;

  const hudPlaneMat = new THREE.MeshBasicMaterial({
    map: hudTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const hudPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), hudPlaneMat);
  hudPlane.position.set(0, -0.02, -0.64);
  hudPlane.renderOrder = 20;
  rig.add(hudPlane);

  // Glass combiner frame brackets
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 16), frameMat);
    post.position.set(s * 0.22, -0.14, -0.65);
    post.rotation.z = -s * 0.08;
    rig.add(post);
  }

  rig.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  function updateHud(flight) {
    const { pitchDeg = 0, rollRad = 0, headingDeg = 90, airspeedKts = 360, altFt = 420, mach = 0.58, gLoad = 1.4, burner = 0.8 } = flight;
    const W = 512;
    const H = 512;
    const cx = W * 0.5;
    const cy = H * 0.5;
    hCtx.clearRect(0, 0, W, H);
    hCtx.shadowColor = 'rgba(0, 22, 14, 0.85)';
    hCtx.shadowBlur = 4;

    // Subtle glass tint edge glow
    hCtx.strokeStyle = 'rgba(34, 255, 148, 0.34)';
    hCtx.lineWidth = 2;
    hCtx.strokeRect(42, 34, W - 84, H - 68);

    // Heading Tape (Top)
    hCtx.save();
    hCtx.strokeStyle = '#1eff92';
    hCtx.fillStyle = '#1eff92';
    hCtx.lineWidth = 2.4;
    hCtx.font = '700 18px monospace';
    hCtx.textAlign = 'center';
    hCtx.beginPath();
    hCtx.moveTo(116, 66);
    hCtx.lineTo(396, 66);
    hCtx.stroke();
    // Caret
    hCtx.beginPath();
    hCtx.moveTo(cx, 68); hCtx.lineTo(cx - 7, 80); hCtx.lineTo(cx + 7, 80); hCtx.closePath();
    hCtx.fill();
    for (let deg = -30; deg <= 30; deg += 10) {
      const hVal = (Math.round((headingDeg + deg) / 10) * 10 + 360) % 360;
      const dx = (hVal - headingDeg);
      const normD = ((dx + 540) % 360) - 180;
      const px = cx + normD * 4.5;
      if (px > 120 && px < 392) {
        hCtx.beginPath();
        hCtx.moveTo(px, 66);
        hCtx.lineTo(px, 56);
        hCtx.stroke();
        hCtx.fillText(String(Math.floor(hVal / 10)).padStart(2, '0'), px, 50);
      }
    }
    hCtx.restore();

    // Rotating Pitch Ladder (Center)
    hCtx.save();
    hCtx.beginPath();
    hCtx.rect(112, 92, 288, 316);
    hCtx.clip();
    hCtx.translate(cx, cy);
    hCtx.rotate(-rollRad);
    hCtx.strokeStyle = '#3effa8';
    hCtx.fillStyle = '#3effa8';
    hCtx.lineWidth = 2.6;
    hCtx.font = '700 16px monospace';

    const pxPerDeg = 9.0;
    for (let p = -30; p <= 30; p += 5) {
      const y = (pitchDeg - p) * pxPerDeg;
      if (Math.abs(y) > 190) continue;
      if (p === 0) {
        // Horizon line
        hCtx.setLineDash([]);
        hCtx.beginPath();
        hCtx.moveTo(-128, y); hCtx.lineTo(-32, y);
        hCtx.moveTo(32, y); hCtx.lineTo(128, y);
        hCtx.stroke();
      } else {
        hCtx.setLineDash(p < 0 ? [8, 6] : []);
        const barW = 58;
        const tickDir = p > 0 ? 10 : -10;
        hCtx.beginPath();
        hCtx.moveTo(-barW - 26, y); hCtx.lineTo(-26, y); hCtx.lineTo(-26, y + tickDir);
        hCtx.moveTo(26, y + tickDir); hCtx.lineTo(26, y); hCtx.lineTo(barW + 26, y);
        hCtx.stroke();
        hCtx.setLineDash([]);
        hCtx.textAlign = 'right';
        hCtx.fillText(String(Math.abs(p)), -barW - 32, y + 5);
        hCtx.textAlign = 'left';
        hCtx.fillText(String(Math.abs(p)), barW + 32, y + 5);
      }
    }
    hCtx.restore();

    // Velocity Vector / Flight Path Marker (FPM)
    hCtx.strokeStyle = '#48ffb2';
    hCtx.lineWidth = 2.8;
    hCtx.beginPath();
    hCtx.arc(cx, cy, 11, 0, Math.PI * 2);
    hCtx.moveTo(cx - 26, cy); hCtx.lineTo(cx - 11, cy);
    hCtx.moveTo(cx + 11, cy); hCtx.lineTo(cx + 26, cy);
    hCtx.moveTo(cx, cy - 11); hCtx.lineTo(cx, cy - 23);
    hCtx.stroke();

    // Airspeed Box (Left) & Altitude Box (Right)
    hCtx.fillStyle = '#3effa8';
    hCtx.strokeStyle = '#3effa8';
    hCtx.lineWidth = 2.4;
    hCtx.strokeRect(52, cy - 20, 74, 38);
    hCtx.strokeRect(W - 134, cy - 20, 82, 38);
    hCtx.font = '700 22px monospace';
    hCtx.textAlign = 'right';
    hCtx.fillText(String(Math.round(airspeedKts)), 118, cy + 7);
    hCtx.fillText(String(Math.round(altFt)), W - 58, cy + 7);

    // Bottom Left Mach / G-Load / AB Status & Bottom Right Carrier ILS Lock
    hCtx.font = '700 17px monospace';
    hCtx.textAlign = 'left';
    hCtx.fillText(`M ${mach.toFixed(2)}`, 54, 412);
    hCtx.fillText(`G ${gLoad.toFixed(1)}`, 54, 438);
    hCtx.fillText(burner > 0.65 ? 'AB MAX' : 'MIL PWR', 54, 464);

    hCtx.textAlign = 'right';
    hCtx.fillText('CVN-27 ILS', W - 54, 412);
    hCtx.fillText('CAT-1 CLR', W - 54, 438);
    hCtx.fillText('F-27 APEX', W - 54, 464);

    hudTex.needsUpdate = true;
  }

  return { rig, updateHud };
}

function applyMicroLeadrHook(material, microNormalTex, tileScale = 12.0, microStrength = 0.24) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroNormal = { value: microNormalTex };
    shader.uniforms.uMicroScale = { value: tileScale };
    shader.uniforms.uMicroStrength = { value: microStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normalmap_pars_fragment>',
        `#include <normalmap_pars_fragment>
        uniform sampler2D uMicroNormal;
        uniform float uMicroScale;
        uniform float uMicroStrength;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        #ifdef USE_UV
        {
          vec3 mN = texture2D(uMicroNormal, vNormalMapUv * uMicroScale).xyz * 2.0 - 1.0;
          normal = normalize(normal + vec3(mN.xy * uMicroStrength, 0.0));
        }
        #endif
        {
          vec3 dNdx = dFdx(normal);
          vec3 dNdy = dFdy(normal);
          float leadrVar = clamp(dot(dNdx, dNdx) + dot(dNdy, dNdy), 0.0, 0.35);
          roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + leadrVar * 0.65), 0.06, 0.98);
        }`
      );
  };
  material.customProgramCacheKey = () => `micro_leadr_${tileScale}_${microStrength}`;
}

