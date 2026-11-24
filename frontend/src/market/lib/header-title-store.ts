type Listener = () => void;

export type HeaderTitleState =
  | { mode: "idle" }
  | { mode: "loading" }
  | { mode: "hidden" }
  | { mode: "title"; title: string };

let state: HeaderTitleState = { mode: "idle" };
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l());
}

export function getHeaderTitleState(): HeaderTitleState {
  return state;
}

export function subscribeHeaderTitle(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setHeaderTitleOverride(title: string | null): void {
  const next = (title || "").trim();
  if (!next) {
    clearHeaderTitleOverride();
    return;
  }
  if (state.mode === "title" && state.title === next) return;
  state = { mode: "title", title: next };
  emit();
}

export function setHeaderTitleLoading(): void {
  if (state.mode === "loading") return;
  state = { mode: "loading" };
  emit();
}

export function setHeaderTitleHidden(hidden: boolean): void {
  if (hidden) {
    if (state.mode === "hidden") return;
    state = { mode: "hidden" };
    emit();
    return;
  }
  if (state.mode === "hidden") clearHeaderTitleOverride();
}

export function isHeaderTitleHidden(): boolean {
  return state.mode === "hidden";
}

export function clearHeaderTitleOverride(): void {
  if (state.mode === "idle") return;
  state = { mode: "idle" };
  emit();
}
