import { tCityName, tDistrictName, tUi, type UiKey } from '../i18n';
import {
  assignAutoMortar,
  AUTO_MORTAR_DURATION_STEP_MIN,
  buyAutoDurationUpgrade,
  buyNewMortar,
  buyQuickFuseUpgrade,
  buyResearch,
  getAutoDurationUpgradeCost,
  getCadenceMultiplier,
  getFreeMortars,
  getNewMortarCost,
  getQuickFuseCost,
  getResearchCost,
  getVarietyStats,
  MAX_AUTO_MORTAR_DURATION_MIN,
  MAX_DISTRICT_AUTO_MORTARS,
  MAX_QUICK_FUSE_LEVEL,
  RESEARCH_CATALOG,
  setAutoMortarShell,
  unlockRocketTrail,
  unlockShell
} from '../sim/FireworkEconomy';
import { formatAutoMortarWindow, getLightMultiplier, getLocalHour } from '../sim/WorldSim';
import { ROCKET_TRAIL_CATALOG, SHELL_CATALOG, type ShellId } from '../types/fireworks';
import type { District, ResearchId, Settlement, WorldState } from '../types/world';

export class HudPanels {
  private shopUpgradesEl = document.getElementById('shop-mortars');
  private shopShellsEl = document.getElementById('shop-shells');
  private researchListEl: HTMLElement | null = null;
  private researchTitleEl: HTMLElement | null = null;
  private localPlaceTitleEl = document.getElementById('local-place-title');
  private localDistrictSwitcherEl = document.getElementById('local-district-switcher');
  private localLightStatEl = document.getElementById('local-light-stat');
  private localCadenceStatEl = document.getElementById('local-cadence-stat');
  private localVarietyStatEl = document.getElementById('local-variety-stat');
  private shellSelectorEl = document.getElementById('shell-selector');
  private mortarSlotsEl: HTMLElement | null = null;

  constructor(
    private state: WorldState,
    private formatWeather: (w: Settlement['weather']) => string,
    private onRefresh: () => void,
    private onSelectDistrictInScene: (dist: District, settlement: Settlement) => void
  ) {
    this.ensureWorkshopScrollContainer();
    this.ensureResearchSection();
    this.ensureMortarSlotsBar();
  }

  private ensureMortarSlotsBar(): void {
    const firePanel = document.getElementById('fire-panel');
    if (!firePanel || document.getElementById('local-auto-mortars')) return;
    const bar = document.createElement('div');
    bar.id = 'local-auto-mortars';
    bar.className = 'mortar-slots-bar';
    const controls = firePanel.querySelector('.fire-controls');
    if (controls) {
      firePanel.insertBefore(bar, controls);
    } else {
      firePanel.appendChild(bar);
    }
    this.mortarSlotsEl = bar;
  }

  private ensureWorkshopScrollContainer(): void {
    if (!this.shopUpgradesEl || !this.shopShellsEl) return;
    if (this.shopUpgradesEl.parentElement?.classList.contains('shop-scroll-list')) return;
    const section = this.shopUpgradesEl.parentElement;
    if (!section) return;

    const scrollWrap = document.createElement('div');
    scrollWrap.className = 'shop-scroll-list';
    section.insertBefore(scrollWrap, this.shopUpgradesEl);
    scrollWrap.append(this.shopUpgradesEl, this.shopShellsEl);
  }

  private createShopButton(
    label: string,
    priceText: string,
    disabled: boolean,
    onClick: () => void,
    description?: string,
    costValue?: number
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-btn';
    btn.disabled = disabled;
    if (costValue !== undefined && Number.isFinite(costValue)) {
      btn.dataset.cost = String(costValue);
    }
    if (description) btn.title = description;

    const leftSpan = document.createElement('span');
    leftSpan.className = 'shop-btn-label';

    const titleSpan = document.createElement('span');
    titleSpan.className = 'shop-btn-title';
    titleSpan.textContent = label;
    leftSpan.appendChild(titleSpan);

    if (description) {
      const descSpan = document.createElement('span');
      descSpan.className = 'shop-btn-desc';
      descSpan.textContent = description;
      leftSpan.appendChild(descSpan);
    }

    const rightSpan = document.createElement('span');
    rightSpan.className = 'shop-btn-price';
    rightSpan.textContent = priceText;

    btn.append(leftSpan, rightSpan);
    btn.onclick = onClick;
    return btn;
  }

