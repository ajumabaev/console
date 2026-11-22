# Market UZS-native money — QA after deploy

Run against a live storefront (`/s/{slug}/ru/…` or tenant subdomain) with `NEXT_PUBLIC_DESIGN_MODE=0`.

## API

- [ ] `GET /api/public/store/{slug}/catalog/products` — each item has `price`, `currency` (e.g. `UZS`), and legacy `price_from_usd` **equal** to `price` (not × 12500).
- [ ] `GET /api/public/store/{slug}/catalog/products/{id}` — `variants[0].price` + `description` (from product tone when set).
- [ ] `GET /api/public/store/{slug}/cart` (Telegram session) — `subtotal`, `total`, line `unit_price` / `line_total` in store currency.

## UI (Telegram Mini App)

- [ ] Home/catalog card price matches dashboard product price (sum, not billions).
- [ ] PDP price matches card; add to cart; line total = qty × unit.
- [ ] Cart + checkout totals consistent; pay flow unchanged.

## Regression

- [ ] Design mode off on prod frontend container.
- [ ] Catalog visibility: active + cover + stock ≥ 1 only.

## Soft-nav (Telegram)

- [ ] Home → product → back without Telegram native “failed to load” (optional: DevTools → failing `_rsc` or static chunk).
- [ ] Edge proxy: `deploy/caddy-proxy/sites/storebox.caddy` keeps `response_header_timeout 120s`.