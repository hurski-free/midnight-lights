import {
  getCurrentLanguageOption,
  getLocale,
  setLocale,
  SUPPORTED_LANGUAGES,
  tUi,
  type LocaleCode
} from '../i18n';

export class LanguagePicker {
  private rootEl: HTMLElement;
  private triggerBtn: HTMLButtonElement;
  private popupEl: HTMLElement;
  private searchInput: HTMLInputElement;
  private listEl: HTMLElement;
  private isOpen = false;

  constructor(container: HTMLElement, private onLocaleChange: (code: LocaleCode) => void) {
    container.innerHTML = '';
    container.classList.add('lang-picker');

    this.rootEl = container;
    this.triggerBtn = document.createElement('button');
    this.triggerBtn.type = 'button';
    this.triggerBtn.className = 'lang-trigger';

    this.popupEl = document.createElement('div');
    this.popupEl.className = 'lang-popup hidden';

    this.searchInput = document.createElement('input');
    this.searchInput.type = 'text';
    this.searchInput.className = 'lang-search';
    this.searchInput.placeholder = tUi('lang.search_placeholder');

    this.listEl = document.createElement('div');
    this.listEl.className = 'lang-list';

    this.popupEl.append(this.searchInput, this.listEl);
    this.rootEl.append(this.triggerBtn, this.popupEl);

    this.bindEvents();
    this.updateTriggerLabel();
    this.renderList('');
  }

  private updateTriggerLabel(): void {
    const current = getCurrentLanguageOption();
    this.triggerBtn.textContent = `lang: ${current.nativeName}`;
    this.searchInput.placeholder = tUi('lang.search_placeholder');
  }

  private renderList(query: string): void {
    const q = query.trim().toLowerCase();
    const activeCode = getLocale();
    this.listEl.innerHTML = '';

    const filtered = SUPPORTED_LANGUAGES.filter(
      (item) =>
        !q ||
        item.nativeName.toLowerCase().includes(q) ||
        item.latinName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
    );

    for (const item of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lang-option ${item.code === activeCode ? 'active' : ''}`;
      btn.textContent = `${item.nativeName} (${item.code})`;
      btn.onclick = () => {
        setLocale(item.code);
        this.updateTriggerLabel();
        this.close();
        this.onLocaleChange(item.code);
      };
      this.listEl.appendChild(btn);
    }
  }

  private toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private open(): void {
    this.isOpen = true;
    this.popupEl.style.left = '';
    this.popupEl.style.right = '';
    this.popupEl.classList.remove('hidden');
    this.searchInput.value = '';
    this.renderList('');

    const rect = this.popupEl.getBoundingClientRect();
    if (rect.right > window.innerWidth - 8) {
      this.popupEl.style.left = 'auto';
      this.popupEl.style.right = '0';
    } else if (rect.left < 8) {
      this.popupEl.style.right = 'auto';
      this.popupEl.style.left = '0';
    }

    this.searchInput.focus();
  }

  private close(): void {
    this.isOpen = false;
    this.popupEl.classList.add('hidden');
  }

  private bindEvents(): void {
    this.triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.popupEl.addEventListener('click', (e) => e.stopPropagation());
    this.searchInput.addEventListener('input', () => this.renderList(this.searchInput.value));
    this.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });

    document.addEventListener('click', (e) => {
      if (this.isOpen && !this.rootEl.contains(e.target as Node)) {
        this.close();
      }
    });
  }
}
