import './style.css';
import { AudioSynth } from './audio/AudioSynth';
import { loadPlanetSettlements } from './data/planetMap';
import { MapEditor } from './dev/MapEditor';
import { ensureCityLocaleLoaded, getLocale } from './i18n';
import { FireworkScene } from './scene3d/FireworkScene';
import {
  createInitialWorld,
  pickRandomUnlockedTrail,
  registerManualLaunch,
  stepEconomy
} from './sim/FireworkEconomy';
import { applySavedProgress, saveWorldProgress } from './sim/SaveManager';
import {
  getLightMultiplier,
  getLocalHour,
  getSettlementWind,
  isWeatherLocked,
  updateWorldSim
} from './sim/WorldSim';
import type { WorldState } from './types/world';
import { GuideModal } from './ui/GuideModal';
import { HudController } from './ui/HudController';
import { LanguagePicker } from './ui/LanguagePicker';
import { MapInputHandler } from './ui/MapInputHandler';
import { MapShader } from './ui/MapShader';
import { SoundControl } from './ui/SoundControl';

const workspaceEl = document.getElementById('workspace')!;
const mapViewportEl = document.getElementById('map-viewport')!;
const mapGlCanvas = document.getElementById('map-gl-canvas') as HTMLCanvasElement;
const sceneContainer = document.getElementById('scene3d-container')!;
const backToMapBtn = document.getElementById('back-to-map-btn') as HTMLButtonElement | null;
const mapPanelEl = document.getElementById('map-panel')!;
const firePanelEl = document.getElementById('fire-panel')!;
const genOverlayEl = document.getElementById('city-gen-overlay');
const genBarEl = document.getElementById('city-gen-bar');
const genStepEl = document.getElementById('city-gen-step');

const state: WorldState = createInitialWorld([]);
const scene3d = new FireworkScene(sceneContainer);
const mapShader = new MapShader(mapGlCanvas);
const audio = new AudioSynth();
let isGeneratingCity = false;

async function runCityGeneration(arch: Parameters<typeof scene3d.loadDistrict>[0], xNorm: number, yNorm: number): Promise<void> {
  if (isGeneratingCity) return;
  if (scene3d.hasCachedDistrict(arch, xNorm, yNorm)) {
    scene3d.loadDistrict(arch, xNorm, yNorm);
    return;
  }
  isGeneratingCity = true;
  const regenBtn = document.getElementById('dev-regen-buildings-btn') as HTMLButtonElement | null;
  if (regenBtn) regenBtn.disabled = true;
  if (genBarEl) genBarEl.style.width = '8%';
  if (genStepEl) genStepEl.textContent = 'Инициализация генератора...';
  genOverlayEl?.classList.remove('hidden');
  try {
    await scene3d.loadDistrictWithProgress(arch, xNorm, yNorm, (pct, label) => {
      if (genBarEl) genBarEl.style.width = `${pct}%`;
      if (genStepEl) genStepEl.textContent = label;
    });
  } finally {
    genOverlayEl?.classList.add('hidden');
    if (regenBtn) regenBtn.disabled = false;
    isGeneratingCity = false;
  }
}

const hud = new HudController(state, {
  onSelectDistrictInScene: (dist, settlement) => {
    const firstStruct = settlement.districts.at(0)?.architecture.structure;
    if (firstStruct && !dist.architecture.structure) {
      dist.architecture.structure = firstStruct;
    }
    void runCityGeneration(dist.architecture, settlement.xNorm, settlement.yNorm).then(() => {
      const builtStruct = dist.architecture.structure;
      if (builtStruct) {
        for (const item of settlement.districts) {
          item.architecture.structure = builtStruct;
        }
      }
    });
  }
});

const devEditor = import.meta.env.DEV
  ? new MapEditor(
    state,
    () => hud.refresh(),
    (settlement) => {
      const firstDist = settlement.districts.at(0);
      if (firstDist) {
        scene3d.prebuildDistrict(firstDist.architecture, settlement.xNorm, settlement.yNorm);
      }
    }
  )
  : null;

