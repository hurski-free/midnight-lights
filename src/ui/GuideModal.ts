import { tUi } from '../i18n';
import { createGameSvgIcon, type GameIconId } from './gameIcons';

const GUIDE_SEEN_KEY = 'midnight-lights.guide.seen.v1';

export class GuideModal {
  private triggerBtn: HTMLButtonElement;

  constructor(parentEl: HTMLElement) {
    this.triggerBtn = document.createElement('button');
    this.triggerBtn.id = 'guide-trigger-btn';
    this.triggerBtn.type = 'button';
    this.triggerBtn.className = 'sound-trigger';
    this.triggerBtn.textContent = '❓';
    this.triggerBtn.onclick = (e) => {
      e.stopPropagation();
      this.open();
    };
    parentEl.appendChild(this.triggerBtn);
    this.refreshTranslations();
  }

  refreshTranslations(): void {
    this.triggerBtn.title = tUi('guide.btn_title');
    this.triggerBtn.setAttribute('aria-label', tUi('guide.btn_title'));
  }

  maybeShowFirstTime(): void {
    try {
      if (window.localStorage.getItem(GUIDE_SEEN_KEY) === '1') return;
    } catch {
      // Игнорируем недоступность localStorage
    }
    this.open();
  }

  private markSeen(): void {
    try {
      window.localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // Игнорируем недоступность localStorage
    }
  }

  open(): void {
    if (document.getElementById('guide-modal-backdrop')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'guide-modal-backdrop';
    backdrop.className = 'dev-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'dev-modal-card guide-modal-card';

    const head = document.createElement('div');
    head.className = 'dev-modal-head';
    const title = document.createElement('h3');
    title.textContent = tUi('guide.title');
    const closeX = document.createElement('button');
    closeX.type = 'button';
    closeX.textContent = '✕';
    head.append(title, closeX);

    const body = document.createElement('div');
    body.className = 'guide-steps-list';

    const steps: Array<{ icon?: string; svgIcon?: GameIconId; heading: string; text: string }> = [
      { icon: '🌍', heading: tUi('guide.step1_title'), text: tUi('guide.step1_desc') },
      { icon: '🚀', heading: tUi('guide.step2_title'), text: tUi('guide.step2_desc') },
      { svgIcon: 'mortar', heading: tUi('guide.step3_title'), text: tUi('guide.step3_desc') },
      { icon: '🕒', heading: tUi('guide.step4_title'), text: tUi('guide.step4_desc') },
      { icon: '✨', heading: tUi('guide.step5_title'), text: tUi('guide.step5_desc') }
    ];

    for (const step of steps) {
      const item = document.createElement('div');
      item.className = 'guide-step-item';

      const iconEl = document.createElement('div');
      iconEl.className = 'guide-step-icon';
      if (step.svgIcon) {
        iconEl.appendChild(createGameSvgIcon(step.svgIcon, 22));
      } else {
        iconEl.textContent = step.icon || '';
      }

      const contentEl = document.createElement('div');
      contentEl.className = 'guide-step-content';

      const h4 = document.createElement('div');
      h4.className = 'guide-step-title';
      h4.textContent = step.heading;

      const p = document.createElement('div');
      p.className = 'muted';
      p.textContent = step.text;

      contentEl.append(h4, p);
      item.append(iconEl, contentEl);
      body.appendChild(item);
    }

    const actions = document.createElement('div');
    actions.className = 'dev-modal-actions';
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'btn-fire';
    okBtn.textContent = tUi('guide.got_it');
    actions.appendChild(okBtn);

    const dismiss = () => {
      this.markSeen();
      backdrop.remove();
    };

    closeX.onclick = dismiss;
    okBtn.onclick = dismiss;
    backdrop.onclick = (e) => {
      if (e.target === backdrop) dismiss();
    };

    card.append(head, body, actions);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
  }
}
