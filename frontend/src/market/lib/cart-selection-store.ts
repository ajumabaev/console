const TOUCHED_KEY = "storebox:cart:selection-touched";
const IDS_KEY = "storebox:cart:selection-ids";

function store() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readCartSelectionTouched(): boolean {
  return store()?.getItem(TOUCHED_KEY) === "1";
}

export function writeCartSelectionTouched(touched: boolean): void {
  const s = store();
  if (!s) return;
  if (touched) s.setItem(TOUCHED_KEY, "1");
  else s.removeItem(TOUCHED_KEY);
}

export function readCartSelectionIds(): number[] | null {
  const raw = store()?.getItem(IDS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((id) => typeof id === "number" && Number.isFinite(id));
  } catch {
    return null;
  }
}

export function writeCartSelectionIds(ids: number[]): void {
  const s = store();
  if (!s) return;
  s.setItem(IDS_KEY, JSON.stringify(ids));
}
/** Line ids the cart page has already seen — anything else is a new line and starts selected. */
const KNOWN_KEY = "storebox:cart:selection-known";

export function readCartKnownIds(): number[] | null {
  const raw = store()?.getItem(KNOWN_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((id) => typeof id === "number" && Number.isFinite(id));
  } catch {
    return null;
  }
}

export function writeCartKnownIds(ids: number[]): void {
  const s = store();
  if (!s) return;
  s.setItem(KNOWN_KEY, JSON.stringify(ids));
}
