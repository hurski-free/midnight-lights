import { getLatitudeFromY, sampleBiomeAt, type SettlementSeed } from '../data/planetMap';
import { tCityName, tDistrictName } from '../i18n';
import type { District, WorldState } from '../types/world';
import { buildRandomSettlement, formatUtcBadge, type LocaleStore } from './editorGenerator';
import { renderEditorModal } from './editorModal';

export class MapEditor {
  enabled = false;
  private seeds: SettlementSeed[] = new Array();
  private localeMap: LocaleStore = {};
  private modalEl: HTMLElement;
  private toggleBtn: HTMLButtonElement;
  private exportBtn: HTMLButtonElement;

  constructor(private state: WorldState, private onSyncWorld: () => void) {
    this.seeds = state.settlements.map((s) => ({
      id: s.id, name: s.name, xNorm: s.xNorm, yNorm: s.yNorm, latitude: s.latitude, tier: s.tier,
      districts: s.districts.map((d) => ({
        id: d.id, name: d.name, population: d.population, varietyRequired: d.varietyRequired,
        optimalIntervalSec: d.optimalIntervalSec, seed: d.architecture.seed, layout: d.architecture.layout,
        launchPos: { ...d.architecture.launchPos }, maxHeight: d.architecture.maxHeight, density: d.architecture.density
      }))
    }));

    const hudTarget = document.querySelector('.hud-right') || document.querySelector('.hud-top') || document.getElementById('app-shell') || document.body;

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.className = 'btn-secondary';
    this.toggleBtn.style.pointerEvents = 'auto';
    this.toggleBtn.textContent = '🛠 DEV-РЕДАКТОР: ВЫКЛ';
    this.toggleBtn.id = 'dev-toggle-btn';
    this.toggleBtn.onclick = () => {
      this.enabled = !this.enabled;
      this.toggleBtn.textContent = this.enabled ? '🛠 DEV-РЕДАКТОР: ВКЛ' : '🛠 DEV-РЕДАКТОР: ВЫКЛ';
      this.toggleBtn.classList.toggle('active', this.enabled);
      this.exportBtn.classList.toggle('hidden', !this.enabled);
      this.onSyncWorld();
    };

    this.exportBtn = document.createElement('button');
    this.exportBtn.className = 'btn-fire hidden';
    this.exportBtn.style.pointerEvents = 'auto';
    this.exportBtn.textContent = '📥 ЭКСПОРТ JSON';
    this.exportBtn.onclick = () => this.exportJson();

    hudTarget.append(this.toggleBtn, this.exportBtn);
    this.modalEl = document.createElement('div');
    this.modalEl.className = 'dev-modal-backdrop hidden';
    document.body.appendChild(this.modalEl);
  }

  handleMapClick(xNorm: number, yNorm: number): boolean {
    if (!this.enabled) return false;
    const existing = this.seeds.find((s) => Math.hypot(s.xNorm - xNorm, s.yNorm - yNorm) < 0.018);
    const cx = existing ? existing.xNorm : Number(xNorm.toFixed(3));
    const cy = existing ? existing.yNorm : Number(yNorm.toFixed(3));
    const editingId = existing ? existing.id : null;
    const nextIndex = this.seeds.length + 1;
    const draft: SettlementSeed = existing
      ? JSON.parse(JSON.stringify(existing))
      : buildRandomSettlement(cx, cy, getLatitudeFromY(cy), nextIndex, null, this.localeMap, true);

    renderEditorModal(
      this.modalEl, draft, cx, cy, editingId, nextIndex, formatUtcBadge(cx), sampleBiomeAt(cx, cy).biome, this.localeMap,
      {
        onSave: (saved) => {
          const idx = this.seeds.findIndex((s) => s.id === (editingId || saved.id));
          if (idx >= 0) this.seeds[idx] = saved;
          else this.seeds.push(saved);
          this.applySeedsToWorld();
          this.modalEl.classList.add('hidden');
        },
        onDelete: () => {
          this.seeds = this.seeds.filter((s) => s.id !== editingId);
          this.applySeedsToWorld();
          this.modalEl.classList.add('hidden');
        },
        onClose: () => this.modalEl.classList.add('hidden')
      }
    );
    this.modalEl.classList.remove('hidden');
    return true;
  }

