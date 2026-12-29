import { tCityName, tDistrictName, tUi, type UiKey } from '../i18n';
import {
  assignAutoMortar,
  getFreeMortars,
  getManualCooldownLeft,
  MAX_DISTRICT_AUTO_MORTARS
} from '../sim/FireworkEconomy';
import { resetWorldProgress, saveWorldProgress } from '../sim/SaveManager';
import {
  formatAutoMortarWindow,
  getLightMultiplier,
  getLocalHour,
  isAutoMortarWindowActive,
  isWeatherLocked
} from '../sim/WorldSim';
import type { ShellId } from '../types/fireworks';
import type { District, Settlement, WorldState } from '../types/world';
import { HudPanels } from './HudPanels';

export interface HudCallbacks {
  onSelectDistrictInScene: (dist: District, settlement: Settlement) => void;
}

export class HudController {
  private joyValueEl = document.getElementById('joy-value');
  private joyRateEl = document.getElementById('joy-rate');
  private localClockPillEl = document.getElementById('local-clock-pill');
  private localClockValueEl = document.getElementById('local-clock-value');
  private selectedNameEl = document.getElementById('selected-name');
  private selectedInfoEl = document.getElementById('selected-info');
  private districtListEl = document.getElementById('district-list');
  private mapActionsEl = document.getElementById('map-actions');
  private enterCityBtn = document.getElementById('enter-city-btn') as HTMLButtonElement | null;
  private assignAutoBtn = document.getElementById('assign-auto-btn') as HTMLButtonElement | null;
  private launchBtnEl = document.getElementById('launch-btn') as HTMLButtonElement | null;
  private resetProgressBtn: HTMLButtonElement | null = null;
  private freezeTimeBtn: HTMLButtonElement | null = null;
  private panels: HudPanels;

  constructor(private state: WorldState, private callbacks: HudCallbacks) {
    this.panels = new HudPanels(
      state,
      (w) => this.formatWeather(w),
      () => this.refresh(),
      callbacks.onSelectDistrictInScene
    );
    this.ensureFreezeTimeButton();
    this.assignAutoBtn?.addEventListener('click', () => {
      const s = this.getSelectedSettlement();
      const d = this.getSelectedDistrict();
      if (
        !s ||
        !d ||
        this.state.totalMortars < 2 ||
        getFreeMortars(this.state) <= 0 ||
        d.autoMortars >= MAX_DISTRICT_AUTO_MORTARS
      ) {
        return;
      }

      if (this.state.unlockedShells.length <= 1) {
        const onlyShell = this.state.unlockedShells[0] || 'spherical_burst';
        if (assignAutoMortar(this.state, s.id, d.id, onlyShell)) {
          this.refresh();
        }
        return;
      }

      this.openAutoMortarShellDialog(s, d);
    });
  }

  private ensureFreezeTimeButton(): void {
    const joyPill =
      this.joyValueEl?.closest('.stat-pill') ||
      document.querySelector('.joy-badge')?.closest('.stat-pill') ||
      document.querySelector('.joy-badge');
    const host =
      joyPill?.parentElement ||
      document.querySelector('.hud-right') ||
      document.querySelector('.hud-top');
    if (!host) return;

    if (!this.freezeTimeBtn && !document.getElementById('freeze-time-btn')) {
      const btn = document.createElement('button');
      btn.id = 'freeze-time-btn';
      btn.type = 'button';
      btn.className = 'freeze-time-btn';
      btn.onclick = () => {
        this.state.timeFrozen = !this.state.timeFrozen;
        this.refresh();
      };
      if (joyPill && joyPill.parentElement === host) {
        host.insertBefore(btn, joyPill);
      } else {
        host.appendChild(btn);
      }
      this.freezeTimeBtn = btn;
    }

    if (!this.resetProgressBtn && !document.getElementById('reset-progress-btn') && this.freezeTimeBtn) {
      const resetBtn = document.createElement('button');
      resetBtn.id = 'reset-progress-btn';
      resetBtn.type = 'button';
      resetBtn.className = 'freeze-time-btn reset-progress-btn';
      resetBtn.onclick = () => this.openResetConfirmDialog();
      host.insertBefore(resetBtn, this.freezeTimeBtn);
      this.resetProgressBtn = resetBtn;
    }
  }

