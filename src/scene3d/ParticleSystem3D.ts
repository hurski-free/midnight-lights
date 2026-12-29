import { SHELL_CATALOG, type ShellId } from '../types/fireworks';

export const MAX_3D_PARTICLES = 120000;

// Кривые затухания (из референс-бандла):
// 0: Взрывная звезда (1.5 - x^3 — яркая пересвеченная вспышка, затем быстрое сгорание)
// 1: Гладкий шлейф (1 - smoothstep(x) — бархатистое таяние)
// 2: Строб-искра ((1 - x) * strobe)
// 3: Уголь пальмы/ивы (держит ровный жар и резко гаснет в последние 7.5% жизни)
export type FadeCurve = 0 | 1 | 2 | 3;

interface SubBranch {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  drag: number;
  gravity: number;
  colorHex: number;
  tipHex: number;
  trailLife: number;
  trailSpread: number;
  trailCurve: FadeCurve;
  emberFall: number;
  onEndShell?: ShellId;
}

export class ParticleSystem3D {
  readonly positions = new Float32Array(MAX_3D_PARTICLES * 3);
  readonly colors = new Float32Array(MAX_3D_PARTICLES * 4);
  private baseR = new Float32Array(MAX_3D_PARTICLES);
  private baseG = new Float32Array(MAX_3D_PARTICLES);
  private baseB = new Float32Array(MAX_3D_PARTICLES);
  private vx = new Float32Array(MAX_3D_PARTICLES);
  private vy = new Float32Array(MAX_3D_PARTICLES);
  private vz = new Float32Array(MAX_3D_PARTICLES);
  private life = new Float32Array(MAX_3D_PARTICLES);
  private maxLife = new Float32Array(MAX_3D_PARTICLES);
  private drag = new Float32Array(MAX_3D_PARTICLES);
  private gravity = new Float32Array(MAX_3D_PARTICLES);
  private fadeCurve = new Uint8Array(MAX_3D_PARTICLES);
  private trailMode = new Uint8Array(MAX_3D_PARTICLES);
  private trailTimer = new Float32Array(MAX_3D_PARTICLES);
  private hexColors = new Uint32Array(MAX_3D_PARTICLES);
  private count = 0;
  private subBranches: SubBranch[] = [];

  spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    colorHex: number, life: number, drag = 0.985,
    isStrobe = false, gravity = 7.8, trailMode = 0,
    curve?: FadeCurve
  ): void {
    if (this.count >= MAX_3D_PARTICLES) return;
    const i = this.count++;
    const i3 = i * 3;
    const i4 = i * 4;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;

    const r = ((colorHex >> 16) & 255) / 255;
    const g = ((colorHex >> 8) & 255) / 255;
    const b = (colorHex & 255) / 255;
    this.hexColors[i] = colorHex;
    this.baseR[i] = r;
    this.baseG[i] = g;
    this.baseB[i] = b;
    this.colors[i4] = r;
    this.colors[i4 + 1] = g;
    this.colors[i4 + 2] = b;
    this.colors[i4 + 3] = 1.0;

    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = drag;
    this.gravity[i] = gravity;
    this.fadeCurve[i] = curve !== undefined ? curve : isStrobe ? 2 : 0;
    this.trailMode[i] = trailMode;
    this.trailTimer[i] = Math.random() * 0.04;
  }

  get activeCount(): number {
    return this.count;
  }

  clear(): void {
    this.count = 0;
    this.subBranches.length = 0;
  }

  private removeAt(i: number): void {
    const last = --this.count;
    if (i === last) return;
    const i3 = i * 3, l3 = last * 3;
    this.positions[i3] = this.positions[l3];
    this.positions[i3 + 1] = this.positions[l3 + 1];
    this.positions[i3 + 2] = this.positions[l3 + 2];

    const i4 = i * 4, l4 = last * 4;
    this.colors[i4] = this.colors[l4];
    this.colors[i4 + 1] = this.colors[l4 + 1];
    this.colors[i4 + 2] = this.colors[l4 + 2];
    this.colors[i4 + 3] = this.colors[l4 + 3];

    this.baseR[i] = this.baseR[last];
    this.baseG[i] = this.baseG[last];
    this.baseB[i] = this.baseB[last];

    this.vx[i] = this.vx[last];
    this.vy[i] = this.vy[last];
    this.vz[i] = this.vz[last];
    this.life[i] = this.life[last];
    this.maxLife[i] = this.maxLife[last];
    this.drag[i] = this.drag[last];
    this.gravity[i] = this.gravity[last];
    this.fadeCurve[i] = this.fadeCurve[last];
    this.trailMode[i] = this.trailMode[last];
    this.trailTimer[i] = this.trailTimer[last];
    this.hexColors[i] = this.hexColors[last];
  }

  detonate(x: number, y: number, z: number, shellId: ShellId): number {
    const spec = SHELL_CATALOG.find((s) => s.id === shellId) || SHELL_CATALOG[0];
    const count = spec.particleCount;
    const primaryIdx = Math.floor(Math.random() * spec.colors.length);
    const primaryColor = spec.colors[primaryIdx];
    const secondaryColor = spec.colors[(primaryIdx + 1) % spec.colors.length];
    const tertiaryColor = spec.colors[(primaryIdx + 2) % spec.colors.length];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const tiltAngle = (Math.random() - 0.5) * 0.85;
    const cosT = Math.cos(tiltAngle);
    const sinT = Math.sin(tiltAngle);

    if (shellId === 'palm_tree') {
      // Двухступенчатая пальма по модели референса: 13-17 светящихся комет-ветвей,
      // вылетающих веером вверх-в стороны и непрерывно оставляющих тлеющий шлейф углей
      const frondCount = 13 + Math.floor(Math.random() * 5);
      const baseYaw = Math.random() * Math.PI * 2;
      for (let f = 0; f < frondCount; f++) {
        const yaw = baseYaw + (f / frondCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
        const radialSpeed = 16.5 + Math.random() * 7.5;
        const upSpeed = 17.5 + Math.random() * 6.5;
        const branchCol = f % 4 === 0 ? secondaryColor : 0xffb347;
        this.subBranches.push({
          x,
          y,
          z,
          vx: Math.cos(yaw) * radialSpeed,
          vy: upSpeed,
          vz: Math.sin(yaw) * radialSpeed,
          life: 1.55 + Math.random() * 0.35,
          drag: 0.962 + Math.random() * 0.014,
          gravity: 12.8,
          colorHex: branchCol,
          tipHex: 0xfff1c1,
          trailLife: 1.45,
          trailSpread: 0.32,
          trailCurve: 3,
          emberFall: 1.4
        });
      }

      // Яркая центральная вспышка-корона в точке раскрытия пальмы
      for (let n = 0; n < 90; n++) {
        const a = Math.random() * Math.PI * 2;
        const el = (Math.random() - 0.2) * 1.1;
        const sp = 5 + Math.random() * 9;
        this.spawnParticle(
          x, y, z,
          Math.cos(a) * Math.cos(el) * sp,
          Math.sin(el) * sp + 3.5,
          Math.sin(a) * Math.cos(el) * sp,
          0xffe699,
          0.65 + Math.random() * 0.35,
          0.93,
          false,
          5.0,
          0,
          1
        );
      }
      return 0xffb347;
    }

    if (shellId === 'comet_sphere') {
      const cometCount = 76;
      const innerSpd = 17.5;
      const outerSpd = innerSpd * 1.58;
      for (let v = 0; v < cometCount; v++) {
        const isEven = v % 2 === 0;
        const m = (v * 2) / cometCount - 1 + 1 / cometCount;
        const w = Math.sqrt(Math.max(0, 1 - m * m));
        const b = v * goldenAngle;
        const spd = isEven ? innerSpd + Math.random() * 1.5 : outerSpd + Math.random() * 2.2;
        const col = isEven ? primaryColor : secondaryColor;
        this.subBranches.push({
          x,
          y,
          z,
          vx: w * Math.cos(b) * spd,
          vy: m * spd,
          vz: w * Math.sin(b) * spd,
          life: 1.05 + Math.random() * 0.2,
          drag: 0.915,
          gravity: 3.2,
          colorHex: col,
          tipHex: 0xffffff,
          trailLife: 0.95,
          trailSpread: 0.16,
          trailCurve: 1,
          emberFall: 0.25
        });
      }
      return primaryColor;
    }

    if (shellId === 'ring_bouquet') {
      const subCount = 4;
      const baseA = Math.random() * Math.PI * 2;
      for (let u = 0; u < subCount; u++) {
        const ang = baseA + (u / subCount) * Math.PI * 2;
        const spd = 21 + Math.random() * 5;
        const col = spec.colors[u % spec.colors.length];
        this.subBranches.push({
          x,
          y,
          z,
          vx: Math.cos(ang) * spd,
          vy: 4.5 + Math.random() * 2.5,
          vz: Math.sin(ang) * spd,
          life: 0.68,
          drag: 0.968,
          gravity: 4.2,
          colorHex: col,
          tipHex: 0xfff3b0,
          trailLife: 0.35,
          trailSpread: 0.14,
          trailCurve: 1,
          emberFall: 0.4,
          onEndShell: 'spherical_burst'
        });
      }
      return primaryColor;
    }

    for (let n = 0; n < count; n++) {
      const t = (n + 0.5) / count;
      const phi = Math.acos(1 - 2 * t) + (Math.random() - 0.5) * 0.06;
      const theta = goldenAngle * n + (Math.random() - 0.5) * 0.08;

      let dx = Math.sin(phi) * Math.cos(theta);
      let dy = Math.cos(phi);
      let dz = Math.sin(phi) * Math.sin(theta);

      let speed = 22 + Math.random() * 7;
      let life = 2.0 + Math.random() * 0.35;
      let drag = 0.982;
      let grav = 7.6;
      let col = n % 4 === 0 ? secondaryColor : primaryColor;
      let isStrobe = false;
      let trail = 0;

      if (shellId === 'spherical_burst') {
        const isInner = n % 4 === 0;
        speed = isInner ? 12 + Math.random() * 2.5 : 24 + Math.random() * 3.5;
        col = isInner ? secondaryColor : primaryColor;
        life = 1.9 + Math.random() * 0.3;
      } else if (shellId === 'chrysanthemum') {
        speed = 27 + Math.random() * 7;
        life = 2.5 + Math.random() * 0.4;
        drag = 0.986;
        col = n % 3 === 0 ? 0xffffff : n % 2 === 0 ? primaryColor : secondaryColor;
        trail = n % 2 === 0 ? 1 : 0;
      } else if (shellId === 'saturn_ring') {
        const coreQuota = Math.floor(count * 0.45);
        if (n < coreQuota) {
          speed = 13 + Math.random() * 4;
          col = secondaryColor;
          life = 2.1;
        } else {
          const ringIdx = n - coreQuota;
          const ringTotal = count - coreQuota;
          const ringA = (ringIdx / ringTotal) * Math.PI * 2;
          const band = 1.65 + (ringIdx % 3) * 0.14;
          const rx = Math.cos(ringA) * band;
          const ry = (Math.random() - 0.5) * 0.08;
          const rz = Math.sin(ringA) * band;
          dx = rx * cosT - ry * sinT;
          dy = rx * sinT + ry * cosT;
          dz = rz;
          speed = 22 + Math.random() * 3;
          col = ringIdx % 4 === 0 ? tertiaryColor : primaryColor;
          life = 2.4 + Math.random() * 0.3;
          drag = 0.985;
        }
      } else if (shellId === 'weeping_willow') {
        dy = dy * 0.85 + 0.32;
        speed = 19 + Math.random() * 9;
        life = 3.5 + Math.random() * 0.6;
        drag = 0.956;
        grav = 10.2;
        col = n % 3 === 0 ? 0xffe8a3 : primaryColor;
        trail = n % 2 === 0 ? 2 : 0;
      } else if (shellId === 'strobe_finale') {
        const layer = n % 3;
        speed = layer === 0 ? 31 + Math.random() * 5 : layer === 1 ? 21 + Math.random() * 4 : 12 + Math.random() * 3;
        col = layer === 0 ? 0xffffff : layer === 1 ? primaryColor : tertiaryColor;
        life = 2.6 + Math.random() * 0.5;
        drag = 0.98;
        isStrobe = n % 2 === 0;
      }

      this.spawnParticle(x, y, z, dx * speed, dy * speed, dz * speed, col, life, drag, isStrobe, grav, trail);
    }

    return primaryColor;
  }

  update(dt: number, elapsed: number): void {
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.removeAt(i);
        continue;
      }

      const i3 = i * 3;
      const i4 = i * 4;
      const d = Math.pow(this.drag[i], dt * 60);
      this.vx[i] *= d;
      this.vy[i] = this.vy[i] * d - this.gravity[i] * dt;
      this.vz[i] *= d;

      this.positions[i3] += this.vx[i] * dt;
      this.positions[i3 + 1] += this.vy[i] * dt;
      this.positions[i3 + 2] += this.vz[i] * dt;

      const mode = this.trailMode[i];
      if (mode > 0 && this.life[i] > 0.3) {
        this.trailTimer[i] += dt;
        const step = mode === 2 ? 0.05 : 0.04;
        if (this.trailTimer[i] >= step) {
          this.trailTimer[i] = 0;
          const sparkHex = mode === 2 ? 0xffaa33 : this.hexColors[i];
          const sparkLife = mode === 2 ? 0.65 : 0.45;
          this.spawnParticle(
            this.positions[i3],
            this.positions[i3 + 1],
            this.positions[i3 + 2],
            this.vx[i] * 0.1 + (Math.random() - 0.5) * 1.1,
            this.vy[i] * 0.1 - 0.7,
            this.vz[i] * 0.1 + (Math.random() - 0.5) * 1.1,
            sparkHex,
            sparkLife,
            0.92,
            false,
            3.5,
            0
          );
        }
      }

      const ratio = Math.max(0, this.life[i] / this.maxLife[i]);
      const ageNorm = 1.0 - ratio;
      const curve = this.fadeCurve[i];
      let alpha = ratio;
      if (curve === 0) {
        // Взрывная звезда: 1.5 - x^3 (долго держит пересвеченную яркость, затем сгорает)
        alpha = Math.min(1.0, Math.max(0.0, 1.45 - ageNorm * ageNorm * ageNorm * 1.45));
      } else if (curve === 1) {
        // Гладкий шлейф: 1 - smoothstep(x)
        alpha = 1.0 - ageNorm * ageNorm * (3.0 - 2.0 * ageNorm);
      } else if (curve === 2) {
        // Строб-искра с резким мерцанием
        const blink = (ageNorm * 26.0 + i * 0.17) % 1.0 < 0.5 ? 1.0 : 0.18;
        alpha = ratio * blink;
      } else {
        // Уголь пальмы/ивы: ровное тление до последних 7.5% жизни
        alpha = ratio > 0.075 ? 0.88 : (ratio / 0.075) * 0.88;
      }

      const cool = curve === 1 ? 0.45 + 0.55 * ratio : 0.35 + 0.65 * ratio;
      this.colors[i4] = this.baseR[i] * cool;
      this.colors[i4 + 1] = this.baseG[i] * cool;
      this.colors[i4 + 2] = this.baseB[i] * cool;
      this.colors[i4 + 3] = Math.max(0, Math.min(1, alpha));
      i++;
    }

    this.stepSubBranches(dt);
  }

  private stepSubBranches(dt: number): void {
    const budgetFactor = this.count > MAX_3D_PARTICLES * 0.65 ? 0.45 : 1.0;
    for (let b = this.subBranches.length - 1; b >= 0; b--) {
      const br = this.subBranches[b];
      const px = br.x;
      const py = br.y;
      const pz = br.z;

      const d = Math.pow(br.drag, dt * 60);
      br.vx *= d;
      br.vy = br.vy * d - br.gravity * dt;
      br.vz *= d;

      br.x += br.vx * dt;
      br.y += br.vy * dt;
      br.z += br.vz * dt;
      br.life -= dt;

      this.spawnParticle(
        br.x, br.y, br.z,
        br.vx * 0.05, br.vy * 0.05, br.vz * 0.05,
        br.tipHex,
        0.07,
        0.9,
        false,
        0,
        0,
        0
      );

      const rawSparks = Math.max(2, Math.min(8, Math.ceil((dt / 0.0032) * budgetFactor)));
      for (let s = 0; s < rawSparks; s++) {
        const frac = (s + 0.5) / rawSparks;
        const spread = br.trailSpread + s * 0.05;
        const sx = px + (br.x - px) * frac + (Math.random() - 0.5) * spread;
        const sy = py + (br.y - py) * frac + (Math.random() - 0.5) * spread;
        const sz = pz + (br.z - pz) * frac + (Math.random() - 0.5) * spread;
        const emberLife = br.trailLife * (0.85 + Math.random() * 0.3);
        this.spawnParticle(
          sx, sy, sz,
          (Math.random() - 0.5) * 0.8,
          -br.emberFall * (0.8 + Math.random() * 0.4),
          (Math.random() - 0.5) * 0.8,
          br.colorHex,
          emberLife,
          0.95,
          false,
          br.emberFall,
          0,
          br.trailCurve
        );
      }

      if (br.life <= 0) {
        const endShell = br.onEndShell;
        const bx = br.x, by = br.y, bz = br.z;
        this.subBranches.splice(b, 1);
        if (endShell) {
          this.detonate(bx, by, bz, endShell);
        }
      }
    }
  }
}