  moveSettlement(settlementId: string, xNorm: number, yNorm: number): void {
    const cx = Number(Math.max(0.01, Math.min(0.99, xNorm)).toFixed(3));
    const cy = Number(Math.max(0.02, Math.min(0.98, yNorm)).toFixed(3));
    const seed = this.seeds.find((s) => s.id === settlementId);
    if (seed) {
      seed.xNorm = cx;
      seed.yNorm = cy;
      seed.latitude = getLatitudeFromY(cy);
    }
    const worldS = this.state.settlements.find((s) => s.id === settlementId);
    if (worldS) {
      worldS.xNorm = cx;
      worldS.yNorm = cy;
      worldS.latitude = getLatitudeFromY(cy);
    }
    this.onSyncWorld();
  }

  regenerateCityBuildings(settlementId: string): number | null {
    const newSeed = Math.floor(10 + Math.random() * 9900);
    const seedItem = this.seeds.find((s) => s.id === settlementId);
    if (seedItem) {
      for (const d of seedItem.districts) {
        d.seed = newSeed;
      }
    }
    const worldS = this.state.settlements.find((s) => s.id === settlementId);
    if (!worldS) return null;
    const totalPop = worldS.districts.reduce((acc, item) => acc + item.population, 0);
    const layoutForTier =
      worldS.tier === 'town' ? 'village' : worldS.tier === 'city' ? 'grid_city' : 'radial_metropolis';
    for (const d of worldS.districts) {
      d.architecture.seed = newSeed;
      d.architecture.tier = worldS.tier;
      d.architecture.layout = layoutForTier;
      d.architecture.population = totalPop;
    }
    this.onSyncWorld();
    return newSeed;
  }

  private applySeedsToWorld(): void {
    this.state.settlements = this.seeds.map((s) => {
      const sharedPositions = s.districts.map((item) => ({ ...item.launchPos }));
      const totalPop = s.districts.reduce((acc, item) => acc + item.population, 0);
      return {
        id: s.id, name: s.name, xNorm: s.xNorm, yNorm: s.yNorm, latitude: s.latitude, tier: s.tier,
        weather: 'clear', cloudDensity: 0,
        districts: s.districts.map((d, idx): District => ({
          id: d.id, name: d.name, population: d.population, varietyRequired: d.varietyRequired,
          optimalIntervalSec: d.optimalIntervalSec, autoMortars: 0, autoTimer: 0, lastLaunchTime: -999,
          recentIntervals: new Array(), usedShells: new Array(), varietyDebuff: 0, currentJoyRate: 0,
          architecture: {
            cityId: s.id,
            seed: d.seed,
            layout: d.layout,
            tier: s.tier,
            population: totalPop,
            launchPos: sharedPositions[idx],
            allLaunchPositions: sharedPositions,
            maxHeight: d.maxHeight,
            density: d.density
          }
        }))
      };
    });
    const first = this.state.settlements.at(0);
    if (first && !this.state.settlements.some((s) => s.id === this.state.selectedSettlementId)) {
      this.state.selectedSettlementId = first.id;
      this.state.selectedDistrictId = first.districts.at(0)?.id || null;
    }
    this.onSyncWorld();
  }

  private exportJson(): void {
    const enBundle = { settlements: {} as Record<string, string>, districts: {} as Record<string, string> };
    const ruBundle = { settlements: {} as Record<string, string>, districts: {} as Record<string, string> };
    for (const s of this.seeds) {
      const entry = this.localeMap[s.id];
      enBundle.settlements[s.id] = entry?.city.en || tCityName(s.id, s.name);
      ruBundle.settlements[s.id] = entry?.city.ru || tCityName(s.id, s.name);
      for (const d of s.districts) {
        enBundle.districts[d.id] = entry?.districts[d.id]?.en || tDistrictName(d.id, d.name);
        ruBundle.districts[d.id] = entry?.districts[d.id]?.ru || tDistrictName(d.id, d.name);
      }
    }
    const settlementsJson = JSON.stringify(this.seeds, null, 2);
    navigator.clipboard?.writeText(settlementsJson).catch(() => {});
    for (const [fn, data] of new Array(
      new Array('settlements.json', settlementsJson),
      new Array('cities.en.json', JSON.stringify(enBundle, null, 2)),
      new Array('cities.ru.json', JSON.stringify(ruBundle, null, 2))
    )) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = fn;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  }
}
