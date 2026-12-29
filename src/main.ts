import './style.css';
import { AudioSynth } from './audio/AudioSynth';
import { PLANET_SETTLEMENTS } from './data/planetMap';
import { MapEditor } from './dev/MapEditor';
import { FireworkScene } from './scene3d/FireworkScene';
import {
  createInitialWorld,
  registerManualLaunch,
  stepEconomy
} from './sim/FireworkEconomy';
import {
  getLightMultiplier,
  getLocalHour,
  isWeatherLocked,
  updateWorldSim
} from './sim/WorldSim';
import type { WorldState } from './types/world';
import { HudController } from './ui/HudController';
import { LanguagePicker } from './ui/LanguagePicker';
import { MapInputHandler } from './ui/MapInputHandler';
import { MapShader } from './ui/MapShader';

const workspaceEl = document.getElementById('workspace')!;
const mapViewportEl = document.getElementById('map-viewport')!;
const mapGlCanvas = document.getElementById('map-gl-canvas') as HTMLCanvasElement;
const sceneContainer = document.getElementById('scene3d-container')!;
const backToMapBtn = document.getElementById('back-to-map-btn') as HTMLButtonElement | null;
const mapPanelEl = document.getElementById('map-panel')!;
const firePanelEl = document.getElementById('fire-panel')!;

const state: WorldState = createInitialWorld(PLANET_SETTLEMENTS);
const scene3d = new FireworkScene(sceneContainer);
const mapShader = new MapShader(mapGlCanvas);
const audio = new AudioSynth();

const hud = new HudController(state, {
  onSelectDistrictInScene: (dist, settlement) => {
    scene3d.loadDistrict(dist.architecture, settlement.xNorm, settlement.yNorm);
  }
});

const devEditor = import.meta.env.DEV ? new MapEditor(state, () => hud.refresh()) : null;

const mapInput = new MapInputHandler(mapViewportEl, mapGlCanvas, state, mapShader, devEditor, {
  onRefreshUI: () => hud.refresh(),
  onEnterScene: () => switchView('scene3d')
});

function switchView(view: 'map' | 'scene3d'): void {
  state.activeView = view;
  if (view === 'map') {
    workspaceEl.classList.remove('hidden');
    mapViewportEl.classList.remove('hidden');
    sceneContainer.classList.add('hidden');
    mapPanelEl.classList.remove('hidden');
    firePanelEl.classList.add('hidden');
    backToMapBtn?.classList.add('hidden');
    resize();
  } else {
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (!s || !d) return;
    workspaceEl.classList.add('hidden');
    sceneContainer.classList.remove('hidden');
    firePanelEl.classList.remove('hidden');
    if (backToMapBtn) {
      backToMapBtn.classList.remove('hidden');
      backToMapBtn.disabled = false;
      backToMapBtn.style.pointerEvents = 'auto';
    }
    scene3d.loadDistrict(d.architecture, s.xNorm, s.yNorm);
    scene3d.resize();
  }
  hud.refresh();
}

const langSwitcherEl = document.getElementById('lang-switcher');
if (langSwitcherEl) {
  new LanguagePicker(langSwitcherEl, () => hud.refresh());
}

function resize(): void {
  const rect = mapViewportEl.getBoundingClientRect();
  mapShader.resize(Math.max(1, Math.floor(rect.width)), Math.max(1, Math.floor(rect.height)));
  scene3d.resize();
}

window.addEventListener('resize', resize);
backToMapBtn?.addEventListener('click', () => switchView('map'));

document.getElementById('enter-city-btn')?.addEventListener('click', () => {
  const s = hud.getSelectedSettlement();
  if (s && !isWeatherLocked(s)) switchView('scene3d');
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
  scene3d.launch(state.selectedShell);
  audio.playLaunch();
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
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (!s || !d) return;
    if (devEditor.regenerateCityBuildings(s.id) !== null) {
      scene3d.loadDistrict(d.architecture, s.xNorm, s.yNorm);
      hud.refresh();
    }
  };
  backMapBtnEl.parentElement.appendChild(regenCityBtn);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault();
    triggerManualFire();
  }
});

let lastFrame = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.1, (now - lastFrame) * 0.001);
  const elapsed = now * 0.001;
  lastFrame = now;

  updateWorldSim(state, dt, elapsed);
  stepEconomy(state, dt, elapsed, () => {
    if (state.activeView === 'scene3d') scene3d.launch(state.selectedShell);
  });

  if (state.activeView === 'map') {
    mapShader.render(state, elapsed);
  } else {
    const s = hud.getSelectedSettlement();
    const d = hud.getSelectedDistrict();
    if (s && d) {
      const localH = getLocalHour(state, s.xNorm);
      scene3d.setEnvironment(getLightMultiplier(localH), s.latitude, localH, s.yNorm);
      scene3d.updateAndRender(dt, elapsed, () => audio.playExplosion());
    }
  }

  hud.updateJoyCounter(elapsed);
  requestAnimationFrame(loop);
}

resize();
hud.refresh();
requestAnimationFrame(loop);
