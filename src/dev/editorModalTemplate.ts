import type { SettlementSeed } from '../data/planetMap';
import { tCityName, tDistrictName } from '../i18n';
import { getMaxDistrictsForTier } from './editorGenerator';

export function buildEditorModalHtml(
  draft: SettlementSeed,
  xNorm: number,
  yNorm: number,
  editingId: string | null,
  utcStr: string,
  detectedBiome: string
): string {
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
          <label>Название района<input class="d-name" type="text" value="${tDistrictName(d.id)}" /></label>
          <label>Население<input class="d-pop" type="number" step="1000" value="${d.population}" /></label>
          <label>Салюты (1..4)<input class="d-var" type="number" min="1" max="4" value="${d.varietyRequired}" /></label>
          <label>Интервал (с)<input class="d-int" type="number" step="0.1" value="${d.optimalIntervalSec}" /></label>
        </div>
      </div>`).join('');

  return `
    <div class="dev-modal-card">
      <div class="dev-modal-head">
        <h3>${editingId ? 'Редактирование города' : 'Новый город'} • ${utcStr}</h3>
        <button id="dev-rnd-btn" class="btn-fire" type="button">🎲 СГЕНЕРИРОВАТЬ ВСЁ</button>
      </div>
      <div class="dev-meta-line">Координаты: x=${xNorm}, y=${yNorm} • Природный биом карты: <b>${detectedBiome}</b></div>
      <div class="dev-grid">
        <label>ID города<input id="dev-id" type="text" value="${draft.id}" /></label>
        <label>Название города<input id="dev-name" type="text" value="${tCityName(draft.id)}" /></label>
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
}
