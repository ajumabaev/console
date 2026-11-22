# Вечная память проекта и реестр глобального кода

Агент читает этот файл перед задачей и дописывает одну строку после создания новой переиспользуемой утилиты, хука, сервиса или контракта. Не копируй сюда реализацию и не дублируй уже записанные пункты.

## 1. Глобальные утилиты и хелперы

- Форматирование цен UZS: `frontend/src/lib/format.ts` (`formatUzs`).
- UZ phone: `lib/phone.ts` + `PhoneField` — fixed `+998`, local `XX XXX XX XX` (9 digits).
- Работа с датами: ещё не создано.
- Базовый API-клиент и разбор ошибок: `frontend/src/lib/api-client.ts` + типы `frontend/src/types/api.ts` (Phase1 snake_case, `{detail,code}`, refresh-once).
- `cn` — склейка className: `frontend/src/lib/cn.ts`.
- Locale helpers: `frontend/src/lib/locale.ts` (`DEFAULT_LOCALE=en`, cookie `storebox-locale`).
- Sticky locale preference: `frontend/src/lib/locale-preference.ts` + `resolveHref` in `lib/href.ts`.
- Soft-nav: `LocalizedLink` + `useLocalizedRouter`; dashboard warm layers `lib/warm-dashboard-data.ts` + `DashboardRouteWarmup` (idle router.prefetch + API warm primary/secondary/neighbors).
- Query cache: `lib/query-cache.ts` in-memory + `sessionStorage` hydrate (`storebox-query-cache-v1`) so reload skips skeleton; `useCachedQuery` skeleton only on cold miss (+ silent stale refresh).
- Skeleton splash: `.storebox-skeleton` shimmer (NikoVella-style) in `globals.css` + `components/ui/skeleton.tsx`.
- Dashboard API wire Phase2–5: fetchers in `lib/api-queries.ts`, types in `types/api.ts`, mappers `lib/dashboard-mappers.ts`.
- Public storefront market: StoreBox-branded shop UI at `/s/[slug]/[lang]/(shop)/*` from `src/market/` (tokens white/zinc + accent `#2563eb`, Inter/Plus Jakarta, `StoreBoxLogo` `/logo.svg`, keys `storebox-*` + read-migrate); `StoreSlugProvider`, `storeApiPath` → `/api/public/store/{slug}/…`; old `components/storefront/*` unused by routes; `/m/[slug]`→`/s`; proxy adds locale under `/s/{slug}`; guest helpers `lib/public-store.ts` / `storefront-cart.ts` remain for legacy.
- Market API base: `market/lib/api.ts` + `api-server.ts` always append `/api` when `API_INTERNAL_URL` is origin-only (`http://backend:8000`); paths stay `/public/…` without a second `/api`.
- Market browser paths: `browserApiPath` for bare `fetch`/`sendBeacon` (always `/api/…`); `storeApiPath` remaps `/me`, `/activity`, `/auth/telegram`, `/public/config` → `/public/store/{slug}/…`. BE: `GET …/me`, `GET …/me/channel-subscription`, `POST …/auth/telegram`. Guests `{user:null}`; no dashboard `/auth/refresh` without `storebox_refresh` cookie; `fetchMe` does not soft-refresh on null.
- Market catalog gate (backend only, `_public_products_qs`): `ACTIVE` + `stock>=1` + `cover_id` — all public/catalog/detail/related use it; FE does not re-filter. Create/update require cover photo only (stock may be 0; OOS stays off market). Public APIs never expose raw `stock`; checkout decrements → 0=`out_of_stock`; unlimited stock saves as `999999`.
- Market Tailwind: `withAlpha(var(--…))` like NikoVella so `bg-gold/15` icon discs work; product media `aspect-square`; toast `.nv-toast` `border-radius: 9999px`.
- Dashboard support FAB: `DashboardContactFab` fixed `right-4 bottom-4` / `sm:right-5 sm:bottom-5` (icon-only → Telegram `SUPPORT_TELEGRAM_URL`).
- Market chrome: bottom nav home label = `t.home` (not brand) + Phosphor `House`; status pages use Phosphor kind icons (`CloudSlash`/`WarningCircle`/`GearSix`/`LockKey`/`TelegramLogo`/`SignIn`). Market UI icons = `@phosphor-icons/react` only (same stack).
- Market copy: no user-facing “StoreBox” — brand strings are Shop/Магазин/Doʻkon; legal/FAQ say “the shop” / «магазин».
- Login route: `/{lang}/login` (phone+password). Register stub: `/{lang}/register`.
- Admin dashboard: `/{lang}/dashboard` (shell + overview + orders + products + categories + customers + analytics + bot + settings); Content/header max-width `1152px`.
- Auth gate: cookie `storebox-session` JSON v1 (`lib/auth-session.ts`); multi-step `proxy.ts` + dashboard layout → login / `/{lang}/status/{maintenance|blocked|frozen}`; login `?demo_status=`; env `NEXT_PUBLIC_DEMO_MAINTENANCE=1`. Pricing Start/Business → `/dashboard`.
- Orders UI: `components/dashboard/orders-view.tsx` + copy `content/dashboard/orders.ts`.
- Products UI: `components/dashboard/products-view.tsx` + copy `content/dashboard/products.ts`; create `/{lang}/dashboard/products/new` → `product-create-view.tsx` + `content/dashboard/product-create.ts` (`POST /api/products`, UI-only images/variants/descriptions); edit `/{lang}/dashboard/products/[id]` → `product-edit-view.tsx` + `product-edit.ts` (create layout + GET/PATCH).
- Categories UI: `components/dashboard/categories-view.tsx` + copy `content/dashboard/categories.ts`; create `/{lang}/dashboard/categories/new` → `category-create-view.tsx` + `content/dashboard/category-create.ts` (`POST /api/categories`, UI-only desc/parent/toggles; slug auto on backend); edit `/{lang}/dashboard/categories/[id]` → `category-edit-view.tsx` + `content/dashboard/category-edit.ts` (create layout + GET/PATCH/DELETE; list row click + more/multi-delete).
- Delete confirm: `components/dashboard/confirm-modal.tsx` — modal instead of bottom bar; products/categories list + category edit; toast success/error always.
- Orders UI detail: `/{lang}/dashboard/orders/[id]` → `order-detail-view.tsx` + `order-detail.ts` — title in topbar via `lib/dashboard-page-title.tsx`; centered timeline steps with dates from `status_events`; items total row only (no subtotal); no status badge/Created/history/comment; `lib/order-status.ts`; BE `OrderStatusEvent` + migration `0012`; list `?customer_id=`.
- Customer sessions / presence: `customer_tracking_services` — `CustomerSession` + `last_seen_at` (`0014`, idx `core_csess_*` ≤30), `GET /customers/{id}/sessions`, detail `presence`/`last_session`, `POST /public/store/{slug}/activity/events` (Redis coalesce 120s).
- Market activity lazy: `market/lib/analytics.ts` debounce cart 1.2s / view 0.9s + `cancelPendingCartTrack`; toast immediate; `storeApiPath` root `/activity`.
- Activity UI: `lib/activity-date-groups.ts` (Сегодня/Вчера/день/месяц/год); feed title+help+time-right; rounded-full per-kind icon tones; server page; customer tabs Orders+Activity+Sessions; info device + Activity badge + Местоположение.
- Charts: `TrendChart` Y≥0 + `valueFormat` money(`formatUzs`)/count; sessions `?period=` + idx `0015`; `device_label` OS-only; login detail `device · location`.
- Toast types: success/error/warning/info distinct icon tints (`components/toast/toaster.tsx`); default `info`.
- Place UI: `lib/localize-place.ts` (Tashkent→Ташкент/Toshkent); RU labels Username→Юзернейм, Telegram→Телеграм. Selection: body `user-select:text` (market keeps none).
- Dev Docker: `frontend_next` named volume for `/app/.next` (Windows bind mount corrupts webpack JSON / `routes.d.ts` → `JSON.parse` 500). Wipe `.next` on every start + `init`/`stop_grace_period: 20s`. If `JSON.parse` 500 returns after restart: `docker compose … rm -sf frontend && docker volume rm storebox_frontend_next && docker compose … up -d frontend`.
- Order detail client box: MetaRows, whole box links to customer; no avatar / Open profile.
- Customer detail rich: `customer-edit-view.tsx` — initials profile, 4 stats, tabs (orders via `customer_id`), side info, editable first/last/username + dirty Save; no avatar photo / Write / Create order / Edit CTAs.
- Form select (create product/category): `components/dashboard/form-select.tsx` — portal dropdown, chevron `rotate-180` duration-200.
- Nested fills in `bg-surface` boxes: `bg-inset` brighter than surface (dark `#26262b`; light toward canvas) — dashboard + landing. Icons on inset chips: `text-ink`. Sidebar plan card: `bg-inset` + manage `variant="outline"` + `bg-surface` (контраст на inset). Settings billing: `bg-surface` + outline.
- Customers UI: `components/dashboard/customers-view.tsx` + copy `content/dashboard/customers.ts`; detail/update `/{lang}/dashboard/customers/[id]` — first/last/username form (no avatar/CTA); PATCH `/api/customers/{id}`; TG sync idempotent via `customer_telegram.sync_customer_from_telegram` on webhook/storefront (migration `0010`).
- Analytics UI: `components/dashboard/analytics-view.tsx` + copy `content/dashboard/analytics.ts`.
- Bot UI: `components/dashboard/bot-view.tsx` + copy `content/dashboard/bot.ts`; status Active/Degraded/Stopped from `is_running` + `telegram` (`webhook_ok`/`profile_ok`/`sync_status`); start/stop toasts on `ApiError`.
- Bot Telegram health: `StoreBot` fields + `serialize_telegram_health`; start sync `getMe`+`setWebhook` before `is_running=True`; profile best-effort; `POST /api/bot/telegram/resync`; migration `0009_storebot_telegram_health`.
- Settings UI: `components/dashboard/settings-view.tsx` + copy `content/dashboard/settings.ts`.
- Overview aside sticky: no `overflow-x-hidden` on shell root (breaks sticky). Dashboard scroll lock: `html.dashboard-scroll-lock` via layout boot script + shell `useLayoutEffect` (overflow-x:hidden promotes overflow-y → double scrollbar flash). Topbar not sticky; aside/create sticky `top-4`.
- Toast (NikoVella-style store): `lib/toast-store.ts` + `components/toast/`; field errors under inputs, global via `showToast`.

