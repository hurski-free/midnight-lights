import { tCityName } from '../i18n';
import { isWeatherLocked } from '../sim/WorldSim';
import type { Settlement, WorldState } from '../types/world';

export class MapOverlayRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d')!;
  }

  resize(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  render(state: WorldState, elapsed: number): void {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    ctx.clearRect(0, 0, width, height);

    this.drawGridAndTimezones(ctx, width, height);
    this.drawStormIcons(ctx, state, width, height);

    for (const s of state.settlements) {
      this.drawSettlement(ctx, state, s, width, height, elapsed);
    }
  }

  private drawGridAndTimezones(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.fillStyle = 'rgba(5, 11, 24, 0.68)';
    ctx.fillRect(0, 0, width, 20);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let z = 0; z < 24; z++) {
      const x = (z / 24) * width;
      if (z > 0) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      const tz = z - 12;
      const label = tz === 0 ? 'UTC' : tz > 0 ? `+${tz}` : `${tz}`;
      ctx.fillStyle = '#e6f0ff';
      ctx.fillText(label, x + width / 48, 5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 210, 120, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.5);
    ctx.lineTo(width, height * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawStormIcons(ctx: CanvasRenderingContext2D, state: WorldState, width: number, height: number): void {
    for (const c of state.clouds) {
      if (c.isSevere && c.density > 0.25) {
        const isCold = Math.min(c.y, 1 - c.y) < 0.28;
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#050814';
        ctx.lineWidth = 3;
        ctx.strokeText(isCold ? '❄️' : '⚡', c.x * width, c.y * height);
        ctx.fillStyle = isCold ? '#bfe6ff' : '#ffd000';
        ctx.fillText(isCold ? '❄️' : '⚡', c.x * width, c.y * height);
      }
    }
  }

  private drawSettlement(
    ctx: CanvasRenderingContext2D,
    state: WorldState,
    s: Settlement,
    width: number,
    height: number,
    elapsed: number
  ): void {
    const x = s.xNorm * width;
    const y = s.yNorm * height;
    const r = s.tier === 'metropolis' ? 9 : s.tier === 'city' ? 6.5 : 5;
    const locked = isWeatherLocked(s);
    const totalAuto = s.districts.reduce((acc, d) => acc + d.autoMortars, 0);

    if (totalAuto > 0 && !locked) {
      const pulse = (elapsed * 1.6) % 1;
      ctx.strokeStyle = `rgba(255, 208, 0, ${(1 - pulse) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + pulse * 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = locked ? '#ff4d6d' : totalAuto > 0 ? '#ffd000' : '#70b5ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const isSel = s.id === state.selectedSettlementId;
    if (isSel) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const shortName = tCityName(s.id, s.name).replace(/\s*\(UTC[^)]*\)/, '');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = isSel ? 'bold 13px system-ui, sans-serif' : '12px system-ui, sans-serif';
    const textW = ctx.measureText(shortName).width;
    const lx = x + r + 6;
    ctx.fillStyle = 'rgba(5, 11, 24, 0.76)';
    ctx.beginPath();
    ctx.roundRect(lx - 4, y - 9, textW + 8, 17, 4);
    ctx.fill();
    ctx.fillStyle = isSel ? '#ffd000' : '#eaf2ff';
    ctx.fillText(shortName, lx, y + 4);
  }
}
