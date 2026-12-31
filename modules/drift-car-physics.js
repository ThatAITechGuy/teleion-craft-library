/**
 * Phase 17D — Clean-Room 60Hz Fixed-Timestep 3D Rigid-Body & 4-Wheel Raycast Suspension Physics Engine
 * ====================================================================================================
 * Inspired by `brunosimon/folio-2019` & `dimforge/rapier` (100% pure-JS zero-dependency ES module!).
 * Runs identically in browser WebGL2 studios AND headless Node (`node rigid_body_vehicle_engine.js --self-test`).
 *
 * Features:
 *   - 60Hz fixed-timestep accumulator with deterministic replay for `?demo=1&t=S`
 *   - 4-wheel raycast suspension spring-damper solver against sculpted ramps & quarry courtyard
 *   - Ackermann steering geometry, Pacejka-style lateral slip friction, handbrake drift & skidmark emitter
 *   - Full 3D linear + quaternion angular impulse rigid-body solver across 64 destructible sculpted
 *     basalt/brass monolith dominoes, bowling pillars, and 2 physical swinging pendulum gates!
 */

export const FIXED_DT = 1.0 / 60.0;
export const GRAVITY = -19.6; // stronger than Earth, for a punchy arcade feel
export const ARENA_RADIUS = 44.0;

// Sculpted Jump Ramp definitions (shared between physics raycaster & 3D ramp mesh builder!)
export const RAMPS = [
  {
    id: 'main_launch_ramp',
    cx: 0.0,
    zStart: -6.0,   // entry at z = -6.0 (driving toward -Z!)
    zEnd: -18.5,    // takeoff lip at z = -18.5
    halfW: 3.4,
    height: 3.15,
    lipDropZ: -20.2,
  },
  {
    id: 'side_drift_ramp',
    cx: 17.5,
    zStart: 12.0,
    zEnd: 1.5,
    halfW: 2.8,
    height: 2.05,
    lipDropZ: 0.0,
  },
];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/** Analytical heightfield for quarry floor + smoothly curved sculpted jump ramps. */
export function evalRampHeight(x, z) {
  let maxY = 0.0;
  for (let i = 0; i < RAMPS.length; i++) {
    const r = RAMPS[i];
    if (Math.abs(x - r.cx) <= r.halfW) {
      if (z <= r.zStart && z >= r.zEnd) {
        const u = (r.zStart - z) / (r.zStart - r.zEnd); // 0 entry .. 1 takeoff lip
        // Smooth quadratic-cubic launch ramp profile (gentle entry, crisp upward launch angle!)
        const h = r.height * (0.32 * u * u + 0.68 * Math.pow(u, 1.55));
        if (h > maxY) maxY = h;
      } else if (z < r.zEnd && z >= r.lipDropZ) {
        // Steep back support face of ramp
        const backU = (z - r.lipDropZ) / (r.zEnd - r.lipDropZ);
        const h = r.height * clamp(backU, 0.0, 1.0);
        if (h > maxY) maxY = h;
      }
    }
  }
  return maxY;
}

export function evalSurfaceNormal(x, z) {
  const eps = 0.22;
  const hL = evalRampHeight(x - eps, z);
  const hR = evalRampHeight(x + eps, z);
  const hD = evalRampHeight(x, z - eps);
  const hU = evalRampHeight(x, z + eps);
  const nx = hL - hR, ny = 2.0 * eps, nz = hD - hU;
  const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
  return { x: nx * inv, y: ny * inv, z: nz * inv };
}

// Lightweight quaternion math (zero Three.js import dependency so Node self-test runs standalone!)
function quatNormalize(q) {
  const len = Math.hypot(q.x, q.y, q.z, q.w) || 1.0;
  q.x /= len; q.y /= len; q.z /= len; q.w /= len;
}

function quatIntegrateAngVel(q, wx, wy, wz, dt) {
  const hdt = 0.5 * dt;
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  q.x += ( wx * qw + wy * qz - wz * qy) * hdt;
  q.y += ( wy * qw + wz * qx - wx * qz) * hdt;
  q.z += ( wz * qw + wx * qy - wy * qx) * hdt;
  q.w += (-wx * qx - wy * qy - wz * qz) * hdt;
  quatNormalize(q);
}