  private ensureResearchSection(): void {
    const shopSection = this.shopShellsEl?.closest('.shop-section') || this.shopUpgradesEl?.closest('.shop-section');
    const parent = shopSection?.parentElement;
    if (!parent || document.getElementById('research-section')) return;

    const divider = document.createElement('hr');
    divider.className = 'divider';

    const section = document.createElement('div');
    section.id = 'research-section';
    section.className = 'shop-section';

    const title = document.createElement('h3');
    this.researchTitleEl = title;

    const list = document.createElement('div');
    list.className = 'research-scroll-list';
    this.researchListEl = list;

    section.append(title, list);
    parent.append(divider, section);
  }

  renderWorkshop(): void {
    if (this.shopUpgradesEl) {
      this.shopUpgradesEl.innerHTML = '';
      const mortarCost = getNewMortarCost(this.state);
      const rawMortarTitle = tUi('workshop.buy_mortar', { cost: mortarCost }).replace(/\s*\([^)]*✨\)\s*$/, '');
      const buyMortarBtn = this.createShopButton(
        rawMortarTitle,
        `${mortarCost.toLocaleString()} ✨`,
        this.state.joy < mortarCost,
        () => { if (buyNewMortar(this.state)) this.onRefresh(); },
        undefined,
        mortarCost
      );
      this.shopUpgradesEl.appendChild(buyMortarBtn);

      const isMaxDur = this.state.autoMortarDurationMinutes >= MAX_AUTO_MORTAR_DURATION_MIN;
      const durCost = getAutoDurationUpgradeCost(this.state);
      const windowLabel = formatAutoMortarWindow(this.state.autoMortarDurationMinutes);
      const stepHours = Math.round(AUTO_MORTAR_DURATION_STEP_MIN / 60);
      const durBtn = this.createShopButton(
        `⏱ 🤖 +${stepHours}h (${windowLabel})`,
        isMaxDur ? 'MAX' : `${durCost.toLocaleString()} ✨`,
        isMaxDur || this.state.joy < durCost,
        () => { if (buyAutoDurationUpgrade(this.state)) this.onRefresh(); },
        undefined,
        isMaxDur ? undefined : durCost
      );
      this.shopUpgradesEl.appendChild(durBtn);

      const fuseLvl = this.state.quickFuseLevel || 0;
      const isMaxFuse = fuseLvl >= MAX_QUICK_FUSE_LEVEL;
      const fuseCost = getQuickFuseCost(this.state);
      const fuseBtn = this.createShopButton(
        `${tUi('workshop.quick_fuse')} (${fuseLvl}/${MAX_QUICK_FUSE_LEVEL})`,
        isMaxFuse ? 'MAX' : `${fuseCost.toLocaleString()} ✨`,
        isMaxFuse || this.state.joy < fuseCost,
        () => { if (buyQuickFuseUpgrade(this.state)) this.onRefresh(); },
        undefined,
        isMaxFuse ? undefined : fuseCost
      );
      this.shopUpgradesEl.appendChild(fuseBtn);
    }

    if (this.shopShellsEl) {
      this.shopShellsEl.innerHTML = '';
      for (const spec of SHELL_CATALOG) {
        if (this.state.unlockedShells.includes(spec.id)) continue;
        const btn = this.createShopButton(
          `🎆 ${tUi(`shell.${spec.id}` as UiKey)}`,
          `${spec.cost.toLocaleString()} ✨`,
          this.state.joy < spec.cost,
          () => { if (unlockShell(this.state, spec.id)) this.onRefresh(); },
          undefined,
          spec.cost
        );
        this.shopShellsEl.appendChild(btn);
      }

      for (const trail of ROCKET_TRAIL_CATALOG) {
        if (this.state.unlockedTrails?.includes(trail.id)) continue;
        const btn = this.createShopButton(
          tUi(`trail.${trail.id}` as UiKey),
          `${trail.cost.toLocaleString()} ✨`,
          this.state.joy < trail.cost,
          () => { if (unlockRocketTrail(this.state, trail.id)) this.onRefresh(); },
          tUi(`trail.${trail.id}.desc` as UiKey),
          trail.cost
        );
        this.shopShellsEl.appendChild(btn);
      }
    }

