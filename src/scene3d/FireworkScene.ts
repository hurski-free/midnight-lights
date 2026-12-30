import { sampleBiomeAt, type BiomeSample } from '../data/planetMap';
import { SHELL_CATALOG, type RocketTrailId, type ShellId } from '../types/fireworks';
import type { DistrictArchitecture, LatitudeZone, WeatherHazard } from '../types/world';
import { buildDistrictMesh, type CityMeshData } from './CityBuilder';
import { mat4LookAt, mat4Multiply, mat4Perspective } from './mat4';
import { MAX_3D_PARTICLES, ParticleSystem3D } from './ParticleSystem3D';
import { SCENE_FS_SRC, SCENE_VS_SRC, SKY_FS_SRC, SKY_VS_SRC } from './sceneShaders';
import { Starfield } from './Starfield';
import { WeatherParticles3D } from './WeatherParticles3D';

export class FireworkScene {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private skyProgram: WebGLProgram;
  private skyQuadBuf: WebGLBuffer;
  private cityPosBuf: WebGLBuffer;
  private cityNormBuf: WebGLBuffer;
  private cityColBuf: WebGLBuffer;
  private partPosBuf: WebGLBuffer;
  private partColBuf: WebGLBuffer;

  private uMvpLoc: WebGLUniformLocation;
  private uBurstPosLoc: WebGLUniformLocation;
  private uBurstColLoc: WebGLUniformLocation;
  private uSkyColLoc: WebGLUniformLocation;
  private uDayFactorLoc: WebGLUniformLocation;
  private uCloudCoverLoc: WebGLUniformLocation;
  private uSunDirLoc: WebGLUniformLocation;
  private uPointLoc: WebGLUniformLocation;
  private aPosLoc: number;
  private aNormLoc: number;
  private aColLoc: number;

  private cityPos: Float32Array;
  private cityNorm: Float32Array;
  private cityCol: Float32Array;
  private cityVertCount = 0;
  private citySolidVertCount = 0;
  private currentCityId = '';
  private meshCache = new Map<string, CityMeshData>();

  private skyRgb = [0.02, 0.04, 0.08];
  private dayFactor = 0;
  private activeWeather: WeatherHazard = 'clear';
  private lightningFlash = 0;
  private lightningTimer = 3.2;
  private cloudCover = 0.08;
  private targetCloudCover = 0.08;
  private cloudDrift = [0, 0];
  private windDir = [0.95, 0.3];
  private windSpeed = 0.003;
  private sunDir = [0.3, 0.85, 0.4];
  private sunSkyDir = [0.3, 0.85, 0.4];
  private starfield!: Starfield;
  private weatherParticles!: WeatherParticles3D;
  
  private burstPos = new Array(0, 0, 0);
  private burstCol = new Array(0, 0, 0);
  private burstIntensity = 0;
  private particles = new ParticleSystem3D();
  private rockets: {
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    timer: number; trailTimer: number; spinAngle: number;
    shellId: ShellId; trailId: RocketTrailId | null;
    trailColA: number; trailColB: number;
  }[] = [];
  private launchOrigin = { x: 0, y: 1.0, z: 0 };

