# Yandex Maps cabinet checklist (manual)

Developer Dashboard → three separate keys (already in server `.env`):

| Product | Env |
| --- | --- |
| JavaScript API | `YANDEX_MAPS_API_KEY` |
| Geosuggest API | `YANDEX_GEOSUGGEST_API_KEY` |
| Geocoder API | `YANDEX_GEOCODER_API_KEY` |

## JS API HTTP Referer

Restrict the JavaScript API key to:

- `https://storebox.com.uz/*`
- optional local: `http://localhost:3000/*`

Geosuggest / Geocoder keys stay server-side (IP / no browser referer). Never put them in `NEXT_PUBLIC_*` or the frontend container.
