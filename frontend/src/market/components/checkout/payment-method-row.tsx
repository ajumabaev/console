import { cn } from "@/market/lib/cn";

export function PaymentMethodRow({
  name,
  value,
  label,
  iconSrc,
  iconSrcs,
  checked,
  degraded,
  onChange,
}: {
  name: string;
  value: string;
  label: string;
  iconSrc?: string;
  iconSrcs?: string[];
  checked: boolean;
  degraded?: boolean;
  onChange: (value: string) => void;
}) {
  const icons = iconSrcs ?? (iconSrc ? [iconSrc] : []);

  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-4 rounded-control border px-4 py-5 transition-colors",
        checked ? "border-ink" : "border-ink/10",
        degraded && "opacity-55",
      )}
    >
      <span
        className={cn(
          "inline-flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded-full border border-ink",
          checked ? "border-ink" : "border-ink/40",
        )}
      >
        {checked ? <span className="h-2 w-2 rounded-full bg-ink" /> : null}
      </span>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        className="sr-only"
        onChange={() => onChange(value)}
      />
      <span className="min-w-0 flex-1 font-sans text-[13px] font-normal tracking-wide text-ink">{label}</span>
      <span className="flex shrink-0 items-center justify-end gap-2">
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
