import { tCityName, tDistrictName, tUi, type UiKey } from '../i18n';
import {
  assignAutoMortar,
  AUTO_MORTAR_DURATION_STEP_MIN,
  buyAutoDurationUpgrade,
  buyNewMortar,
  buyQuickFuseUpgrade,
  buyResearch,
  getAutoDurationUpgradeCost,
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
import { createGameSvgIcon } from './gameIcons';
import { createShellSvgIcon } from './shellIcons';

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
  private sceneSidebarBoxEl: HTMLElement | null = null;
  private sceneEffectsTitleEl: HTMLElement | null = null;
  private sceneStatsRowEl: HTMLElement | null = null;
  private activeSidebarTab: 'workshop' | 'research' = 'workshop';
  private sidebarTabsBarEl: HTMLElement | null = null;

  constructor(
    private state: WorldState,
    private formatWeather: (w: Settlement['weather']) => string,
    private onRefresh: () => void,
    private onSelectDistrictInScene: (dist: District, settlement: Settlement) => void
  ) {
    this.ensureWorkshopScrollContainer();
    this.ensureResearchSection();
    this.ensureSidebarTabs();
    this.ensureSceneSidebarControls();
  }

  private ensureSidebarTabs(): void {
    const shopSection = this.shopShellsEl?.closest<HTMLElement>('.shop-section') || this.shopUpgradesEl?.closest<HTMLElement>('.shop-section');
    const researchSection = document.getElementById('research-section');
    const parent = shopSection?.parentElement;
    if (!parent || !shopSection || !researchSection || document.getElementById('sidebar-tabs-bar')) return;

    const tabsBar = document.createElement('div');
    tabsBar.id = 'sidebar-tabs-bar';
    tabsBar.className = 'sidebar-tabs-bar';

    const shopTab = document.createElement('button');
    shopTab.type = 'button';
    shopTab.className = 'sidebar-tab-btn active';
    shopTab.dataset.tab = 'workshop';
    shopTab.onclick = () => {
      this.activeSidebarTab = 'workshop';
      this.syncSidebarTabVisibility();
    };

    const resTab = document.createElement('button');
    resTab.type = 'button';
    resTab.className = 'sidebar-tab-btn';
    resTab.dataset.tab = 'research';
    resTab.onclick = () => {
      this.activeSidebarTab = 'research';
      this.syncSidebarTabVisibility();
    };

    tabsBar.append(shopTab, resTab);
    parent.insertBefore(tabsBar, shopSection);
    this.sidebarTabsBarEl = tabsBar;
    this.syncSidebarTabVisibility();
  }

  private syncSidebarTabVisibility(): void {
    const shopSection = this.shopShellsEl?.closest<HTMLElement>('.shop-section') || this.shopUpgradesEl?.closest<HTMLElement>('.shop-section');
    const researchSection = document.getElementById('research-section');
    if (shopSection) shopSection.classList.toggle('hidden', this.activeSidebarTab !== 'workshop');
    if (researchSection) researchSection.classList.toggle('hidden', this.activeSidebarTab !== 'research');
    this.sidebarTabsBarEl?.querySelectorAll<HTMLButtonElement>('.sidebar-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.activeSidebarTab);
    });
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
    costValue?: number,
    iconEl?: SVGElement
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
    if (iconEl) {
      titleSpan.append(iconEl, document.createTextNode(label));
    } else {
      titleSpan.textContent = label;
    }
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

    const section = document.createElement('div');
    section.id = 'research-section';
    section.className = 'shop-section';

    const title = document.createElement('h3');
    title.className = 'hidden';
    this.researchTitleEl = title;

    const list = document.createElement('div');
    list.className = 'research-scroll-list';
    this.researchListEl = list;

    section.append(title, list);
    parent.append(section);
  }

  private ensureSceneSidebarControls(): void {
    const mapPanel = document.getElementById('map-panel');
    const districtList = document.getElementById('district-list');
    if (!mapPanel || !districtList || document.getElementById('scene-sidebar-controls')) return;

    const box = document.createElement('div');
    box.id = 'scene-sidebar-controls';
    box.className = 'scene-sidebar-box hidden';

    const effectsTitle = document.createElement('div');
    effectsTitle.className = 'scene-effects-title';

    const statsRow = document.createElement('div');
    statsRow.className = 'scene-sidebar-stats';
    if (this.localLightStatEl) statsRow.appendChild(this.localLightStatEl);
    if (this.localCadenceStatEl) statsRow.appendChild(this.localCadenceStatEl);
    if (this.localVarietyStatEl) statsRow.appendChild(this.localVarietyStatEl);

    box.append(effectsTitle, statsRow);

    const fireControls = document.querySelector<HTMLElement>('#fire-panel .fire-controls');
    if (fireControls && this.shellSelectorEl) {
      fireControls.insertBefore(this.shellSelectorEl, fireControls.firstChild);
    }

    districtList.insertAdjacentElement('beforebegin', box);
    this.sceneSidebarBoxEl = box;
    this.sceneEffectsTitleEl = effectsTitle;
    this.sceneStatsRowEl = statsRow;
  }

  renderWorkshop(): void {
    this.ensureSidebarTabs();
    const shopTab = this.sidebarTabsBarEl?.querySelector<HTMLButtonElement>('[data-tab="workshop"]');
    const resTab = this.sidebarTabsBarEl?.querySelector<HTMLButtonElement>('[data-tab="research"]');
    if (shopTab) shopTab.textContent = `🧨 ${tUi('workshop.title')}`;
    if (resTab) resTab.textContent = `🔬 ${tUi('research.title')}`;
    this.syncSidebarTabVisibility();

    if (this.shopUpgradesEl) {
      this.shopUpgradesEl.innerHTML = '';
      const mortarCost = getNewMortarCost(this.state);
      const freeMortars = getFreeMortars(this.state);
      const rawMortarTitle = tUi('workshop.buy_mortar', { cost: mortarCost })
        .replace(/^🧨\s*/, '')
        .replace(/\s*\([^)]*✨\)\s*$/, '');
      const buyMortarBtn = this.createShopButton(
        `${rawMortarTitle} (${freeMortars})`,
        `${mortarCost.toLocaleString()} ✨`,
        this.state.joy < mortarCost,
        () => { if (buyNewMortar(this.state)) this.onRefresh(); },
        undefined,
        mortarCost,
        createGameSvgIcon('mortar', 18)
      );
      this.shopUpgradesEl.appendChild(buyMortarBtn);

      const isMaxDur = this.state.autoMortarDurationMinutes >= MAX_AUTO_MORTAR_DURATION_MIN;
      const durCost = getAutoDurationUpgradeCost(this.state);
      const windowLabel = formatAutoMortarWindow(this.state.autoMortarDurationMinutes);
      const stepHours = Math.round(AUTO_MORTAR_DURATION_STEP_MIN / 60);
      const durBtn = this.createShopButton(
        `⏱ +${stepHours}h (${windowLabel})`,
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
          tUi(`shell.${spec.id}` as UiKey),
          `${spec.cost.toLocaleString()} ✨`,
          this.state.joy < spec.cost,
          () => { if (unlockShell(this.state, spec.id)) this.onRefresh(); },
          undefined,
          spec.cost,
          createShellSvgIcon(spec.id, 18)
        );
        this.shopShellsEl.appendChild(btn);
      }

      for (const trail of ROCKET_TRAIL_CATALOG) {
        if (this.state.unlockedTrails?.includes(trail.id)) continue;
        const isDoubleSpiral = trail.id === 'double_spiral';
        const trailTitle = isDoubleSpiral
          ? tUi(`trail.${trail.id}` as UiKey).replace(/^🧬\s*/, '')
          : tUi(`trail.${trail.id}` as UiKey);
        const btn = this.createShopButton(
          trailTitle,
          `${trail.cost.toLocaleString()} ✨`,
          this.state.joy < trail.cost,
          () => { if (unlockRocketTrail(this.state, trail.id)) this.onRefresh(); },
          tUi(`trail.${trail.id}.desc` as UiKey),
          trail.cost,
          isDoubleSpiral ? createGameSvgIcon('double_spiral', 18) : undefined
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
    this.ensureSceneSidebarControls();
    const hasSelection = Boolean(s && d);
    this.sceneSidebarBoxEl?.classList.toggle('hidden', !hasSelection);
    if (this.sceneEffectsTitleEl) {
      this.sceneEffectsTitleEl.textContent = tUi('scene.effects');
    }

    if (s && d) {
      const localH = getLocalHour(this.state, s.xNorm);
      const mult = getLightMultiplier(localH);
      const { uniqueCount, multiplier: varietyMult } = getVarietyStats(d);
      if (this.localPlaceTitleEl) this.localPlaceTitleEl.textContent = `${tCityName(s.id)} — ${tDistrictName(d.id)} • ${this.formatWeather(s.weather)}`;
      if (this.localLightStatEl) this.localLightStatEl.textContent = tUi('scene.light', { mult: mult.toFixed(2) });
      if (this.localCadenceStatEl) this.localCadenceStatEl.classList.add('hidden');
      if (this.localVarietyStatEl) {
        const baseVar = tUi('scene.variety', { cur: uniqueCount, req: d.varietyRequired });
        this.localVarietyStatEl.textContent = `${baseVar} (×${varietyMult.toFixed(2)})`;
      }
      this.sceneStatsRowEl?.classList.toggle('hidden', !hasSelection);
      this.renderDistrictSwitcher(s, d);
    }

    if (this.shellSelectorEl) {
      this.shellSelectorEl.innerHTML = '';
      const manualCard = document.createElement('button');
      manualCard.type = 'button';
      manualCard.className = 'mortar-slot-card bottom-manual-card';

      const icon = document.createElement('span');
      icon.className = 'mortar-slot-icon';
      icon.appendChild(createShellSvgIcon(this.state.selectedShell, 22));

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
      manualCard.onclick = (e) => {
        e.stopPropagation();
        this.openShellPopover(manualCard, 'up', this.state.selectedShell, (shellId) => {
          this.state.selectedShell = shellId;
          this.onRefresh();
        });
      };
      this.shellSelectorEl.appendChild(manualCard);
    }
  }

  private closeActiveShellPopover(): HTMLElement | null {
    const existing = document.querySelector<HTMLElement>('.shell-popover');
    if (existing) existing.remove();
    return existing;
  }

  private openShellPopover(
    anchorEl: HTMLElement,
    placement: 'side' | 'up',
    activeShell: ShellId | null,
    onSelect: (shellId: ShellId) => void
  ): void {
    const prev = this.closeActiveShellPopover();
    if (prev && prev.dataset.anchorId === anchorEl.dataset.popoverAnchorId) {
      return;
    }

    const anchorId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    anchorEl.dataset.popoverAnchorId = anchorId;

    const popover = document.createElement('div');
    popover.className = `shell-popover shell-popover-${placement}`;
    popover.dataset.anchorId = anchorId;

    const list = document.createElement('div');
    list.className = 'shell-popover-list';

    for (const shellId of this.state.unlockedShells) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shell-choice-btn${shellId === activeShell ? ' active' : ''}`;
      btn.append(createShellSvgIcon(shellId as ShellId, 18), document.createTextNode(tUi(`shell.${shellId}` as UiKey)));
      btn.onclick = (e) => {
        e.stopPropagation();
        cleanup();
        onSelect(shellId as ShellId);
      };
      list.appendChild(btn);
    }

    popover.appendChild(list);
    document.body.appendChild(popover);

    const anchorRect = anchorEl.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const margin = 8;

    if (placement === 'up') {
      const left = Math.max(
        margin,
        Math.min(window.innerWidth - popRect.width - margin, anchorRect.left)
      );
      const top = Math.max(margin, anchorRect.top - popRect.height - 8);
      popover.style.left = `${Math.round(left)}px`;
      popover.style.top = `${Math.round(top)}px`;
    } else {
      const baseLeft = anchorRect.right + 6;
      const left = Math.min(window.innerWidth - popRect.width - margin, baseLeft);
      const top = Math.max(
        margin,
        Math.min(window.innerHeight - popRect.height - margin, anchorRect.top - 4)
      );
      popover.style.left = `${Math.round(left)}px`;
      popover.style.top = `${Math.round(top)}px`;
    }

    const onOutsideClick = (e: MouseEvent) => {
      if (!popover.contains(e.target as Node) && !anchorEl.contains(e.target as Node)) {
        cleanup();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        cleanup();
      }
    };

    const cleanup = () => {
      popover.remove();
      delete anchorEl.dataset.popoverAnchorId;
      document.removeEventListener('click', onOutsideClick, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };

    popover.onclick = (e) => e.stopPropagation();
    window.setTimeout(() => {
      document.addEventListener('click', onOutsideClick, true);
      window.addEventListener('keydown', onKeyDown, true);
    }, 0);
  }

  renderDistrictList(container: HTMLElement, s: Settlement, activeDistrict: District | undefined): void {
    container.innerHTML = '';
    const isScene = this.state.activeView === 'scene3d';
    const freeCount = getFreeMortars(this.state);

    for (const dist of s.districts) {
      const row = document.createElement('div');
      const isSelected = dist.id === activeDistrict?.id;
      row.className = `district-row-card${isSelected ? ' active' : ''}`;

      const infoEl = document.createElement('div');
      infoEl.className = 'district-row-info clickable';

      const nameEl = document.createElement('div');
      nameEl.className = 'district-row-name';
      nameEl.textContent = tDistrictName(dist.id);

      const popEl = document.createElement('div');
      popEl.className = 'district-row-pop';
      popEl.textContent = `👥 ${dist.population.toLocaleString('ru-RU')}`;

      infoEl.append(nameEl, popEl);
      infoEl.onclick = () => {
        if (this.state.selectedDistrictId === dist.id) return;
        this.state.selectedDistrictId = dist.id;
        if (isScene) {
          this.onSelectDistrictInScene(dist, s);
        }
        this.onRefresh();
      };

      const slotsWrap = document.createElement('div');
      slotsWrap.className = 'district-row-mortars';

      for (let i = 0; i < MAX_DISTRICT_AUTO_MORTARS; i++) {
        const hasMortar = i < dist.autoMortars;
        const slotBtn = document.createElement('button');
        slotBtn.type = 'button';
        slotBtn.className = `district-mortar-icon-btn${hasMortar ? ' filled' : ''}`;

        if (hasMortar) {
          const shellId = dist.autoMortarShells[i] || 'spherical_burst';
          slotBtn.textContent = '';
          slotBtn.appendChild(createShellSvgIcon(shellId, 18));
          slotBtn.title = `#${i + 1}: ${tUi(`shell.${shellId}` as UiKey)}`;
          slotBtn.onclick = (e) => {
            e.stopPropagation();
            this.openShellPopover(
              slotBtn,
              'side',
              shellId,
              (chosenShell) => {
                if (setAutoMortarShell(this.state, s.id, dist.id, i, chosenShell)) {
                  this.onRefresh();
                }
              }
            );
          };
        } else {
          const canPlace = this.state.totalMortars >= 2 && freeCount > 0;
          slotBtn.textContent = '+';
          slotBtn.disabled = !canPlace;
          slotBtn.title = canPlace ? tUi('map.assign_auto', { free: freeCount }) : `#${i + 1}`;
          if (canPlace) {
            slotBtn.onclick = (e) => {
              e.stopPropagation();
              this.openShellPopover(
                slotBtn,
                'side',
                null,
                (chosenShell) => {
                  if (assignAutoMortar(this.state, s.id, dist.id, chosenShell)) {
                    this.onRefresh();
                  }
                }
              );
            };
          }
        }
        slotsWrap.appendChild(slotBtn);
      }
      row.append(infoEl, slotsWrap);
      container.appendChild(row);
    }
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