## 2. Общие UI-компоненты и кастомные хуки

- Модальные окна и шторки: ещё не создано.
- Хуки корзины, авторизации, скролла: ещё не создано.
- UI-примитивы лендинга: `Button`, `Container`, `SectionHeading` в `frontend/src/components/ui/`.
- Theme: `ThemeProvider` + boot script; `--inset` / `bg-inset` only for CTA buttons inside `bg-surface` (как Open bot / outline). Billing plan card: `bg-surface` + manage outline. Inputs/chips остаются `bg-canvas`.
- Boot scripts (theme/sidebar/avatar): `components/providers/boot-scripts.tsx` — SSR-only `<script>`, client returns null (React 19).
- Toast: `ToastProvider` в root layout; `showToast(message, type)`.
- Auth forms: `components/auth/login-form.tsx`, `register-form.tsx`; copy `content/auth/messages.ts`.
- Password toggle: `components/ui/password-field.tsx` (Eye).
- OTP (6 cells / one input): `components/ui/otp-input.tsx` (NikoVella pattern).
- Auth shell (no border): `components/auth/auth-shell.tsx`.
- Forgot password steps: phone → OTP → new password (`forgot-password-form.tsx`).
- Register: first name, optional last name, phone, password, confirm; legal line under CTA; terms offer has platform / taxes / banned goods clauses.
- Dashboard UI: `components/dashboard/*` + copy `content/dashboard/messages.ts`.
- Dashboard empty/API: `PanelEmptyState`; analytics/bot/overview prefer API (`!= null`, even `[]`); deltas via `MetricDelta`/`deltaToneClass` (+ green, − red, 0 muted); backend `pct_delta` returns `0%` not `+0%`.
- Phase6: plan gate (`PlanGateModal` + `me.plan` / `POST /billing/select-plan`); notifications API + unread badge; nav_badges orders/customers + `POST /me/nav-seen`; settings PATCH me/store/prefs; status kinds + NetworkGuard offline/fatal/404.
- Prefs sync: `PreferenceSync` + `PATCH /me` locale/timezone (session fingerprint cache); DB UTC, UI via `formatLocaleDate*({ timeZone })`; `touch_last_seen` Redis debounce 5m. Dashboard errors → health (30s RL) / plan modal / status pages — no QueryError box.
- Market gate after plan: `me.market_setup` + blocking `MarketGateModal` + `POST /api/stores/setup` (`store_setup_services`, `Store.setup_completed` / `notify_telegram`).
- Status return: `lib/status-return.ts` + recover on `/status/{offline|fatal|maintenance}` via forced `/api/health`; plan modal card-as-button + success phase + enter animation.
- Round checkbox: `components/ui/checkbox.tsx` (accent fill).
- Dashboard trend chart: `components/dashboard/trend-chart.tsx` (`TrendChart`, `buildDemoTrendValues`).
- Dashboard private meta: `lib/dashboard-metadata.ts` (`dashboardPageMetadata`) — title/description + `robots: noindex`, без SEO/GEO.
- Dashboard tabs URL: `lib/use-dashboard-tab.ts` (`?tab=`), home nav key `home` → `/dashboard`.
- Bot settings/broadcasts: `bot-settings-panel.tsx` + `bot-broadcasts-panel.tsx`, copy `content/dashboard/bot-settings.ts` / `bot-broadcasts.ts`; dirty Save (`w-fit`), token Change→Cancel + empty password focus (copy hide / eye stay); defaults `ensure_bot` only `/start` + locale once (en/ru/uz); commands `usage_count`, events `GET /bot/events`, broadcasts `BotBroadcast` API.
- Sidebar width boot: `lib/sidebar-boot-script.ts` + `lib/sidebar.ts` (`getClientSidebarWidth`) — без вспышки default→stored.
- Change password (авторизован): `change-password-modal.tsx` → `POST /api/me/password` (`changePassword` / `change_password`); forgot-password — только для гостей. Billing empty invoices: `TableEmptyState` + `copy.billing.emptyInvoices`.
- Profile avatar: `profile-avatar.tsx` + `lib/profile-avatar-store.ts` / `use-profile-avatar.ts` + `avatar-boot-script.ts` — без фото User; без вспышки после reload.

