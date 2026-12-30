const SVG_NS = 'http://www.w3.org/2000/svg';

export type GameIconId = 'mortar' | 'double_spiral';

const GAME_SVG_BODY: Record<GameIconId, string> = {
  mortar: `
    <path d="M3 20.5 H14" stroke="#6f8ab5" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M4.2 19.8 L7.5 16.5 H11.2" fill="none" stroke="#9e6234" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="rotate(-34 10 15)">
      <path d="M5.5 13.4 L14.8 12.6 L14.8 17.4 L5.5 16.6 Z" fill="#2b3f63" stroke="#8bb4f0" stroke-width="1.2" stroke-linejoin="round"/>
      <rect x="14.2" y="12.1" width="1.7" height="5.8" rx="0.7" fill="#ffd000"/>
      <line x1="8.8" y1="13.2" x2="8.8" y2="16.8" stroke="#ffd000" stroke-width="1.1"/>
      <circle cx="4.6" cy="15" r="1.2" fill="#5c7aa6"/>
    </g>
    <circle cx="9.2" cy="17.8" r="2.9" fill="#1b2a47" stroke="#c98549" stroke-width="1.4"/>
    <circle cx="9.2" cy="17.8" r="1" fill="#ffd000"/>
    <g stroke-linecap="round" stroke-width="1.3">
      <line x1="18.2" y1="6.8" x2="18.2" y2="3.2" stroke="#ffd000"/>
      <line x1="18.2" y1="6.8" x2="21.4" y2="4.6" stroke="#ff4d6d"/>
      <line x1="18.2" y1="6.8" x2="21.8" y2="8.2" stroke="#38b6ff"/>
      <line x1="18.2" y1="6.8" x2="19.6" y2="10.2" stroke="#00ff88"/>
      <line x1="18.2" y1="6.8" x2="15" y2="4.4" stroke="#ff9f1c"/>
    </g>
    <circle cx="18.2" cy="6.8" r="1.4" fill="#ffffff"/>
  `,
  double_spiral: `
    <g fill="none" stroke-linecap="round" stroke-width="1.8">
      <path d="M7.5 21.5 C7.5 17.8, 16.5 16.8, 16.5 13 C16.5 9.2, 8.2 8.2, 10.6 4.8" stroke="#38b6ff"/>
      <path d="M16.5 21.5 C16.5 17.8, 7.5 16.8, 7.5 13 C7.5 9.2, 15.8 8.2, 13.4 4.8" stroke="#ff4d6d"/>
    </g>
    <g fill="#ffd000">
      <circle cx="12" cy="17.2" r="1.15"/>
      <circle cx="12" cy="13" r="1.25"/>
      <circle cx="12" cy="8.8" r="1.15"/>
    </g>
    <circle cx="12" cy="3" r="1.8" fill="#ffffff"/>
    <circle cx="12" cy="3" r="3.1" fill="#ffd000" fill-opacity="0.42"/>
  `
};

export function createGameSvgIcon(iconId: GameIconId, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.classList.add('shell-svg-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = GAME_SVG_BODY[iconId];
  return svg;
}
