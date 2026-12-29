import { PLANET_TERRAIN } from '../data/planetMap';
import { tCityName } from '../i18n';
import type { WorldState } from '../types/world';
import { MapOverlayRenderer } from './MapOverlayRenderer';
import { MAP_BAKE_FS_SRC, MAP_COMPOSE_FS_SRC, MAP_VS_SRC } from './mapShaders';

export class MapShader {
  private gl: WebGLRenderingContext;
  private bakeProgram: WebGLProgram;
  private composeProgram: WebGLProgram;
  private terrainTex: WebGLTexture;
  private overlayTex: WebGLTexture;
  private terrainFbo: WebGLFramebuffer;
  private terrainDirty = true;

  private overlay = new MapOverlayRenderer();
  private lastOverlayTime = -1;
  private lastOverlayHash = 0;
  private lastOverlayLang = '';
  private lastOverlaySelectedId: string | null = null;
  private lastOverlayHoveredId: string | null = null;
  private overlayDirty = true;

  private uComposeResLoc: WebGLUniformLocation;
  private uTimeLoc: WebGLUniformLocation;
  private uSolarLoc: WebGLUniformLocation;
  private uTerrainLoc: WebGLUniformLocation;
  private uOverlayLoc: WebGLUniformLocation;
  private uCloudsLoc: WebGLUniformLocation;
  private uCloudMetaLoc: WebGLUniformLocation;
  private uColdLatLoc: WebGLUniformLocation;
  private cloudVecs = new Float32Array(64);
  private cloudMeta = new Float32Array(64);

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL недоступен для рендера карты');
    this.gl = gl;

    this.bakeProgram = this.createProgram(MAP_VS_SRC, MAP_BAKE_FS_SRC);
    this.composeProgram = this.createProgram(MAP_VS_SRC, MAP_COMPOSE_FS_SRC);

    this.uComposeResLoc = gl.getUniformLocation(this.composeProgram, 'uRes')!;
    this.uTimeLoc = gl.getUniformLocation(this.composeProgram, 'uTime')!;
    this.uSolarLoc = gl.getUniformLocation(this.composeProgram, 'uSolar')!;
    this.uTerrainLoc = gl.getUniformLocation(this.composeProgram, 'uTerrain')!;
    this.uOverlayLoc = gl.getUniformLocation(this.composeProgram, 'uOverlay')!;
    this.uCloudsLoc = gl.getUniformLocation(this.composeProgram, 'uClouds')!;
    this.uCloudMetaLoc = gl.getUniformLocation(this.composeProgram, 'uCloudMeta')!;
    this.uColdLatLoc = gl.getUniformLocation(this.composeProgram, 'uColdLat')!;

    this.terrainTex = this.createLinearTexture();
    this.overlayTex = this.createLinearTexture();
    this.terrainFbo = gl.createFramebuffer()!;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  private createLinearTexture(): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  resize(width: number, height: number): void {
    const targetAspect = 2.0;
    const viewAspect = width / Math.max(1, height);
    let mw = width;
    let mh = height;
    if (viewAspect > targetAspect) mw = Math.floor(height * targetAspect);
    else mh = Math.floor(width / targetAspect);

    const mx = Math.floor((width - mw) * 0.5);
    const my = Math.floor((height - mh) * 0.5);
    const rectW = Math.max(1, mw);
    const rectH = Math.max(1, mh);

    this.canvas.width = rectW;
    this.canvas.height = rectH;
    this.canvas.style.position = 'absolute';
    this.canvas.style.left = `${mx}px`;
    this.canvas.style.top = `${my}px`;
    this.canvas.style.width = `${rectW}px`;
    this.canvas.style.height = `${rectH}px`;
    this.canvas.style.maxWidth = 'none';
    this.canvas.style.maxHeight = 'none';

    this.overlay.resize(rectW, rectH);
    this.terrainDirty = true;
    this.overlayDirty = true;
  }

  markOverlayDirty(): void {
    this.overlayDirty = true;
  }