## 3. Архитектурные решения и контракты

- Backend auth contract Phase1 (`backend/apps/core`): JWT cookies `storebox_access`/`storebox_refresh` (refresh `path=/`, TTL 30d) + companion `storebox-session`; not DB sessions — survive restart if SECRET_KEY stable; proxy must not wipe cookies on network/ECONNRESET; SaaS roles via `is_platform_admin` + `StoreMembership.role`; errors `{detail,code}`; `/api/auth/*` `/api/me` `/api/stores` `/api/public/config`.
- Register OTP: `POST /api/auth/register` → pending+code; `POST /api/auth/register/verify` → create user; `POST /api/auth/register/resend`; Redis `storebox:reg:*`; UI step form→OTP. Dev/no-SMS: code `000000` + `auto_accept` (UI shows OTP then auto-fills).
- Loader: class `storebox-spinner` (sticky ease spin); never combine translate+rotate on same node.
- Phase1b hardening: Django Admin off; `require_store_access`/`resolve_active_store`; RL middleware `storebox:rl:*` (auth fail-closed); Redis cache `storebox:public_config:v{n}` TTL60 + short me/stores; `GET /me?view=shell|settings`.
- Log redaction (NikoVella-style): `backend/apps/core/logging_filters.py` + LOGGING filter/formatter — cookies/JWT/password/phone/OTP/DSN never raw in logs.
- Phase2–5 APIs (`catalog/orders/bot/analytics` services + routers): categories/products, orders/customers/overview, bot (Fernet token), analytics aggregates; money Decimal→str; seed `seed_demo`.
- Phase1 multi-tenant TG: `Store.public_id` + `StoreBot.webhook_secret`; `telegram_client` / `webhook_services` / `public_storefront_services`; `POST /api/webhooks/telegram/{public_id}`, `GET /api/public/store/{slug}`; env `WEBHOOK_BASE_URL`, `STOREFRONT_BASE_DOMAIN`.
- Customers + TG sync: `StoreCustomer.first_name`/`last_name` (display_name composed); `customer_telegram.sync_customer_from_telegram` idempotent; `GET/PATCH /api/customers/{id}`; migration `0010_storecustomer_first_last_name`.
- Public market Phase1: `GET/POST /api/public/store/{slug}/products|orders` in `public_storefront_services` + `api.py`; soft TG initData `telegram_webapp_auth.py`; guest upsert by phone; stock decrement → `out_of_stock`; money str; webapp URL remains `/s/{slug}`.
- Bot Telegram health: sync `getMe`+`setWebhook`(+menu) in-request on start/stop/token-while-running (`webhook_services.sync_telegram_critical` / `apply_running_bot_telegram_sync`); profile best-effort; `StoreBot` health fields + `serialize_bot.telegram`; errors `TELEGRAM_GET_ME_FAILED` / `TELEGRAM_WEBHOOK_FAILED` / `TELEGRAM_PROFILE_PARTIAL`; optional `POST /api/bot/telegram/resync`.
- Bot profile sync: username only from Telegram getMe; welcome placeholders `{user.first_name}`/`{user.last_name}`; category CI unique `core_category_store_name_ci_uniq` + `CATEGORY_NAME_TAKEN`.
- Phase6 billing/notifications: `billing_services` + `notification_services`; models `StoreSubscription`/`Invoice`/`Notification`/`UserNotificationPrefs`; plan gate `assert_plan_active` (403 `PLAN_REQUIRED`) except `/overview`, `/billing/*`, `/me`, `/stores`, `/notifications`; money Decimal→str; migration `0004_phase6_billing_notifications`; invoices only for amount>0 (Start/free trial = no invoice row).
- Платежи и заказы: subscription invoices via `billing_services.select_plan`; order/customer notify helpers in `orders_services.create_order` / `create_customer`.
- Формат API-ошибок: `{"detail": "...", "code": "ERROR_CODE"}`. Даты в ISO-8601. Деньги строкой `Decimal` или целым в минимальных единицах, не `float`.
- i18n URL: `proxy.ts` редирект `/` → `/{en|ru|uz}` по Accept-Language/cookie; страницы в `app/[lang]/`.
- Landing anchors (EN): `#overview` `#pricing` `#questions` (+ section `#features`).
- Marketing content: `frontend/src/content/landing/{en,ru,uz}.ts`.
- Legal docs: universal `DocumentPage` + route `/{lang}/{terms|privacy|cookies}`; content `content/legal/`.
- Dark theme: canvas `#050505`, glass borders `rgb(255 255 255 / 0.1)`, CTA tokens `--cta`/`--on-cta` (не `bg-ink`+`text-white`).
- Brand assets: RealFavicon pack in `frontend/public/` (`favicon.svg`/`logo.svg`, ico, apple, web-app-manifest PNGs, `site.webmanifest`).

## 4. Журнал решений

- 2026-11-18: StoreBox marketing landing (Next.js App Router).
- 2026-11-18: Default locale `en`; URL locales; English anchors; dark theme CTA/border fix.
- 2026-11-18: Anchor nav snaps section top to viewport edge (no header offset); header hides for ~900ms via `storebox:section-nav`.
- 2026-11-18: `.storebox-section` max-height/overflow lock only from `lg`; mobile = natural height + `overflow-x-hidden`.
