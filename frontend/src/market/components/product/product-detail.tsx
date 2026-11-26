"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { ColorSwatches } from "@/market/components/product/color-swatches";
import { ProductAccordion } from "@/market/components/product/product-accordion";
import { ProductGalleryCarousel } from "@/market/components/product/product-gallery-carousel";
import { ProductSuggestions } from "@/market/components/product/product-suggestions";
import { SizeChips } from "@/market/components/product/size-chips";
import { SizeSelect } from "@/market/components/product/size-select";
import { RichText } from "@/market/components/ui/rich-text";
import { useLocalizedRouter } from "@/market/components/ui/localized-link";
import {
  cancelPendingCartTrack,
  trackAddToCart,
  trackProductView,
} from "@/market/lib/analytics";
import { useAuth } from "@/market/components/auth/auth-provider";
import { useCart } from "@/market/components/cart/cart-provider";
import { useToast } from "@/market/components/toast/toast-provider";
import type { ProductCard as ProductCardData, ProductDetail } from "@/market/lib/catalog";
import { findCartItem } from "@/market/lib/cart";
import { COMMERCE_LOCKED_CLASS } from "@/market/lib/commerce-lock";
import { cn } from "@/market/lib/cn";
import { useBottomCta } from "@/market/lib/hooks/use-bottom-cta";
import { dictionaries } from "@/market/lib/i18n";
import { AUTH_BUSY_MIN_MS, withMinDelay } from "@/market/lib/min-delay";
import {
  findVariant,
  optionAxes,
  optionValueLabel,
  optionValues,
  productCareHtml,
  productGallery,
  productIngredientsHtml,
  type OptionSelection,
} from "@/market/lib/product";
import { useClientLocale } from "@/market/lib/use-client-locale";
import { productListPrice, variantUnitPrice } from "@/market/lib/money";
import { useDisplayCurrency } from "@/market/lib/use-display-currency";

/** Same card language as cart / checkout. */
const PDP_CARD = "rounded-[1.4rem] bg-[var(--card-bg)] p-2 sb-elev-card";
const PDP_CARD_BODY = "px-3 py-5 sm:px-4 sm:py-6";
/** Option rows are separated by a subtle line; the first row has none. */
const AXIS_ROW =
  "mt-5 border-t border-ink/[0.07] pt-5 first:mt-0 first:border-t-0 first:pt-0";

