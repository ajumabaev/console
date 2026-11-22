/**
 * Courier / places cage: Tashkent city + near outskirts.
 * Keep in sync with backend `yandex_places.py` TASHKENT_* constants.
 *
 * Yandex JS 2.1 uses [[swLat, swLng], [neLat, neLng]].
 * HTTP Geosuggest/Geocoder use lon,lat (and bbox lon,lat~lon,lat).
 */

export const TASHKENT_CENTER: [number, number] = [41.3111, 69.2797]; // lat, lng

/** [[swLat, swLng], [neLat, neLng]] — suggest/geocode bias + map restrictMapArea. */
export const TASHKENT_BOUNDED_BY: number[][] = [
  [41.15, 69.1],
  [41.48, 69.48],
];

export function isInsideTashkent(lat: number, lng: number): boolean {
  return lat >= 41.15 && lat <= 41.48 && lng >= 69.1 && lng <= 69.48;
}