  private camYaw = 0.55;
  private camPitch = 0.42;
  private camDist = 68;
  private lookTarget = new Array(0, 22, 0);;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private onPointerUpBound = () => { this.dragging = false; };
  private onPointerMoveBound = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.camYaw -= dx * 0.007;
    this.camPitch = Math.max(-0.42, Math.min(1.25, this.camPitch + dy * 0.007));
  };

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    const gl = this.canvas.getContext('webgl', { antialias: true });
    if (!gl) throw new Error('WebGL не поддерживается');
    this.gl = gl;

    this.program = this.createProgram(SCENE_VS_SRC, SCENE_FS_SRC);
    this.skyProgram = this.createProgram(SKY_VS_SRC, SKY_FS_SRC);
    this.skyQuadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.cityPosBuf = gl.createBuffer()!;
    this.cityNormBuf = gl.createBuffer()!;
    this.cityColBuf = gl.createBuffer()!;
    this.partPosBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_3D_PARTICLES * 3 * 4, gl.DYNAMIC_DRAW);
    this.partColBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_3D_PARTICLES * 4 * 4, gl.DYNAMIC_DRAW);
    this.uMvpLoc = gl.getUniformLocation(this.program, 'uMvp')!;
    this.uBurstPosLoc = gl.getUniformLocation(this.program, 'uBurstPos')!;
    this.uBurstColLoc = gl.getUniformLocation(this.program, 'uBurstCol')!;
    this.uSkyColLoc = gl.getUniformLocation(this.program, 'uSkyCol')!;
    this.uDayFactorLoc = gl.getUniformLocation(this.program, 'uDayFactor')!;
    this.uCloudCoverLoc = gl.getUniformLocation(this.program, 'uCloudCover')!;
    this.uSunDirLoc = gl.getUniformLocation(this.program, 'uSunDir')!;
    this.uPointLoc = gl.getUniformLocation(this.program, 'uPointSize')!;
    this.aPosLoc = gl.getAttribLocation(this.program, 'aPos');
    this.aNormLoc = gl.getAttribLocation(this.program, 'aNorm');
    this.aColLoc = gl.getAttribLocation(this.program, 'aCol');
    this.starfield = new Starfield(gl);
    this.weatherParticles = new WeatherParticles3D(gl);

    const defaultArch: DistrictArchitecture = {
      seed: 1, layout: 'village', launchPos: { x: 0, y: 0.6, z: 0 }, maxHeight: 12, density: 1
    };
    const defaultBiome: BiomeSample = sampleBiomeAt(0.5, 0.5);
    const city = buildDistrictMesh(defaultArch, defaultBiome);
    this.cityPos = city.pos;
    this.cityNorm = city.norm;
    this.cityCol = city.col;
    this.cityVertCount = city.count;
    this.citySolidVertCount = city.solidCount;
    this.uploadCityBuffers();

    this.bindCameraControls(this.canvas);
    this.resize();
  }

  private uploadCityBuffers(): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.cityPos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.cityNorm, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.cityCol, gl.STATIC_DRAW);
  }

  private getCacheKey(arch: DistrictArchitecture, xNorm: number, yNorm: number): string {
    if (arch.cityId) {
      return `city:${arch.cityId}:${arch.tier || ''}:${arch.layout}:${xNorm.toFixed(3)}:${yNorm.toFixed(3)}`;
    }
    return `${arch.seed}:${arch.tier || ''}:${arch.layout}:${arch.population || 0}:${xNorm.toFixed(3)}:${yNorm.toFixed(3)}`;
  }

  hasCachedDistrict(arch: DistrictArchitecture, xNorm: number, yNorm: number): boolean {
    return this.meshCache.has(this.getCacheKey(arch, xNorm, yNorm));
  }

  clearPyrotechnics(): void {
    this.rockets.length = 0;
    this.particles.clear();
    this.burstIntensity = 0;
  }

  private applyCityMesh(city: CityMeshData, arch: DistrictArchitecture): void {
    const nextCityId = arch.cityId || '';
    if (nextCityId !== this.currentCityId) {
      this.clearPyrotechnics();
      this.currentCityId = nextCityId;
    }
    this.cityPos = city.pos;
    this.cityNorm = city.norm;
    this.cityCol = city.col;
    this.cityVertCount = city.count;
    this.citySolidVertCount = city.solidCount;
    this.uploadCityBuffers();
    this.launchOrigin = { x: arch.launchPos.x, y: 0.15, z: arch.launchPos.z };
    this.lookTarget = new Array(arch.launchPos.x, 22, arch.launchPos.z);
  }

  prebuildDistrict(arch: DistrictArchitecture, xNorm: number, yNorm: number): void {
    const key = this.getCacheKey(arch, xNorm, yNorm);
    if (this.meshCache.has(key)) return;
    const city = buildDistrictMesh(arch, sampleBiomeAt(xNorm, yNorm));
    this.meshCache.set(key, city);
  }

  loadDistrict(arch: DistrictArchitecture, xNorm: number, yNorm: number): void {
    const key = this.getCacheKey(arch, xNorm, yNorm);
    let city = this.meshCache.get(key);
    if (!city) {
      city = buildDistrictMesh(arch, sampleBiomeAt(xNorm, yNorm));
      this.meshCache.set(key, city);
    }
    this.applyCityMesh(city, arch);
  }

  async loadDistrictWithProgress(
    arch: DistrictArchitecture,
    xNorm: number,
    yNorm: number,
    onProgress: (pct: number, stepLabel: string) => void
  ): Promise<void> {
    const key = this.getCacheKey(arch, xNorm, yNorm);
    const cached = this.meshCache.get(key);
    if (cached) {
      this.applyCityMesh(cached, arch);
      return;
    }
    const waitFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 16)));
    onProgress(18, 'Анализ биома и рельефа...');
    await waitFrame();
    const biome = sampleBiomeAt(xNorm, yNorm);
    onProgress(52, 'Планировка улиц, площадей и застройки...');
    await waitFrame();
    const city = buildDistrictMesh(arch, biome);
    this.meshCache.set(key, city);
    onProgress(84, 'Загрузка геометрии в видеопамять...');
    await waitFrame();
    this.applyCityMesh(city, arch);
    onProgress(100, 'Готово');
    await waitFrame();
  }

  setEnvironment(
    lightMult: number, latitude: LatitudeZone, localHour = 12, yNorm = 0.5,
    weather: WeatherHazard = 'clear', cloudDensity = 0, windVx = 0.003, windVy = 0.001
  ): void {
    this.activeWeather = weather;
    const dayFactor = Math.max(0, Math.min(1, (1 - lightMult) / 0.8));
    this.dayFactor = dayFactor;

    const wMag = Math.hypot(windVx, windVy);
    if (wMag > 1e-6) {
      this.windDir = [windVx / wMag, windVy / wMag];
      this.windSpeed = wMag;
    }

    const minCover =
      weather === 'blizzard' || weather === 'thunderstorm'
        ? 0.88
        : weather === 'cloudy'
          ? 0.54
          : 0.04;
    const maxCover = weather === 'clear' ? 0.14 : 0.96;
    this.targetCloudCover = Math.max(minCover, Math.min(maxCover, cloudDensity * 1.25));

    const hourAngle = ((localHour - 12) / 12) * Math.PI;
    const latAngle = (0.5 - yNorm) * Math.PI * 0.82;
    const cosLat = Math.max(0.24, Math.cos(latAngle));
    const sinLat = Math.sin(latAngle);

    const sunX = -Math.sin(hourAngle) * cosLat;
    const rawSunY = Math.cos(hourAngle) * cosLat;
    const sunZ = sinLat * (0.65 + 0.35 * Math.cos(hourAngle));

    const skyLen = Math.hypot(sunX, rawSunY, sunZ) || 1;
    this.sunSkyDir = [sunX / skyLen, rawSunY / skyLen, sunZ / skyLen];

    const clampedY = Math.max(0.04, rawSunY);
    const len = Math.hypot(sunX, clampedY, sunZ) || 1;
    this.sunDir = [sunX / len, clampedY / len, sunZ / len];

    const baseR = 0.02;
    const baseG = latitude === 'north' ? 0.06 : 0.04;
    const baseB = latitude === 'south' ? 0.11 : 0.09;
    const clearR = baseR + dayFactor * 0.44;
    const clearG = baseG + dayFactor * 0.66;
    const clearB = baseB + dayFactor * 0.86;
    const overcast = 0.12 + dayFactor * 0.46;
    const mute = this.cloudCover * 0.68;
    let sr = clearR * (1 - mute) + overcast * mute;
    let sg = clearG * (1 - mute) + (overcast + 0.02) * mute;
    let sb = clearB * (1 - mute) + (overcast + 0.05) * mute;

    if (weather === 'blizzard') {
      const snowSky = 0.24 + dayFactor * 0.48;
      sr = sr * 0.35 + snowSky * 0.92 * 0.65;
      sg = sg * 0.35 + snowSky * 0.96 * 0.65;
      sb = sb * 0.35 + (snowSky + 0.06) * 0.65;
    } else if (weather === 'thunderstorm') {
      sr = sr * 0.55 + this.lightningFlash * 0.42;
      sg = sg * 0.58 + this.lightningFlash * 0.46;
      sb = sb * 0.68 + this.lightningFlash * 0.58;
    }

    this.skyRgb = [sr, sg, sb];
  }

  getCameraMetrics(wx: number, wy: number, wz: number): { dist: number; pan: number } {
    const tx = this.lookTarget[0], ty = this.lookTarget[1], tz = this.lookTarget[2];
    const ex = tx + Math.cos(this.camPitch) * Math.sin(this.camYaw) * this.camDist;
    const ey = Math.max(3.0, ty + Math.sin(this.camPitch) * this.camDist);
    const ez = tz + Math.cos(this.camPitch) * Math.cos(this.camYaw) * this.camDist;

    const dx = wx - ex;
    const dy = wy - ey;
    const dz = wz - ez;
    const dist = Math.hypot(dx, dy, dz) || 1;

    let fx = tx - ex, fz = tz - ez;
    const fLen = Math.hypot(fx, fz) || 1;
    fx /= fLen; fz /= fLen;
    const rx = -fz, rz = fx;
    const pan = Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist));
    return { dist, pan };
  }

  launch(
    shellId: ShellId,
    origin?: { x: number; y: number; z: number },
    trailId: RocketTrailId | null = null
  ): { dist: number; pan: number } {
    const pos = origin ?? this.launchOrigin;
    const spec = SHELL_CATALOG.find((s) => s.id === shellId) || SHELL_CATALOG[0];
    const idxA = Math.floor(Math.random() * spec.colors.length);
    const trailColA = spec.colors[idxA];
    const trailColB = spec.colors[(idxA + 1) % spec.colors.length];
    const spreadAngle = Math.random() * Math.PI * 2;
    const spreadSpeed = 6.5 + Math.random() * 11.5;
    this.rockets.push({
      x: pos.x, y: pos.y + 0.5, z: pos.z,
      vx: Math.cos(spreadAngle) * spreadSpeed,
      vy: 50 + Math.random() * 10,
      vz: Math.sin(spreadAngle) * spreadSpeed,
      timer: 1.45 + Math.random() * 0.25, trailTimer: 0, spinAngle: Math.random() * Math.PI * 2,
      shellId, trailId, trailColA, trailColB
    });
    return this.getCameraMetrics(pos.x, pos.y + 0.5, pos.z);
  }

  resize(): void {
    const w = Math.max(1, this.canvas.parentElement?.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.parentElement?.clientHeight || window.innerHeight);
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  updateAndRender(
    dt: number,
    elapsed: number,
    onExplode?: (shellId: ShellId, distance: number, pan: number) => void
  ): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const prevX = r.x;
      const prevY = r.y;
      const prevZ = r.z;
      const prevSpin = r.spinAngle;

      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      r.vy -= 9.5 * dt; r.timer -= dt; r.trailTimer += dt;
      r.spinAngle += dt * 20.0;

      // Светящаяся головка летящего снаряда
      this.particles.spawnParticle(
        r.x, r.y, r.z,
        r.vx * 0.08, r.vy * 0.08, r.vz * 0.08,
        0xfff2cc, 0.055, 0.9, false, 0
      );

      if (r.trailId === 'color_stream') {
        const steps = Math.max(1, Math.min(14, Math.ceil(dt / 0.002)));
        for (let s = 0; s < steps; s++) {
          const frac = (s + 0.5) / steps;
          const sx = prevX + (r.x - prevX) * frac;
          const sy = prevY + (r.y - prevY) * frac;
          const sz = prevZ + (r.z - prevZ) * frac;
          this.particles.spawnParticle(
            sx, sy, sz,
            (Math.random() - 0.5) * 1.9, -1.8 + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.9,
            s % 2 === 0 ? r.trailColA : r.trailColB, 0.45, 0.94, false, 4.2, 0, 1
          );
        }
      } else if (r.trailId === 'sparkle_flash') {
        const steps = Math.max(1, Math.min(16, Math.ceil(dt / 0.0016)));
        for (let s = 0; s < steps; s++) {
          const frac = (s + 0.5) / steps;
          const sx = prevX + (r.x - prevX) * frac;
          const sy = prevY + (r.y - prevY) * frac;
          const sz = prevZ + (r.z - prevZ) * frac;
          const sparkCol = s % 2 === 0 ? 0xffffff : r.trailColB;
          this.particles.spawnParticle(
            sx + (Math.random() - 0.5) * 0.45,
            sy + (Math.random() - 0.5) * 0.45,
            sz + (Math.random() - 0.5) * 0.45,
            (Math.random() - 0.5) * 12.5, -4.5 - Math.random() * 6.5, (Math.random() - 0.5) * 12.5,
            sparkCol, 0.16, 0.91, true, 6.0, 0, 2
          );
        }
      } else if (r.trailId === 'double_spiral') {
        const steps = Math.max(1, Math.min(12, Math.ceil(dt / 0.0022)));
        const sideSpeed = 2.3;
        const offsetR = 0.14;
        for (let s = 0; s < steps; s++) {
          const frac = (s + 0.5) / steps;
          const sx = prevX + (r.x - prevX) * frac;
          const sy = prevY + (r.y - prevY) * frac;
          const sz = prevZ + (r.z - prevZ) * frac;
          const ang = prevSpin + (r.spinAngle - prevSpin) * frac;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          this.particles.spawnParticle(
            sx + cosA * offsetR, sy, sz + sinA * offsetR,
            cosA * sideSpeed, -1.2, sinA * sideSpeed,
            r.trailColA, 0.48, 0.93, false, 3.2, 0, 1
          );
          this.particles.spawnParticle(
            sx - cosA * offsetR, sy, sz - sinA * offsetR,
            -cosA * sideSpeed, -1.2, -sinA * sideSpeed,
            r.trailColB, 0.48, 0.93, false, 3.2, 0, 1
          );
        }
      }

      if (r.timer <= 0) {
        const hex = this.particles.detonate(r.x, r.y, r.z, r.shellId);
        this.burstPos = [r.x, r.y, r.z];
        this.burstCol = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
        this.burstIntensity = 1.0;
        if (onExplode) {
          const { dist, pan } = this.getCameraMetrics(r.x, r.y, r.z);
          onExplode(r.shellId, dist, pan);
        }
        this.rockets.splice(i, 1);
      }
    }

    this.particles.update(dt, elapsed);
    this.burstIntensity = Math.max(0, this.burstIntensity - dt * 1.8);
    this.cloudCover += (this.targetCloudCover - this.cloudCover) * Math.min(1, dt * 0.45);
    const windBoost = this.activeWeather === 'blizzard' ? 1.85 : this.activeWeather === 'thunderstorm' ? 1.45 : 1.0;
    const driftScale = Math.max(0.018, Math.min(0.11, this.windSpeed * 11.5 * windBoost));
    this.cloudDrift[0] += this.windDir[0] * driftScale * dt;
    this.cloudDrift[1] += this.windDir[1] * driftScale * dt;

    if (this.activeWeather === 'thunderstorm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 2.4 + Math.random() * 5.2;
        const angle = Math.random() * Math.PI * 2;
        this.burstPos = [
          this.lookTarget[0] + Math.cos(angle) * 55,
          68,
          this.lookTarget[2] + Math.sin(angle) * 55
        ];
        this.burstCol = [0.72, 0.84, 1.0];
        this.burstIntensity = 1.15;
      } else {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.2);
      }
    } else {
      this.lightningFlash = 0;
    }

    this.weatherParticles.update(
      dt,
      elapsed,
      this.activeWeather,
      this.windDir,
      this.lookTarget[0],
      this.lookTarget[2],
      this.dayFactor
    );

    const gl = this.gl;
    gl.clearColor(this.skyRgb[0], this.skyRgb[1], this.skyRgb[2], 1.0);
    gl.clearStencil(0);
    gl.stencilMask(0xff);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.drawSky(elapsed);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);

    const mvp = this.computeMvp();
    gl.uniformMatrix4fv(this.uMvpLoc, false, mvp);
    gl.uniform3fv(this.uBurstPosLoc, this.burstPos);
    gl.uniform3f(this.uBurstColLoc, this.burstCol[0] * this.burstIntensity, this.burstCol[1] * this.burstIntensity, this.burstCol[2] * this.burstIntensity);
    gl.uniform3f(this.uSkyColLoc, this.skyRgb[0], this.skyRgb[1], this.skyRgb[2]);
    gl.uniform1f(this.uDayFactorLoc, this.dayFactor);
    gl.uniform1f(this.uCloudCoverLoc, this.cloudCover);
    gl.uniform3f(this.uSunDirLoc, this.sunDir[0], this.sunDir[1], this.sunDir[2]);
    this.starfield.render(
      this.aPosLoc, this.aNormLoc, this.aColLoc, this.uPointLoc,
      this.dayFactor, this.cloudCover, elapsed
    );
    this.drawBuffers();
    this.weatherParticles.render(this.aPosLoc, this.aNormLoc, this.aColLoc, this.uPointLoc);
  }

  private drawBuffers(): void {
    const gl = this.gl;
    gl.uniform1f(this.uPointLoc, 0.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityPosBuf);
    gl.enableVertexAttribArray(this.aPosLoc);
    gl.vertexAttribPointer(this.aPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityNormBuf);
    gl.enableVertexAttribArray(this.aNormLoc);
    gl.vertexAttribPointer(this.aNormLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.cityColBuf);
    gl.enableVertexAttribArray(this.aColLoc);
    gl.vertexAttribPointer(this.aColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.drawArrays(gl.TRIANGLES, 0, this.citySolidVertCount);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const shadowCount = this.cityVertCount - this.citySolidVertCount - 6;
    if (shadowCount > 0) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.0, -2.0);
      gl.depthMask(false);

      // Шаг 1: записываем фактор затемнения (1 - shStrength) в альфа-канал буфера
      gl.disable(gl.BLEND);
      gl.colorMask(false, false, false, true);
      gl.drawArrays(gl.TRIANGLES, this.citySolidVertCount, shadowCount);

      // Шаг 2: однократно умножаем цвет поверхности на альфа-канал через один 6-вершинный прямоугольник
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ZERO, gl.DST_ALPHA);
      gl.colorMask(true, true, true, false);
      gl.drawArrays(gl.TRIANGLES, this.cityVertCount - 6, 6);

      gl.colorMask(true, true, true, true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
    }

    const partCount = this.particles.activeCount;
    if (partCount > 0) {
      gl.disableVertexAttribArray(this.aNormLoc);
      gl.vertexAttrib3f(this.aNormLoc, 0, 1, 0);
      gl.uniform1f(this.uPointLoc, 5.5);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particles.positions.subarray(0, partCount * 3));
      gl.vertexAttribPointer(this.aPosLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.partColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particles.colors.subarray(0, partCount * 4));
      gl.vertexAttribPointer(this.aColLoc, 4, gl.FLOAT, false, 0, 0);

      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.drawArrays(gl.POINTS, 0, partCount);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(true);
    }
  }

  private drawSky(elapsed: number): void {
    const gl = this.gl;
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.useProgram(this.skyProgram);

    const tx = this.lookTarget[0], ty = this.lookTarget[1], tz = this.lookTarget[2];
    const ex = tx + Math.cos(this.camPitch) * Math.sin(this.camYaw) * this.camDist;
    const ey = Math.max(3.0, ty + Math.sin(this.camPitch) * this.camDist);
    const ez = tz + Math.cos(this.camPitch) * Math.cos(this.camYaw) * this.camDist;

    let fx = tx - ex, fy = ty - ey, fz = tz - ez;
    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen; fy /= fLen; fz /= fLen;

    let rx = -fz, rz = fx;
    const rLen = Math.hypot(rx, rz) || 1;
    rx /= rLen; rz /= rLen;

    const ux = -fy * rz;
    const uy = fx * rz - fz * rx;
    const uz = fy * rx;

    gl.uniform3f(gl.getUniformLocation(this.skyProgram, 'uCamFwd'), fx, fy, fz);
    gl.uniform3f(gl.getUniformLocation(this.skyProgram, 'uCamRight'), rx, 0, rz);
    gl.uniform3f(gl.getUniformLocation(this.skyProgram, 'uCamUp'), ux, uy, uz);
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uTanHalfFov'), Math.tan((52 * Math.PI) / 360));
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uAspect'), this.canvas.width / Math.max(1, this.canvas.height));
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uTime'), elapsed);
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uDayFactor'), this.dayFactor);
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uCloudCover'), this.cloudCover);
    gl.uniform1f(gl.getUniformLocation(this.skyProgram, 'uIsStorm'), this.activeWeather === 'thunderstorm' ? 1.0 : 0.0);
    gl.uniform2f(gl.getUniformLocation(this.skyProgram, 'uCloudDrift'), this.cloudDrift[0], this.cloudDrift[1]);
    gl.uniform2f(gl.getUniformLocation(this.skyProgram, 'uWindDir'), this.windDir[0], this.windDir[1]);
    gl.uniform3f(gl.getUniformLocation(this.skyProgram, 'uSunDir'), this.sunSkyDir[0], this.sunSkyDir[1], this.sunSkyDir[2]);
    gl.uniform3f(gl.getUniformLocation(this.skyProgram, 'uSkyCol'), this.skyRgb[0], this.skyRgb[1], this.skyRgb[2]);

    const aQuad = gl.getAttribLocation(this.skyProgram, 'aQuad');
    gl.disableVertexAttribArray(this.aPosLoc);
    gl.disableVertexAttribArray(this.aNormLoc);
    gl.disableVertexAttribArray(this.aColLoc);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyQuadBuf);
    gl.enableVertexAttribArray(aQuad);
    gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (aQuad !== this.aPosLoc) gl.disableVertexAttribArray(aQuad);
    gl.depthMask(true);
  }

  private computeMvp(): Float32Array {
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const tx = this.lookTarget[0], ty = this.lookTarget[1], tz = this.lookTarget[2];
    const ex = tx + Math.cos(this.camPitch) * Math.sin(this.camYaw) * this.camDist;
    const ey = Math.max(3.0, ty + Math.sin(this.camPitch) * this.camDist);
    const ez = tz + Math.cos(this.camPitch) * Math.cos(this.camYaw) * this.camDist;

    const proj = mat4Perspective((52 * Math.PI) / 180, aspect, 0.5, 950);
    const view = mat4LookAt([ex, ey, ez], [tx, ty, tz], [0, 1, 0]);
    return mat4Multiply(proj, view);
  }

  private bindCameraControls(el: HTMLElement): void {
    el.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = Math.max(25, Math.min(180, this.camDist + e.deltaY * 0.05));
    }, { passive: false });
  }

  dispose(): void {
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.bindAttribLocation(prog, 0, 'aQuad');
    gl.linkProgram(prog);
    gl.detachShader(prog, vs);
    gl.detachShader(prog, fs);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    return shader;
  }
}