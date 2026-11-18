export type ContactChannels = {
  email: string;
  phone: string;
  instagram: string;
  telegram: string;
};

export const DEFAULT_CONTACT: ContactChannels = {
  email: "hello@storebox.uz",
  phone: "+998 00 000 00 00",
  instagram: "https://www.instagram.com/storebox",
  telegram: "https://t.me/storebox",
};

export function contactFromCopy(copy: Record<string, string> | undefined): ContactChannels {
  const src = copy || {};
  return {
    email: src["contact.email"]?.trim() || DEFAULT_CONTACT.email,
    phone: src["contact.phone"]?.trim() || DEFAULT_CONTACT.phone,
    instagram: src["contact.instagram"]?.trim() || DEFAULT_CONTACT.instagram,
    telegram: src["contact.telegram"]?.trim() || DEFAULT_CONTACT.telegram,
  };
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function socialHandle(url: string): string {
  const last = url.replace(/\/+$/, "").split("/").pop() || "";
  return last ? `@${last.replace(/^@/, "")}` : url;
}
