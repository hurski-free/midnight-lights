import type { WeatherHazard } from '../types/world';

const MAX_WEATHER_PARTICLES = 4500;
const BOX_HALF_XZ = 165;
const BOX_MIN_Y = 0.2;
const BOX_MAX_Y = 118;

export class WeatherParticles3D {
  private posBuf: WebGLBuffer;
  private colBuf: WebGLBuffer;
  private positions = new Float32Array(MAX_WEATHER_PARTICLES * 3);
  private colors = new Float32Array(MAX_WEATHER_PARTICLES * 4);
  private speeds = new Float32Array(MAX_WEATHER_PARTICLES);
  private phases = new Float32Array(MAX_WEATHER_PARTICLES);
  private activeCount = 0;
  private currentType: WeatherHazard = 'clear';

  constructor(private gl: WebGLRenderingContext) {
    this.posBuf = gl.createBuffer()!;
    this.colBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.positions.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.colors.byteLength, gl.DYNAMIC_DRAW);
  }

  private seedParticles(type: WeatherHazard, centerX: number, centerZ: number): void {
    this.currentType = type;
    if (type !== 'blizzard' && type !== 'thunderstorm') {
      this.activeCount = 0;
      return;
    }
    this.activeCount = type === 'blizzard' ? 4500 : 3200;
    for (let i = 0; i < this.activeCount; i++) {
      this.positions[i * 3] = centerX + (Math.random() * 2 - 1) * BOX_HALF_XZ;
      this.positions[i * 3 + 1] = BOX_MIN_Y + Math.random() * (BOX_MAX_Y - BOX_MIN_Y);
      this.positions[i * 3 + 2] = centerZ + (Math.random() * 2 - 1) * BOX_HALF_XZ;
      this.speeds[i] = 0.78 + Math.random() * 0.48;
      this.phases[i] = Math.random() * Math.PI * 2;
    }
  }

  update(
    dt: number,
    elapsed: number,
    weather: WeatherHazard,
    windDir: number[],
    centerX: number,
    centerZ: number,
    dayFactor: number
  ): void {
    if (weather !== this.currentType) {
      this.seedParticles(weather, centerX, centerZ);
    }
    if (this.activeCount === 0) return;

    const isSnow = weather === 'blizzard';
    const wx = windDir[0] ?? 0.9;
    const wz = windDir[1] ?? 0.3;

    // При метели ураганный боковой ветер быстро несёт снег под острым углом из облаков по всему городу
    const horizSpeed = isSnow ? 54.0 : 28.0;
    const fallSpeed = isSnow ? 22.0 : 64.0;

    const r = isSnow ? 0.86 + dayFactor * 0.12 : 0.62 + dayFactor * 0.22;
    const g = isSnow ? 0.92 + dayFactor * 0.07 : 0.74 + dayFactor * 0.18;
    const b = isSnow ? 1.0 : 0.92 + dayFactor * 0.08;
    const baseAlpha = isSnow ? 0.82 : 0.48;

    for (let i = 0; i < this.activeCount; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const sp = this.speeds[i];
      const ph = this.phases[i];

      const swirl = isSnow ? Math.sin(elapsed * 3.4 + ph) * 2.8 : 0;
      const perpX = -wz;
      const perpZ = wx;

      let px = this.positions[i3] + (wx * horizSpeed * sp + perpX * swirl) * dt;
      let py = this.positions[i3 + 1] - fallSpeed * sp * dt;
      let pz = this.positions[i3 + 2] + (wz * horizSpeed * sp + perpZ * swirl) * dt;

      if (py < BOX_MIN_Y) {
        py = BOX_MAX_Y - Math.random() * 14.0;
        px = centerX + (Math.random() * 2 - 1) * BOX_HALF_XZ;
        pz = centerZ + (Math.random() * 2 - 1) * BOX_HALF_XZ;
      }

      const dx = px - centerX;
      const dz = pz - centerZ;
      if (dx > BOX_HALF_XZ) px -= BOX_HALF_XZ * 2;
      else if (dx < -BOX_HALF_XZ) px += BOX_HALF_XZ * 2;
      if (dz > BOX_HALF_XZ) pz -= BOX_HALF_XZ * 2;
      else if (dz < -BOX_HALF_XZ) pz += BOX_HALF_XZ * 2;

      this.positions[i3] = px;
      this.positions[i3 + 1] = py;
      this.positions[i3 + 2] = pz;

      const fadeH = Math.min(1, (py - BOX_MIN_Y) / 3.0) * Math.min(1, (BOX_MAX_Y - py) / 5.0);
      this.colors[i4] = r;
      this.colors[i4 + 1] = g;
      this.colors[i4 + 2] = b;
      this.colors[i4 + 3] = baseAlpha * fadeH;
    }
  }

  render(aPosLoc: number, aNormLoc: number, aColLoc: number, uPointLoc: WebGLUniformLocation): void {
    if (this.activeCount === 0) return;
    const gl = this.gl;
    const isSnow = this.currentType === 'blizzard';

    gl.disableVertexAttribArray(aNormLoc);
    gl.vertexAttrib3f(aNormLoc, 0, 1, 0);
    gl.uniform1f(uPointLoc, isSnow ? 5.2 : 3.2);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.positions.subarray(0, this.activeCount * 3));
    gl.enableVertexAttribArray(aPosLoc);
    gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.colors.subarray(0, this.activeCount * 4));
    gl.enableVertexAttribArray(aColLoc);
    gl.vertexAttribPointer(aColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, this.activeCount);
    gl.depthMask(true);
  }
}
