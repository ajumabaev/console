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
        "flex items-center gap-4 rounded-control border px-4 py-5 transition-colors",
        disabled || forcedUnavailable ? "cursor-not-allowed" : "cursor-pointer",
        checked && !disabled && !forcedUnavailable ? "border-ink" : "border-ink/10",
        muted && "opacity-40",
      )}
    >
      <span
        className={cn(
          "inline-flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-full border border-ink",
          checked && !disabled ? "border-ink" : "border-ink/40",
        )}
      >
        {checked && !disabled ? <span className="h-2 w-2 rounded-full bg-ink" /> : null}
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
      <span className="min-w-0 flex-1 font-sans text-[13px] font-normal tracking-wide text-ink">{label}</span>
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
