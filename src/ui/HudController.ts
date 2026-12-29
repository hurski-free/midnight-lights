import { SHELL_CATALOG } from '../types/fireworks';
import { tCityName, tDistrictName, tUi, type UiKey } from '../i18n';
import {
  assignAutoMortar,
  buyNewMortar,
  getFreeMortars,
  getManualCooldownLeft,
  unlockShell
} from '../sim/FireworkEconomy';
import { getLightMultiplier, getLocalHour } from '../sim/WorldSim';
import type { District, Settlement, WorldState } from '../types/world';

export interface HudCallbacks {
  onSelectDistrictInScene: (dist: District, settlement: Settlement) => void;
}

export class HudController {
  private joyValueEl = document.getElementById('joy-value');
  private joyRateEl = document.getElementById('joy-rate');
  private selectedNameEl = document.getElementById('selected-name');
  private selectedInfoEl = document.getElementById('selected-info');
  private districtListEl = document.getElementById('district-list');
  private mapActionsEl = document.getElementById('map-actions');
  private assignAutoBtn = document.getElementById('assign-auto-btn') as HTMLButtonElement | null;
  private shopUpgradesEl = document.getElementById('shop-mortars');
  private shopShellsEl = document.getElementById('shop-shells');

  private localPlaceTitleEl = document.getElementById('local-place-title');
  private localDistrictSwitcherEl = document.getElementById('local-district-switcher');
  private localLightStatEl = document.getElementById('local-light-stat');
  private localCadenceStatEl = document.getElementById('local-cadence-stat');
  private localVarietyStatEl = document.getElementById('local-variety-stat');
  private shellSelectorEl = document.getElementById('shell-selector');
  private launchBtnEl = document.getElementById('launch-btn') as HTMLButtonElement | null;

  constructor(private state: WorldState, private callbacks: HudCallbacks) {
    this.assignAutoBtn?.addEventListener('click', () => {
      const s = this.getSelectedSettlement();
      const d = this.getSelectedDistrict();
      if (s && d && assignAutoMortar(this.state, s.id, d.id)) {
        this.refresh();
      }
    });
  }

  getSelectedSettlement(): Settlement | undefined {
    return this.state.settlements.find((s) => s.id === this.state.selectedSettlementId);
  }

  getSelectedDistrict(): District | undefined {
    const s = this.getSelectedSettlement();
    if (!s) return undefined;
    return s.districts.find((d) => d.id === this.state.selectedDistrictId) || s.districts.at(0);
  }

  updateJoyCounter(nowSec = performance.now() * 0.001): void {
    if (this.joyValueEl) this.joyValueEl.textContent = Math.floor(this.state.joy).toLocaleString('ru-RU');
    if (this.joyRateEl) this.joyRateEl.textContent = `(+${this.state.totalJoyRate.toFixed(1)}/с)`;
    this.updateLaunchCooldown(nowSec);
  }

  private updateLaunchCooldown(nowSec: number): void {
    if (!this.launchBtnEl || this.state.activeView !== 'scene3d') return;
    const s = this.getSelectedSettlement();
    const d = this.getSelectedDistrict();
    if (!s || !d) return;

    const left = getManualCooldownLeft(this.state, s.id, d.id, nowSec);
    if (left > 0.02) {
      this.launchBtnEl.disabled = true;
      this.launchBtnEl.textContent = tUi('scene.reloading', { sec: left.toFixed(1) });
    } else {
      this.launchBtnEl.disabled = false;
      this.launchBtnEl.textContent = tUi('scene.launch');
    }
  }

  formatWeather(w: Settlement['weather']): string {
    if (w === 'thunderstorm') return tUi('weather.thunderstorm');
    if (w === 'blizzard') return tUi('weather.blizzard');
    if (w === 'cloudy') return tUi('weather.cloudy');
    return tUi('weather.clear');
  }

  private applyStaticTranslations(): void {
    document.title = tUi('app.title');
    const joyLabelEl = document.querySelector('.joy-badge');
    if (joyLabelEl && joyLabelEl.firstChild?.nodeType === Node.TEXT_NODE) {
      joyLabelEl.firstChild.textContent = `✨ ${tUi('hud.joy')} `;
    }
    const backBtn = document.getElementById('back-to-map-btn');
    if (backBtn) backBtn.textContent = tUi('hud.back_to_map');
    const enterBtn = document.getElementById('enter-city-btn');
    if (enterBtn) enterBtn.textContent = tUi('map.enter_city');
    const workshopTitle = document.querySelector('.shop-section h3');
    if (workshopTitle) workshopTitle.textContent = tUi('workshop.title');
    const boostsLabel = document.querySelector('.boosts-label');
    if (boostsLabel) boostsLabel.textContent = tUi('boosts.label');
    document.querySelectorAll<HTMLElement>('.boosts-slots button').forEach((btn, idx) => {
      btn.textContent = tUi('boosts.slot_soon', { n: idx + 1 });
    });
  }

