import type { MapEditor } from '../dev/MapEditor';
import { isWeatherLocked } from '../sim/WorldSim';
import type { Settlement, WorldState } from '../types/world';

export interface MapInputCallbacks {
  onRefreshUI: () => void;
  onEnterScene: () => void;
}

export class MapInputHandler {
  private devClickTimer: number | null = null;
  private draggingSettlementId: string | null = null;
  private dragMoved = false;
  private onWindowPointerUp = () => {
    if (this.draggingSettlementId) {
      this.draggingSettlementId = null;
      this.viewportEl.style.cursor = 'default';
    }
  };

  constructor(
    private viewportEl: HTMLElement,
    private canvasEl: HTMLCanvasElement,
    private state: WorldState,
    private devEditor: MapEditor | null,
    private callbacks: MapInputCallbacks
  ) {
    this.bindEvents();
  }

  private getMousePos(e: MouseEvent): { mx: number; my: number; w: number; h: number; inside: boolean } {
    const rect = this.canvasEl.getBoundingClientRect();
    const cw = Math.max(1, rect.width);
    const ch = Math.max(1, rect.height);
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const inside = localX >= 0 && localX <= cw && localY >= 0 && localY <= ch;
    return {
      mx: (localX / cw) * this.canvasEl.width,
      my: (localY / ch) * this.canvasEl.height,
      w: this.canvasEl.width,
      h: this.canvasEl.height,
      inside
    };
  }

  private findClosestSettlement(mx: number, my: number, w: number, h: number, extraRadius = 0): Settlement | null {
    let best: Settlement | null = null;
    let bestDist = 18 + extraRadius;
    for (const s of this.state.settlements) {
      const hitR = (s.tier === 'metropolis' ? 16 : s.tier === 'city' ? 13 : 11) + extraRadius;
      const d = Math.hypot(mx - s.xNorm * w, my - s.yNorm * h);
      if (d <= hitR && d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  private bindEvents(): void {
    this.viewportEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !this.devEditor || !this.devEditor.enabled) return;
      const { mx, my, w, h, inside } = this.getMousePos(e);
      if (!inside) return;
      const best = this.findClosestSettlement(mx, my, w, h, 3);
      if (best) {
        this.draggingSettlementId = best.id;
        this.dragMoved = false;
        this.viewportEl.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('pointerup', this.onWindowPointerUp);

    this.viewportEl.addEventListener('pointermove', (e) => {
      if (this.draggingSettlementId && this.devEditor && this.devEditor.enabled) {
        const { mx, my, w, h } = this.getMousePos(e);
        this.dragMoved = true;
        if (this.devClickTimer !== null) {
          window.clearTimeout(this.devClickTimer);
          this.devClickTimer = null;
        }
        this.devEditor.moveSettlement(this.draggingSettlementId, mx / Math.max(1, w), my / Math.max(1, h));
        return;
      }

      const { mx, my, w, h, inside } = this.getMousePos(e);
      const hovered = inside ? this.findClosestSettlement(mx, my, w, h, 3) : null;
      const nextHoverId = hovered ? hovered.id : null;
      if (this.state.hoveredSettlementId !== nextHoverId) {
        this.state.hoveredSettlementId = nextHoverId;
      }
      this.viewportEl.style.cursor = hovered ? 'pointer' : 'default';
    });

    this.viewportEl.addEventListener('pointerleave', () => {
      if (this.state.hoveredSettlementId) {
        this.state.hoveredSettlementId = null;
      }
      this.viewportEl.style.cursor = 'default';
    });

    this.viewportEl.addEventListener('click', (e) => {
      if (this.dragMoved) {
        this.dragMoved = false;
        return;
      }
      const { mx, my, w, h, inside } = this.getMousePos(e);
      if (!inside) return;

      if (this.devEditor && this.devEditor.enabled) {
        const nx = mx / Math.max(1, w);
        const ny = my / Math.max(1, h);
        if (this.devClickTimer !== null) window.clearTimeout(this.devClickTimer);
        this.devClickTimer = window.setTimeout(() => {
          this.devClickTimer = null;
          this.devEditor?.handleMapClick(nx, ny);
        }, 220);
        return;
      }

      const best = this.findClosestSettlement(mx, my, w, h, 0);
      if (best) {
        this.state.selectedSettlementId = best.id;
        this.state.selectedDistrictId = best.districts.at(0)?.id || null;
        this.callbacks.onRefreshUI();
      }
    });

    this.viewportEl.addEventListener('dblclick', (e) => {
      if (this.devClickTimer !== null) {
        window.clearTimeout(this.devClickTimer);
        this.devClickTimer = null;
      }
      const { mx, my, w, h, inside } = this.getMousePos(e);
      if (!inside) return;

      const best = this.findClosestSettlement(mx, my, w, h, 2);
      if (best) {
        const keepDistrict =
          this.state.selectedSettlementId === best.id &&
          best.districts.some((d) => d.id === this.state.selectedDistrictId);
        this.state.selectedSettlementId = best.id;
        if (!keepDistrict) {
          this.state.selectedDistrictId = best.districts.at(0)?.id || null;
        }
        this.callbacks.onRefreshUI();
        const allowLockedInDev = Boolean(this.devEditor && this.devEditor.enabled);
        if (!allowLockedInDev && isWeatherLocked(best)) return;
        this.callbacks.onEnterScene();
      }
    });
  }

  dispose(): void {
    window.removeEventListener('pointerup', this.onWindowPointerUp);
    if (this.devClickTimer !== null) {
      window.clearTimeout(this.devClickTimer);
      this.devClickTimer = null;
    }
  }
}