export function ProductDetailView({
  product,
  currency: _currencyProp,
  recommended,
}: {
  product: ProductDetail;
  currency?: string;
  recommended: ProductCardData[];
}) {
  const { locale } = useClientLocale();
  const t = dictionaries[locale];
  const { currency, formatPrice } = useDisplayCurrency();
  const listPrice = productListPrice(product);
  const { canShop } = useAuth();
  const { addItem, cart, setQuantity, loading: cartLoading, ready: cartReady } = useCart();
  const { toast } = useToast();
  const router = useLocalizedRouter();
  const variants = product.variants || [];
  const shots = productGallery(product);
  const axes = useMemo(
    () => optionAxes(variants, product.option_defs, locale),
    [variants, product.option_defs, locale],
  );

  const [selectedOpts, setSelectedOpts] = useState<OptionSelection>(() => {
    const initial: OptionSelection = {};
    for (const axis of optionAxes(variants, product.option_defs, locale)) {
      const values = optionValues(variants, axis.slug, {});
      if (values[0]) initial[axis.slug] = values[0];
    }
    return initial;
  });
  const [expanded, setExpanded] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<"information" | "materials" | null>(null);
  const [needsMore, setNeedsMore] = useState(false);
  const [hint, setHint] = useState("");
  const [adding, setAdding] = useState(false);
  const [invalidSlug, setInvalidSlug] = useState<string | null>(null);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const addLockRef = useRef(false);

  useEffect(() => {
    trackProductView(product.slug, typeof window !== "undefined" ? window.location.pathname : "");
  }, [product.slug]);

  const shortDescription = (product.subtitle || "").trim();
  const fullDescription = (product.description || "").trim();
  const careHtml = productCareHtml(product);
  const ingredientsHtml = productIngredientsHtml(product);
  const requiredSlugs = axes.filter((axis) => optionValues(variants, axis.slug, selectedOpts).length > 0);
  const selectionComplete = requiredSlugs.every((axis) => Boolean(selectedOpts[axis.slug]));
  const selected = selectionComplete ? findVariant(variants, selectedOpts) : undefined;
  const cartLine = useMemo(
    () => (selected ? findCartItem(cart, product.slug, selected.sku, selected.id) : undefined),
    [cart, product.slug, selected],
  );

  useEffect(() => {
    if (!cartLine) addLockRef.current = false;
  }, [cartLine]);
  const price = selected ? variantUnitPrice(selected, product) : listPrice.amount;
  const priceCurrency = listPrice.currency;
  const unavailable = Boolean(selected && selected.available <= 0);
  /** Wait for cart cache + first fetch so we never flash "Add" when the line is already in bag. */
  const cartPending = !cartReady || (cartLoading && !cartLine);
  const hasColorAxis = axes.some((axis) => axis.value_type === "color" || axis.slug === "color");
  // Dropdown for every non-color axis when the product has 2+ axes
  // (size+color, size+volume, etc.) — chips only for a single non-color axis.
  const multiAxisUi = hasColorAxis || axes.length > 1;

  const colorLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const def of product.option_defs || []) {
      if (def.value_type !== "color" && def.slug !== "color") continue;
      for (const item of def.choices || []) {
        if (typeof item === "string") {
          map[item] = item;
          continue;
        }
        const value = String(item.value ?? "");
        if (!value) continue;
        const labels = item.labels || {};
        const label =
          labels[locale] || labels.en || String(item.label ?? value);
        map[value] = label;
        map[value.toLowerCase()] = label;
      }
    }
    return map;
  }, [product.option_defs, locale]);

  useLayoutEffect(() => {
    const el = descriptionRef.current;
    if (!el || expanded) return;
    setNeedsMore(el.scrollHeight > el.clientHeight + 1);
  }, [fullDescription, expanded]);

  const onOptionChange = (slug: string, next: string) => {
    setSelectedOpts((current) => {
      const updated: OptionSelection = { ...current, [slug]: next };
      for (const axis of axes) {
        if (axis.slug === slug) continue;
        const values = optionValues(variants, axis.slug, updated);
        if (!values.length) {
          delete updated[axis.slug];
          continue;
        }
        if (!values.includes(updated[axis.slug] || "")) {
          updated[axis.slug] = values[0];
        }
      }
      return updated;
    });
    setHint("");
    setInvalidSlug(null);
  };

  const onAdd = useCallback(async () => {
    if (!canShop) {
      toast("customerFrozen", "error");
      return;
    }
    // Guard touch+click double fire (mobile) — otherwise qty becomes 2.
    if (addLockRef.current || adding) return;
    const missing = requiredSlugs.find((axis) => !selectedOpts[axis.slug]);
    if (missing) {
      setInvalidSlug(missing.slug);
      setHint(t.selectSizeFirst);
      return;
    }
    const variant = findVariant(variants, selectedOpts);
    if (!variant || variant.available <= 0) {
      setHint(t.outOfStock);
      return;
    }
    addLockRef.current = true;
    setAdding(true);
    setHint("");
    try {
      await withMinDelay(AUTH_BUSY_MIN_MS, async () => {
        await addItem(variant.id, 1, currency, {
          productSlug: product.slug,
          sku: variant.sku,
          name: product.name,
          unitPrice: variantUnitPrice(variant, product),
          cover: product.cover ?? null,
          categoryName: product.category?.name ?? "",
        });
      });
      trackAddToCart(product.slug, 1);
      toast("addedToBag");
    } catch {
      addLockRef.current = false;
      toast("cartAddError", "error");
    } finally {
      setAdding(false);
    }
  }, [adding, addItem, canShop, currency, product.name, product.slug, requiredSlugs, selectedOpts, t.outOfStock, t.selectSizeFirst, toast, variants]);

  const onQuantityChange = useCallback(
    async (quantity: number) => {
      if (!canShop) {
        toast("customerFrozen", "error");
        return;
      }
      if (!cartLine) return;
      setHint("");
      try {
        await setQuantity(cartLine.id, quantity);
        if (quantity <= 0) {
          cancelPendingCartTrack(product.slug);
        } else {
          trackAddToCart(product.slug, quantity);
        }
      } catch {
        toast("cartAddError", "error");
      }
    },
    [canShop, cartLine, product.slug, setQuantity, toast],
  );

  const goCart = useCallback(() => {
    router.push("/cart");
  }, [router]);

  const ctaQuantity = useMemo(
    () =>
      cartLine
        ? {
            value: cartLine.quantity,
            max: selected?.available,
            disabled: unavailable,
            onChange: (next: number) => {
              void onQuantityChange(next);
            },
          }
        : undefined,
    [cartLine, onQuantityChange, selected?.available, unavailable],
  );

  const onCtaClick = useCallback(() => {
    if (cartLine) {
      goCart();
      return;
    }
    void onAdd();
  }, [cartLine, goCart, onAdd]);

  useBottomCta({
    label: unavailable ? t.outOfStock : cartLine ? t.viewBag : t.placeInCart,
    disabled: unavailable || cartPending || (!canShop && !cartLine),
    loading: adding || cartPending,
    onClick: onCtaClick,
    quantity: ctaQuantity,
    accent: true,
  });

  return (
    <main
      className="flex min-h-dvh flex-col bg-stone"
      style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + var(--tg-safe-top, 0px))" }}
    >
      <section className="rounded-b-card">
        <div>
          <ProductGalleryCarousel
            shots={shots}
            productSlug={product.slug}
            onOpen={(index) =>
              router.push(`/product/${product.slug}/media?i=${index}`, { scroll: false })
            }
          />
        </div>

        <div>
          <div className="flex flex-col px-4 pt-5 pb-6">
            <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-5">
              <div className={PDP_CARD}>
                <div className={PDP_CARD_BODY}>
                  {price ? (
                    <p className="text-balance font-display text-[20px] font-bold leading-snug tracking-price text-ink">
                      {formatPrice(price, priceCurrency)}
                    </p>
                  ) : null}
                  <h1
                    className={cn(
                      "font-sans text-[14px] font-medium tracking-body text-muted sm:text-[15px]",
                      price ? "mt-1.5" : null,
                    )}
                  >
                    {product.name}
                  </h1>

                  {shortDescription || fullDescription ? (
                    <>
                      <div className="my-5 h-px bg-ink/[0.07]" aria-hidden />
                      <div className="flex flex-col gap-4">
                        {shortDescription ? (
                          <RichText
                            html={shortDescription}
                            className="font-sans text-[13px] font-medium leading-relaxed tracking-body text-muted sm:text-[14px]"
                          />
                        ) : null}
                        {fullDescription ? (
                          <div>
                            <div className="relative">
                              <div
                                ref={descriptionRef}
                                className={cn(!expanded && "line-clamp-3")}
                              >
                                <RichText
                                  html={fullDescription}
                                  className="font-sans text-[13px] font-medium leading-relaxed tracking-body text-muted sm:text-[14px]"
                                />
                              </div>
                              {!expanded && needsMore ? (
                                <span
                                  aria-hidden
                                  className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[var(--card-bg)] to-transparent"
                                />
                              ) : null}
                            </div>
                            {needsMore || expanded ? (
                              <button
                                type="button"
                                className="mt-3 border-0 bg-transparent p-0 font-sans text-[13px] font-medium tracking-cta text-gold sm:text-[14px]"
                                onClick={() => setExpanded((current) => !current)}
                              >
                                {expanded ? t.readLess : t.readMore}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              {axes.length > 0 ? (
                <div className={PDP_CARD}>
                  <div className={PDP_CARD_BODY}>
                    <div className={cn(!canShop && COMMERCE_LOCKED_CLASS)}>              {axes.map((axis) => {
                const allValues = optionValues(variants, axis.slug, {});
                const values = optionValues(variants, axis.slug, selectedOpts);
                const isColor = axis.value_type === "color" || axis.slug === "color";
                if (allValues.length === 0) return null;
                const displayValues = values.length ? values : allValues;
                const label = axis.label || axis.slug;
                const value = selectedOpts[axis.slug] || "";
                const invalid = invalidSlug === axis.slug;
                const chipLabels = displayValues.map((item) =>
                  optionValueLabel(product.option_defs, axis.slug, item, locale),
                );
                const selectedLabel = optionValueLabel(
                  product.option_defs,
                  axis.slug,
                  value || displayValues[0] || "",
                  locale,
                );
                // Single choice on this product: show the label only, no picker.
                if (allValues.length === 1) {
                  return (
                    <div key={axis.slug} className={AXIS_ROW}>
                      <div className="flex items-center gap-3 rounded-full bg-cream px-5 py-4">
                        <p className="min-w-0 flex-1 font-sans text-[13px] font-medium tracking-body text-ink sm:text-[14px]">
                          {label}
                        </p>
                        <p className="shrink-0 font-sans text-[13px] font-medium tracking-body text-muted sm:text-[14px]">
                          {selectedLabel}
                        </p>
                      </div>
                    </div>
                  );
                }
                const useDropdown = !isColor && multiAxisUi;
                return (
                  <div key={axis.slug} className={AXIS_ROW}>
                    {isColor ? (
                      <ColorSwatches
                        colors={displayValues}
                        value={value}
                        label={label}
                        labels={colorLabels}
                        onChange={(next) => onOptionChange(axis.slug, next)}
                      />
                    ) : useDropdown ? (
                      <SizeSelect
                        sizes={chipLabels}
                        value={selectedLabel}
                        label={label}
                        sheetTitle={label}
                        invalid={invalid}
                        onChange={(next) => {
                          const index = chipLabels.indexOf(next);
                          onOptionChange(
                            axis.slug,
                            index >= 0 ? displayValues[index] : next,
                          );
                        }}
                      />
                    ) : (
                      <SizeChips
                        sizes={chipLabels}
                        value={selectedLabel}
                        label={label}
                        invalid={invalid}
                        onChange={(next) => {
                          const index = chipLabels.indexOf(next);
                          onOptionChange(axis.slug, index >= 0 ? displayValues[index] : next);
                        }}
                      />
                    )}
                  </div>
                );
              })}
                    </div>

                    {hint ? (
                      <p className="mt-5 px-1 font-sans text-[12px] font-normal tracking-meta text-muted">{hint}</p>
                    ) : null}
                  </div>
                </div>
              ) : hint ? (
                <p className="px-1 font-sans text-[12px] font-normal tracking-meta text-muted">{hint}</p>
              ) : null}

              {careHtml || ingredientsHtml ? (
                <div className="flex flex-col gap-5">
                  {careHtml ? (
                    <ProductAccordion
                      title={t.productInformation}
                      open={openAccordion === "information"}
                      onToggle={() =>
                        setOpenAccordion((current) => (current === "information" ? null : "information"))
                      }
                    >
                      <RichText
                        html={careHtml}
                        className="font-sans text-[13px] font-medium leading-relaxed tracking-body text-muted sm:text-[14px]"
                      />
                    </ProductAccordion>
                  ) : null}
                  {ingredientsHtml ? (
                    <ProductAccordion
                      title={t.materials}
                      open={openAccordion === "materials"}
                      onToggle={() =>
                        setOpenAccordion((current) => (current === "materials" ? null : "materials"))
                      }
                    >
                      <RichText
                        html={ingredientsHtml}
                        className="font-sans text-[13px] font-medium leading-relaxed tracking-body text-muted sm:text-[14px]"
                      />
                    </ProductAccordion>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <ProductSuggestions currentSlug={product.slug} recommended={recommended} currency={currency} />
    </main>
  );
}
