import { getLatitudeFromY, sampleBiomeAt, type SettlementSeed } from '../data/planetMap';
import { SUPPORTED_LANGUAGES, tCityName, tDistrictName } from '../i18n';
import type { District, Settlement, WorldState } from '../types/world';
import { generateBulkWorld } from './bulkWorldGenerator';
import { buildRandomSettlement, formatUtcBadge, getLayoutForTier, type LocaleStore } from './editorGenerator';
import { renderEditorModal } from './editorModal';

export class MapEditor {
  enabled = false;
  private seeds: SettlementSeed[] = new Array();
  private localeMap: LocaleStore = {};
  private modalEl: HTMLElement;
  private toggleBtn: HTMLButtonElement;
  private addJoyBtn: HTMLButtonElement;
  private bulkGenBtn: HTMLButtonElement;
  private exportBtn: HTMLButtonElement;
  private isBulkRunning = false;

  constructor(
    private state: WorldState,
    private onSyncWorld: () => void,
    private onPrebuildSettlement?: (settlement: Settlement) => void
  ) {
    this.seeds = state.settlements.map((s) => {
      const existingStruct = s.districts.at(0)?.architecture.structure;
      return {
        id: s.id, xNorm: s.xNorm, yNorm: s.yNorm, latitude: s.latitude, tier: s.tier,
        ...(existingStruct ? { structure: existingStruct } : {}),
        districts: s.districts.map((d) => ({
          id: d.id, population: d.population, varietyRequired: d.varietyRequired,
          optimalIntervalSec: d.optimalIntervalSec, seed: d.architecture.seed, layout: d.architecture.layout,
          launchPos: { ...d.architecture.launchPos }, maxHeight: d.architecture.maxHeight, density: d.architecture.density
        }))
      };
    });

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
      this.addJoyBtn.classList.toggle('hidden', !this.enabled);
      this.bulkGenBtn.classList.toggle('hidden', !this.enabled);
      this.exportBtn.classList.toggle('hidden', !this.enabled);
      this.onSyncWorld();
    };

    this.addJoyBtn = document.createElement('button');
    this.addJoyBtn.className = 'btn-secondary hidden';
    this.addJoyBtn.style.pointerEvents = 'auto';
    this.addJoyBtn.textContent = '✨ +1 000 000';
    this.addJoyBtn.onclick = () => {
      this.state.joy += 1000000;
      this.onSyncWorld();
    };

    this.bulkGenBtn = document.createElement('button');
    this.bulkGenBtn.className = 'btn-secondary hidden';
    this.bulkGenBtn.style.pointerEvents = 'auto';
    this.bulkGenBtn.textContent = '🌍 ГЕНЕРАЦИЯ КАРТЫ (40–60)';
    this.bulkGenBtn.onclick = () => void this.runBulkGeneration();

    this.exportBtn = document.createElement('button');
    this.exportBtn.className = 'btn-fire hidden';
    this.exportBtn.style.pointerEvents = 'auto';
    this.exportBtn.textContent = '📥 ЭКСПОРТ JSON';
    this.exportBtn.onclick = () => void this.exportJson();

