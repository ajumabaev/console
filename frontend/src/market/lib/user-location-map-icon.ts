/** Dot marker for “my location” on Yandex maps (accent fill + white ring). */

const DEFAULT_ACCENT = "#2563eb";
const ICON_PX = 22;
const RING_STROKE = 3;

function readMarketAccent(): string {
  if (typeof document === "undefined") return DEFAULT_ACCENT;
  const el = document.querySelector(".market-root") ?? document.documentElement;
  const raw = getComputedStyle(el).getPropertyValue("--gold").trim();
  return raw || DEFAULT_ACCENT;
}

export const USER_LOCATION_ICON_SIZE: [number, number] = [ICON_PX, ICON_PX];

export const USER_LOCATION_ICON_OFFSET: [number, number] = [-ICON_PX / 2, -ICON_PX / 2];

export function userLocationMapIconDataUrl(accent?: string): string {
  const fill = (accent || readMarketAccent()).replace(/"/g, "'");
  const r = (ICON_PX - RING_STROKE * 2) / 2;
  const c = ICON_PX / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_PX}" height="${ICON_PX}" viewBox="0 0 ${ICON_PX} ${ICON_PX}"><circle cx="${c}" cy="${c}" r="${r}" fill="${fill}" stroke="#ffffff" stroke-width="${RING_STROKE}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function userLocationPlacemarkOptions(accent?: string): Record<string, unknown> {
  return {
    iconLayout: "default#image",
    iconImageHref: userLocationMapIconDataUrl(accent),
    iconImageSize: USER_LOCATION_ICON_SIZE,
    iconImageOffset: USER_LOCATION_ICON_OFFSET,
  };
}