import type { ShellId } from '../types/fireworks';

const SVG_NS = 'http://www.w3.org/2000/svg';

const SHELL_SVG_BODY: Record<ShellId, string> = {
  spherical_burst: `
    <circle cx="12" cy="12" r="2.2" fill="#ffd000"/>
    <g fill="#ff3b5c">
      <circle cx="12" cy="6.2" r="1.3"/><circle cx="17.8" cy="12" r="1.3"/>
      <circle cx="12" cy="17.8" r="1.3"/><circle cx="6.2" cy="12" r="1.3"/>
      <circle cx="16.1" cy="7.9" r="1.2"/><circle cx="16.1" cy="16.1" r="1.2"/>
      <circle cx="7.9" cy="16.1" r="1.2"/><circle cx="7.9" cy="7.9" r="1.2"/>
    </g>
    <g fill="#4cc9f0">
      <circle cx="12" cy="2.6" r="1.15"/><circle cx="21.4" cy="12" r="1.15"/>
      <circle cx="12" cy="21.4" r="1.15"/><circle cx="2.6" cy="12" r="1.15"/>
      <circle cx="18.6" cy="5.4" r="1.1"/><circle cx="18.6" cy="18.6" r="1.1"/>
      <circle cx="5.4" cy="18.6" r="1.1"/><circle cx="5.4" cy="5.4" r="1.1"/>
    </g>
  `,
  chrysanthemum: `
    <g stroke-linecap="round" stroke-width="1.35">
      <line x1="12" y1="12" x2="12" y2="2.5" stroke="#00ff88"/>
      <line x1="12" y1="12" x2="18.7" y2="5.3" stroke="#ffd000"/>
      <line x1="12" y1="12" x2="21.5" y2="12" stroke="#00bbff"/>
      <line x1="12" y1="12" x2="18.7" y2="18.7" stroke="#ff3b5c"/>
      <line x1="12" y1="12" x2="12" y2="21.5" stroke="#00ff88"/>
      <line x1="12" y1="12" x2="5.3" y2="18.7" stroke="#ffd000"/>
      <line x1="12" y1="12" x2="2.5" y2="12" stroke="#00bbff"/>
      <line x1="12" y1="12" x2="5.3" y2="5.3" stroke="#ff3b5c"/>
      <line x1="12" y1="12" x2="15.6" y2="3.2" stroke="#ffffff" stroke-width="1"/>
      <line x1="12" y1="12" x2="20.8" y2="15.6" stroke="#ffffff" stroke-width="1"/>
      <line x1="12" y1="12" x2="8.4" y2="20.8" stroke="#ffffff" stroke-width="1"/>
      <line x1="12" y1="12" x2="3.2" y2="8.4" stroke="#ffffff" stroke-width="1"/>
    </g>
    <circle cx="12" cy="12" r="2.2" fill="#ffffff"/>
  `,
  saturn_ring: `
    <circle cx="12" cy="12" r="4.2" fill="#ff44aa" fill-opacity="0.35"/>
    <circle cx="12" cy="12" r="2.6" fill="#ffe066"/>
    <ellipse cx="12" cy="12" rx="10.2" ry="3.4" transform="rotate(-24 12 12)" fill="none" stroke="#ffaa00" stroke-width="1.6"/>
    <ellipse cx="12" cy="12" rx="8.4" ry="2.6" transform="rotate(-24 12 12)" fill="none" stroke="#88ddff" stroke-width="1.1" stroke-dasharray="2 2"/>
  `,
  palm_tree: `
    <path d="M12 21.5 V11.5" stroke="#ffb347" stroke-width="1.6" stroke-linecap="round"/>
    <g fill="none" stroke-linecap="round" stroke-width="1.5">
      <path d="M12 11.5 Q7.5 6.5 3.2 12.5" stroke="#ffc857"/>
      <path d="M12 11.5 Q16.5 6.5 20.8 12.5" stroke="#ffc857"/>
      <path d="M12 11.5 Q8.8 4.2 5.2 8.2" stroke="#52b788"/>
      <path d="M12 11.5 Q15.2 4.2 18.8 8.2" stroke="#52b788"/>
      <path d="M12 11.5 Q12 4.5 12 3.2" stroke="#ffe699"/>
    </g>
    <circle cx="12" cy="11.3" r="1.8" fill="#fff1c1"/>
  `,
  comet_sphere: `
    <g fill="none" stroke-linecap="round" stroke-width="1.5">
      <path d="M12 12 Q10 6.5 12 2.6" stroke="#ff3344"/>
      <path d="M12 12 Q16.5 8 20.6 7" stroke="#33ff66"/>
      <path d="M12 12 Q17 14 20.4 17.5" stroke="#3377ff"/>
      <path d="M12 12 Q10 17.5 12 21.4" stroke="#ffcc33"/>
      <path d="M12 12 Q7 14 3.6 17.5" stroke="#ff3344"/>
      <path d="M12 12 Q7.5 8 3.4 7" stroke="#33ff66"/>
    </g>
    <g fill="#ffffff">
      <circle cx="12" cy="2.6" r="1.25"/><circle cx="20.6" cy="7" r="1.25"/>
      <circle cx="20.4" cy="17.5" r="1.25"/><circle cx="12" cy="21.4" r="1.25"/>
      <circle cx="3.6" cy="17.5" r="1.25"/><circle cx="3.4" cy="7" r="1.25"/>
    </g>
  `,
  ring_bouquet: `
    <g stroke="#fff3b0" stroke-width="1" stroke-dasharray="1.5 1.5">
      <line x1="12" y1="12" x2="6.2" y2="6.2"/><line x1="12" y1="12" x2="17.8" y2="6.2"/>
      <line x1="12" y1="12" x2="17.8" y2="17.8"/><line x1="12" y1="12" x2="6.2" y2="17.8"/>
    </g>
    <circle cx="6.2" cy="6.2" r="2.7" fill="none" stroke="#ff4d6d" stroke-width="1.4" stroke-dasharray="1.4 1.2"/>
    <circle cx="6.2" cy="6.2" r="1.1" fill="#ff4d6d"/>
    <circle cx="17.8" cy="6.2" r="2.7" fill="none" stroke="#ffd166" stroke-width="1.4" stroke-dasharray="1.4 1.2"/>
    <circle cx="17.8" cy="6.2" r="1.1" fill="#ffd166"/>
    <circle cx="17.8" cy="17.8" r="2.7" fill="none" stroke="#06d6a0" stroke-width="1.4" stroke-dasharray="1.4 1.2"/>
    <circle cx="17.8" cy="17.8" r="1.1" fill="#06d6a0"/>
    <circle cx="6.2" cy="17.8" r="2.7" fill="none" stroke="#4cc9f0" stroke-width="1.4" stroke-dasharray="1.4 1.2"/>
    <circle cx="6.2" cy="17.8" r="1.1" fill="#4cc9f0"/>
  `,
  weeping_willow: `
    <g fill="none" stroke-linecap="round" stroke-width="1.35">
      <path d="M12 7.5 Q6 7.5 4.2 19.5" stroke="#ffd166"/>
      <path d="M12 7.5 Q18 7.5 19.8 19.5" stroke="#ffd166"/>
      <path d="M12 7.5 Q8.2 8.5 7.4 21" stroke="#ff9f1c"/>
      <path d="M12 7.5 Q15.8 8.5 16.6 21" stroke="#ff9f1c"/>
      <path d="M12 7.5 Q10.5 10 10.3 21.5" stroke="#ffe8a3"/>
      <path d="M12 7.5 Q13.5 10 13.7 21.5" stroke="#ffe8a3"/>
    </g>
    <circle cx="12" cy="7.4" r="2" fill="#fff3c4"/>
  `,
  strobe_finale: `
    <circle cx="12" cy="12" r="4.8" fill="none" stroke="#ff2424" stroke-width="1.3" stroke-dasharray="1.5 2"/>
    <circle cx="12" cy="12" r="8.4" fill="none" stroke="#55ccff" stroke-width="1.3" stroke-dasharray="1.5 2.4"/>
    <g stroke="#ffffff" stroke-width="1.4" stroke-linecap="round">
      <line x1="12" y1="2.2" x2="12" y2="5.4"/><line x1="10.4" y1="3.8" x2="13.6" y2="3.8"/>
      <line x1="19.6" y1="12" x2="21.8" y2="12"/><line x1="20.7" y1="10.9" x2="20.7" y2="13.1"/>
      <line x1="4.4" y1="16.5" x2="6.6" y2="16.5"/><line x1="5.5" y1="15.4" x2="5.5" y2="17.6"/>
    </g>
    <circle cx="12" cy="12" r="2.2" fill="#ffd000"/>
  `
};

export function createShellSvgIcon(shellId: ShellId, size = 18): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.classList.add('shell-svg-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = SHELL_SVG_BODY[shellId] || SHELL_SVG_BODY.spherical_burst;
  return svg;
}
