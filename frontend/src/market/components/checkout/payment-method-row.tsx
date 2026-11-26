import { CreditCard } from "@phosphor-icons/react";

import { cn } from "@/market/lib/cn";

export function PaymentMethodRow({
  name,
  value,
  label,
  iconSrc,
  iconSrcs,
  iconPhosphor,
  checked,
  degraded,
  disabled,
  onChange,
}: {
  name: string;
  value: string;
  label: string;
  iconSrc?: string;
  iconSrcs?: string[];
  iconPhosphor?: "credit-card";
  checked: boolean;
  degraded?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const icons = iconSrcs ?? (iconSrc ? [iconSrc] : []);
  const forcedUnavailable = value === "click" || value === "payme";
  const muted = Boolean(disabled || degraded || forcedUnavailable);

  return (
    <label
      className={cn(
        "flex items-center gap-4 rounded-full bg-cream px-5 py-5 transition-colors",
        disabled || forcedUnavailable ? "cursor-not-allowed" : "cursor-pointer",
        muted && "opacity-40",
      )}
    >
      <span
        className={cn(
          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          checked && !disabled
            ? "border-gold bg-gold"
            : "border-ink/[0.07] bg-[var(--card-bg)]",
        )}
        aria-hidden
      >
        {checked && !disabled ? <span className="h-2 w-2 rounded-full bg-[var(--on-gold)]" /> : null}
      </span>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        className="sr-only"
        onChange={() => {
          if (disabled || forcedUnavailable) return;
          onChange(value);
        }}
      />
      <span className="min-w-0 flex-1 font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">{label}</span>
      <span className="flex shrink-0 items-center justify-end gap-2">
        {iconPhosphor === "credit-card" ? (
          <CreditCard weight="duotone" size={24} className="text-ink" aria-hidden />
        ) : null}
        {icons.map((src) => (
          <img
            key={src}
            src={src}
            alt=""
            className="h-6 w-auto max-w-[5rem] object-contain object-right"
          />
        ))}
      </span>
    </label>
  );
}