function switchView(view: 'map' | 'scene3d'): void {
  state.activeView = view;
  mapPanelEl.classList.remove('hidden');
  if (view === 'map') {
    audio.stopAll();
    scene3d.clearPyrotechnics();
    workspaceEl.classList.remove('hidden');
    workspaceEl.classList.remove('scene-mode');
    mapViewportEl.classList.remove('hidden');
    sceneContainer.classList.add('hidden');
    firePanelEl.classList.add('hidden');
    backToMapBtn?.classList.add('hidden');
    resize();
  } else {
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (!s || !d) return;
    workspaceEl.classList.remove('hidden');
    workspaceEl.classList.add('scene-mode');
    mapViewportEl.classList.add('hidden');
    sceneContainer.classList.remove('hidden');
    firePanelEl.classList.remove('hidden');
    if (backToMapBtn) {
      backToMapBtn.classList.remove('hidden');
      backToMapBtn.disabled = false;
      backToMapBtn.style.pointerEvents = 'auto';
    }
    scene3d.resize();
    void runCityGeneration(d.architecture, s.xNorm, s.yNorm).then(() => {
      devEditor?.syncSettlementStructure(s.id);
    });
  }
  hud.refresh();
}

function ensureFavicon(): void {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  let link = document.querySelector<HTMLLinkElement>('link[rel*="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.type = 'image/svg+xml';
  link.href = `${normBase}favicon.svg`;
}
ensureFavicon();

let guideModal: GuideModal | null = null;
const langSwitcherEl = document.getElementById('lang-switcher');
if (langSwitcherEl) {
  new LanguagePicker(langSwitcherEl, (code) => {
    void ensureCityLocaleLoaded(code).then(() => {
      guideModal?.refreshTranslations();
      hud.refresh();
    });
  });
  if (langSwitcherEl.parentElement) {
    new SoundControl(langSwitcherEl.parentElement, audio);
    guideModal = new GuideModal(langSwitcherEl.parentElement);
    guideModal.maybeShowFirstTime();
  }
}

function resize(): void {
  const rect = mapViewportEl.getBoundingClientRect();
  mapShader.resize(Math.max(1, Math.floor(rect.width)), Math.max(1, Math.floor(rect.height)));
  scene3d.resize();
}

new MapInputHandler(mapViewportEl, mapGlCanvas, state, devEditor, {
  onRefreshUI: () => {
    mapShader.markOverlayDirty();
    hud.refresh();
  },
  onEnterScene: () => switchView('scene3d')
});

window.addEventListener('resize', resize);
backToMapBtn?.addEventListener('click', () => switchView('map'));

document.getElementById('enter-city-btn')?.addEventListener('click', () => {
  const s = hud.getSelectedSettlement();
  if (s) switchView('scene3d');
});

function triggerManualFire(): void {
  if (state.activeView !== 'scene3d') return;
  const s = hud.getSelectedSettlement();
  const d = hud.getSelectedDistrict();
  if (!s || !d) return;
  const allowLockedInDev = Boolean(devEditor && devEditor.enabled);
  const launched = registerManualLaunch(
    state,
    s.id,
    d.id,
    state.selectedShell,
    performance.now() * 0.001,
    allowLockedInDev
  );
  if (!launched) return;
  const { dist, pan } = scene3d.launch(state.selectedShell, undefined, pickRandomUnlockedTrail(state));
  audio.playLaunch(dist, pan, 1.0);
  hud.refresh();
}

const fireBtnEl = document.getElementById('launch-btn');
if (fireBtnEl) {
  fireBtnEl.onclick = triggerManualFire;
}

const backMapBtnEl = document.getElementById('back-to-map-btn');
if (devEditor && backMapBtnEl?.parentElement) {
  const regenCityBtn = document.createElement('button');
  regenCityBtn.id = 'dev-regen-buildings-btn';
  regenCityBtn.type = 'button';
  regenCityBtn.className = 'btn-secondary';
  regenCityBtn.classList.toggle('hidden', !devEditor.enabled || state.activeView !== 'scene3d');
  regenCityBtn.textContent = '🎲 Перегенерировать строения';
  regenCityBtn.onclick = () => {
    if (isGeneratingCity) return;
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (!s || !d) return;
    if (devEditor.regenerateCityBuildings(s.id) !== null) {
      void runCityGeneration(d.architecture, s.xNorm, s.yNorm).then(() => {
        devEditor.syncSettlementStructure(s.id);
        hud.refresh();
      });
    }
  };
  backMapBtnEl.parentElement.appendChild(regenCityBtn);
}

const unlockAudioOnFirstGesture = () => {
  audio.initFromGesture();
  window.removeEventListener('pointerdown', unlockAudioOnFirstGesture);
  window.removeEventListener('keydown', unlockAudioOnFirstGesture);
};
window.addEventListener('pointerdown', unlockAudioOnFirstGesture, { passive: true });
window.addEventListener('keydown', unlockAudioOnFirstGesture, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (document.querySelector('.dev-modal-backdrop:not(.hidden), .shell-popover')) return;
    if (state.activeView === 'scene3d') {
      e.preventDefault();
      switchView('map');
    }
    return;
  }
  if (e.code === 'Space' && !e.repeat) {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault();
    triggerManualFire();
  }
});

