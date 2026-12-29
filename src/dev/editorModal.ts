import type { DistrictSeed, SettlementSeed } from '../data/planetMap';
import { registerDevCityLocale, type LocaleCode } from '../i18n';
import type { LatitudeZone } from '../types/world';
import { DEV_DISTRICT_POOL } from './cityDictionary';
import {
  buildRandomSettlement,
  generateDistrictsForTier,
  getLayoutForTier,
  getMaxDistrictsForTier,
  type LocaleStore
} from './editorGenerator';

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
  const maxDist = getMaxDistrictsForTier(draft.tier);
  const isTown = draft.tier === 'town';
  const totalPop = draft.districts.reduce((acc, d) => acc + (Number(d.population) || 0), 0);

  const districtsHtml = draft.districts.map((d, i) => `
      <div class="dev-district-row" data-idx="${i}">
        <div class="dev-dist-head">
          <span>Район #${i + 1}</span>
          ${!isTown && draft.districts.length > 1 ? `<button type="button" class="dev-del-dist" data-idx="${i}">✕</button>` : ''}
        </div>
        <div class="dev-dist-grid">
          <label>Название района<input class="d-name" type="text" value="${d.name}" /></label>
          <label>Население<input class="d-pop" type="number" step="1000" value="${d.population}" /></label>
          <label>Салюты (1..4)<input class="d-var" type="number" min="1" max="4" value="${d.varietyRequired}" /></label>
          <label>Интервал (с)<input class="d-int" type="number" step="0.1" value="${d.optimalIntervalSec}" /></label>
        </div>
      </div>`).join('');

  modalEl.innerHTML = `
    <div class="dev-modal-card">
      <div class="dev-modal-head">
        <h3>${editingId ? 'Редактирование города' : 'Новый город'} • ${utcStr}</h3>
        <button id="dev-rnd-btn" class="btn-fire" type="button">🎲 СГЕНЕРИРОВАТЬ ВСЁ</button>
      </div>
      <div class="dev-meta-line">Координаты: x=${xNorm}, y=${yNorm} • Природный биом карты: <b>${detectedBiome}</b></div>
      <div class="dev-grid">
        <label>ID города<input id="dev-id" type="text" value="${draft.id}" /></label>
        <label>Название города<input id="dev-name" type="text" value="${draft.name}" /></label>
        <label>Тип поселения
          <select id="dev-tier">
            <option value="town" ${draft.tier === 'town' ? 'selected' : ''}>Посёлок (до 1 района)</option>
            <option value="city" ${draft.tier === 'city' ? 'selected' : ''}>Город (до 3 районов)</option>
            <option value="metropolis" ${draft.tier === 'metropolis' ? 'selected' : ''}>Мегаполис (до 7 районов)</option>
          </select>
        </label>
        <label>Климатический пояс (авто, не рандомится)
          <select id="dev-lat">
            <option value="north" ${draft.latitude === 'north' ? 'selected' : ''}>Полярный (north)</option>
            <option value="temperate" ${draft.latitude === 'temperate' ? 'selected' : ''}>Умеренный (temperate)</option>
            <option value="south" ${draft.latitude === 'south' ? 'selected' : ''}>Экваториальный (south)</option>
          </select>
        </label>
      </div>
      <div class="dev-districts-wrap">
        <div class="dev-districts-bar">
          <span>Районы: ${draft.districts.length} / ${maxDist} • Население: <b id="dev-total-pop">${totalPop.toLocaleString('ru-RU')}</b></span>
          <div style="display:flex;gap:6px">
            <button id="dev-rnd-dist-btn" class="btn-secondary" type="button">🎲 Перегенерировать районы</button>
            <button id="dev-add-dist" class="btn-secondary" type="button" ${isTown || draft.districts.length >= maxDist ? 'disabled' : ''}>+ Добавить район</button>
          </div>
        </div>
        <div class="dev-districts-list">${districtsHtml}</div>
      </div>
      <div class="dev-modal-actions">
        ${editingId ? '<button id="dev-del-btn" class="btn-secondary" type="button">🗑 Удалить город</button>' : ''}
        <button id="dev-cancel-btn" class="btn-secondary" type="button">Отмена</button>
        <button id="dev-save-btn" class="btn-fire" type="button">✅ Сохранить на карту</button>
      </div>
    </div>
  `;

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
  const cityName = getVal('dev-name').trim() || draft.name;
  const distLocs: Record<string, Record<LocaleCode, string>> = {};

  const maxHForTier = newTier === 'town' ? 10 : newTier === 'city' ? 20 : 34;
  const densForTier = newTier === 'town' ? 0.65 : newTier === 'city' ? 0.85 : 1.25;
  const rows = Array.from(modalEl.querySelectorAll('.dev-district-row'));
  const updatedDistricts: DistrictSeed[] = rows.map((row, idx) => {
    const prev = draft.districts.at(idx) || draft.districts.at(0)!;
    const q = (cls: string) => (row.querySelector(cls) as HTMLInputElement).value;
    const dId = `${newId}_d${idx + 1}`;
    const dName = q('.d-name').trim() || `District ${idx + 1}`;
    distLocs[dId] = { en: dName, ru: dName };
    const defaultPop = newTier === 'town' ? 2500 : newTier === 'city' ? 95000 : 1200000;
    const parsedPop = Number(q('.d-pop'));
    const finalPop = parsedPop > 0 ? Math.max(500, parsedPop) : defaultPop;
    return {
      ...prev,
      id: dId,
      name: dName,
      population: finalPop,
      varietyRequired: Math.max(1, Math.min(4, Number(q('.d-var')) || 1)),
      optimalIntervalSec: Math.max(1.0, Number(q('.d-int')) || 2.5),
      layout,
      maxHeight: maxHForTier,
      density: densForTier,
      launchPos: prev.launchPos
    };
  });

  localeMap[newId] = { city: { en: cityName, ru: cityName }, districts: distLocs };
  registerDevCityLocale(newId, localeMap[newId].city, distLocs);

  return { id: newId, name: cityName, xNorm, yNorm, latitude: newLat, tier: newTier, districts: updatedDistricts };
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
    current.districts = generateDistrictsForTier(current.id, current.tier, seed);
    rerender(current);
  };

  document.getElementById('dev-tier')!.onchange = () => {
    const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
    const maxAllowed = getMaxDistrictsForTier(current.tier);
    if (current.tier === 'town') {
      const first = current.districts.at(0)!;
      first.launchPos = { x: 0, y: 0.8, z: 0 };
      current.districts = new Array(first);
    } else {
      if (current.districts.length > maxAllowed) current.districts = current.districts.slice(0, maxAllowed);
      if (current.tier === 'metropolis' && current.districts.length < 3) {
        current.districts = generateDistrictsForTier(current.id, 'metropolis', Math.floor(10 + Math.random() * 900));
      }
    }
    rerender(current);
  };

  document.getElementById('dev-add-dist')!.onclick = () => {
    const current = readDraftFromForm(modalEl, draft, xNorm, yNorm, localeMap);
    const maxAllowed = getMaxDistrictsForTier(current.tier);
    if (current.tier === 'town' || current.districts.length >= maxAllowed) return;
    const nextIdx = current.districts.length;
    const dEntry = DEV_DISTRICT_POOL[nextIdx % DEV_DISTRICT_POOL.length];
    const dId = `${current.id}_d${nextIdx + 1}`;
    const angle = (nextIdx / maxAllowed) * Math.PI * 2;
    const spread = current.tier === 'metropolis' ? 68 : 38;
    current.districts.push({
      id: dId,
      name: `${dEntry.en}${nextIdx >= DEV_DISTRICT_POOL.length ? ` ${nextIdx + 1}` : ''}`,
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