  private computeOverlayHash(state: WorldState): number {
    let h = state.settlements.length * 31;
    for (let i = 0; i < state.settlements.length; i++) {
      const s = state.settlements[i];
      const wCode = s.weather === 'blizzard' ? 3 : s.weather === 'thunderstorm' ? 2 : s.weather === 'cloudy' ? 1 : 0;
      let autoCount = 0;
      for (let j = 0; j < s.districts.length; j++) {
        autoCount += s.districts[j].autoMortars;
      }
      h = (Math.imul(h, 31) + Math.round(s.xNorm * 1000) * 17 + Math.round(s.yNorm * 1000) * 13 + wCode * 7 + autoCount) | 0;
    }
    return h;
  }

  private bakeTerrain(): void {
    const gl = this.gl;
    const w = Math.max(1, this.canvas.width);
    const h = Math.max(1, this.canvas.height);
    const t = PLANET_TERRAIN;

    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.terrainFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.terrainTex, 0);
    gl.viewport(0, 0, w, h);

    gl.useProgram(this.bakeProgram);
    gl.uniform2f(gl.getUniformLocation(this.bakeProgram, 'uRes'), w, h);
    gl.uniform1f(gl.getUniformLocation(this.bakeProgram, 'uWaterLevel'), t.waterLevel);
    gl.uniform2f(gl.getUniformLocation(this.bakeProgram, 'uMountain'), t.mountainPower, t.mountainHeight);
    gl.uniform3f(gl.getUniformLocation(this.bakeProgram, 'uBiome'), t.polarSnowStart, t.polarSnowFull, t.tropicalBandWidth);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.terrainDirty = false;
  }

  render(state: WorldState, elapsed: number): void {
    const gl = this.gl;
    for (let i = 0; i < 16; i++) {
      const c = state.clouds.at(i);
      const base = i * 4;
      if (c) {
        this.cloudVecs[base] = c.x;
        this.cloudVecs[base + 1] = c.y;
        this.cloudVecs[base + 2] = Math.max(0.06, c.radius);
        this.cloudVecs[base + 3] = 1.0;
        this.cloudMeta[base] = c.density;
        this.cloudMeta[base + 1] = Math.atan2(c.vy, c.vx);
        this.cloudMeta[base + 2] = c.isSevere ? 1.0 : 0.0;
        this.cloudMeta[base + 3] = i + 1;
      } else {
        this.cloudMeta[base] = 0.0;
      }
    }

    if (this.terrainDirty) this.bakeTerrain();

    const lang = tCityName('__lang__');
    const hash = this.computeOverlayHash(state);
    const hasPulse =
      Boolean(state.hoveredSettlementId) ||
      state.settlements.some((s) => s.districts.some((d) => d.autoMortars > 0));
    const refreshInterval = hasPulse ? 0.04 : 0.25;
    const needsRedraw =
      this.overlayDirty ||
      lang !== this.lastOverlayLang ||
      state.selectedSettlementId !== this.lastOverlaySelectedId ||
      (state.hoveredSettlementId ?? null) !== this.lastOverlayHoveredId ||
      hash !== this.lastOverlayHash ||
      elapsed - this.lastOverlayTime > refreshInterval;

    if (needsRedraw) {
      this.overlayDirty = false;
      this.lastOverlayLang = lang;
      this.lastOverlaySelectedId = state.selectedSettlementId;
      this.lastOverlayHoveredId = state.hoveredSettlementId ?? null;
      this.lastOverlayHash = hash;
      this.lastOverlayTime = elapsed;
      this.overlay.render(state, elapsed);
      gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.overlay.canvas);
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.composeProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.terrainTex);
    gl.uniform1i(this.uTerrainLoc, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.uniform1i(this.uOverlayLoc, 1);
    gl.uniform2f(this.uComposeResLoc, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uTimeLoc, elapsed);
    gl.uniform1f(this.uSolarLoc, state.solarTimeHours);
    gl.uniform1f(this.uColdLatLoc, PLANET_TERRAIN.coldLatitudeThreshold);
    gl.uniform4fv(this.uCloudsLoc, this.cloudVecs);
    gl.uniform4fv(this.uCloudMetaLoc, this.cloudMeta);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private createProgram(vsSrc: string, fsSrc: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, vsSrc);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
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
