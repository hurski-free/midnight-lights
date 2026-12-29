export class Starfield {
  private posBuf: WebGLBuffer;
  private colBuf: WebGLBuffer;
  readonly count = 520;
  readonly brightCount = 65;
  private positions: Float32Array;
  private baseColors: Float32Array;
  private liveColors: Float32Array;
  private phases: Float32Array;

  constructor(private gl: WebGLRenderingContext) {
    this.posBuf = gl.createBuffer()!;
    this.colBuf = gl.createBuffer()!;
    this.positions = new Float32Array(this.count * 3);
    this.baseColors = new Float32Array(this.count * 3);
    this.liveColors = new Float32Array(this.count * 4);
    this.phases = new Float32Array(this.count);

    let s = 918273;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const radius = 820;
    for (let i = 0; i < this.count; i++) {
      const az = rnd() * Math.PI * 2;
      const el = 0.04 + Math.pow(rnd(), 0.72) * (Math.PI * 0.45);
      const cosEl = Math.cos(el);
      this.positions[i * 3] = Math.cos(az) * cosEl * radius;
      this.positions[i * 3 + 1] = Math.sin(el) * radius + 20;
      this.positions[i * 3 + 2] = Math.sin(az) * cosEl * radius;

      const tint = rnd();
      const bright = i < this.brightCount ? 0.95 + rnd() * 0.05 : 0.72 + rnd() * 0.28;
      this.baseColors[i * 3] = (tint > 0.68 ? 1.0 : 0.86) * bright;
      this.baseColors[i * 3 + 1] = (tint > 0.35 ? 0.96 : 0.91) * bright;
      this.baseColors[i * 3 + 2] = (tint < 0.68 ? 1.0 : 0.82) * bright;
      this.phases[i] = rnd() * Math.PI * 2;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.positions, gl.STATIC_DRAW);
  }

  render(
    aPosLoc: number,
    aNormLoc: number,
    aColLoc: number,
    uPointLoc: WebGLUniformLocation,
    dayFactor: number,
    cloudCover: number,
    elapsed: number
  ): void {
    const nightAlpha = Math.max(0, Math.min(1, (0.45 - dayFactor) / 0.38)) * (1 - cloudCover * 0.85);
    if (nightAlpha <= 0.02) return;

    for (let i = 0; i < this.count; i++) {
      const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 2.3 + this.phases[i]);
      this.liveColors[i * 4] = this.baseColors[i * 3];
      this.liveColors[i * 4 + 1] = this.baseColors[i * 3 + 1];
      this.liveColors[i * 4 + 2] = this.baseColors[i * 3 + 2];
      this.liveColors[i * 4 + 3] = nightAlpha * twinkle;
    }

    const gl = this.gl;
    gl.disableVertexAttribArray(aNormLoc);
    gl.vertexAttrib3f(aNormLoc, 0, 1, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(aPosLoc);
    gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.liveColors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aColLoc);
    gl.vertexAttribPointer(aColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.depthMask(false);
    gl.uniform1f(uPointLoc, 58.0);
    gl.drawArrays(gl.POINTS, 0, this.brightCount);
    gl.uniform1f(uPointLoc, 34.0);
    gl.drawArrays(gl.POINTS, this.brightCount, this.count - this.brightCount);
    gl.depthMask(true);
  }
}
