import { tCityName, tDistrictName, tUi, type UiKey } from '../i18n';
import { getManualCooldownLeft } from '../sim/FireworkEconomy';
import { resetWorldProgress, saveWorldProgress } from '../sim/SaveManager';
import { formatAutoMortarWindow, getLocalHour, isAutoMortarWindowActive, isWeatherLocked } from '../sim/WorldSim';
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
  private autoWindowBadgeEl: HTMLElement | null = null;
  private panels: HudPanels;

  constructor(private state: WorldState, private callbacks: HudCallbacks) {
    this.organizeTopHud();
    this.assignAutoBtn?.classList.add('hidden');
    this.panels = new HudPanels(
      state,
      (w) => this.formatWeather(w),
      () => this.refresh(),
      callbacks.onSelectDistrictInScene
    );
    this.ensureFreezeTimeButton();
  }

  private organizeTopHud(): void {
    const hudTop = document.querySelector('.hud-top');
    const hudLeft = hudTop?.querySelector('.hud-left');
    const hudRight = hudTop?.querySelector('.hud-right');
    if (!hudTop || !hudLeft || !hudRight) return;

    let hudCenter = hudTop.querySelector<HTMLElement>('.hud-center');
    if (!hudCenter) {
      hudCenter = document.createElement('div');
      hudCenter.className = 'hud-center';
      hudTop.insertBefore(hudCenter, hudRight);
    }

    const backBtn = document.getElementById('back-to-map-btn');
    if (backBtn) hudLeft.appendChild(backBtn);

    const mapPanel = document.getElementById('map-panel');
    if (mapPanel && this.selectedNameEl && this.localClockPillEl) {
      let titleRow = mapPanel.querySelector<HTMLElement>('.sidebar-city-header');
      if (!titleRow) {
        titleRow = document.createElement('div');
        titleRow.className = 'sidebar-city-header';
        this.selectedNameEl.parentElement?.insertBefore(titleRow, this.selectedNameEl);
      }
      titleRow.append(this.selectedNameEl);
      titleRow.insertAdjacentElement('afterend', this.localClockPillEl);
    }

    const joyPill =
      this.joyValueEl?.closest<HTMLElement>('.stat-pill') ||
      document.querySelector<HTMLElement>('.joy-badge')?.closest<HTMLElement>('.stat-pill');
    if (joyPill) {
      joyPill.classList.add('joy-center-pill');
      hudCenter.appendChild(joyPill);
    }

    const langEl = document.getElementById('lang-switcher');
    const soundEl = document.querySelector<HTMLElement>('.sound-control');
    const guideBtn = document.getElementById('guide-trigger-btn');
    if (langEl) hudRight.appendChild(langEl);
    if (soundEl) hudRight.appendChild(soundEl);
    if (guideBtn) hudRight.appendChild(guideBtn);
  }

  private ensureFreezeTimeButton(): void {
    this.organizeTopHud();
    const clockHost = this.localClockPillEl || document.querySelector<HTMLElement>('.hud-left');
    const mapPanel = document.getElementById('map-panel');
    if (!clockHost) return;

    if (!this.autoWindowBadgeEl && !document.getElementById('auto-window-badge')) {
      const badge = document.createElement('span');
      badge.id = 'auto-window-badge';
      badge.className = 'auto-window-badge';
      clockHost.insertBefore(badge, clockHost.firstChild);
      this.autoWindowBadgeEl = badge;
    }

    if (!this.freezeTimeBtn && !document.getElementById('freeze-time-btn')) {
      const btn = document.createElement('button');
      btn.id = 'freeze-time-btn';
      btn.type = 'button';
      btn.className = 'clock-freeze-btn';
      btn.onclick = (e) => {
        e.stopPropagation();
        this.state.timeFrozen = !this.state.timeFrozen;
        this.refresh();
      };
      clockHost.appendChild(btn);
      this.freezeTimeBtn = btn;
    }

    if (mapPanel && !this.resetProgressBtn && !document.getElementById('reset-progress-btn')) {
      const resetBtn = document.createElement('button');
      resetBtn.id = 'reset-progress-btn';
      resetBtn.type = 'button';
      resetBtn.className = 'sidebar-reset-btn';
      resetBtn.onclick = () => this.openResetConfirmDialog();
      mapPanel.appendChild(resetBtn);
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
    this.updateSelectedHeaderInfo();
    this.updateSceneClock();
    this.updateLaunchCooldown(nowSec);
  }

  private updateSelectedHeaderInfo(): void {
    const s = this.getSelectedSettlement();
    if (!s || !this.selectedInfoEl) return;
    const totalPop = s.districts.reduce((acc, item) => acc + item.population, 0);
    const nextText = `👥 ${totalPop.toLocaleString('ru-RU')} • ${this.formatWeather(s.weather)}`;
    if (this.selectedInfoEl.textContent !== nextText) {
      this.selectedInfoEl.textContent = nextText;
    }
  }

  private updateSceneClock(): void {
    const s = this.getSelectedSettlement();
    const show = Boolean(s);
    this.localClockPillEl?.classList.toggle('hidden', !show);
    if (show && s && this.localClockValueEl) {
      const localH = getLocalHour(this.state, s.xNorm);
      const hh = Math.floor(localH).toString().padStart(2, '0');
      const mm = Math.floor((localH % 1) * 60).toString().padStart(2, '0');
      this.localClockValueEl.textContent = `${hh}:${mm}`;

      if (this.autoWindowBadgeEl) {
        const winText = formatAutoMortarWindow(this.state.autoMortarDurationMinutes);
        const isActive = !isWeatherLocked(s) && isAutoMortarWindowActive(localH, this.state.autoMortarDurationMinutes);
        const nextLabel = `🎆 ${winText}`;
        if (this.autoWindowBadgeEl.textContent !== nextLabel) {
          this.autoWindowBadgeEl.textContent = nextLabel;
        }
        this.autoWindowBadgeEl.classList.toggle('active-window', isActive);
      }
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
    if (backBtn) backBtn.textContent = `${tUi('hud.back_to_map')} (Esc)`;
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
      const tipText = this.state.timeFrozen
        ? tUi('hud.resume_time')
        : tUi('hud.freeze_time');
      this.freezeTimeBtn.textContent = this.state.timeFrozen ? '▶' : '⏸';
      this.freezeTimeBtn.title = tipText;
      this.freezeTimeBtn.setAttribute('aria-label', tipText);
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
      if (this.selectedNameEl) this.selectedNameEl.textContent = tCityName(s.id);
      if (this.selectedInfoEl) {
        const totalPop = s.districts.reduce((acc, item) => acc + item.population, 0);
        this.selectedInfoEl.textContent = `👥 ${totalPop.toLocaleString('ru-RU')} • ${this.formatWeather(s.weather)}`;
      }
      const isScene = this.state.activeView === 'scene3d';
      this.mapActionsEl?.classList.remove('hidden');
      this.mapActionsEl?.classList.toggle('scene-placeholder', isScene);
      if (this.enterCityBtn) {
        this.enterCityBtn.disabled = false;
        this.enterCityBtn.textContent = tUi('map.enter_city');
      }

      if (this.districtListEl) {
        this.panels.renderDistrictList(this.districtListEl, s, d);
      }
      this.assignAutoBtn?.classList.add('hidden');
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