function quatFromEulerYXZ(yaw, pitch, roll) {
  const cy = Math.cos(yaw * 0.5), sy = Math.sin(yaw * 0.5);
  const cp = Math.cos(pitch * 0.5), sp = Math.sin(pitch * 0.5);
  const cr = Math.cos(roll * 0.5), sr = Math.sin(roll * 0.5);
  return {
    x: cy * sp * cr + sy * cp * sr,
    y: sy * cp * cr - cy * sp * sr,
    z: cy * cp * sr - sy * sp * cr,
    w: cy * cp * cr + sy * sp * sr,
  };
}

/** Deterministic Sandbox Physics World (Vehicle + 64 Destructible Monuments + 2 Pendulum Gates). */
export class PhysicsSandboxWorld {
  constructor() {
    this.time = 0.0;
    this.tickCount = 0;
    this.skidmarks = []; // { x, y, z, yaw, intensity } capped ring buffer
    this.impacts = [];   // recent collision events { x, y, z, speed, kind }
    this.metrics = {
      maxSpeed: 0.0,
      maxSlipDeg: 0.0,
      maxAirborneY: 0.0,
      airborneTicks: 0,
      collisionEvents: 0,
      skidmarkCount: 0,
    };
    this.reset();
  }

  reset() {
    this.time = 0.0;
    this.tickCount = 0;
    this.skidmarks = [];
    this.impacts = [];
    this.metrics = {
      maxSpeed: 0.0,
      maxSlipDeg: 0.0,
      maxAirborneY: 0.0,
      airborneTicks: 0,
      collisionEvents: 0,
      skidmarkCount: 0,
    };

    // Hero Vehicle State (Cyber-Interceptor-Custom.glb: ~4.45m long x 2.04m wide)
    this.car = {
      x: -11.2,
      y: 0.46,
      z: 27.5,
      vx: 0.0,
      vy: 0.0,
      vz: 0.0,
      yaw: -0.52,     // Facing cleanly into the sweeping drift arc (-Z / +X)
      yawRate: 0.0,
      pitch: 0.0,
      pitchVel: 0.0,
      roll: 0.0,
      rollVel: 0.0,
      steerAngle: 0.0,
      wheelSpin: 0.0,
      speed: 0.0,
      slipDeg: 0.0,
      groundedWheels: 4,
      drifting: false,
      boosting: false,
      braking: false,
      rpm: 1100,
      wheels: [
        { id: 'FL', lx: -0.96, lz: -1.46, comp: 0.25, grounded: true, steer: 0, yWorld: 0.34 },
        { id: 'FR', lx:  0.96, lz: -1.46, comp: 0.25, grounded: true, steer: 0, yWorld: 0.34 },
        { id: 'RL', lx: -0.98, lz:  1.42, comp: 0.25, grounded: true, steer: 0, yWorld: 0.34 },
        { id: 'RR', lx:  0.98, lz:  1.42, comp: 0.25, grounded: true, steer: 0, yWorld: 0.34 },
      ],
    };

    // Build 64 Destructible Sculpted Basalt & Brushed-Brass Monuments across 3 Stunt Zones!
    this.bodies = [];
    let id = 0;

    // Zone 1 (22 Monolith Dominoes): Sweeping curved basalt-brass domino arc flanking the Act-1 drift curve!
    for (let i = 0; i < 22; i++) {
      const u = i / 21;
      const ang = -0.55 + u * 1.30;
      const rad = 11.2;
      const x = -15.5 + Math.cos(ang) * rad;
      const z = 14.5 - Math.sin(ang) * rad * 1.10;
      const isBrass = (i % 3 === 0);
      this._addBody(id++, isBrass ? 'brass_monolith' : 'basalt_monolith', x, 1.35, z, 0.44, 1.35, 0.92, ang + 0.4, isBrass ? 2.1 : 2.6);
    }

    // Zone 2A (18 Bowling Pillars): Triangular brushed-brass & basalt bowling formation right at (0, +2..-4)!
    let rowIdx = 0;
    for (let row = 0; row < 5 && rowIdx < 18; row++) {
      const cols = row + 1;
      for (let c = 0; c < cols && rowIdx < 18; c++) {
        const x = (c - (cols - 1) * 0.5) * 1.48;
        const z = 4.2 - row * 1.42;
        const isBrass = ((row + c) % 2 === 0);
        this._addBody(id++, isBrass ? 'brass_pillar' : 'basalt_pillar', x, 1.25, z, 0.42, 1.25, 0.42, 0.0, 1.85);
        rowIdx++;
      }
    }
    // Add 3 towering outer capstone pillars flanking the bowling formation
    for (const [px, pz] of [[-4.2, 1.2], [4.2, 1.2], [0.0, -3.2]]) {
      this._addBody(id++, 'brass_monolith', px, 1.65, pz, 0.52, 1.65, 0.52, 0.35, 2.4);
    }

    // Zone 2B (24 Stacked Basalt/Brass Monument Wall Blocks): Destructible triumphal wall at z = -4.2 and flanking ramp!
    // Center smashable low-wall right before the jump ramp approach (x in -2.6..2.6, 2 tiers!)
    for (let tier = 0; tier < 2; tier++) {
      for (let k = -2; k <= 2; k++) {
        const x = k * 1.18 + (tier % 2) * 0.22;
        const y = 0.58 + tier * 1.16;
        const z = -4.2;
        this._addBody(id++, (tier + k) % 2 === 0 ? 'basalt_block' : 'brass_block', x, y, z, 0.54, 0.58, 0.54, 0.0, 1.5);
      }
    }
    // Secondary flanking smashable quarry towers along landing zone (z = -24..-32)
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        for (let k = 0; k < 2; k++) {
          const x = side * (4.4 + k * 1.25);
          const y = 0.62 + tier * 1.24;
          const z = -26.5 - k * 1.4;
          this._addBody(id++, tier === 2 ? 'brass_block' : 'basalt_block', x, y, z, 0.54, 0.62, 0.54, side * 0.25, 1.9);
        }
      }
    }
    // Remaining 2 accent bollards along side drift ramp
    this._addBody(id++, 'brass_pillar', 14.2, 1.15, 7.5, 0.42, 1.15, 0.42, 0.0, 1.6);
    this._addBody(id++, 'brass_pillar', 20.8, 1.15, 7.5, 0.42, 1.15, 0.42, 0.0, 1.6);

    // 2 Physical Swinging Pendulum Arch Gates overhanging the jump ramp landing corridor (z = -21.5)!
    this.pendulums = [
      { id: 'pend_left',  pivotX: -2.45, pivotY: 9.2, pivotZ: -21.5, length: 5.4, angle:  0.42, angVel: 0.0, radius: 0.95 },
      { id: 'pend_right', pivotX:  2.45, pivotY: 9.2, pivotZ: -21.5, length: 5.4, angle: -0.42, angVel: 0.0, radius: 0.95 },
    ];
  }

  _addBody(id, kind, x, y, z, hx, hy, hz, yaw, mass) {
    const q = quatFromEulerYXZ(yaw, 0, 0);
    const radius = Math.hypot(hx, hy, hz) * 0.72;
    this.bodies.push({
      id, kind,
      x, y, z,
      initX: x, initY: y, initZ: z,
      vx: 0, vy: 0, vz: 0,
      wx: 0, wy: 0, wz: 0,
      qx: q.x, qy: q.y, qz: q.z, qw: q.w,
      hx, hy, hz, radius,
      mass, invMass: 1.0 / mass,
      awake: false,
      knocked: false,
    });
  }

  /** Autonomous Choreographed Stunt-Driver Controller (Pure-Pursuit 3-Act Stunt Run!). */
  computeAutopilotInput() {
    const c = this.car;
    const t = this.time;
    let throttle = 0.0, brake = 0.0, steer = 0.0, drift = false, boost = false;

    // Act 1 (0.0 - 5.2s): Sweeping drift entry around the south domino arc -> aligns cleanly at (0, 10.5)!
    // Act 2 (5.2 - 9.0s): Boost smash straight down x=0 through 18 bowling pillars + 2-tier wall!
    // Act 3 (9.0 - 15.0s): Full-boost climb up Main Jump Ramp (z=-6..-18.5) -> soaring airborne through pendulum arch (~11s) -> landing drift!
    let targetX = 0.0, targetZ = -34.0, targetSpeed = 16.0;

    if (t < 2.4) {
      targetX = -9.5; targetZ = 18.5; targetSpeed = 11.5;
    } else if (t < 5.4) {
      const u = (t - 2.4) / 3.0;
      targetX = -8.5 * (1 - u) + 0.0 * u;
      targetZ = 16.5 * (1 - u) + 10.5 * u;
      targetSpeed = 13.0;
      drift = (t >= 2.5 && t <= 4.7);
    } else if (t < 8.4) {
      // Controlled dramatic smash through the 18 bowling pillars & 2-tier monument wall!
      targetX = 0.0;
      targetZ = Math.min(c.z - 8.0, -5.0);
      targetSpeed = 14.5;
      boost = (t >= 6.0 && t <= 7.8);
    } else if (t < 11.8) {
      // Full Nitro Boost climb straight up Main Launch Ramp (z=-6..-18.5) -> HUGE airborne jump at ~10.8s!
      targetX = 0.0;
      targetZ = -36.0;
      targetSpeed = 24.5;
      boost = (t >= 8.4 && t <= 10.9);
    } else {
      // Post-landing victory drift curving right/south inside the quarry (stays fast & cinematic through 15.0s!)
      const a = (t - 11.8) * 0.72;
      targetX = 14.0 * Math.sin(a) + 6.0;
      targetZ = -26.0 + 14.0 * (1.0 - Math.cos(a));
      targetSpeed = 15.5;
      drift = true;
    }

    // Pure-pursuit heading controller onto lookahead target (forward = (-sin(yaw), -cos(yaw)))
    const dx = targetX - c.x;
    const dz = targetZ - c.z;
    const desiredYaw = Math.atan2(-dx, -dz);
    let err = desiredYaw - c.yaw;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;

    if (t >= 5.2 && t < 11.2 && c.groundedWheels > 0) {
      const centerBias = clamp(-c.x * 0.11 - c.vx * 0.05, -0.38, 0.38);
      steer = clamp(err * 1.45 - centerBias, -1.0, 1.0);
    } else {
      steer = clamp(err * 1.55, -1.0, 1.0);
    }

    if (c.speed < targetSpeed) {
      throttle = clamp((targetSpeed - c.speed) * 0.35 + 0.45, 0.35, 1.0);
    } else if (c.speed > targetSpeed + 2.5) {
      brake = 0.35;
    } else {
      throttle = 0.28;
    }

    return { throttle, brake, steer, drift, boost };
  }

  /** Step exact 1/60s physics tick (vehicle raycast suspension + 64 rigid bodies + 2 pendulums). */
  stepFixed(input) {
    const dt = FIXED_DT;
    const c = this.car;
    this.time += dt;
    this.tickCount += 1;
    this.impacts.length = 0;

    const sinY = Math.sin(c.yaw), cosY = Math.cos(c.yaw);
    // Vehicle local axes in XZ: forward = (-sinY, -cosY), right = (cosY, -sinY)
    const fwdX = -sinY, fwdZ = -cosY;
    const rgtX =  cosY, rgtZ = -sinY;

    // 1) 4-Wheel Raycast Suspension Solver against Analytical Quarry & Jump Ramps
    const restLen = 0.56;
    const kSpring = 46.0;
    const cDamper = 6.2;
    let grounded = 0;
    let avgSurfY = 0.0;
    let avgNx = 0.0, avgNy = 0.0, avgNz = 0.0;
    let pitchTorque = 0.0, rollTorque = 0.0;
    let suspForceY = 0.0;

    // Ackermann steering angle smoothing
    const targetSteer = clamp(input.steer || 0, -1, 1) * 0.52;
    c.steerAngle += (targetSteer - c.steerAngle) * clamp(dt * 11.0, 0, 1);

    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i];
      const wx = c.x + rgtX * w.lx + fwdX * (-w.lz);
      const wz = c.z + rgtZ * w.lx + fwdZ * (-w.lz);
      const surfY = evalRampHeight(wx, wz);
      const n = evalSurfaceNormal(wx, wz);

      // Local chassis anchor point height considering current pitch/roll
      const anchorY = c.y - c.pitch * w.lz + c.roll * w.lx;
      const dist = anchorY - surfY;

      if (dist <= restLen) {
        const comp = clamp((restLen - dist) / restLen, 0.0, 1.0);
        const velY = c.vy - c.pitchVel * w.lz + c.rollVel * w.lx;
        const fWheel = Math.max(0.0, comp * kSpring - velY * cDamper);
        suspForceY += fWheel * 0.25;
        // Suspension spring pitch & roll reaction torques
        pitchTorque += fWheel * (-w.lz) * 0.042;
        rollTorque += fWheel * (w.lx) * 0.055;
        w.comp = comp;
        w.grounded = true;
        w.yWorld = surfY + 0.34;
        grounded += 1;
        avgSurfY += surfY;
        avgNx += n.x; avgNy += n.y; avgNz += n.z;
      } else {
        w.comp += (0.0 - w.comp) * dt * 10.0;
        w.grounded = false;
        w.yWorld = anchorY - restLen + 0.34;
      }
      // Ackermann inner/outer front wheel geometry
      if (w.lz < 0) {
        const innerBias = (c.steerAngle * w.lx < 0) ? 1.12 : 0.90;
        w.steer = c.steerAngle * innerBias;
      } else {
        w.steer = 0.0;
      }
    }
    c.groundedWheels = grounded;

    // 2) Vehicle Longitudinal, Lateral Tire Slip, Drift & Ramp Launch Forces
    const vFwd = c.vx * fwdX + c.vz * fwdZ;
    const vLat = c.vx * rgtX + c.vz * rgtZ;
    c.speed = Math.hypot(c.vx, c.vz);
    c.drifting = Boolean(input.drift) && grounded >= 2 && c.speed > 5.5;
    c.boosting = Boolean(input.boost) && (input.throttle || 0) > 0.2;
    c.braking = Boolean(input.brake > 0.1) || c.drifting;

    if (grounded > 0) {
      const invG = 1.0 / grounded;
      avgNx *= invG; avgNy *= invG; avgNz *= invG;
      avgSurfY *= invG;

      // Engine drive force + Nitro boost + Brake/Reverse
      const maxAccel = c.boosting ? 28.5 : 19.5;
      const throttleForce = clamp(input.throttle || 0, 0, 1) * maxAccel;
      const brakeForce = clamp(input.brake || 0, 0, 1) * 24.0;
      let accelFwd = throttleForce - brakeForce * Math.sign(vFwd || 1);
      // Aerodynamic + rolling drag
      accelFwd -= vFwd * (0.28 + Math.abs(vFwd) * 0.011);

      // Pacejka-style lateral tire grip (drops smoothly during handbrake drift!)
      const grip = c.drifting ? 3.2 : 9.8;
      const latAccel = clamp(-vLat * grip, -24.0, 24.0);

      // Steering yaw rate with drift oversteer bias
      const speedFactor = clamp(c.speed / 5.5, 0.0, 1.0) * (vFwd >= -0.5 ? 1 : -1);
      const targetYawRate = c.steerAngle * (c.drifting ? 3.45 : 2.35) * speedFactor;
      c.yawRate += (targetYawRate - c.yawRate) * clamp(dt * (c.drifting ? 6.5 : 10.5), 0, 1);

      // Apply horizontal accelerations
      c.vx += (fwdX * accelFwd + rgtX * latAccel) * dt;
      c.vz += (fwdZ * accelFwd + rgtZ * latAccel) * dt;

      // Ramp slope vertical launch velocity coupling!
      const slopeAlongFwd = -(avgNx * fwdX + avgNz * fwdZ) / Math.max(0.35, avgNy);
      const targetVyRamp = vFwd * slopeAlongFwd;
      c.vy += (GRAVITY + suspForceY * 2.15) * dt;
      if (slopeAlongFwd > 0.05 && vFwd > 4.0) {
        c.vy = Math.max(c.vy, targetVyRamp * 1.38);
      }

      // Dynamic weight-transfer pitch (squat under boost, dive under braking, ramp inclination!)
      const targetPitch = Math.atan(slopeAlongFwd) + (c.boosting ? 0.065 : 0.0) - (input.brake || 0) * 0.055;
      const targetRoll = clamp(-vLat * 0.022 - c.yawRate * 0.055, -0.18, 0.18);
      c.pitchVel += ((targetPitch - c.pitch) * 32.0 - c.pitchVel * 6.8 + pitchTorque * 0.25) * dt;
      c.rollVel  += ((targetRoll  - c.roll)  * 34.0 - c.rollVel  * 7.2 + rollTorque  * 0.25) * dt;
    } else {
      // Airborne ballistic trajectory!
      c.vy += GRAVITY * dt;
      c.yawRate *= Math.pow(0.88, dt * 60);
      c.pitchVel += (-0.08 * c.pitch - c.pitchVel * 2.4) * dt;
      c.rollVel  += (-0.40 * c.roll  - c.rollVel  * 2.6) * dt;
      this.metrics.airborneTicks += 1;
    }

    // Integrate chassis pose
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    c.yaw += c.yawRate * dt;
    c.pitch = clamp(c.pitch + c.pitchVel * dt, -0.45, 0.48);
    c.roll  = clamp(c.roll  + c.rollVel  * dt, -0.35, 0.35);

    // Prevent chassis bottoming through floor/ramp
    const floorHere = evalRampHeight(c.x, c.z);
    if (c.y < floorHere + 0.38) {
      c.y = floorHere + 0.38;
      if (c.vy < -3.0) {
        this.impacts.push({ x: c.x, y: floorHere + 0.1, z: c.z, speed: -c.vy, kind: 'landing' });
      }
      if (c.vy < 0) c.vy *= -0.15;
    }

    // Courtyard perimeter retaining wall bounce
    const rDist = Math.hypot(c.x, c.z);
    if (rDist > ARENA_RADIUS - 2.4) {
      const nx = c.x / rDist, nz = c.z / rDist;
      c.x = nx * (ARENA_RADIUS - 2.4);
      c.z = nz * (ARENA_RADIUS - 2.4);
      const vn = c.vx * nx + c.vz * nz;
      if (vn > 0) {
        c.vx -= 1.45 * vn * nx;
        c.vz -= 1.45 * vn * nz;
      }
    }

    // Telemetry: slip angle, wheel spin, synthetic engine RPM, wet-tire drift skidmarks!
    const slipRad = (c.speed > 2.5) ? Math.abs(Math.atan2(vLat, Math.max(1.5, Math.abs(vFwd)))) : 0.0;
    c.slipDeg = (slipRad * 180.0) / Math.PI;
    c.wheelSpin += (vFwd / 0.36) * dt;
    c.rpm = Math.round(1150 + clamp(c.speed / 28.0, 0, 1) * 6400 + (c.boosting ? 950 : 0) + (c.drifting ? 650 : 0));

    this.metrics.maxSpeed = Math.max(this.metrics.maxSpeed, c.speed);
    this.metrics.maxSlipDeg = Math.max(this.metrics.maxSlipDeg, c.slipDeg);
    this.metrics.maxAirborneY = Math.max(this.metrics.maxAirborneY, c.y);

    if (grounded >= 2 && (c.drifting || c.slipDeg > 11.0) && (this.tickCount % 2 === 0)) {
      for (const wi of [2, 3]) {
        const w = c.wheels[wi];
        const wx = c.x + rgtX * w.lx + fwdX * (-w.lz);
        const wz = c.z + rgtZ * w.lx + fwdZ * (-w.lz);
        const wy = evalRampHeight(wx, wz) + 0.022;
        this.skidmarks.push({ x: wx, y: wy, z: wz, yaw: c.yaw, intensity: clamp(c.slipDeg / 26.0, 0.35, 1.0) });
        if (this.skidmarks.length > 260) this.skidmarks.shift();
        this.metrics.skidmarkCount += 1;
      }
    }

    // 3) Swinging Pendulum Arch Gates ODE + Vehicle Mid-Air Impulse
    for (let i = 0; i < this.pendulums.length; i++) {
      const p = this.pendulums[i];
      // Damped physical pendulum with gentle continuous harmonic sway
      const drive = Math.sin(this.time * 1.45 + i * Math.PI) * 0.35;
      const angAcc = -(9.8 / p.length) * Math.sin(p.angle) - p.angVel * 0.14 + drive;
      p.angVel += angAcc * dt;
      p.angle += p.angVel * dt;
      const bx = p.pivotX + Math.sin(p.angle) * p.length;
      const by = p.pivotY - Math.cos(p.angle) * p.length;
      const bz = p.pivotZ;
      const dCar = Math.hypot(c.x - bx, c.y - by, c.z - bz);
      if (dCar < p.radius + 1.45) {
        p.angVel += clamp((c.vx * 0.35 + (c.x < bx ? 2.8 : -2.8)), -4.5, 4.5);
        this.impacts.push({ x: bx, y: by, z: bz, speed: Math.max(8, c.speed), kind: 'pendulum' });
        this.metrics.collisionEvents += 1;
      }
    }

    // 4) Rigid-Body 3D Impulse Solver across all 64 Destructible Sculpted Monuments!
    const carRadius = 1.68;
    const nB = this.bodies.length;

    // 4a. Vehicle -> Monument Impulse Collisions
    for (let i = 0; i < nB; i++) {
      const b = this.bodies[i];
      const dx = b.x - c.x;
      const dy = b.y - (c.y + 0.35);
      const dz = b.z - c.z;
      const dist = Math.hypot(dx, dy, dz);
      const minD = carRadius + Math.max(b.hx, b.hz) * 1.15;
      if (dist < minD && dist > 1e-4) {
        const nx = dx / dist, ny = Math.max(0.18, (dy / dist) + 0.28), nz = dz / dist;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const unx = nx / nLen, uny = ny / nLen, unz = nz / nLen;
        const pen = minD - dist;
        b.x += unx * pen * 0.88;
        b.y += uny * pen * 0.55;
        b.z += unz * pen * 0.88;

        const rvx = c.vx - b.vx, rvy = c.vy - b.vy, rvz = c.vz - b.vz;
        const relN = rvx * unx + rvy * uny + rvz * unz;
        const kick = Math.max(5.5, relN * 1.52 + c.speed * 0.42);
        b.vx += unx * kick;
        b.vy += Math.max(2.6, uny * kick * 0.85 + 2.2);
        b.vz += unz * kick;
        // Real 3D off-center angular torque impulse so monoliths tumble end-over-end!
        b.wx += ( unz * kick * 0.85) + (b.id % 2 === 0 ? 1.8 : -1.8);
        b.wy += ((dx * c.vz - dz * c.vx) * 0.16);
        b.wz += (-unx * kick * 0.85);
        b.awake = true;
        b.knocked = true;
        // Slight momentum feedback onto heavy vehicle chassis
        c.vx -= unx * kick * 0.032;
        c.vz -= unz * kick * 0.032;
        this.impacts.push({ x: b.x, y: b.y, z: b.z, speed: kick, kind: b.kind });
        this.metrics.collisionEvents += 1;
      }
    }

    // 4b. Monument <-> Monument Chain-Reaction Domino / Stack Impulse Propagation
    for (let i = 0; i < nB; i++) {
      const a = this.bodies[i];
      if (!a.awake) continue;
      for (let j = 0; j < nB; j++) {
        if (i === j) continue;
        const b = this.bodies[j];
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const minD = (a.radius + b.radius) * 0.72;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < minD * minD && d2 > 1e-5) {
          const d = Math.sqrt(d2);
          const nx = dx / d, ny = dy / d, nz = dz / d;
          const rvx = a.vx - b.vx, rvy = a.vy - b.vy, rvz = a.vz - b.vz;
          const vn = rvx * nx + rvy * ny + rvz * nz;
          if (vn > 0.35) {
            const jImp = (1.38 * vn) / (a.invMass + b.invMass);
            a.vx -= nx * jImp * a.invMass;
            a.vy -= ny * jImp * a.invMass;
            a.vz -= nz * jImp * a.invMass;
            b.vx += nx * jImp * b.invMass;
            b.vy += Math.max(0.8, ny * jImp * b.invMass + 0.65);
            b.vz += nz * jImp * b.invMass;
            b.wx += nz * vn * 0.95;
            b.wz -= nx * vn * 0.95;
            b.awake = true;
            b.knocked = true;
            const sep = (minD - d) * 0.5;
            a.x -= nx * sep; a.z -= nz * sep;
            b.x += nx * sep; b.z += nz * sep;
          }
        }
      }
    }

    // 4c. Integrate Awake Rigid Bodies (Gravity, Quaternion Spin, Floor Bounce & Friction!)
    for (let i = 0; i < nB; i++) {
      const b = this.bodies[i];
      if (!b.awake) continue;
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const q = { x: b.qx, y: b.qy, z: b.qz, w: b.qw };
      quatIntegrateAngVel(q, b.wx, b.wy, b.wz, dt);
      b.qx = q.x; b.qy = q.y; b.qz = q.z; b.qw = q.w;

      // Ground contact & restitution bounce
      const groundY = evalRampHeight(b.x, b.z);
      const minCenterY = groundY + Math.min(b.hx, b.hy, b.hz) * 0.92;
      if (b.y < minCenterY) {
        b.y = minCenterY;
        if (b.vy < -1.8) {
          b.vy *= -0.34;
        } else {
          b.vy = 0.0;
        }
        b.vx *= 0.88;
        b.vz *= 0.88;
        b.wx *= 0.84;
        b.wy *= 0.84;
        b.wz *= 0.84;
      } else {
        b.vx *= 0.996;
        b.vz *= 0.996;
        b.wx *= 0.992;
        b.wy *= 0.992;
        b.wz *= 0.992;
      }

      // Arena perimeter containment
      const rd = Math.hypot(b.x, b.z);
      if (rd > ARENA_RADIUS - 1.5) {
        const nx = b.x / rd, nz = b.z / rd;
        b.x = nx * (ARENA_RADIUS - 1.5);
        b.z = nz * (ARENA_RADIUS - 1.5);
        b.vx *= -0.45;
        b.vz *= -0.45;
      }
    }
  }

  /** Deterministically simulate from t=0 to exact `targetTime` in 60Hz ticks (used by automation!). */
  simulateTo(targetTime) {
    const targetTicks = Math.max(0, Math.round(targetTime / FIXED_DT));
    if (targetTicks < this.tickCount) this.reset();
    while (this.tickCount < targetTicks) {
      this.stepFixed(this.computeAutopilotInput());
    }
    return this.getSummary();
  }

  getSummary() {
    let knockedCount = 0;
    let maxDisp = 0.0;
    let nanCount = 0;
    const c = this.car;
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.z) || !Number.isFinite(c.yaw)) nanCount++;
    for (const b of this.bodies) {
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.z) || !Number.isFinite(b.qw)) nanCount++;
      const d = Math.hypot(b.x - b.initX, b.y - b.initY, b.z - b.initZ);
      if (b.knocked || d > 0.35) knockedCount++;
      if (d > maxDisp) maxDisp = d;
    }
    return {
      time: Number(this.time.toFixed(3)),
      ticks: this.tickCount,
      bodyCount: this.bodies.length,
      pendulumCount: this.pendulums.length,
      carX: Number(c.x.toFixed(2)),
      carY: Number(c.y.toFixed(2)),
      carZ: Number(c.z.toFixed(2)),
      speedMs: Number(c.speed.toFixed(2)),
      speedKmh: Math.round(c.speed * 3.6),
      rpm: c.rpm,
      slipDeg: Number(c.slipDeg.toFixed(1)),
      groundedWheels: c.groundedWheels,
      drifting: c.drifting,
      boosting: c.boosting,
      knockedCount,
      maxDisplacementM: Number(maxDisp.toFixed(2)),
      maxSpeedMs: Number(this.metrics.maxSpeed.toFixed(2)),
      maxSlipDeg: Number(this.metrics.maxSlipDeg.toFixed(1)),
      maxAirborneY: Number(this.metrics.maxAirborneY.toFixed(2)),
      airborneTicks: this.metrics.airborneTicks,
      collisionEvents: this.metrics.collisionEvents,
      skidmarkCount: this.metrics.skidmarkCount,
      nanCount,
    };
  }
}

