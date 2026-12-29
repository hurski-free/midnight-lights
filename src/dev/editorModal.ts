import type { DistrictSeed, SettlementSeed } from '../data/planetMap';
import { registerDevCityLocale, tCityName } from '../i18n';
import type { LatitudeZone } from '../types/world';
import { buildDistrictToponym } from './cityDictionary';
import type { LocalizedToponym } from './cityLocalization';
import { buildAllLocalesForToponym } from './cityTranslit';
import {
  buildRandomSettlement,
  generateDistrictsWithLocales,
  getLayoutForTier,
  getMaxDistrictsForTier,
  type LocaleStore
} from './editorGenerator';
import { buildEditorModalHtml } from './editorModalTemplate';

export interface ModalCallbacks {
  onSave: (saved: SettlementSeed) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function renderEditorModal(
  modalEl: HTMLElement,
  draft: SettlementSeed,
  xNorm: number,
  yNorm: number,
  editingId: string | null,
  nextIndex: number,
  utcStr: string,
  detectedBiome: string,
  localeMap: LocaleStore,
  callbacks: ModalCallbacks
): void {
  modalEl.innerHTML = buildEditorModalHtml(draft, xNorm, yNorm, editingId, utcStr, detectedBiome);
  bindModalEvents(modalEl, draft, xNorm, yNorm, editingId, nextIndex, utcStr, detectedBiome, localeMap, callbacks);
}

function readDraftFromForm(
  modalEl: HTMLElement,
  draft: SettlementSeed,
  xNorm: number,
  yNorm: number,
  localeMap: LocaleStore
): SettlementSeed {
  const getVal = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement).value;
  const newId = getVal('dev-id').trim() || draft.id;
  const newTier = getVal('dev-tier') as 'town' | 'city' | 'metropolis';
  const newLat = getVal('dev-lat') as LatitudeZone;
  const layout = getLayoutForTier(newTier);
  const cityName = getVal('dev-name').trim() || tCityName(draft.id);
  const existingEntry = localeMap[draft.id] || localeMap[newId];
  const distLocs: Record<string, LocalizedToponym> = {};

  const maxHForTier = newTier === 'town' ? 10 : newTier === 'city' ? 20 : 34;
  const densForTier = newTier === 'town' ? 0.65 : newTier === 'city' ? 0.85 : 1.25;
  const rows = Array.from(modalEl.querySelectorAll('.dev-district-row'));
  const updatedDistricts: DistrictSeed[] = rows.map((row, idx) => {
    const prev = draft.districts.at(idx) || draft.districts.at(0)!;
    const q = (cls: string) => (row.querySelector(cls) as HTMLInputElement).value;
    const dId = `${newId}_d${idx + 1}`;
    const dName = q('.d-name').trim() || `District ${idx + 1}`;
    const prevDistLoc = existingEntry?.districts[prev.id] || existingEntry?.districts[dId];
    distLocs[dId] = prevDistLoc && Object.values(prevDistLoc).includes(dName)
      ? prevDistLoc
      : buildAllLocalesForToponym(dName);
    const defaultPop = newTier === 'town' ? 2500 : newTier === 'city' ? 95000 : 1200000;
    const parsedPop = Number(q('.d-pop'));
    const finalPop = parsedPop > 0 ? Math.max(500, parsedPop) : defaultPop;
    return {
      ...prev,
      id: dId,
      population: finalPop,
      varietyRequired: Math.max(1, Math.min(4, Number(q('.d-var')) || 1)),
      optimalIntervalSec: Math.max(1.0, Number(q('.d-int')) || 2.5),
      layout,
      maxHeight: maxHForTier,
      density: densForTier,
      launchPos: prev.launchPos
    };
  });

  const cityLoc = existingEntry?.city && Object.values(existingEntry.city).includes(cityName)
    ? existingEntry.city
    : buildAllLocalesForToponym(cityName);
  localeMap[newId] = { city: cityLoc, districts: distLocs };
  registerDevCityLocale(newId, cityLoc, distLocs);

  return { id: newId, xNorm, yNorm, latitude: newLat, tier: newTier, districts: updatedDistricts };
}

