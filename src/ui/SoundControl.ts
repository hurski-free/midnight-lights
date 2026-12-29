import type { AudioSynth } from '../audio/AudioSynth';

export class SoundControl {
  private rootEl: HTMLElement;
  private muteBtn: HTMLButtonElement;
  private popoverEl: HTMLElement;
  private sliderEl: HTMLInputElement;
  private pctEl: HTMLSpanElement;

  constructor(parentEl: HTMLElement, private audio: AudioSynth) {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'sound-control';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'sound-trigger';

    this.popoverEl = document.createElement('div');
    this.popoverEl.className = 'sound-popover';

    this.sliderEl = document.createElement('input');
    this.sliderEl.type = 'range';
    this.sliderEl.className = 'sound-slider';
    this.sliderEl.min = '0';
    this.sliderEl.max = '100';
    this.sliderEl.step = '1';

    this.pctEl = document.createElement('span');
    this.pctEl.className = 'sound-pct';

    this.popoverEl.append(this.sliderEl, this.pctEl);
    this.rootEl.append(this.muteBtn, this.popoverEl);
    parentEl.appendChild(this.rootEl);

    this.bindEvents();
    this.syncUi();
  }

  private syncUi(): void {
    const active = this.audio.isEnabled();
    const volPct = Math.round(this.audio.getVolume() * 100);
    const displayPct = active ? volPct : 0;

    this.muteBtn.textContent = !active ? '🔇' : volPct > 50 ? '🔊' : '🔉';
    this.muteBtn.classList.toggle('muted-state', !active);
    this.sliderEl.value = String(displayPct);
    this.pctEl.textContent = `${displayPct}%`;
  }

  private bindEvents(): void {
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.initFromGesture();
      this.audio.setEnabled(!this.audio.isEnabled());
      this.syncUi();
    });

    this.popoverEl.addEventListener('click', (e) => e.stopPropagation());

    this.sliderEl.addEventListener('input', () => {
      this.audio.initFromGesture();
      const val = Number(this.sliderEl.value) / 100;
      this.audio.setVolume(val);
      this.syncUi();
    });
  }
}