  refresh(): void {
    this.applyStaticTranslations();
    this.updateJoyCounter();
    const regenBtn = document.getElementById('dev-regen-buildings-btn');
    if (regenBtn) {
      const toggleBtn = document.getElementById('dev-toggle-btn');
      const isDev = Boolean(toggleBtn?.classList.contains('active'));
      regenBtn.classList.toggle('hidden', !isDev);
      regenBtn.style.display = isDev ? 'inline-flex' : 'none';
    }
    const s = this.getSelectedSettlement();
    const d = this.getSelectedDistrict();

    if (s) {
      const localH = getLocalHour(this.state, s.xNorm);
      const mult = getLightMultiplier(localH);
      const hh = Math.floor(localH).toString().padStart(2, '0');
      const mm = Math.floor((localH % 1) * 60).toString().padStart(2, '0');
      if (this.selectedNameEl) this.selectedNameEl.textContent = tCityName(s.id, s.name);
      if (this.selectedInfoEl) {
        this.selectedInfoEl.textContent = tUi('map.local_time_info', {
          time: `${hh}:${mm}`,
          mult: mult.toFixed(2),
          weather: this.formatWeather(s.weather)
        });
      }
      this.mapActionsEl?.classList.remove('hidden');

      if (this.districtListEl) {
        this.districtListEl.innerHTML = '';
        for (const dist of s.districts) {
          const chip = document.createElement('button');
          chip.className = dist.id === d?.id ? 'active' : '';
          chip.textContent = `${tDistrictName(dist.id, dist.name)} (🤖 ${dist.autoMortars} | +${dist.currentJoyRate.toFixed(1)}/с)`;
          chip.onclick = () => {
            this.state.selectedDistrictId = dist.id;
            this.refresh();
          };
          this.districtListEl.appendChild(chip);
        }
      }

      const free = getFreeMortars(this.state);
      if (this.assignAutoBtn) {
        this.assignAutoBtn.textContent = tUi('map.assign_auto', { free });
        this.assignAutoBtn.disabled = this.state.totalMortars < 2 || free <= 0;
      }
    } else {
      if (this.selectedNameEl) this.selectedNameEl.textContent = tUi('map.unselected_title');
      if (this.selectedInfoEl) this.selectedInfoEl.textContent = tUi('map.unselected_desc');
      if (this.districtListEl) this.districtListEl.innerHTML = '';
      this.mapActionsEl?.classList.add('hidden');
    }

    this.refreshShopAndScene(s, d);
  }

  private refreshShopAndScene(s: Settlement | undefined, d: District | undefined): void {
    if (this.shopUpgradesEl) {
      this.shopUpgradesEl.innerHTML = '';
      const mortarCost = Math.floor(150 * Math.pow(1.65, this.state.totalMortars - 1));
      const buyMortarBtn = document.createElement('button');
      buyMortarBtn.textContent = tUi('workshop.buy_mortar', { cost: mortarCost });
      buyMortarBtn.disabled = this.state.joy < mortarCost;
      buyMortarBtn.onclick = () => {
        if (buyNewMortar(this.state)) this.refresh();
      };
      this.shopUpgradesEl.appendChild(buyMortarBtn);
    }

    if (this.shopShellsEl) {
      this.shopShellsEl.innerHTML = '';
      for (const spec of SHELL_CATALOG) {
        if (this.state.unlockedShells.includes(spec.id)) continue;
        const btn = document.createElement('button');
        const shellName = tUi(`shell.${spec.id}` as UiKey);
        btn.textContent = `🎆 ${shellName} (${spec.cost} ✨)`;
        btn.disabled = this.state.joy < spec.cost;
        btn.onclick = () => {
          if (unlockShell(this.state, spec.id)) this.refresh();
        };
        this.shopShellsEl.appendChild(btn);
      }
    }

    if (s && d) {
      const localH = getLocalHour(this.state, s.xNorm);
      const mult = getLightMultiplier(localH);
      const uniqueCount = new Set(d.usedShells).size;
      if (this.localPlaceTitleEl) this.localPlaceTitleEl.textContent = `${tCityName(s.id, s.name)} — ${tDistrictName(d.id, d.name)}`;
      if (this.localLightStatEl) this.localLightStatEl.textContent = tUi('scene.light', { mult: mult.toFixed(2) });
      if (this.localCadenceStatEl) this.localCadenceStatEl.textContent = tUi('scene.weather', { weather: this.formatWeather(s.weather) });
      if (this.localVarietyStatEl) this.localVarietyStatEl.textContent = tUi('scene.variety', { cur: uniqueCount, req: d.varietyRequired });

      if (this.localDistrictSwitcherEl) {
        this.localDistrictSwitcherEl.innerHTML = '';
        this.localDistrictSwitcherEl.classList.toggle('hidden', s.districts.length <= 1);
        if (s.districts.length > 1) {
          for (const dist of s.districts) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = `📍 ${tDistrictName(dist.id, dist.name)} (🤖 ${dist.autoMortars})`;
            btn.className = dist.id === d.id ? 'active' : '';
            btn.onclick = () => {
              if (this.state.selectedDistrictId === dist.id) return;
              this.state.selectedDistrictId = dist.id;
              this.callbacks.onSelectDistrictInScene(dist, s);
              this.refresh();
            };
            this.localDistrictSwitcherEl.appendChild(btn);
          }
        }
      }
    }

    if (this.shellSelectorEl) {
      this.shellSelectorEl.innerHTML = '';
      for (const id of this.state.unlockedShells) {
        const btn = document.createElement('button');
        btn.textContent = tUi(`shell.${id}` as UiKey);
        btn.className = this.state.selectedShell === id ? 'active' : '';
        btn.onclick = () => {
          this.state.selectedShell = id;
          this.refresh();
        };
        this.shellSelectorEl.appendChild(btn);
      }
    }
  }
}
