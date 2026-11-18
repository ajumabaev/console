export const DASHBOARD_PAGE_SIZE = 5;

export type PageToken = number | "ellipsis";

export type Paginated<T> = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  from: number;
  to: number;
  items: T[];
};

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number = DASHBOARD_PAGE_SIZE,
): Paginated<T> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize) || 1);
  const current = Math.min(Math.max(1, page), pageCount);
  const start = total === 0 ? 0 : (current - 1) * pageSize;
  const end = Math.min(start + pageSize, total);

  return {
    page: current,
    pageCount,
    pageSize,
    total,
    from: total === 0 ? 0 : start + 1,
    to: end,
    items: items.slice(start, end),
  };
}

/** Compact page list: 1 … 4 5 6 … 24 */
export function paginationPages(page: number, pageCount: number): PageToken[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const pages = new Set<number>();
  pages.add(1);
  pages.add(pageCount);
  for (let i = page - 1; i <= page + 1; i += 1) {
    if (i >= 1 && i <= pageCount) pages.add(i);
  }

  const sorted = [...pages].sort((a, b) => a - b);
  const tokens: PageToken[] = [];
  let prev = 0;
  for (const value of sorted) {
    if (prev && value - prev > 1) tokens.push("ellipsis");
    tokens.push(value);
    prev = value;
  }
  return tokens;
}

export function formatShowing(
  template: string,
  from: number,
  to: number,
  total: number,
): string {
  return template
    .replaceAll("{from}", String(from))
    .replaceAll("{to}", String(to))
    .replaceAll("{total}", String(total));
}

/** Range text when multi-page; total-only when one page. */
export function formatShowingLabel(
  rangeTemplate: string,
  totalTemplate: string,
  paged: Pick<Paginated<unknown>, "from" | "to" | "total" | "pageCount">,
): string {
  if (paged.pageCount <= 1) {
    return totalTemplate.replaceAll("{total}", String(paged.total));
  }
  return formatShowing(rangeTemplate, paged.from, paged.to, paged.total);
}