  private openResetConfirmDialog(): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'dev-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'dev-modal-card';
    card.style.maxWidth = '380px';

    const title = document.createElement('h3');
    title.style.color = '#ff596e';
    title.style.fontSize = '1rem';
    title.textContent = tUi('hud.reset_title');

    const desc = document.createElement('div');
    desc.className = 'muted';
    desc.textContent = tUi('hud.reset_confirm_desc');

    const actions = document.createElement('div');
    actions.className = 'dev-modal-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = tUi('hud.cancel');
    cancelBtn.onclick = () => backdrop.remove();

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn-fire';
    confirmBtn.textContent = tUi('hud.reset_confirm_btn');
    confirmBtn.onclick = () => {
      backdrop.remove();
      resetWorldProgress();
    };

    actions.append(cancelBtn, confirmBtn);
    backdrop.onclick = (e) => {
      if (e.target === backdrop) backdrop.remove();
    };

    card.append(title, desc, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  private openAutoMortarShellDialog(s: Settlement, d: District): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'dev-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'dev-modal-card';
    card.style.maxWidth = '380px';

    const title = document.createElement('h3');
    title.style.color = '#ffd000';
    title.style.fontSize = '1rem';
    title.textContent = `${tCityName(s.id)} — ${tDistrictName(d.id)}`;

    const desc = document.createElement('div');
    desc.className = 'muted';
    desc.textContent = tUi('map.assign_auto', { free: getFreeMortars(this.state) });

    const list = document.createElement('div');
    list.className = 'district-list';
    for (const shellId of this.state.unlockedShells) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `🎆 ${tUi(`shell.${shellId}` as UiKey)}`;
      btn.onclick = () => {
        if (assignAutoMortar(this.state, s.id, d.id, shellId as ShellId)) {
          backdrop.remove();
          this.refresh();
        }
      };
      list.appendChild(btn);
    }

    const actions = document.createElement('div');
    actions.className = 'dev-modal-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = '✕';
    cancelBtn.onclick = () => backdrop.remove();
    actions.appendChild(cancelBtn);

    backdrop.onclick = (e) => {
      if (e.target === backdrop) backdrop.remove();
    };

    card.append(title, desc, list, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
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
    if (this.joyRateEl) {
      this.joyRateEl.textContent = this.state.timeFrozen
        ? '⏸ (+0.0/с)'
        : `(+${this.state.totalJoyRate.toFixed(1)}/с)`;
    }
    this.panels.updateAffordability();
    this.updateSceneClock();
    this.updateLaunchCooldown(nowSec);
  }

  private updateSceneClock(): void {
    const s = this.getSelectedSettlement();
    const show = this.state.activeView === 'scene3d' && Boolean(s);
    this.localClockPillEl?.classList.toggle('hidden', !show);
    if (show && s && this.localClockValueEl) {
      const localH = getLocalHour(this.state, s.xNorm);
      const hh = Math.floor(localH).toString().padStart(2, '0');
      const mm = Math.floor((localH % 1) * 60).toString().padStart(2, '0');
      this.localClockValueEl.textContent = `${hh}:${mm}`;
    }
  }

