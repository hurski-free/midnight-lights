import { tCityName } from '../i18n';
import { MAX_DISTRICT_AUTO_MORTARS } from '../sim/FireworkEconomy';
import {
  getLightMultiplier,
  getLocalHour,
  isAutoMortarWindowActive,
  isColdLatitude,
  isWeatherLocked
} from '../sim/WorldSim';
import type { Settlement, WorldState } from '../types/world';

const CROWN_PATH = new Path2D(
  'M3 18h18v2.2H3V18zm1.2-1.5L2.4 7.8l5.3 4.1L12 5.4l4.3 6.5 5.3-4.1-1.8 8.7H4.2z'
);

function drawFullCoverageCrown(ctx: CanvasRenderingContext2D, cx: number, bottomY: number): void {
  const size = 15;
  ctx.save();
  ctx.translate(cx - size * 0.5, bottomY - size + 1.5);
  const scale = size / 24;
  ctx.scale(scale, scale);

  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(5, 11, 24, 0.92)';
  ctx.stroke(CROWN_PATH);

  const grad = ctx.createLinearGradient(0, 5, 0, 20);
  grad.addColorStop(0, '#fff078');
  grad.addColorStop(0.55, '#ffd000');
  grad.addColorStop(1, '#d49000');
  ctx.fillStyle = grad;
  ctx.fill(CROWN_PATH);

  ctx.fillStyle = '#fff9c4';
  for (const [jx, jy] of [
    [2.4, 7.2],
    [12.0, 4.8],
    [21.6, 7.2]
  ]) {
    ctx.beginPath();
    ctx.arc(jx, jy, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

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
        const isCold = isColdLatitude(c.y);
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
    const localH = getLocalHour(state, s.xNorm);
    const isPrimeTime = !locked && getLightMultiplier(localH) >= 0.95;
    const totalAuto = s.districts.reduce((acc, d) => acc + d.autoMortars, 0);
    const isFiringNow =
      totalAuto > 0 &&
      !locked &&
      isAutoMortarWindowActive(localH, state.autoMortarDurationMinutes);

    if (isPrimeTime) {
      const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r + 13);
      glow.addColorStop(0, 'rgba(0, 255, 136, 0.55)');
      glow.addColorStop(1, 'rgba(0, 255, 136, 0.0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r + 13, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isFiringNow) {
      const pulse = (elapsed * 1.6) % 1;
      ctx.strokeStyle = `rgba(255, 208, 0, ${(1 - pulse) * 0.78})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + pulse * 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = locked ? '#ff4d6d' : isPrimeTime ? '#00ff88' : '#70b5ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const isSel = s.id === state.selectedSettlementId;
    const isHover = s.id === state.hoveredSettlementId;
    if (isSel) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isHover) {
      ctx.save();
      ctx.strokeStyle = '#ffd000';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -elapsed * 18;
      ctx.beginPath();
      ctx.arc(x, y, r + (isSel ? 9 : 6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isFullyEquipped =
      s.districts.length > 0 &&
      s.districts.every((dist) => dist.autoMortars >= MAX_DISTRICT_AUTO_MORTARS);
    if (isFullyEquipped) {
      drawFullCoverageCrown(ctx, x, y - r - (isSel ? 6 : 2));
    }

    const baseName = tCityName(s.id).replace(/\s*\(UTC[^)]*\)/, '');
    const labelText = totalAuto > 0 ? `${baseName} 🎆` : baseName;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = isSel ? 'bold 13px system-ui, sans-serif' : '12px system-ui, sans-serif';
    const textW = ctx.measureText(labelText).width;
    const lx = x + r + 6;
    ctx.fillStyle = 'rgba(5, 11, 24, 0.76)';
    ctx.beginPath();
    ctx.roundRect(lx - 4, y - 9, textW + 8, 17, 4);
    ctx.fill();
    ctx.fillStyle = isSel ? '#ffd000' : isPrimeTime ? '#88ffbb' : '#eaf2ff';
    ctx.fillText(labelText, lx, y + 4);
  }
}
