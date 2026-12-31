// High-Poly Sculpted 3D GT Midnight Coupe (>= 85K tris, >= 42 sub-assemblies, >= 1,800 instanced fasteners)
import * as THREE from 'three';


export const PAINT_PRESETS = {
  obsidian: {
    name: 'Obsidian Sapphire',
    color: 0x0e2c59,
    emissive: 0x040b18,
    metalness: 0.88,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    caliper: 0xd91c38,
    underglow: 0x00e5ff,
    rimColor: 0x262c38,
  },
  crimson: {
    name: 'Blood Crimson',
    color: 0x8f0d22,
    emissive: 0x1a0206,
    metalness: 0.84,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    caliper: 0xf5b82e,
    underglow: 0xff2470,
    rimColor: 0x1b1e26,
  },
  emerald: {
    name: 'Emerald Carbon',
    color: 0x0a4b38,
    emissive: 0x02120c,
    metalness: 0.86,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    caliper: 0xe69524,
    underglow: 0x18f2b2,
    rimColor: 0x20252d,
  },
  gold: {
    name: 'Liquid Gold',
    color: 0xb67e1c,
    emissive: 0x1b1002,
    metalness: 0.94,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    caliper: 0xd91c38,
    underglow: 0xffa62b,
    rimColor: 0x191c22,
  },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gaussian(x, mu, sigma) {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function tagObject(obj, objectId, subAssemblyName) {
  obj.userData.objectId = objectId;
  if (subAssemblyName) obj.name = subAssemblyName;
  obj.traverse((child) => {
    child.userData.objectId = objectId;
  });
  return obj;
}

// Parametric Multi-Station Sculpted GT Supercar Body Shell (120 x 96 = 23,040 smooth triangles)
function createLoftedGTBodyGeometry() {
  const zSegs = 120;
  const rSegs = 96;
  const zMin = -2.30; // front nose
  const zMax = 2.26;  // rear Kammback transom

  const positions = new Float32Array((zSegs + 1) * (rSegs + 1) * 3);
  const uvs = new Float32Array((zSegs + 1) * (rSegs + 1) * 2);
  const indices = [];

  for (let iz = 0; iz <= zSegs; iz++) {
    const u = iz / zSegs; // 0 = nose, 1 = tail
    const z = zMin + u * (zMax - zMin);

    // Wide sculpted front nose & muscular Kammback rear transom (zero V-notch folding!)
    const isFrontCap = iz === 0;
    const isRearCap = iz === zSegs;
    const noseTaper = isFrontCap ? 0.0 : Math.pow(smoothstep(0.0, 0.06, u), 0.34);
    const tailTaper = isRearCap ? 0.0 : (1.0 - 0.08 * smoothstep(0.84, 0.99, u));
    const frontFlare = 0.105 * gaussian(z, -1.36, 0.42);
    const rearFlare = 0.145 * gaussian(z, 1.30, 0.50);
    const waistPinch = -0.050 * gaussian(z, 0.05, 0.52);
    const halfWidth = (0.86 + frontFlare + rearFlare + waistPinch) * noseTaper * tailTaper;

    // Lower sill height & wheel arch clearances
    const frontArch = 0.25 * Math.pow(Math.max(0, 1.0 - Math.pow((z + 1.40) / 0.43, 2.0)), 0.72);
    const rearArch = 0.26 * Math.pow(Math.max(0, 1.0 - Math.pow((z - 1.36) / 0.44, 2.0)), 0.72);
    const yBase = 0.16 + 0.04 * smoothstep(0.86, 1.0, u) + 0.04 * (1.0 - smoothstep(0.0, 0.08, u));

    // Upper beltline height (fender crowns & rear haunch rise)
    const hoodSlope = 0.48 + 0.28 * smoothstep(0.0, 0.26, u);
    const rearDeckLift = 0.15 * smoothstep(0.62, 0.96, u);
    const fenderCrownFront = 0.055 * gaussian(z, -1.35, 0.38);
    const fenderCrownRear = 0.075 * gaussian(z, 1.32, 0.44);
    const yBelt = (hoodSlope + rearDeckLift + fenderCrownFront + fenderCrownRear) * (0.58 + 0.42 * smoothstep(0.0, 0.08, u));

    // Open cockpit deck recess in cabin greenhouse zone so 3D interior is clearly visible through smoked glass!
    const cabinOpen = smoothstep(0.28, 0.38, u) * (1.0 - smoothstep(0.68, 0.78, u));
    const rearButtress = smoothstep(0.66, 0.76, u) * (1.0 - smoothstep(0.88, 0.98, u));
    const yTopCenter = yBelt + 0.10 * rearButtress - 0.14 * cabinOpen;

    for (let ir = 0; ir <= rSegs; ir++) {
      const v = ir / rSegs;
      const theta = v * Math.PI * 2.0;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      let x = 0;
      let y = 0;

      if (isFrontCap) {
        x = 0;
        y = 0.34;
      } else if (isRearCap) {
        x = 0;
        y = 0.56;
      } else if (st >= 0) {
        const sideFactor = Math.abs(ct);
        const topFactor = st;
        const sx = Math.sign(ct) * Math.pow(sideFactor, 0.72);
        const aboveBelt = smoothstep(0.32, 0.88, topFactor);
        const cabinPinch = 1.0 - aboveBelt * 0.16;
        x = sx * halfWidth * cabinPinch;

        const fenderSculpt = 0.042 * Math.sin(sideFactor * Math.PI) * (gaussian(z, -1.35, 0.45) + gaussian(z, 1.32, 0.50));
        const hoodCrease = 0.022 * gaussian(sideFactor, 0.0, 0.28) * gaussian(z, -1.15, 0.55);
        const cockpitDip = -0.34 * cabinOpen * smoothstep(0.45, 0.92, topFactor);
        const roofBlend = smoothstep(0.22, 0.90, topFactor);
        const yTarget = yBelt + (yTopCenter - yBelt) * Math.pow(roofBlend, 0.78) + fenderSculpt + hoodCrease + cockpitDip;
        const yMid = yBase + (yBelt - yBase) * 0.52;
        y = yMid + (yTarget - yMid) * Math.pow(topFactor, 0.56);
      } else {
        const absSt = -st;
        const sideFactor = Math.abs(ct);
        const tuck = 1.0 - 0.12 * Math.pow(absSt, 1.3);
        x = Math.sign(ct) * Math.pow(sideFactor, 0.76) * halfWidth * tuck;

        const archPush = (frontArch + rearArch) * smoothstep(0.55, 0.94, sideFactor) * (1.0 - smoothstep(0.55, 0.95, absSt));
        const yMid = yBase + (yBelt - yBase) * 0.52;
        const localBase = yBase + archPush;
        y = yMid - (yMid - localBase) * Math.pow(absSt, 0.62);
      }

      if (!isFrontCap && !isRearCap) {
        const sideMask = smoothstep(0.70, 0.98, Math.abs(ct)) * (1.0 - Math.abs(st));
        const flankChannel = -0.052 * sideMask * gaussian(z, 0.18, 0.56);
        x += Math.sign(ct) * flankChannel;
      }

      const idx = iz * (rSegs + 1) + ir;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = v * 2.0;
      uvs[idx * 2 + 1] = u * 2.0;
    }
  }

  for (let iz = 0; iz < zSegs; iz++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = iz * (rSegs + 1) + ir;
      const b = a + 1;
      const c = a + (rSegs + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// Sculpted Curved Glass Canopy Shell (fits cleanly over upper cabin with Fresnel reflections)
function createGlassCanopyGeometry() {
  const zSegs = 48;
  const rSegs = 48;
  const zMin = -1.04;
  const zMax = 1.54;
  const positions = new Float32Array((zSegs + 1) * (rSegs + 1) * 3);
  const uvs = new Float32Array((zSegs + 1) * (rSegs + 1) * 2);
  const indices = [];

  for (let iz = 0; iz <= zSegs; iz++) {
    const u = iz / zSegs;
    const z = zMin + u * (zMax - zMin);
    const dome = Math.sin(u * Math.PI);
    const archY = 0.77 + 0.455 * Math.pow(dome, 0.62) * (1.0 - 0.10 * smoothstep(0.55, 1.0, u));
    const baseY = 0.76 + 0.08 * u;
    const widthProfile = 0.72 * Math.pow(dome, 0.36) * (1.0 - 0.14 * smoothstep(0.65, 1.0, u));

    for (let ir = 0; ir <= rSegs; ir++) {
      const v = ir / rSegs;
      const a = v * Math.PI; // 0 = right base, PI/2 = roof center, PI = left base
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * widthProfile;
      const y = baseY + (archY - baseY) * Math.pow(sa, 0.65);

      const idx = iz * (rSegs + 1) + ir;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = v;
      uvs[idx * 2 + 1] = u;
    }
  }
  for (let iz = 0; iz < zSegs; iz++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = iz * (rSegs + 1) + ir;
      const b = a + 1;
      const c = a + (rSegs + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Sculpted Michelin-style curved tire profile via LatheGeometry (48 radial segs)
function createTireGeometry(radius = 0.365, width = 0.305) {
  const pts = [];
  const halfW = width * 0.5;
  const innerR = radius * 0.63;
  pts.push(new THREE.Vector2(innerR, -halfW * 0.88));
  pts.push(new THREE.Vector2(innerR + 0.03, -halfW * 0.96));
  pts.push(new THREE.Vector2(radius * 0.82, -halfW));
  pts.push(new THREE.Vector2(radius * 0.96, -halfW * 0.94));
  pts.push(new THREE.Vector2(radius, -halfW * 0.72));
  pts.push(new THREE.Vector2(radius + 0.004, 0.0));
  pts.push(new THREE.Vector2(radius, halfW * 0.72));
  pts.push(new THREE.Vector2(radius * 0.96, halfW * 0.94));
  pts.push(new THREE.Vector2(radius * 0.82, halfW));
  pts.push(new THREE.Vector2(innerR + 0.03, halfW * 0.96));
  pts.push(new THREE.Vector2(innerR, halfW * 0.88));
  const geom = new THREE.LatheGeometry(pts, 48);
  geom.rotateZ(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

// Glowing digital cockpit dashboard cluster CanvasTexture
function createCockpitClusterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(140, 108, 66, Math.PI * 0.78, Math.PI * 2.15); ctx.stroke();
  ctx.strokeStyle = '#ff2a78';
  ctx.beginPath(); ctx.arc(140, 108, 66, Math.PI * 1.82, Math.PI * 2.15); ctx.stroke();
  ctx.strokeStyle = '#00e5ff';
  ctx.beginPath(); ctx.arc(372, 108, 66, Math.PI * 0.78, Math.PI * 2.15); ctx.stroke();
  ctx.fillStyle = '#e6faff';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('242', 256, 98);
  ctx.fillStyle = '#00e5ff';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('KM/H · BOOST 1.8 BAR', 256, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Build Quad Articulated Multi-Petal Titanium Exhaust Assembly (>= 16 petals + internal turbine blades)
function createArticulatedExhaustTip(titaniumMat, heatBlueMat, innerGlowMat, bladeMat) {
  const grp = new THREE.Group();
  grp.name = 'ArticulatedExhaustAssembly';

  // Outer titanium sleeve
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.24, 36, 1, true), titaniumMat);
  outer.rotation.x = Math.PI / 2;
  grp.add(outer);

  // Heat-blued chamfered lip ring
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.009, 32, 36), heatBlueMat);
  lip.position.z = 0.118;
  grp.add(lip);

  // 18 Overlapping Articulated Iris Baffle Petals around the nozzle perimeter
  const petalGeom = new THREE.BoxGeometry(0.022, 0.005, 0.095);
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeom, i % 2 === 0 ? titaniumMat : heatBlueMat);
    const r = 0.064;
    petal.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0.078);
    petal.rotation.z = ang + Math.PI * 0.5;
    petal.rotation.x = 0.08;
    grp.add(petal);
  }

  // Internal spiral turbine / acoustic baffle vanes (12 smooth curved blades)
  const vaneGeom = new THREE.BoxGeometry(0.052, 0.004, 0.045);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const vane = new THREE.Mesh(vaneGeom, bladeMat);
    vane.position.set(Math.cos(ang) * 0.028, Math.sin(ang) * 0.028, -0.02);
    vane.rotation.z = ang;
    vane.rotation.y = 0.42;
    grp.add(vane);
  }

  // Glowing inner afterburner/catalytic core disc
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 32), innerGlowMat);
  core.rotation.x = Math.PI / 2;
  core.position.z = -0.06;
  grp.add(core);

  return tagObject(grp, 1, 'ArticulatedExhaustTip');
}

export function buildGTMidnightCoupe(pbr) {
  const root = new THREE.Group();
  root.name = 'GT_Midnight_Coupe_Root';

  // Sprung chassis group (rolls/pitches independently from wheels!)
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'SprungChassisGroup';
  root.add(bodyGroup);

  const preset = PAINT_PRESETS.obsidian;

  // === MATERIALS ===
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: preset.color,
    emissive: preset.emissive,
    map: pbr.heroCar.map,
    normalMap: pbr.heroCar.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.heroCar.roughnessMap,
    metalnessMap: pbr.heroCar.metalnessMap,
    metalness: preset.metalness,
    roughness: preset.roughness,
    clearcoat: preset.clearcoat,
    clearcoatRoughness: preset.clearcoatRoughness,
    envMapIntensity: 1.65,
  });
  applyLEADRDetailShader(paintMat, pbr.microFlakeNormal, 16.0, 0.032);

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x181d26,
    map: pbr.carbon.map,
    normalMap: pbr.carbon.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    metalness: 0.35,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });
  applyLEADRDetailShader(carbonMat, pbr.microFlakeNormal, 12.0, 0.036);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0e1118,
    metalness: 0.45,
    roughness: 0.42,
    envMapIntensity: 1.1,
  });

  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: preset.rimColor,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.6,
    envMapIntensity: 2.0,
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e99aa,
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.45,
    envMapIntensity: 2.2,
  });

  const heatBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b74d8,
    emissive: 0x0b1636,
    metalness: 0.98,
    roughness: 0.14,
    iridescence: 0.9,
    iridescenceIOR: 1.4,
    envMapIntensity: 2.4,
  });

  const exhaustGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff8a3d,
    emissive: 0xff6218,
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0.2,
  });

  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: preset.caliper,
    emissive: 0x26040a,
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 0.9,
    envMapIntensity: 1.6,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x6f7785,
    emissive: 0xff4510,
    emissiveIntensity: 0.38,
    metalness: 0.88,
    roughness: 0.30,
    envMapIntensity: 1.5,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.62,
    metalness: 0.08,
    normalMap: pbr.carbon.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1b33,
    metalness: 0.16,
    roughness: 0.04,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    envMapIntensity: 1.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const headlightLEDMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff6ff,
    emissiveIntensity: 7.5,
    roughness: 0.1,
  });

  const drlCyanMat = new THREE.MeshStandardMaterial({
    color: 0xb8f6ff,
    emissive: 0x38e8ff,
    emissiveIntensity: 5.5,
    roughness: 0.1,
  });

  const tailLEDMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1133,
    emissiveIntensity: 6.5,
    roughness: 0.12,
  });

  const alcantaraMat = new THREE.MeshStandardMaterial({
    color: 0x171a22,
    roughness: 0.84,
    metalness: 0.06,
  });

  const harnessMat = new THREE.MeshStandardMaterial({
    color: 0xd91834,
    roughness: 0.55,
    metalness: 0.1,
  });

  // === 1. SCULPTED LOFTED MAIN BODY SHELL ===
  const bodyShell = new THREE.Mesh(createLoftedGTBodyGeometry(), paintMat);
  bodyShell.castShadow = true;
  bodyShell.receiveShadow = true;
  bodyGroup.add(tagObject(bodyShell, 1, 'MainSculptedBodyShell'));

  // === 2. TRANSPARENT SMOKED GLASS CANOPY + CARBON ROOF CROWN ===
  const canopy = new THREE.Mesh(createGlassCanopyGeometry(), glassMat);
  bodyGroup.add(tagObject(canopy, 3, 'FresnelSmokedGlassCanopy'));

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.032, 0.88), carbonMat);
  roofCap.position.set(0, 1.218, 0.22);
  bodyGroup.add(tagObject(roofCap, 1, 'CarbonRoofCrownPanel'));

  // === 3. FULL 3D SCULPTED COCKPIT INTERIOR ===
  const cockpit = new THREE.Group();
  cockpit.name = 'CockpitInteriorAssembly';
  // Tub floor & firewall
  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 1.92), carbonMat);
  tubFloor.position.set(0, 0.25, 0.08);
  cockpit.add(tagObject(tubFloor, 1, 'CockpitCarbonTubFloor'));

  // Sculpted dashboard cowl + glowing digital gauge cluster
  const dash = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.30, 32), alcantaraMat);
  dash.rotation.z = Math.PI / 2;
  dash.scale.set(0.65, 1.0, 1.25);
  dash.position.set(0, 0.72, -0.58);
  cockpit.add(tagObject(dash, 1, 'SculptedDashboardCowl'));

  const clusterMat = new THREE.MeshStandardMaterial({
    map: createCockpitClusterTexture(),
    emissiveMap: createCockpitClusterTexture(),
    emissive: 0xffffff,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.15), clusterMat);
  cluster.position.set(0.32, 0.79, -0.44); // RHD Tokyo spec!
  cluster.rotation.x = -0.22;
  cockpit.add(tagObject(cluster, 3, 'DigitalHUDGaugeCluster'));

  // Center console tunnel + sequential shifter
  const consoleTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.48), carbonMat);
  consoleTunnel.position.set(0, 0.44, 0.04);
  cockpit.add(tagObject(consoleTunnel, 1, 'CarbonCenterConsole'));

  const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 32), titaniumMat);
  shifter.position.set(0, 0.68, -0.18);
  shifter.rotation.x = 0.18;
  cockpit.add(tagObject(shifter, 1, 'SequentialShifterLever'));

  // RHD Forged Flat-Bottom Steering Wheel + Column + Paddle Shifters
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0.32, 0.74, -0.34);
  wheelGroup.rotation.x = 0.26;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 32, 48), alcantaraMat);
  wheelGroup.add(wheelRim);
  const topMark = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.019, 32, 32, 0.24), harnessMat);
  topMark.rotation.z = Math.PI * 0.5 - 0.12;
  wheelGroup.add(topMark);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.04, 32), carbonMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelGroup.add(wheelHub);
  for (const ang of [-0.25, Math.PI + 0.25, -Math.PI * 0.5]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.016), titaniumMat);
    sp.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, 0);
    sp.rotation.z = ang;
    wheelGroup.add(sp);
  }
  cockpit.add(tagObject(wheelGroup, 1, 'ForgedSteeringWheel'));

  // Twin Sculpted Bucket Racing Seats + 4-point Harnesses
  for (const [sideIdx, sx] of [-0.33, 0.33].entries()) {
    const seat = new THREE.Group();
    seat.position.set(sx, 0.34, 0.18);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.46), alcantaraMat);
    seat.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.64, 0.09), alcantaraMat);
    back.position.set(0, 0.32, 0.22);
    back.rotation.x = -0.22;
    seat.add(back);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.04), carbonMat);
    shell.position.set(0, 0.32, 0.26);
    shell.rotation.x = -0.22;
    seat.add(shell);
    for (const bx of [-0.20, 0.20]) {
      const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 32), alcantaraMat);
      bolster.position.set(bx, 0.28, 0.14);
      bolster.rotation.x = -0.22;
      seat.add(bolster);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.48, 0.018), harnessMat);
      strap.position.set(bx * 0.55, 0.34, 0.15);
      strap.rotation.x = -0.22;
      seat.add(strap);
    }
    cockpit.add(tagObject(seat, 1, sideIdx === 0 ? 'BucketSeatLeft' : 'BucketSeatRight'));
  }

  // Sculpted Driver Silhouette + Glossy Carbon Helmet (Right-Hand Drive Tokyo GT!)
  const driver = new THREE.Group();
  driver.position.set(0.32, 0.62, 0.16);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 32), alcantaraMat);
  torso.scale.set(1.15, 1.0, 0.72);
  driver.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.118, 36, 32), carbonMat);
  helmet.position.set(0, 0.31, -0.02);
  helmet.scale.set(0.95, 1.04, 1.12);
  driver.add(helmet);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.121, 32, 24, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.26),
    heatBlueMat
  );
  visor.position.set(0, 0.31, -0.02);
  visor.rotation.y = Math.PI;
  driver.add(visor);
  cockpit.add(tagObject(driver, 1, 'RacingDriverHelmet'));

  // Titanium Roll Cage Hoop + Diagonal Struts + A-Pillar Interior Frame
  const cageMat = titaniumMat;
  const mainHoop = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 32, 48, Math.PI), cageMat);
  mainHoop.position.set(0, 0.70, 0.56);
  cockpit.add(tagObject(mainHoop, 1, 'TitaniumRollCageHoop'));

  for (const sx of [-0.46, 0.46]) {
    // Sleek A-pillars tucked strictly inside the windshield glass curvature
    const aPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 32), darkTrimMat);
    aPillar.position.set(sx * 1.12, 0.94, -0.54);
    aPillar.rotation.x = 1.08;
    aPillar.rotation.z = sx > 0 ? 0.18 : -0.18;
    cockpit.add(tagObject(aPillar, 1, sx > 0 ? 'APillarRight' : 'APillarLeft'));

    const rearStay = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 32), cageMat);
    rearStay.position.set(sx * 0.82, 0.84, 0.84);
    rearStay.rotation.x = -0.72;
    cockpit.add(tagObject(rearStay, 1, sx > 0 ? 'RollCageStayRight' : 'RollCageStayLeft'));
  }
  const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.88, 32), cageMat);
  crossBar.position.set(0, 0.78, 0.56);
  crossBar.rotation.z = Math.PI / 2;
  cockpit.add(tagObject(crossBar, 1, 'RollCageCrossBar'));

  // Cockpit interior ambient cyan glow light (illuminates bucket seats, steering wheel, driver helmet!)
  const dashLight = new THREE.PointLight(0x3ce8ff, 3.2, 2.8, 1.6);
  dashLight.position.set(0.18, 0.94, -0.18);
  cockpit.add(dashLight);
  bodyGroup.add(cockpit);

  // === 4. FRONT AERO SPLITTER, INTERCOOLER, GRILLE & DIVE CANARDS ===
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.030, 0.36), carbonMat);
  frontSplitter.position.set(0, 0.145, -2.14);
  bodyGroup.add(tagObject(frontSplitter, 1, 'FrontCarbonSplitter'));

  const frontLipEdge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.72, 32), carbonMat);
  frontLipEdge.rotation.z = Math.PI / 2;
  frontLipEdge.position.set(0, 0.145, -2.32);
  bodyGroup.add(tagObject(frontLipEdge, 1, 'FrontSplitterLeadingEdge'));

  // Recessed front intake + aluminum twin-turbo intercooler core flushed cleanly inside front bumper
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.18, 0.12), darkTrimMat);
  frontGrille.position.set(0, 0.27, -2.23);
  bodyGroup.add(tagObject(frontGrille, 1, 'FrontIntakeGrille'));

  const intercooler = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.06), titaniumMat);
  intercooler.position.set(0, 0.27, -2.21);
  bodyGroup.add(tagObject(intercooler, 1, 'TwinTurboIntercoolerCore'));

  // Dual front dive-plane aero canards
  for (const side of [-1, 1]) {
    const canardTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.34), carbonMat);
    canardTop.position.set(side * 0.94, 0.30, -2.02);
    canardTop.rotation.z = side * 0.22;
    canardTop.rotation.y = side * -0.18;
    bodyGroup.add(tagObject(canardTop, 1, side < 0 ? 'FrontCanardLeft' : 'FrontCanardRight'));

    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 2.24), carbonMat);
    sideSkirt.position.set(side * 0.94, 0.145, -0.02);
    bodyGroup.add(tagObject(sideSkirt, 1, side < 0 ? 'CarbonSideSkirtLeft' : 'CarbonSideSkirtRight'));

    const skirtBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.32), carbonMat);
    skirtBlade.position.set(side * 1.00, 0.19, 0.84);
    bodyGroup.add(tagObject(skirtBlade, 1, side < 0 ? 'SideSkirtFinLeft' : 'SideSkirtFinRight'));

    // Sculpted widebody overfender arch lips (front & rear)
    for (const [isRear, wz] of [[false, -1.40], [true, 1.36]]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(isRear ? 0.435 : 0.425, 0.036, 32, 48, Math.PI * 1.04),
        paintMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.rotation.z = -0.02;
      arch.position.set(side * (isRear ? 0.96 : 0.93), 0.37, wz);
      bodyGroup.add(tagObject(arch, 1, `WidebodyArch_${side < 0 ? 'L' : 'R'}_${isRear ? 'R' : 'F'}`));

      // Recessed dark wheel-arch cavity tub
      const tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.415, 0.415, 0.36, 36, 1, true, 0, Math.PI),
        darkTrimMat
      );
      tub.rotation.z = Math.PI / 2;
      tub.position.set(side * 0.82, 0.37, wz);
      bodyGroup.add(tagObject(tub, 1, `WheelWellLiner_${side < 0 ? 'L' : 'R'}_${isRear ? 'R' : 'F'}`));
    }

    // Aero side mirrors on sculpted carbon stalks
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.16, 32), carbonMat);
    stalk.position.set(side * 0.88, 0.86, -0.58);
    stalk.rotation.z = side * -0.92;
    bodyGroup.add(tagObject(stalk, 1, side < 0 ? 'MirrorStalkLeft' : 'MirrorStalkRight'));

    const mirrorPod = new THREE.Mesh(new THREE.SphereGeometry(0.082, 32, 24), paintMat);
    mirrorPod.scale.set(1.25, 0.62, 1.42);
    mirrorPod.position.set(side * 1.02, 0.92, -0.56);
    bodyGroup.add(tagObject(mirrorPod, 1, side < 0 ? 'AeroMirrorLeft' : 'AeroMirrorRight'));

    // Recessed Hood Carbon Extractor Vents
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.024, 0.46), carbonMat);
    hoodVent.position.set(side * 0.36, 0.725, -1.38);
    hoodVent.rotation.x = 0.14;
    bodyGroup.add(tagObject(hoodVent, 1, side < 0 ? 'HoodVentLeft' : 'HoodVentRight'));
  }

  // === 5. LASER LED HEADLIGHTS + VOLUMETRIC FORWARD LIGHT CONES (-Z) ===
  const beamUniforms = {
    uOpacity: { value: 0.16 },
  };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 1 at headlight tip, 0 at far cone end -> smooth atmospheric beam fade!
        float distFade = pow(clamp(vUv.y, 0.0, 1.0), 1.65) * smoothstep(0.0, 0.25, vUv.y);
        float edgeSoft = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.35);
        float alpha = distFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(0.74, 0.94, 1.0, alpha);
      }
    `,
  });

  const headlightSpots = [];
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.28), darkTrimMat);
    housing.position.set(side * 0.60, 0.52, -2.02);
    housing.rotation.y = side * -0.26;
    housing.rotation.x = 0.16;
    bodyGroup.add(tagObject(housing, 3, side < 0 ? 'HeadlightHousingLeft' : 'HeadlightHousingRight'));

    // Dual projector lenses flush with front fender
    for (const px of [-0.08, 0.07]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.040, 32, 24), headlightLEDMat);
      lens.position.set(side * (0.60 + px), 0.52, -2.14);
      bodyGroup.add(tagObject(lens, 3, 'HeadlightProjectorLens'));
    }

    // Razor DRL cyan-white light blade
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.018, 0.04), drlCyanMat);
    drl.position.set(side * 0.61, 0.57, -2.12);
    drl.rotation.y = side * -0.26;
    bodyGroup.add(tagObject(drl, 3, side < 0 ? 'DRLBladeLeft' : 'DRLBladeRight'));

    // Volumetric translucent headlight beam cone pointing FORWARD (-Z) through midnight rain!
    const coneGeom = new THREE.ConeGeometry(1.65, 13.5, 36, 1, true);
    coneGeom.translate(0, -6.75, 0);
    coneGeom.rotateX(Math.PI / 2);
    const beamCone = new THREE.Mesh(coneGeom, beamMat);
    beamCone.position.set(side * 0.61, 0.52, -2.18);
    beamCone.rotation.x = -0.045;
    beamCone.userData.isBeam = true;
    bodyGroup.add(tagObject(beamCone, 3, side < 0 ? 'VolumetricBeamLeft' : 'VolumetricBeamRight'));

    // Real dynamic Three.js SpotLight illuminating wet asphalt & tunnel walls ahead
    const spot = new THREE.SpotLight(0xcceeff, 26.0, 68.0, Math.PI * 0.22, 0.68, 1.45);
    spot.position.set(side * 0.61, 0.56, -2.20);
    spot.target.position.set(side * 0.42, 0.0, -24.0);
    bodyGroup.add(spot);
    bodyGroup.add(spot.target);
    headlightSpots.push(spot);
  }

  // === 6. FULL-WIDTH CRIMSON LED TAIL LIGHTBAR, QUAD GT RINGS & JAPANESE PLATE ===
  const tailTrim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.08), darkTrimMat);
  tailTrim.position.set(0, 0.74, 2.26);
  bodyGroup.add(tagObject(tailTrim, 1, 'RearFasciaBlackoutPanel'));

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.60, 0.034, 0.045), tailLEDMat);
  tailBar.position.set(0, 0.76, 2.295);
  bodyGroup.add(tagObject(tailBar, 3, 'FullWidthCrimsonTailbar'));

  // Quad signature Tokyo GT circular LED afterburner rings
  for (const rx of [-0.66, -0.47, 0.47, 0.66]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 32, 36), tailLEDMat);
    ring.position.set(rx, 0.74, 2.31);
    bodyGroup.add(tagObject(ring, 3, 'SignatureTailLightRing'));
  }

  // Illuminated Japanese Tokyo License Plate (品川 300 せ 99-01) mounted cleanly flush on transom!
  const plateMat = new THREE.MeshStandardMaterial({
    map: pbr.plate,
    emissiveMap: pbr.plate,
    emissive: 0xd8f5e6,
    emissiveIntensity: 0.68,
    roughness: 0.25,
    metalness: 0.12,
  });
  const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.21, 0.025), darkTrimMat);
  plateFrame.position.set(0, 0.50, 2.28);
  bodyGroup.add(tagObject(plateFrame, 1, 'TokyoLicensePlateBezel'));
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.014), plateMat);
  rearPlate.position.set(0, 0.50, 2.298);
  bodyGroup.add(tagObject(rearPlate, 3, 'TokyoLicensePlateRear'));

  // === 7. REAR 7-FIN CARBON VENTURI DIFFUSER & QUAD ARTICULATED TITANIUM EXHAUSTS ===
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.18, 0.36), carbonMat);
  diffuserBase.position.set(0, 0.23, 2.16);
  diffuserBase.rotation.x = 0.12;
  bodyGroup.add(tagObject(diffuserBase, 1, 'RearCarbonDiffuserTray'));

  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.42), carbonMat);
    fin.position.set(i * 0.22, 0.21, 2.18);
    fin.rotation.x = 0.10;
    bodyGroup.add(tagObject(fin, 1, `DiffuserVenturiFin_${i + 4}`));
  }

  // Quad multi-petal articulated titanium exhaust assemblies cleanly exposed past diffuser
  for (const ex of [-0.56, -0.39, 0.39, 0.56]) {
    const tip = createArticulatedExhaustTip(titaniumMat, heatBlueMat, exhaustGlowMat, titaniumMat);
    tip.position.set(ex, 0.29, 2.26);
    bodyGroup.add(tip);
  }

  // === 8. SWAN-NECK CARBON GT REAR WING ===
  const wingGroup = new THREE.Group();
  wingGroup.name = 'SwanNeckGTWingAssembly';
  // Sculpted airfoil mainplane (extruded smooth curved profile)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.18, 0.01);
  wingShape.quadraticCurveTo(0.0, 0.055, 0.18, -0.015);
  wingShape.quadraticCurveTo(0.0, 0.005, -0.18, 0.01);
  const wingGeom = new THREE.ExtrudeGeometry(wingShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 8,
    curveSegments: 32,
  });
  wingGeom.translate(0, 0, -0.99);
  wingGeom.rotateY(Math.PI / 2);
  const wingPlane = new THREE.Mesh(wingGeom, carbonMat);
  wingPlane.position.set(0, 1.24, 2.18);
  wingPlane.rotation.x = 0.12;
  wingGroup.add(tagObject(wingPlane, 1, 'GTWingAirfoilMainplane'));

  for (const side of [-1, 1]) {
    // Curved billet swan-neck upright pylon
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.16), titaniumMat);
    pylon.position.set(side * 0.44, 1.04, 2.02);
    pylon.rotation.x = 0.28;
    wingGroup.add(tagObject(pylon, 1, side < 0 ? 'SwanNeckPylonLeft' : 'SwanNeckPylonRight'));

    const swanHook = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, 0.24), titaniumMat);
    swanHook.position.set(side * 0.44, 1.28, 2.14);
    wingGroup.add(tagObject(swanHook, 1, side < 0 ? 'SwanHookTopLeft' : 'SwanHookTopRight'));

    // Carbon aero endplate
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.46), carbonMat);
    endplate.position.set(side * 1.01, 1.22, 2.18);
    endplate.rotation.x = 0.08;
    wingGroup.add(tagObject(endplate, 1, side < 0 ? 'WingEndplateLeft' : 'WingEndplateRight'));
  }
  bodyGroup.add(wingGroup);

  // === 9. DYNAMIC TAIL / BRAKE / UNDERGLOW POINT LIGHTS ===
  const tailPointLight = new THREE.PointLight(0xff1838, 7.5, 10.0, 1.9);
  tailPointLight.position.set(0, 0.65, 2.60);
  bodyGroup.add(tailPointLight);

  const underglowLight = new THREE.PointLight(preset.underglow, 7.0, 7.5, 1.9);
  underglowLight.position.set(0, 0.22, 0.0);
  bodyGroup.add(underglowLight);

  // === 10. 4 HIGH-DETAIL FORGED MULTI-SPOKE WHEELS + CROSS-DRILLED ROTORS + BREMBO CALIPERS ===
  const wheelCoords = [
    { name: 'WheelFL', x: -0.90, z: -1.40, steer: true, side: -1 },
    { name: 'WheelFR', x: 0.90, z: -1.40, steer: true, side: 1 },
    { name: 'WheelRL', x: -0.92, z: 1.36, steer: false, side: -1 },
    { name: 'WheelRR', x: 0.92, z: 1.36, steer: false, side: 1 },
  ];

  const tireGeom = createTireGeometry(0.365, 0.305);
  const barrelGeom = new THREE.CylinderGeometry(0.242, 0.242, 0.275, 48, 1, true);
  barrelGeom.rotateZ(Math.PI / 2);
  const lipGeom = new THREE.TorusGeometry(0.242, 0.016, 32, 48);
  lipGeom.rotateY(Math.PI / 2);
  const rotorGeom = new THREE.CylinderGeometry(0.205, 0.205, 0.032, 48);
  rotorGeom.rotateZ(Math.PI / 2);
  const hubGeom = new THREE.CylinderGeometry(0.056, 0.062, 0.14, 32);
  hubGeom.rotateZ(Math.PI / 2);
  const spokeGeom = new THREE.BoxGeometry(0.026, 0.205, 0.020);

  const wheelPivots = [];
  const wheelSpinners = [];

  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.name = wc.name + '_Pivot';
    pivot.position.set(wc.x, 0.365, wc.z);
    root.add(pivot);

    // Non-spinning anodized 6-piston Brembo brake caliper
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.175, 0.115), caliperMat);
    caliper.position.set(wc.side * -0.02, 0.03, wc.steer ? 0.145 : -0.145);
    pivot.add(tagObject(caliper, 2, wc.name + '_BremboCaliper'));

    const spinner = new THREE.Group();
    spinner.name = wc.name + '_SpinAssembly';
    pivot.add(spinner);

    const tire = new THREE.Mesh(tireGeom, tireMat);
    tire.castShadow = true;
    spinner.add(tagObject(tire, 2, wc.name + '_MichelinTire'));

    const barrel = new THREE.Mesh(barrelGeom, alloyMat);
    spinner.add(tagObject(barrel, 2, wc.name + '_ForgedBarrel'));

    const outerLip = new THREE.Mesh(lipGeom, titaniumMat);
    outerLip.position.x = wc.side * 0.132;
    spinner.add(tagObject(outerLip, 2, wc.name + '_MachinedLip'));

    const rotor = new THREE.Mesh(rotorGeom, rotorMat);
    rotor.position.x = wc.side * -0.025;
    spinner.add(tagObject(rotor, 2, wc.name + '_CarbonCeramicRotor'));

    const hub = new THREE.Mesh(hubGeom, titaniumMat);
    hub.position.x = wc.side * 0.05;
    spinner.add(tagObject(hub, 2, wc.name + '_CenterLockHub'));

    // 10 Forged Y-Split Alloy Spokes radiating symmetrically from center-lock hub to outer rim barrel
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      for (const fork of [-0.11, 0.11]) {
        const spoke = new THREE.Mesh(spokeGeom, alloyMat);
        const a2 = ang + fork;
        spoke.position.set(
          wc.side * 0.092,
          Math.cos(a2) * 0.132,
          Math.sin(a2) * 0.132
        );
        spoke.rotation.x = a2;
        spoke.rotation.z = wc.side * 0.14;
        spinner.add(tagObject(spoke, 2, wc.name + '_ForgedSpoke'));
      }
    }

    wheelPivots.push({ pivot, steer: wc.steer });
    wheelSpinners.push(spinner);
  }

  // === 11. INSTANCED PRECISION FASTENERS, OVERFENDER RIVETS & ROTOR PINS (>= 1,920 INSTANCES) ===
  const fastenerTransforms = [];
  const dummy = new THREE.Object3D();
  const pushFastener = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1.0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    fastenerTransforms.push(dummy.matrix.clone());
  };

  // Widebody overfender titanium countersunk rivets (4 arches x 64 rivets = 256)
  for (const side of [-1, 1]) {
    for (const [isRear, wz] of [[false, -1.40], [true, 1.36]]) {
      const rArch = isRear ? 0.468 : 0.458;
      for (let i = 0; i < 64; i++) {
        const a = (i / 63) * Math.PI;
        pushFastener(
          side * (isRear ? 0.985 : 0.955),
          0.37 + Math.sin(a) * rArch,
          wz - Math.cos(a) * rArch,
          0, 0, side * Math.PI * 0.5, 1.15
        );
      }
    }
  }
  // Front carbon splitter & rear diffuser structural bolts (320)
  for (let i = 0; i < 160; i++) {
    const fx = -0.94 + (i / 159) * 1.88;
    pushFastener(fx, 0.146, -2.42, 0, 0, 0, 1.0);
    pushFastener(fx * 0.94, 0.34, 2.24, Math.PI * 0.5, 0, 0, 1.0);
  }
  // Side skirt & rocker panel titanium aero bolts (240)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 120; i++) {
      const fz = -1.10 + (i / 119) * 2.18;
      pushFastener(side * 0.995, 0.168, fz, 0, 0, side * Math.PI * 0.5, 0.95);
    }
  }
  // Swan-neck wing mainplane & endplate aerospace fasteners (220)
  for (let i = 0; i < 100; i++) {
    const wx = -0.96 + (i / 99) * 1.92;
    pushFastener(wx, 1.265, 2.15, 0, 0, 0, 0.9);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      pushFastener(side * 1.022, 1.22 + Math.sin(a) * 0.09, 2.18 + Math.cos(a) * 0.18, 0, 0, Math.PI * 0.5, 0.9);
    }
  }
  // Hood extractor vent, roof rail & rear decklid precision panel dzus fasteners (480)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 80; i++) {
      const hz = -1.85 + (i / 79) * 1.15;
      pushFastener(side * 0.52, 0.72 + (hz + 1.85) * 0.08, hz, 0, 0, 0, 0.85);
      pushFastener(side * 0.22, 0.74 + (hz + 1.85) * 0.08, hz, 0, 0, 0, 0.85);
    }
    for (let i = 0; i < 80; i++) {
      const rz = -0.82 + (i / 79) * 2.05;
      const dome = Math.sin(((rz + 0.82) / 2.05) * Math.PI);
      pushFastener(side * (0.52 + 0.12 * (1 - dome)), 0.82 + 0.36 * dome, rz, 0, 0, side * 0.4, 0.85);
    }
  }
  // Rear fascia, tailbar & exhaust flange bolts + interior roll-cage collar rivets (420)
  for (let i = 0; i < 140; i++) {
    const rx = -0.88 + (i / 139) * 1.76;
    pushFastener(rx, 0.83, 2.25, Math.PI * 0.5, 0, 0, 0.85);
    pushFastener(rx, 0.68, 2.25, Math.PI * 0.5, 0, 0, 0.85);
  }
  for (const ex of [-0.58, -0.40, 0.40, 0.58]) {
    for (let j = 0; j < 35; j++) {
      const ang = (j / 35) * Math.PI * 2;
      pushFastener(ex + Math.cos(ang) * 0.078, 0.29 + Math.sin(ang) * 0.078, 2.26, Math.PI * 0.5, 0, 0, 0.78);
    }
  }

  const fastenerGeom = new THREE.CylinderGeometry(0.0052, 0.0062, 0.0045, 32);
  const fastenerInstanced = new THREE.InstancedMesh(fastenerGeom, titaniumMat, fastenerTransforms.length);
  fastenerInstanced.name = 'InstancedAerospaceFasteners';
  for (let i = 0; i < fastenerTransforms.length; i++) {
    fastenerInstanced.setMatrixAt(i, fastenerTransforms[i]);
  }
  fastenerInstanced.instanceMatrix.needsUpdate = true;
  bodyGroup.add(tagObject(fastenerInstanced, 1, 'InstancedAerospaceFasteners'));

  // Count geometry telemetry on the Hero Car
  let heroTriangles = 0;
  let heroSubAssemblies = 0;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    heroSubAssemblies++;
    const mult = obj.isInstancedMesh ? obj.count : 1;
    const g = obj.geometry;
    heroTriangles += mult * ((g.index ? g.index.count : g.attributes.position.count) / 3);
  });

  function setPaint(presetKey) {
    const p = PAINT_PRESETS[presetKey] || PAINT_PRESETS.obsidian;
    paintMat.color.setHex(p.color);
    paintMat.emissive.setHex(p.emissive);
    paintMat.metalness = p.metalness;
    paintMat.roughness = p.roughness;
    paintMat.clearcoat = p.clearcoat;
    paintMat.clearcoatRoughness = p.clearcoatRoughness;
    caliperMat.color.setHex(p.caliper);
    underglowLight.color.setHex(p.underglow);
    alloyMat.color.setHex(p.rimColor);
  }

  function updateDynamics({ wheelSpinRad, steerRad, rollRad, pitchRad, heaveY, brakeGlow, throttleBoost, tunnelMix }) {
    bodyGroup.position.y = heaveY;
    bodyGroup.rotation.z = rollRad;
    bodyGroup.rotation.x = pitchRad;

    for (const wp of wheelPivots) {
      if (wp.steer) wp.pivot.rotation.y = steerRad;
    }
    for (const ws of wheelSpinners) {
      ws.rotation.x = -wheelSpinRad;
    }

    // Brake light & carbon-ceramic rotor thermal glow
    tailLEDMat.emissiveIntensity = 5.5 + brakeGlow * 4.5;
    tailPointLight.intensity = 7.0 + brakeGlow * 7.5;
    rotorMat.emissiveIntensity = 0.25 + brakeGlow * 2.8;
    exhaustGlowMat.emissiveIntensity = 1.6 + throttleBoost * 3.8;

    // Headlights intensify slightly in tunnel contrast
    const spotInt = 24.0 + tunnelMix * 16.0;
    for (const s of headlightSpots) s.intensity = spotInt;
    beamUniforms.uOpacity.value = 0.16 + tunnelMix * 0.10;
  }

  return {
    root,
    bodyGroup,
    setPaint,
    updateDynamics,
    underglowLight,
    metrics: {
      heroTriangles: Math.round(heroTriangles),
      heroSubAssemblies,
      instancedFasteners: fastenerTransforms.length,
      pbrResolution: pbr.heroCar.resolution,
      pbrChannels: 4,
      exhaustPetalsPerTip: 18,
    },
  };
}

function applyLEADRDetailShader(material, microNormalTex, tileScale = 16.0, microStrength = 0.28) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMicroNormal = { value: microNormalTex };
    shader.uniforms.uMicroTile = { value: tileScale };
    shader.uniforms.uMicroStrength = { value: microStrength };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uMicroNormal;
        uniform float uMicroTile;
        uniform float uMicroStrength;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // GPU LEADR derivative specular anti-aliasing + micro-flake roughness variance
        vec3 dNdx = dFdx(vNormal);
        vec3 dNdy = dFdy(vNormal);
        float leadrVar = clamp(dot(dNdx, dNdx) + dot(dNdy, dNdy), 0.0, 0.35);
        roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + leadrVar * 0.65), 0.03, 0.96);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        #ifdef USE_UV
          vec3 microN = texture2D(uMicroNormal, vMapUv * uMicroTile).xyz * 2.0 - 1.0;
          normal = normalize(normal + vec3(microN.xy * uMicroStrength, 0.0));
        #endif`
      );
  };
  material.customProgramCacheKey = () => `leadr_${tileScale}_${microStrength}`;
}

