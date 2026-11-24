/** FIFO-bounded set — avoids unbounded session growth in TG WebView. */
export function touchBoundedSet(set: Set<string>, key: string, max: number): void {
  if (set.has(key)) return;
  set.add(key);
  while (set.size > max) {
    const first = set.values().next().value;
    if (first === undefined) break;
    set.delete(first);
  }
}