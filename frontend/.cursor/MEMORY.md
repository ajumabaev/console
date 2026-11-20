# Вечная память StoreBox frontend

Агент читает этот файл перед задачей и дописывает одну строку после новой переиспользуемой утилиты или модуля.

## Журнал

- 2026-11-18: Admin dashboard `/{lang}/dashboard` — layout shell, overview + stub routes; компоненты `src/components/dashboard/*`, copy `src/content/dashboard/messages.ts`.
- 2026-11-18: Пагинация таблиц — `src/lib/pagination.ts` + `TablePagination` (`src/components/dashboard/table-pagination.tsx`).
- 2026-11-18: Empty state таблиц — `TableEmptyState` (`src/components/dashboard/table-empty-state.tsx`).
- 2026-11-18: Overlay уведомлений — `NotificationsPanel` + `content/dashboard/notifications.ts`.
- 2026-11-18: Account menu overlay — `AccountMenu` + `content/dashboard/account-menu.ts`; theme toggle через `useTheme`.
- 2026-11-18: Resize sidebar — `lib/sidebar.ts` (width clamp/storage) + drag handle в `sidebar.tsx`, offset в `dashboard-shell.tsx`.
- 2026-11-18: Table filters overlay — `FilterMenu` + `lib/table-filters.ts` + `content/dashboard/filters.ts`.
- 2026-11-18: Export modal — `ExportModal` + `lib/export-download.ts` + `content/dashboard/export.ts` (CSV/Excel/JSON).
- 2026-11-18: Overlay close on page scroll — `lib/overlay-scroll.ts` + `data-dashboard-overlay`.
- 2026-11-18: Analytics tabs — Sales / Products / Customers в `analytics.ts` + `analytics-view.tsx` (period справа от tabs).
- 2026-11-18: Phase1 API — `src/types/api.ts` + `src/lib/api-client.ts` (credentials, detail/code, refresh-once); auth forms → real `/api/auth/*`; dashboard `/api/me` permissions.
- 2026-11-18: Phase1b — `lib/query-cache.ts` + `hooks/use-cached-query.ts`; skeleton `components/ui/skeleton.tsx` (data-only in *-view); me shell/settings; store switcher.
- 2026-11-18: Phase6 UI — plan gate `plan-gate-modal.tsx`, nav badges + notifications API, settings/billing real data; helpers `formatLocaleDate` / `fillDateTemplate` in `lib/format.ts`.
- 2026-11-18: Market rebrand helpers — `src/market/lib/storage-migrate.ts` (legacy key read-migrate for storebox-* storage).
- 2026-11-19: Customer detail activity groups — `src/lib/activity-date-groups.ts` + `CustomerActivityFeed` / `CustomerSessionsTable`.
- 2026-11-19: TrendChart Y≥0 + valueFormat; sessions period FilterMenu; toast warning≠info; Activity badge + Местоположение.