let lastFrame = performance.now();
let lastAutoSaveSec = 0;

window.addEventListener('beforeunload', () => saveWorldProgress(state));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    saveWorldProgress(state);
  }
});

function loop(now: number): void {
  const dt = Math.min(0.1, (now - lastFrame) * 0.001);
  const elapsed = now * 0.001;
  lastFrame = now;

  if (elapsed - lastAutoSaveSec >= 3.0) {
    lastAutoSaveSec = elapsed;
    saveWorldProgress(state);
  }

  const frozenSolarHours = state.solarTimeHours;
  updateWorldSim(state, dt, elapsed);
  if (state.timeFrozen) {
    state.solarTimeHours = frozenSolarHours;
  }
  stepEconomy(state, dt, elapsed, (dist, shellId) => {
    if (state.activeView === 'scene3d') {
      const { dist: camDist, pan } = scene3d.launch(
        shellId,
        dist.architecture.launchPos,
        pickRandomUnlockedTrail(state)
      );
      audio.playLaunch(camDist, pan, 0.55);
    }
  });
  if (state.activeView === 'map') {
    mapShader.render(state, elapsed);
  } else {
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (s && d) {
      const localH = getLocalHour(state, s.xNorm);
      const wind = getSettlementWind(state, s.xNorm, s.yNorm, elapsed);
      scene3d.setEnvironment(
        getLightMultiplier(localH),
        s.latitude,
        localH,
        s.yNorm,
        s.weather,
        s.cloudDensity,
        wind.vx,
        wind.vy
      );
      scene3d.updateAndRender(dt, elapsed, (shellId, distance, pan) =>
        audio.playExplosion(shellId, distance, pan)
      );
    }
  }

  hud.updateJoyCounter(elapsed);
  requestAnimationFrame(loop);
}

async function lazyBootWorld(): Promise<void> {
  const waitFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 16)));
  await waitFrame();

  isGeneratingCity = true;
  const titleEl = genOverlayEl?.querySelector('.gen-title');
  const prevTitle = titleEl?.textContent || '🏗️ Генерация города...';
  if (titleEl) titleEl.textContent = '🌍 Загрузка городов и локализаций...';
  if (genBarEl) genBarEl.style.width = '5%';
  if (genStepEl) genStepEl.textContent = 'Загрузка словарей и списка городов...';
  genOverlayEl?.classList.remove('hidden');

  try {
    await ensureCityLocaleLoaded(getLocale());
    const seeds = await loadPlanetSettlements();
    const loadedWorld = createInitialWorld(seeds);
    state.settlements = loadedWorld.settlements;
    state.selectedSettlementId = loadedWorld.selectedSettlementId;
    state.selectedDistrictId = loadedWorld.selectedDistrictId;
    applySavedProgress(state);
    devEditor?.syncFromState();
    hud.refresh();

    const total = state.settlements.length;
    for (let i = 0; i < total; i++) {
      const s = state.settlements[i];
      const firstDist = s.districts.at(0);
      const pct = 10 + Math.round(((i + 1) / Math.max(1, total)) * 90);
      if (genBarEl) genBarEl.style.width = `${pct}%`;
      if (genStepEl) genStepEl.textContent = `Построение городов: ${i + 1} / ${total}`;
      if (firstDist) {
        scene3d.prebuildDistrict(firstDist.architecture, s.xNorm, s.yNorm);
      }
      if (i % 2 === 1 || i === total - 1) {
        await waitFrame();
      }
    }
  } finally {
    if (titleEl) titleEl.textContent = prevTitle;
    genOverlayEl?.classList.add('hidden');
    isGeneratingCity = false;
    hud.refresh();
  }
}

resize();
hud.refresh();
lastFrame = performance.now();
requestAnimationFrame(loop);
void lazyBootWorld();
