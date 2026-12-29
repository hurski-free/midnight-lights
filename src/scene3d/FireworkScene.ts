import { sampleBiomeAt, type BiomeSample } from '../data/planetMap';
import type { ShellId } from '../types/fireworks';
import type { DistrictArchitecture, LatitudeZone } from '../types/world';
import { buildDistrictMesh } from './CityBuilder';
import { mat4LookAt, mat4Multiply, mat4Perspective } from './mat4';
import { ParticleSystem3D } from './ParticleSystem3D';
import { SCENE_FS_SRC, SCENE_VS_SRC } from './sceneShaders';

export class FireworkScene {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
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

  private skyRgb = [0.02, 0.04, 0.08];
  private dayFactor = 0;
  private sunDir = [0.3, 0.85, 0.4];
  private burstPos = new Array(0, 0, 0);
  private burstCol = new Array(0, 0, 0);
  private burstIntensity = 0;

  private particles = new ParticleSystem3D();
  private rockets: {
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    timer: number; trailTimer: number; shellId: ShellId;
  }[] = [];
  private launchOrigin = { x: 0, y: 1.0, z: 0 };

  private camYaw = 0.55;
  private camPitch = 0.42;
  private camDist = 68;
  private lookTarget = new Array(0, 22, 0);;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    const gl = this.canvas.getContext('webgl', { antialias: true });
    if (!gl) throw new Error('WebGL не поддерживается');
    this.gl = gl;

    this.program = this.createProgram(SCENE_VS_SRC, SCENE_FS_SRC);
    this.cityPosBuf = gl.createBuffer()!;
    this.cityNormBuf = gl.createBuffer()!;
    this.cityColBuf = gl.createBuffer()!;
    this.partPosBuf = gl.createBuffer()!;
    this.partColBuf = gl.createBuffer()!;
    this.uMvpLoc = gl.getUniformLocation(this.program, 'uMvp')!;
    this.uBurstPosLoc = gl.getUniformLocation(this.program, 'uBurstPos')!;
    this.uBurstColLoc = gl.getUniformLocation(this.program, 'uBurstCol')!;
    this.uSkyColLoc = gl.getUniformLocation(this.program, 'uSkyCol')!;
    this.uDayFactorLoc = gl.getUniformLocation(this.program, 'uDayFactor')!;
    this.uSunDirLoc = gl.getUniformLocation(this.program, 'uSunDir')!;
    this.uPointLoc = gl.getUniformLocation(this.program, 'uPointSize')!;
    this.aPosLoc = gl.getAttribLocation(this.program, 'aPos');
    this.aNormLoc = gl.getAttribLocation(this.program, 'aNorm');
    this.aColLoc = gl.getAttribLocation(this.program, 'aCol');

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

  loadDistrict(arch: DistrictArchitecture, xNorm: number, yNorm: number): void {
    const biome = sampleBiomeAt(xNorm, yNorm);
    const city = buildDistrictMesh(arch, biome);
    this.cityPos = city.pos;
    this.cityNorm = city.norm;
    this.cityCol = city.col;
    this.cityVertCount = city.count;
    this.citySolidVertCount = city.solidCount;
    this.uploadCityBuffers();
    this.launchOrigin = { x: arch.launchPos.x, y: 0.15, z: arch.launchPos.z };
    this.lookTarget = new Array(arch.launchPos.x, 22, arch.launchPos.z);
  }

  setEnvironment(lightMult: number, latitude: LatitudeZone, localHour = 12, yNorm = 0.5): void {
    const dayFactor = Math.max(0, Math.min(1, (1 - lightMult) / 0.8));
    this.dayFactor = dayFactor;

    const hourAngle = ((localHour - 12) / 12) * Math.PI;
    const sunX = -Math.sin(hourAngle);
    const sunY = Math.max(0.06, Math.cos(hourAngle));
    const sunZ = (0.5 - yNorm) * 2.2;
    const len = Math.hypot(sunX, sunY, sunZ) || 1;
    this.sunDir = [sunX / len, sunY / len, sunZ / len];

    const baseR = 0.02;
    const baseG = latitude === 'north' ? 0.06 : 0.04;
    const baseB = latitude === 'south' ? 0.11 : 0.09;
    this.skyRgb = [baseR + dayFactor * 0.44, baseG + dayFactor * 0.66, baseB + dayFactor * 0.86];
  }

