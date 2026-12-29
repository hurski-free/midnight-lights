import { SHELL_CATALOG, type ShellId } from '../types/fireworks';

const MAX_3D_PARTICLES = 3600;

export class ParticleSystem3D {
  readonly positions = new Float32Array(MAX_3D_PARTICLES * 3);
  readonly colors = new Float32Array(MAX_3D_PARTICLES * 4);
  private vx = new Float32Array(MAX_3D_PARTICLES);
  private vy = new Float32Array(MAX_3D_PARTICLES);
  private vz = new Float32Array(MAX_3D_PARTICLES);
  private life = new Float32Array(MAX_3D_PARTICLES);
  private maxLife = new Float32Array(MAX_3D_PARTICLES);
  private drag = new Float32Array(MAX_3D_PARTICLES);
  private strobe = new Uint8Array(MAX_3D_PARTICLES);
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX_3D_PARTICLES; i++) {
      this.positions[i * 3 + 1] = -999;
    }
  }

  spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    colorHex: number, life: number, drag = 0.985, isStrobe = false
  ): void {
    const i = this.cursor;
    const i3 = i * 3;
    const i4 = i * 4;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;

    this.colors[i4] = ((colorHex >> 16) & 255) / 255;
    this.colors[i4 + 1] = ((colorHex >> 8) & 255) / 255;
    this.colors[i4 + 2] = (colorHex & 255) / 255;
    this.colors[i4 + 3] = 1.0;

    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = drag;
    this.strobe[i] = isStrobe ? 1 : 0;
    this.cursor = (this.cursor + 1) % MAX_3D_PARTICLES;
  }

  detonate(x: number, y: number, z: number, shellId: ShellId): number {
    const spec = SHELL_CATALOG.find((s) => s.id === shellId) || SHELL_CATALOG[0];
    const count = spec.particleCount;
    const primaryColor = spec.colors[Math.floor(Math.random() * spec.colors.length)];
    const secondaryColor = spec.colors[(spec.colors.indexOf(primaryColor) + 1) % spec.colors.length];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let n = 0; n < count; n++) {
      const t = (n + 0.5) / count;
      const phi = Math.acos(1 - 2 * t) + (Math.random() - 0.5) * 0.08;
      const theta = goldenAngle * n + (Math.random() - 0.5) * 0.12;

      let dx = Math.sin(phi) * Math.cos(theta);
      let dy = Math.cos(phi);
      let dz = Math.sin(phi) * Math.sin(theta);

      if (shellId === 'saturn_ring' && n > count * 0.65) {
        const ringA = ((n - count * 0.65) / (count * 0.35)) * Math.PI * 2;
        dx = Math.cos(ringA) * 1.45;
        dy = Math.sin(ringA) * 0.35;
        dz = Math.sin(ringA) * 1.45;
      }

      const speed =
        shellId === 'weeping_willow'
          ? 16 + Math.random() * 8
          : shellId === 'chrysanthemum'
          ? 24 + Math.random() * 10
          : 20 + Math.random() * 9;

      const life = shellId === 'weeping_willow' ? 3.2 : shellId === 'chrysanthemum' ? 2.5 : 1.9;
      const drag = shellId === 'weeping_willow' ? 0.965 : 0.982;
      const col = n % 3 === 0 ? secondaryColor : primaryColor;
      const isStrobe = shellId === 'strobe_finale' && n % 4 === 0;

      this.spawnParticle(x, y, z, dx * speed, dy * speed, dz * speed, col, life, drag, isStrobe);
    }

    return primaryColor;
  }

  update(dt: number, elapsed: number): void {
    for (let i = 0; i < MAX_3D_PARTICLES; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      if (this.life[i] > 0) {
        this.life[i] -= dt;
        const d = Math.pow(this.drag[i], dt * 60);
        this.vx[i] *= d;
        this.vy[i] = this.vy[i] * d - 7.8 * dt;
        this.vz[i] *= d;

        this.positions[i3] += this.vx[i] * dt;
        this.positions[i3 + 1] += this.vy[i] * dt;
        this.positions[i3 + 2] += this.vz[i] * dt;

        const ratio = Math.max(0, this.life[i] / this.maxLife[i]);
        const flash = this.strobe[i] ? (Math.sin(elapsed * 42 + i) > 0 ? 1.0 : 0.15) : 1.0;
        this.colors[i4 + 3] = Math.min(1, ratio * 1.4) * flash;
      } else {
        this.positions[i3 + 1] = -999;
        this.colors[i4 + 3] = 0;
      }
    }
  }
}