    hudTarget.append(this.toggleBtn, this.addJoyBtn, this.bulkGenBtn, this.exportBtn);
    this.modalEl = document.createElement('div');
    this.modalEl.className = 'dev-modal-backdrop hidden';
    document.body.appendChild(this.modalEl);
  }

  syncFromState(): void {
    this.seeds = this.state.settlements.map((s) => {
      const existingStruct = s.districts.at(0)?.architecture.structure;
      return {
        id: s.id, xNorm: s.xNorm, yNorm: s.yNorm, latitude: s.latitude, tier: s.tier,
        ...(existingStruct ? { structure: existingStruct } : {}),
        districts: s.districts.map((d) => ({
          id: d.id, population: d.population, varietyRequired: d.varietyRequired,
          optimalIntervalSec: d.optimalIntervalSec, seed: d.architecture.seed, layout: d.architecture.layout,
          launchPos: { ...d.architecture.launchPos }, maxHeight: d.architecture.maxHeight, density: d.architecture.density
        }))
      };
    });
  }

  private async runBulkGeneration(): Promise<void> {
    if (this.isBulkRunning) return;
    this.isBulkRunning = true;
    this.bulkGenBtn.disabled = true;
    const overlay = document.getElementById('city-gen-overlay');
    const bar = document.getElementById('city-gen-bar');
    const step = document.getElementById('city-gen-step');
    const title = overlay?.querySelector('.gen-title');
    if (title) title.textContent = '🌍 Генерация городов на планете...';
    if (bar) bar.style.width = '2%';
    if (step) step.textContent = 'Поиск пригодной суши...';
    overlay?.classList.remove('hidden');

    const waitFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 12)));
    try {
      const created = await generateBulkWorld(this.localeMap, (done, total, cityName) => {
        const pct = Math.min(45, Math.round((done / Math.max(1, total)) * 45));
        if (bar) bar.style.width = `${pct}%`;
        if (step) step.textContent = `Размещение на карте: ${done} / ${total} (${cityName})`;
      });
      this.seeds = created;
      this.applySeedsToWorld();

      const totalCount = this.state.settlements.length;
      for (let i = 0; i < totalCount; i++) {
        const worldS = this.state.settlements[i];
        const pct = 45 + Math.round(((i + 1) / Math.max(1, totalCount)) * 55);
        if (bar) bar.style.width = `${pct}%`;
        if (step) step.textContent = `Построение 3D-города: ${i + 1} / ${totalCount} (${tCityName(worldS.id)})`;
        await waitFrame();
        if (this.onPrebuildSettlement) {
          this.onPrebuildSettlement(worldS);
        }
        const seedItem = this.seeds.find((item) => item.id === worldS.id);
        const builtStruct = worldS.districts.at(0)?.architecture.structure;
        if (seedItem) {
          if (builtStruct) {
            seedItem.structure = builtStruct;
            for (const wd of worldS.districts) wd.architecture.structure = builtStruct;
          }
          worldS.districts.forEach((wd, dIdx) => {
            if (seedItem.districts[dIdx]) {
              seedItem.districts[dIdx].launchPos = { ...wd.architecture.launchPos };
            }
          });
        }
      }
      this.onSyncWorld();
    } finally {
      if (title) title.textContent = '🏗️ Генерация города...';
      overlay?.classList.add('hidden');
      this.bulkGenBtn.disabled = false;
      this.isBulkRunning = false;
    }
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
      delete seed.structure;
    }
    const worldS = this.state.settlements.find((s) => s.id === settlementId);
    if (worldS) {
      worldS.xNorm = cx;
      worldS.yNorm = cy;
      worldS.latitude = getLatitudeFromY(cy);
      for (const d of worldS.districts) delete d.architecture.structure;
    }
    this.onSyncWorld();
  }

  syncSettlementStructure(settlementId: string): void {
    const worldS = this.state.settlements.find((s) => s.id === settlementId);
    const seedItem = this.seeds.find((s) => s.id === settlementId);
    const builtStruct = worldS?.districts.at(0)?.architecture.structure;
    if (!worldS || !seedItem || !builtStruct) return;
    seedItem.structure = builtStruct;
    for (const wd of worldS.districts) wd.architecture.structure = builtStruct;
    worldS.districts.forEach((wd, idx) => {
      if (seedItem.districts[idx]) seedItem.districts[idx].launchPos = { ...wd.architecture.launchPos };
    });
  }

  regenerateCityBuildings(settlementId: string): number | null {
    const newSeed = Math.floor(10 + Math.random() * 9900);
    const seedItem = this.seeds.find((s) => s.id === settlementId);
    if (seedItem) {
      delete seedItem.structure;
      for (const d of seedItem.districts) d.seed = newSeed;
    }
    const worldS = this.state.settlements.find((s) => s.id === settlementId);
    if (!worldS) return null;
    const totalPop = worldS.districts.reduce((acc, item) => acc + item.population, 0);
    const layoutForTier = getLayoutForTier(worldS.tier);
    for (const d of worldS.districts) {
      delete d.architecture.structure;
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
        id: s.id, xNorm: s.xNorm, yNorm: s.yNorm, latitude: s.latitude, tier: s.tier,
        weather: 'clear', cloudDensity: 0,
        districts: s.districts.map((d, idx): District => ({
          id: d.id, population: d.population, varietyRequired: d.varietyRequired,
          optimalIntervalSec: d.optimalIntervalSec, autoMortars: 0, autoMortarShells: new Array(), autoTimer: 0, autoCursor: 0, manualHype: 0, afterglowPeakRate: 0, afterglowHoursLeft: 0, lastLaunchTime: -999,
          recentIntervals: new Array(), usedShells: new Array(), currentJoyRate: 0,
          architecture: {
            cityId: s.id,
            seed: d.seed,
            layout: d.layout,
            tier: s.tier,
            population: totalPop,
            launchPos: sharedPositions[idx],
            allLaunchPositions: sharedPositions,
            ...(s.structure ? { structure: s.structure } : {}),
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

  private async exportJson(): Promise<void> {
    const bundles: Record<string, { settlements: Record<string, string>; districts: Record<string, string> }> = {};
    for (const lang of SUPPORTED_LANGUAGES) {
      bundles[lang.code] = { settlements: {}, districts: {} };
    }
    for (const s of this.seeds) {
      const entry = this.localeMap[s.id];
      for (const lang of SUPPORTED_LANGUAGES) {
        const code = lang.code;
        bundles[code].settlements[s.id] = entry?.city[code] || tCityName(s.id);
        for (const d of s.districts) {
          bundles[code].districts[d.id] = entry?.districts[d.id]?.[code] || tDistrictName(d.id);
        }
      }
    }
    const settlementsJson = JSON.stringify(this.seeds, null, 2);
    navigator.clipboard?.writeText(settlementsJson).catch(() => {});
    const files: string[][] = new Array(new Array('settlements.json', settlementsJson));
    for (const lang of SUPPORTED_LANGUAGES) {
      files.push(new Array(`cities.${lang.code}.json`, JSON.stringify(bundles[lang.code], null, 2)));
    }

    this.exportBtn.disabled = true;
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    try {
      for (let i = 0; i < files.length; i++) {
        const [fn, data] = files[i];
        this.exportBtn.textContent = `📥 ЭКСПОРТ (${i + 1}/${files.length})...`;
        const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = fn;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        await sleep(i % 5 === 4 ? 320 : 90);
      }
    } finally {
      this.exportBtn.disabled = false;
      this.exportBtn.textContent = '📥 ЭКСПОРТ JSON';
    }
  }
}