  launch(shellId: ShellId): void {
    this.rockets.push({
      x: this.launchOrigin.x, y: this.launchOrigin.y + 0.5, z: this.launchOrigin.z,
      vx: (Math.random() - 0.5) * 6.5, vy: 34 + Math.random() * 8, vz: (Math.random() - 0.5) * 6.5,
      timer: 1.15 + Math.random() * 0.25, trailTimer: 0, shellId
    });
  }

  resize(): void {
    const w = Math.max(1, this.canvas.parentElement?.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.parentElement?.clientHeight || window.innerHeight);
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl.viewport(0, 0, w, h);
  }

  updateAndRender(dt: number, elapsed: number, onExplode?: () => void): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      r.vy -= 9.5 * dt; r.timer -= dt; r.trailTimer += dt;
      if (r.trailTimer >= 0.025) {
        r.trailTimer = 0;
        this.particles.spawnParticle(r.x, r.y, r.z, (Math.random() - 0.5) * 1.5, -2, (Math.random() - 0.5) * 1.5, 0xffaa44, 0.35, 0.94);
      }
      if (r.timer <= 0) {
        const hex = this.particles.detonate(r.x, r.y, r.z, r.shellId);
        this.burstPos = [r.x, r.y, r.z];
        this.burstCol = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
        this.burstIntensity = 1.0;
        if (onExplode) onExplode();
        this.rockets.splice(i, 1);
      }
    }

    this.particles.update(dt, elapsed);
    this.burstIntensity = Math.max(0, this.burstIntensity - dt * 1.4);

    const gl = this.gl;
    gl.clearColor(this.skyRgb[0], this.skyRgb[1], this.skyRgb[2], 1.0);
    gl.clearStencil(0);
    gl.stencilMask(0xff);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);

    gl.uniformMatrix4fv(this.uMvpLoc, false, this.computeMvp());
    gl.uniform3fv(this.uBurstPosLoc, this.burstPos);
    gl.uniform3f(this.uBurstColLoc, this.burstCol[0] * this.burstIntensity, this.burstCol[1] * this.burstIntensity, this.burstCol[2] * this.burstIntensity);
    gl.uniform3f(this.uSkyColLoc, this.skyRgb[0], this.skyRgb[1], this.skyRgb[2]);
    gl.uniform1f(this.uDayFactorLoc, this.dayFactor);
    gl.uniform3f(this.uSunDirLoc, this.sunDir[0], this.sunDir[1], this.sunDir[2]);
    this.drawBuffers();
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

    const partCount = this.particles.positions.length / 3;
    if (partCount > 0) {
      gl.disableVertexAttribArray(this.aNormLoc);
      gl.vertexAttrib3f(this.aNormLoc, 0, 1, 0);
      gl.uniform1f(this.uPointLoc, 5.5);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partPosBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.particles.positions, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.aPosLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.partColBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.particles.colors, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.aColLoc, 4, gl.FLOAT, false, 0, 0);

      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, partCount);
      gl.depthMask(true);
    }
  }

  private computeMvp(): Float32Array {
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const tx = this.lookTarget[0], ty = this.lookTarget[1], tz = this.lookTarget[2];
    const ex = tx + Math.cos(this.camPitch) * Math.sin(this.camYaw) * this.camDist;
    const ey = ty + Math.sin(this.camPitch) * this.camDist;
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
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.camYaw -= dx * 0.007;
      this.camPitch = Math.max(0.08, Math.min(1.25, this.camPitch + dy * 0.007));
    });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = Math.max(25, Math.min(180, this.camDist + e.deltaY * 0.05));
    }, { passive: false });
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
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