export function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const mask = (value: string) => {
    const head = value.slice(0, 1) || "•";
    return `${head}${"•".repeat(Math.max(value.length - 1, 3))}`;
  };
  const dot = domain.lastIndexOf(".");
  if (dot <= 0) return `${mask(local)}@${mask(domain)}`;
  return `${mask(local)}@${mask(domain.slice(0, dot))}${domain.slice(dot)}`;
}

/** Mask +998 90 123 45 67 → +998 90 *** ** 67 */
export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("998") && local.length > 9) local = local.slice(3);
  local = local.slice(0, 9);
  if (local.length !== 9) return phone || "—";
  return `+998 ${local.slice(0, 2)} *** ** ${local.slice(7)}`;
}

export function isSyntheticPhoneEmail(email: string) {
  return (email || "").endsWith("@users.noreply.phone");
}

/** Placeholder / non-contact emails (phone, Google, legacy Telegram). */
export function isSyntheticEmail(email: string) {
  const value = (email || "").trim().toLowerCase();
  return (
    value.endsWith("@users.noreply.phone") ||
    value.endsWith("@users.noreply.google") ||
    value.endsWith("@users.telegram.local")
  );
}