// Standalone Node CLI Self-Test (`node rigid_body_vehicle_engine.js --self-test`)
if (typeof process !== 'undefined' && process.argv && process.argv.includes('--self-test')) {
  const sim = new PhysicsSandboxWorld();
  let peakDriftT = 0, peakDriftSlip = 0;
  let peakSmashT = 0, peakSmashHits = 0;
  let peakAirT = 0, peakAirY = 0;

  for (let i = 1; i <= 900; i++) {
    sim.stepFixed(sim.computeAutopilotInput());
    if (sim.time >= 2.2 && sim.time <= 4.9 && sim.car.slipDeg > peakDriftSlip) {
      peakDriftSlip = sim.car.slipDeg; peakDriftT = sim.time;
    }
    if (sim.time >= 5.5 && sim.time <= 8.8 && sim.impacts.length >= peakSmashHits) {
      peakSmashHits = Math.max(peakSmashHits, sim.impacts.length);
      if (sim.impacts.length > 0) peakSmashT = sim.time;
    }
    if (sim.time >= 8.0 && sim.car.y > peakAirY) {
      peakAirY = sim.car.y; peakAirT = sim.time;
    }
  }
  const snapEnd = sim.getSummary();
  const checks = {
    zero_nans: snapEnd.nanCount === 0,
    bodies_ge_60: snapEnd.bodyCount >= 60,
    drift_slip_ok: snapEnd.maxSlipDeg >= 10.0 && snapEnd.skidmarkCount >= 20,
    monolith_knockover_ok: snapEnd.knockedCount >= 10 && snapEnd.maxDisplacementM >= 2.0 && snapEnd.collisionEvents >= 10,
    ramp_airborne_jump_ok: snapEnd.maxAirborneY >= 3.6 && snapEnd.airborneTicks >= 20,
  };
  const allOk = Object.values(checks).every(Boolean);
  console.log(JSON.stringify({
    self_test_ok: allOk,
    checks,
    peak_moments: {
      peak_drift_t: Number(peakDriftT.toFixed(2)),
      peak_drift_slip_deg: Number(peakDriftSlip.toFixed(1)),
      peak_smash_t: Number(peakSmashT.toFixed(2)),
      peak_air_t: Number(peakAirT.toFixed(2)),
      peak_air_y: Number(peakAirY.toFixed(2)),
    },
    end_15_0s: snapEnd,
  }, null, 2));
  process.exit(allOk ? 0 : 1);
}