    this.renderResearchCenter();
  }

  private renderResearchCenter(): void {
    this.ensureResearchSection();
    if (this.researchTitleEl) {
      this.researchTitleEl.textContent = tUi('research.title');
    }
    if (!this.researchListEl) return;
    this.researchListEl.innerHTML = '';

    for (const spec of RESEARCH_CATALOG) {
      const lvl = this.state.researchLevels?.[spec.id] || 0;
      const isMax = lvl >= spec.maxLevel;
      const cost = getResearchCost(this.state, spec.id);
      const label = `${tUi(`research.${spec.id}` as UiKey)} (${lvl}/${spec.maxLevel})`;
      const desc = tUi(`research.${spec.id}.desc` as UiKey);
      const btn = this.createShopButton(
        label,
        isMax ? 'MAX' : `${cost.toLocaleString()} ✨`,
        isMax || this.state.joy < cost,
        () => { if (buyResearch(this.state, spec.id as ResearchId)) this.onRefresh(); },
        desc,
        isMax ? undefined : cost
      );
      this.researchListEl.appendChild(btn);
    }
  }

  updateAffordability(): void {
    const joy = this.state.joy;
    const containers = [this.shopUpgradesEl, this.shopShellsEl, this.researchListEl];
    for (const container of containers) {
      if (!container) continue;
      container.querySelectorAll<HTMLButtonElement>('button.shop-btn').forEach((btn) => {
        if (!btn.dataset.cost) return;
        const cost = Number(btn.dataset.cost);
        btn.disabled = joy < cost;
      });
    }
  }

  renderSceneBar(s: Settlement | undefined, d: District | undefined): void {
    if (s && d) {
      const localH = getLocalHour(this.state, s.xNorm);
      const mult = getLightMultiplier(localH);
      const { uniqueCount, multiplier: varietyMult } = getVarietyStats(d);
      const cadenceMult = getCadenceMultiplier(d);
      if (this.localPlaceTitleEl) this.localPlaceTitleEl.textContent = `${tCityName(s.id)} — ${tDistrictName(d.id)} • ${this.formatWeather(s.weather)}`;
      if (this.localLightStatEl) this.localLightStatEl.textContent = tUi('scene.light', { mult: mult.toFixed(2) });
      if (this.localCadenceStatEl) this.localCadenceStatEl.textContent = `⏱ ×${cadenceMult.toFixed(2)} (${d.optimalIntervalSec.toFixed(1)}s)`;
      if (this.localVarietyStatEl) {
        const baseVar = tUi('scene.variety', { cur: uniqueCount, req: d.varietyRequired });
        this.localVarietyStatEl.textContent = `${baseVar} (×${varietyMult.toFixed(2)})`;
      }
      this.renderMortarSlots(s, d);
      this.renderDistrictSwitcher(s, d);
    }

    if (this.shellSelectorEl) {
      this.shellSelectorEl.innerHTML = '';
      const manualCard = document.createElement('button');
      manualCard.type = 'button';
      manualCard.className = 'mortar-slot-card';

      const icon = document.createElement('span');
      icon.className = 'mortar-slot-icon';
      icon.textContent = '🧨';

      const meta = document.createElement('span');
      meta.className = 'mortar-slot-meta';

      const num = document.createElement('span');
      num.className = 'mortar-slot-num';
      num.textContent = '🧨 #1';

      const shellLabel = document.createElement('span');
      shellLabel.className = 'mortar-slot-shell';
      shellLabel.textContent = tUi(`shell.${this.state.selectedShell}` as UiKey);

      meta.append(num, shellLabel);
      manualCard.append(icon, meta);
      manualCard.onclick = () => this.openManualShellDialog();
      this.shellSelectorEl.appendChild(manualCard);
    }
  }

  private openManualShellDialog(): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'dev-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'dev-modal-card';
    card.style.maxWidth = '380px';

    const title = document.createElement('h3');
    title.style.color = '#ffd000';
    title.style.fontSize = '1rem';
    title.textContent = `🧨 #1 — ${tUi(`shell.${this.state.selectedShell}` as UiKey)}`;

    const list = document.createElement('div');
    list.className = 'district-list';
    for (const shellId of this.state.unlockedShells) {
      const btn = document.createElement('button');
      btn.type = 'button';
      if (shellId === this.state.selectedShell) btn.className = 'active';
      btn.textContent = `🎆 ${tUi(`shell.${shellId}` as UiKey)}`;
      btn.onclick = () => {
        this.state.selectedShell = shellId as ShellId;
        backdrop.remove();
        this.onRefresh();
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

    card.append(title, list, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  private renderMortarSlots(s: Settlement, d: District): void {
    this.ensureMortarSlotsBar();
    if (!this.mortarSlotsEl) return;
    this.mortarSlotsEl.innerHTML = '';

    const freeCount = getFreeMortars(this.state);
    for (let i = 0; i < MAX_DISTRICT_AUTO_MORTARS; i++) {
      const hasMortar = i < d.autoMortars;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = hasMortar ? 'mortar-slot-card' : 'mortar-slot-card empty-slot';

      const icon = document.createElement('span');
      icon.className = 'mortar-slot-icon';
      icon.textContent = hasMortar ? '🎆' : '🤖';

      const meta = document.createElement('span');
      meta.className = 'mortar-slot-meta';

      const num = document.createElement('span');
      num.className = 'mortar-slot-num';
      num.textContent = `🤖 #${i + 1}`;

      const shellLabel = document.createElement('span');
      shellLabel.className = 'mortar-slot-shell';
      if (hasMortar) {
        const shellId = d.autoMortarShells[i] || 'spherical_burst';
        shellLabel.textContent = tUi(`shell.${shellId}` as UiKey);
        card.onclick = () => this.openMortarSlotDialog(s, d, i);
      } else {
        const canPlace = this.state.totalMortars >= 2 && freeCount > 0;
        shellLabel.textContent = canPlace ? `+ (${freeCount})` : '—';
        card.disabled = !canPlace;
        if (canPlace) {
          card.onclick = () => this.openMortarSlotDialog(s, d, null);
        }
      }

      meta.append(num, shellLabel);
      card.append(icon, meta);
      this.mortarSlotsEl.appendChild(card);
    }
  }

  private openMortarSlotDialog(s: Settlement, d: District, slotIndex: number | null): void {
    const backdrop = document.createElement('div');
    backdrop.className = 'dev-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'dev-modal-card';
    card.style.maxWidth = '380px';

    const title = document.createElement('h3');
    title.style.color = '#ffd000';
    title.style.fontSize = '1rem';
    const slotNum = slotIndex !== null ? slotIndex + 1 : d.autoMortars + 1;
    title.textContent = `${tDistrictName(d.id)} • 🤖 #${slotNum}`;

    const list = document.createElement('div');
    list.className = 'district-list';
    const currentShell = slotIndex !== null ? d.autoMortarShells[slotIndex] : null;

    for (const shellId of this.state.unlockedShells) {
      const btn = document.createElement('button');
      btn.type = 'button';
      if (shellId === currentShell) btn.className = 'active';
      btn.textContent = `🎆 ${tUi(`shell.${shellId}` as UiKey)}`;
      btn.onclick = () => {
        const ok =
          slotIndex !== null
            ? setAutoMortarShell(this.state, s.id, d.id, slotIndex, shellId as ShellId)
            : assignAutoMortar(this.state, s.id, d.id, shellId as ShellId);
        if (ok) {
          backdrop.remove();
          this.onRefresh();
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

    card.append(title, list, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }

  private renderDistrictSwitcher(s: Settlement, d: District): void {
    if (!this.localDistrictSwitcherEl) return;
    this.localDistrictSwitcherEl.innerHTML = '';
    this.localDistrictSwitcherEl.classList.toggle('hidden', s.districts.length <= 1);
    if (s.districts.length <= 1) return;
    for (const dist of s.districts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `📍 ${tDistrictName(dist.id)} (🤖 ${dist.autoMortars}/${MAX_DISTRICT_AUTO_MORTARS})`;
      btn.className = dist.id === d.id ? 'active' : '';
      btn.onclick = () => {
        if (this.state.selectedDistrictId === dist.id) return;
        this.state.selectedDistrictId = dist.id;
        this.onSelectDistrictInScene(dist, s);
        this.onRefresh();
      };
      this.localDistrictSwitcherEl.appendChild(btn);
    }
  }
}