  private updateLaunchCooldown(nowSec: number): void {
    if (!this.launchBtnEl || this.state.activeView !== 'scene3d') return;
    const s = this.getSelectedSettlement();
    const d = this.getSelectedDistrict();
    if (!s || !d) return;

    const isDev = Boolean(document.getElementById('dev-toggle-btn')?.classList.contains('active'));
    if (!isDev && isWeatherLocked(s)) {
      this.launchBtnEl.disabled = true;
      this.launchBtnEl.textContent = this.formatWeather(s.weather);
      return;
    }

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
    const joyLabelText = `✨ ${tUi('hud.joy')}`;
    const joyBadgeEl = document.querySelector('.joy-badge');
    if (joyBadgeEl) {
      const prevEl = joyBadgeEl.previousElementSibling;
      if (prevEl && prevEl.classList.contains('stat-label')) {
        prevEl.textContent = joyLabelText;
      } else if (joyBadgeEl.firstChild?.nodeType === Node.TEXT_NODE) {
        joyBadgeEl.firstChild.textContent = `${joyLabelText} `;
      } else {
        joyBadgeEl.insertBefore(document.createTextNode(`${joyLabelText} `), joyBadgeEl.firstChild);
      }
    } else if (this.joyValueEl?.parentElement) {
      const pill = this.joyValueEl.closest('.stat-pill');
      const labelEl = pill?.querySelector('.stat-label');
      if (labelEl) {
        labelEl.textContent = joyLabelText;
      } else if (this.joyValueEl.previousSibling?.nodeType === Node.TEXT_NODE) {
        this.joyValueEl.previousSibling.textContent = `${joyLabelText} `;
      }
    }
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n as UiKey | undefined;
      if (key) el.textContent = tUi(key);
    });
    const backBtn = document.getElementById('back-to-map-btn');
    if (backBtn) backBtn.textContent = tUi('hud.back_to_map');
    const enterBtn = document.getElementById('enter-city-btn');
    if (enterBtn) enterBtn.textContent = tUi('map.enter_city');
    const workshopTitle = document.querySelector('.shop-section h3');
    if (workshopTitle) workshopTitle.textContent = tUi('workshop.title');
    document.querySelector('.boosts-panel')?.remove();

    this.ensureFreezeTimeButton();
    if (this.resetProgressBtn) {
      this.resetProgressBtn.textContent = tUi('hud.reset_btn');
      this.resetProgressBtn.title = tUi('hud.reset_title');
    }
    if (this.freezeTimeBtn) {
      this.freezeTimeBtn.textContent = this.state.timeFrozen
        ? tUi('hud.resume_time')
        : tUi('hud.freeze_time');
      this.freezeTimeBtn.classList.toggle('active', this.state.timeFrozen);
    }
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
      if (this.selectedNameEl) this.selectedNameEl.textContent = tCityName(s.id);
      if (this.selectedInfoEl) {
        const baseInfo = tUi('map.local_time_info', {
          time: `${hh}:${mm}`,
          mult: mult.toFixed(2),
          weather: this.formatWeather(s.weather)
        });
        const winStr = formatAutoMortarWindow(this.state.autoMortarDurationMinutes);
        const winActive = isAutoMortarWindowActive(localH, this.state.autoMortarDurationMinutes);
        this.selectedInfoEl.textContent = `${baseInfo} • 🤖 ${winStr}${winActive ? ' 🔥' : ''}`;
      }
      this.mapActionsEl?.classList.remove('hidden');
      if (this.enterCityBtn) {
        const isDev = Boolean(document.getElementById('dev-toggle-btn')?.classList.contains('active'));
        const locked = !isDev && isWeatherLocked(s);
        this.enterCityBtn.disabled = locked;
        this.enterCityBtn.textContent = locked ? this.formatWeather(s.weather) : tUi('map.enter_city');
      }

      if (this.districtListEl) {
        this.districtListEl.innerHTML = '';
        for (const dist of s.districts) {
          const chip = document.createElement('button');
          chip.className = dist.id === d?.id ? 'active' : '';
          chip.textContent = `${tDistrictName(dist.id)} (🤖 ${dist.autoMortars}/${MAX_DISTRICT_AUTO_MORTARS} | +${dist.currentJoyRate.toFixed(1)}/с)`;
          chip.onclick = () => {
            this.state.selectedDistrictId = dist.id;
            this.refresh();
          };
          this.districtListEl.appendChild(chip);
        }
      }

      const free = getFreeMortars(this.state);
      if (this.assignAutoBtn) {
        const isDistrictFull = Boolean(d && d.autoMortars >= MAX_DISTRICT_AUTO_MORTARS);
        const distSuffix = d ? ` → ${tDistrictName(d.id)} (${d.autoMortars}/${MAX_DISTRICT_AUTO_MORTARS})` : '';
        this.assignAutoBtn.textContent = `${tUi('map.assign_auto', { free })}${distSuffix}`;
        this.assignAutoBtn.disabled = this.state.totalMortars < 2 || free <= 0 || isDistrictFull;
      }
    } else {
      if (this.selectedNameEl) this.selectedNameEl.textContent = tUi('map.unselected_title');
      if (this.selectedInfoEl) this.selectedInfoEl.textContent = tUi('map.unselected_desc');
      if (this.districtListEl) this.districtListEl.innerHTML = '';
      this.mapActionsEl?.classList.add('hidden');
    }

    this.panels.renderWorkshop();
    this.panels.renderSceneBar(s, d);
    saveWorldProgress(this.state);
  }
}