function bindModalEvents(
  modalEl: HTMLElement,
  draft: SettlementSeed,
  xNorm: number,
  yNorm: number,
  editingId: string | null,
  nextIndex: number,
  utcStr: string,
  detectedBiome: string,
  localeMap: LocaleStore,
  callbacks: ModalCallbacks
): void {
  const rerender = (nextDraft: SettlementSeed) =>
    renderEditorModal(modalEl, nextDraft, xNorm, yNorm, editingId, nextIndex, utcStr, detectedBiome, localeMap, callbacks);

  modalEl.querySelectorAll('.d-pop').forEach((inp) => {
    (inp as HTMLInputElement).oninput = () => {
      let sum = 0;
      modalEl.querySelectorAll('.d-pop').forEach((el) => {
        sum += Math.max(0, Number((el as HTMLInputElement).value) || 0);
      });
      const totalEl = document.getElementById('dev-total-pop');
      if (totalEl) totalEl.textContent = sum.toLocaleString('ru-RU');
    };
  });

  document.getElementById('dev-rnd-btn')!.onclick = () => {
    const keepLat = (document.getElementById('dev-lat') as HTMLSelectElement).value as LatitudeZone;
    rerender(buildRandomSettlement(xNorm, yNorm, keepLat, nextIndex, editingId, localeMap, false));
  };

  document.getElementById('dev-rnd-dist-btn')!.onclick = () => {
    const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
    const seed = Math.floor(10 + Math.random() * 900);
    const generated = generateDistrictsWithLocales(current.id, current.tier, seed);
    current.districts = generated.districts;
    if (localeMap[current.id]) {
      localeMap[current.id].districts = generated.districtLocales;
      registerDevCityLocale(current.id, localeMap[current.id].city, generated.districtLocales);
    }
    rerender(current);
  };

  document.getElementById('dev-tier')!.onchange = () => {
    const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
    const maxAllowed = getMaxDistrictsForTier(current.tier);
    if (current.tier === 'town') {
      const first = current.districts.at(0) || {
        id: `${current.id}_d1`,
        population: 2500,
        varietyRequired: 1,
        optimalIntervalSec: 3.0,
        seed: Math.floor(10 + Math.random() * 900),
        layout: 'village' as const,
        launchPos: { x: 0, y: 0.8, z: 0 },
        maxHeight: 9,
        density: 0.65
      };
      first.launchPos = { x: 0, y: 0.8, z: 0 };
      current.districts = new Array(first);
    } else {
      if (current.districts.length > maxAllowed) current.districts = current.districts.slice(0, maxAllowed);
      if (current.tier === 'metropolis' && current.districts.length < 3) {
        const generated = generateDistrictsWithLocales(current.id, 'metropolis', Math.floor(10 + Math.random() * 900));
        current.districts = generated.districts;
        if (localeMap[current.id]) {
          localeMap[current.id].districts = generated.districtLocales;
          registerDevCityLocale(current.id, localeMap[current.id].city, generated.districtLocales);
        }
      }
    }
    rerender(current);
  };

  document.getElementById('dev-add-dist')!.onclick = () => {
    const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
    const maxAllowed = getMaxDistrictsForTier(current.tier);
    if (current.tier === 'town' || current.districts.length >= maxAllowed) return;
    const nextIdx = current.districts.length;
    const dToponym = buildDistrictToponym(nextIdx);
    const dId = `${current.id}_d${nextIdx + 1}`;
    if (localeMap[current.id]) {
      localeMap[current.id].districts[dId] = dToponym;
      registerDevCityLocale(current.id, localeMap[current.id].city, localeMap[current.id].districts);
    }
    const angle = (nextIdx / maxAllowed) * Math.PI * 2;
    const spread = current.tier === 'metropolis' ? 68 : 38;
    current.districts.push({
      id: dId,
      population: current.tier === 'metropolis' ? 450000 : 75000,
      varietyRequired: current.tier === 'metropolis' ? 3 : 2,
      optimalIntervalSec: 2.4,
      seed: 50 + nextIdx * 17,
      layout: getLayoutForTier(current.tier),
      launchPos: { x: Math.round(Math.cos(angle) * spread), y: 1.0, z: Math.round(Math.sin(angle) * spread) },
      maxHeight: current.tier === 'metropolis' ? 28 : 18,
      density: current.tier === 'metropolis' ? 1.25 : 0.85
    });
    rerender(current);
  };

  modalEl.querySelectorAll('.dev-del-dist').forEach((btn) => {
    (btn as HTMLButtonElement).onclick = () => {
      const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
      current.districts.splice(Number((btn as HTMLElement).dataset.idx), 1);
      rerender(current);
    };
  });

  document.getElementById('dev-cancel-btn')!.onclick = () => callbacks.onClose();
  const delBtn = document.getElementById('dev-del-btn');
  if (delBtn) delBtn.onclick = () => callbacks.onDelete();
  document.getElementById('dev-save-btn')!.onclick = () =>
    callbacks.onSave(readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap));
}
