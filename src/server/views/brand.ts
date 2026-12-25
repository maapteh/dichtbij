import { Resvg } from '@resvg/resvg-js';

/**
 * Dichtbij care-dashboard logo rendered as a crisp standalone favicon SVG
 * with a blue rounded tile so it reads clearly on both light and dark browser tabs.
 */
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none">
  <rect x="0" y="0" width="48" height="48" rx="11" fill="#00ADE6" />
  <g transform="translate(2.5 3) scale(0.9)">
    <rect x="4" y="6" width="36" height="30" rx="7" fill="#FFFFFF" stroke="#001F2E" stroke-width="2.6" />
    <circle cx="15" cy="17" r="5" stroke="#005B82" stroke-width="2.2" />
    <path d="M15 14.5V17L16.8 18.2" stroke="#005B82" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M29.5 14.2C28.4 13.1 26.6 13.1 25.5 14.2L25 14.7L24.5 14.2C23.4 13.1 21.6 13.1 20.5 14.2C19.4 15.3 19.4 17.1 20.5 18.2L25 22.6L29.5 18.2C30.6 17.1 30.6 15.3 29.5 14.2Z" fill="#00ADE6" stroke="#001F2E" stroke-width="1.6" stroke-linejoin="round" />
    <line x1="11" y1="28" x2="25" y2="28" stroke="#001F2E" stroke-width="2.2" stroke-linecap="round" />
    <circle cx="37" cy="34" r="8" fill="#001F2E" stroke="#FFFFFF" stroke-width="2" />
    <line x1="33.5" y1="32" x2="40.5" y2="32" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" />
    <circle cx="38.5" cy="32" r="1.4" fill="#00ADE6" />
    <line x1="33.5" y1="36" x2="40.5" y2="36" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" />
    <circle cx="35.5" cy="36" r="1.4" fill="#00ADE6" />
  </g>
</svg>`;

const pngCache = new Map<number, Buffer>();

export function getFaviconPng(size: number): Buffer {
  const existing = pngCache.get(size);
  if (existing) return existing;

  const resvg = new Resvg(FAVICON_SVG, {
    fitTo: { mode: 'width', value: size },
  });
  const png = Buffer.from(resvg.render().asPng());
  pngCache.set(size, png);
  return png;
}
