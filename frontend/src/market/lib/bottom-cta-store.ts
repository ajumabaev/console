"use client";

export type BottomCtaSecondary = {
  ariaLabel: string;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  /** Text button (e.g. dual inventory actions). */
  label?: string;
};

export type BottomCtaQuantity = {
  value: number;
  max?: number;
  disabled?: boolean;
  onChange: (quantity: number) => void;
};

export type BottomCtaState = {
  label: string;
  /** Second line under the primary label (e.g. “1 товар”). */
  sublabel?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  /** Primary button style; defaults to filled primary. */
  variant?: "primary" | "secondary";
  /** Fill the primary button with the market accent instead of ink (PDP). */
  accent?: boolean;
  secondary?: BottomCtaSecondary;
  /** Render labeled secondary before primary (e.g. withdraw left, sell right). */
  secondaryFirst?: boolean;
  /** Optional quantity stepper beside the primary CTA (PDP in-bag). */
  quantity?: BottomCtaQuantity;
  /** Line above the CTA (e.g. cart total). */
  detail?: string;
  detailValue?: string;
  /** Keep default nav tabs under the CTA (taller cart bar). */
  keepTabs?: boolean;
  /** Replace tabs with stacked detail + full-width button (checkout). */
  stack?: boolean;
} | null;

type Listener = () => void;

let cta: BottomCtaState = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => l());
}

export function getBottomCta(): BottomCtaState {
  return cta;
}

export function subscribeBottomCta(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setBottomCta(next: BottomCtaState): void {
  cta = next;
  emit();
}

export function clearBottomCta(): void {
  if (cta == null) return;
  cta = null;
  emit();
}
