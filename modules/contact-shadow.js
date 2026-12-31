import * as THREE from 'three';

/**
 * Generates a soft baked chassis contact shadow + 4-tire ground occlusion texture
 * aligned precisely to coupe.glb footprint (wheels at +/-0.833, +/-1.40).
 */
export function createChassisContactShadowTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const toU = (wx) => ((wx + 2.6) / 5.2) * size;
  const toV = (wz) => ((wz + 3.8) / 7.6) * size;

  const drawEllipse = (wx, wz, rxM, rzM, alpha) => {
    const cx = toU(wx);
    const cy = toV(wz);
    const rx = (rxM / 5.2) * size;
    const ry = (rzM / 7.6) * size;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.10, 0, 0, rx);
    grad.addColorStop(0.0, `rgba(0,0,0,${alpha})`);
    grad.addColorStop(0.55, `rgba(0,0,0,${alpha * 0.68})`);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawEllipse(0, 0.02, 1.52, 2.82, 0.68);
  drawEllipse(0, 0.02, 1.14, 2.40, 0.85);
  const wheels = [
    [-0.833, -1.40],
    [0.833, -1.40],
    [-0.833, 1.40],
    [0.833, 1.40],
  ];
  for (const [wx, wz] of wheels) {
    drawEllipse(wx, wz, 0.25, 0.44, 0.95);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

