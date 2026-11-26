"use client";

/**
 * Toast UI — motion copied from StarPay (framer-motion spring stack).
 * Newest on top; previous slides down/scales; exit flies up; swipe to dismiss.
 * Visual chrome uses market tokens.
 */

import { CheckCircle, Info, Warning, XCircle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import {
  dismissToast,
  getActiveToasts,
  subscribeToast,
  type ToastItem,
} from "@/market/lib/toast-store";

/** Per-type icon colour: success green, error red, warning amber, info accent blue. */
const TOAST_ICON = {
  success: { Icon: CheckCircle, tint: "#16a34a" },
  error: { Icon: XCircle, tint: "#dc2626" },
  warning: { Icon: Warning, tint: "#f59e0b" },
  info: { Icon: Info, tint: "#0a5af1" },
} as const;

const SWIPE_OFFSET = 72;
const SWIPE_VELOCITY = 620;

function ToastItemUI({ toast, index }: { toast: ToastItem; index: number }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismissToast(toast.id), toast.duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.duration]);

  const { Icon, tint } = TOAST_ICON[toast.type];

  return (
    <motion.div
      layout="position"
      drag
      dragListener={index === 0}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={{ left: 0.28, right: 0.28, top: 0.24, bottom: 0.04 }}
      dragMomentum={false}
      dragSnapToOrigin
      dragTransition={{
        bounceStiffness: 720,
        bounceDamping: 42,
      }}
      whileDrag={{
        scale: 0.985,
        cursor: "grabbing",
      }}
      onDragEnd={(_event, info) => {
        const { offset, velocity } = info;
        const swipeLeft = offset.x < -SWIPE_OFFSET || velocity.x < -SWIPE_VELOCITY;
        const swipeRight = offset.x > SWIPE_OFFSET || velocity.x > SWIPE_VELOCITY;
        const swipeUp = offset.y < -SWIPE_OFFSET || velocity.y < -SWIPE_VELOCITY;
        if (swipeLeft || swipeRight || swipeUp) dismissToast(toast.id);
      }}
      initial={{ opacity: 0, y: -48, scale: 0.9 }}
      animate={{
        opacity: index === 2 ? 0 : 1,
        y: index * 12,
        scale: 1 - index * 0.05,
        zIndex: 100 - index,
      }}
      exit={{ opacity: 0, scale: 0.8, y: -48 }}
      transition={{
        layout: {
          type: "spring",
          stiffness: 500,
          damping: 40,
        },
        type: "spring",
        stiffness: 400,
        damping: 25,
        mass: 1,
      }}
      className="absolute left-0 right-0 touch-pan-x pointer-events-auto"
      style={{ cursor: index === 0 ? "grab" : undefined }}
    >
      <div className="nv-toast">
        <span
          className="nv-toast__icon"
          style={{
            backgroundColor: `color-mix(in srgb, ${tint} 14%, var(--card-bg))`,
            color: tint,
          }}
          aria-hidden
        >
          <Icon size={18} weight="bold" />
        </span>
        <span className="nv-toast__message">{toast.message}</span>
      </div>
    </motion.div>
  );
}

export function AppToaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setToasts(getActiveToasts());
    return subscribeToast(() => setToasts(getActiveToasts()));
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="nv-toast-viewport" aria-live="polite" aria-atomic="true">
      <div className="nv-toast-stack">
        <AnimatePresence mode="popLayout">
          {toasts.slice(0, 3).map((toast, index) => (
            <ToastItemUI key={toast.id} toast={toast} index={index} />
          ))}
        </AnimatePresence>
      </div>
    </div>,
    document.body,
  );
}
