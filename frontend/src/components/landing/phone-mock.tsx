import { ShoppingCart } from "lucide-react";

import type { LandingContent } from "@/types/landing";

type PhoneMockProps = {
  mock: LandingContent["hero"]["mock"];
};

export function PhoneMock({ mock }: PhoneMockProps) {
  return (
    <div className="relative mx-auto w-full max-w-[260px] overflow-visible sm:max-w-[300px] lg:max-w-[340px]">
      {/* One shell only — thin device rim, no nested tray. */}
      <div className="overflow-hidden rounded-[2rem] bg-surface ring-[3px] ring-[#09090B] sm:rounded-[2.25rem]">
        <div className="flex items-center gap-2.5 px-3 py-2.5 sm:px-3.5 sm:py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-on-accent sm:h-9 sm:w-9 sm:text-sm">
            M
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink sm:text-sm">
              {mock.botName}
            </p>
            <p className="text-[10px] text-success sm:text-[11px]">{mock.onlineLabel}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 items-start gap-2 px-3 pb-3 sm:gap-2.5 sm:px-3.5 sm:pb-3.5">
          {mock.products.map((product) => {
            const isPhoto = product.image.startsWith("/") || product.image.startsWith("http");
            return (
              <div key={product.name} className="min-w-0 overflow-hidden rounded-xl bg-inset">
                {/* Explicit 1:1 — avoid stretched grid cells looking portrait. */}
                {isPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element -- static landing mock assets
                  <img
                    src={product.image}
                    alt=""
                    className="w-full shrink-0 object-cover"
                    style={{ aspectRatio: "1 / 1" }}
                    draggable={false}
                  />
                ) : (
                  <div
                    className="w-full shrink-0"
                    style={{ aspectRatio: "1 / 1", backgroundColor: product.image }}
                    aria-hidden
                  />
                )}
                <div className="space-y-0.5 p-2 sm:p-2.5">
                  <p className="truncate text-[11px] font-medium text-ink sm:text-xs">
                    {product.name}
                  </p>
                  <p className="text-[11px] font-semibold tabular-nums text-ink sm:text-xs">
                    {product.price}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-3 pb-3 sm:px-3.5 sm:pb-3.5">
          <div className="flex min-h-10 items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-on-accent sm:min-h-11">
            <ShoppingCart className="h-4 w-4" strokeWidth={1.75} />
            {mock.cartLabel}
          </div>
        </div>
      </div>

      {/* Toast: one flat card (no outer+inner). */}
      <div className="mt-3 flex w-full items-start gap-2.5 rounded-2xl bg-inset p-3 sm:absolute sm:right-3 sm:top-28 sm:z-10 sm:mt-0 sm:w-[172px] lg:w-[184px] lg:p-3.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
          <ShoppingCart className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink">{mock.toast.text}</p>
          <p className="mt-0.5 text-xs font-medium tabular-nums text-muted">
            {mock.toast.amount}
          </p>
        </div>
      </div>
    </div>
  );
}
