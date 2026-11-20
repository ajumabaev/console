const STORAGE_KEY = "storebox-profile-avatar";

type Listener = () => void;

declare global {
  interface Window {
    __STOREBOX_PROFILE_AVATAR__?: string | null;
  }
}

let avatarUrl: string | null = null;
let hydrated = false;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;

  const boot = window.__STOREBOX_PROFILE_AVATAR__;
  if (typeof boot === "string" && isAvatarUrl(boot)) {
    avatarUrl = boot;
    return;
  }
  if (boot === null) {
    avatarUrl = null;
    return;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    avatarUrl = stored && isAvatarUrl(stored) ? stored : null;
  } catch {
    avatarUrl = null;
  }
}

function isAvatarUrl(value: string): boolean {
  return (
    value.startsWith("data:image/") ||
    value.startsWith("https://") ||
    value.startsWith("http://") ||
    value.startsWith("/")
  );
}

export function getProfileAvatarUrl(): string | null {
  hydrate();
  return avatarUrl;
}

export function setProfileAvatarUrl(url: string | null): void {
  hydrate();
  const next = url && isAvatarUrl(url) ? url : null;
  avatarUrl = next;
  if (typeof window !== "undefined") {
    window.__STOREBOX_PROFILE_AVATAR__ = next;
    try {
      if (next) {
        // Persist only remote/media URLs — skip huge data: URLs.
        if (!next.startsWith("data:")) {
          window.localStorage.setItem(STORAGE_KEY, next);
        }
        document.documentElement.setAttribute("data-has-avatar", "1");
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
        document.documentElement.setAttribute("data-has-avatar", "0");
      }
    } catch {
      /* ignore quota */
    }
  }
  notify();
}

export function subscribeProfileAvatar(listener: Listener): () => void {
  hydrate();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") resolve(result);
      else reject(new Error("read failed"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}
