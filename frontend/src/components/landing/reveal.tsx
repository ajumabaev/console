"use client";

import {
  motion,
  useReducedMotion,
  type HTMLMotionProps,
} from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Snappy premium ease — not floaty, not abrupt. */
const EASE = [0.22, 1, 0.36, 1] as const;
const DURATION = 0.38;

const VIEWPORT = { once: true, amount: 0.22, margin: "0px 0px -6% 0px" } as const;

type RevealVariant = "up" | "fade" | "left" | "right" | "scale";

const hidden: Record<
  RevealVariant,
  { opacity: number; y?: number; x?: number; scale?: number }
> = {
  up: { opacity: 0, y: 16 },
  fade: { opacity: 0 },
  left: { opacity: 0, x: -14 },
  right: { opacity: 0, x: 14 },
  scale: { opacity: 0, y: 10, scale: 0.985 },
};

const shown = { opacity: 1, y: 0, x: 0, scale: 1 };

/** Avoid SSR/client style mismatch from framer-motion `initial` transforms. */
function useRevealReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  return ready;
}

type RevealProps = {
  children: ReactNode;
  className?: string;
  variant?: RevealVariant;
  /** Extra delay in seconds (keep tiny — premium ≠ slow). */
  delay?: number;
  /** First-paint hero: animate on mount instead of scroll. */
  immediate?: boolean;
} & Omit<
  HTMLMotionProps<"div">,
  "children" | "initial" | "animate" | "whileInView" | "variants"
>;

export function Reveal({
  children,
  className,
  variant = "up",
  delay = 0,
  immediate = false,
  ...rest
}: RevealProps) {
  const reduce = useReducedMotion();
  const ready = useRevealReady();
  const transition = {
    duration: reduce ? 0 : DURATION,
    delay: reduce ? 0 : delay,
    ease: EASE,
  };

  // Plain div until mount — matches SSR HTML (no motion style attrs).
  if (!ready || reduce) {
    return <div className={cn(className)}>{children}</div>;
  }

  if (immediate) {
    return (
      <motion.div
        className={cn(className)}
        initial={hidden[variant]}
        animate={shown}
        transition={transition}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={cn(className)}
      initial={hidden[variant]}
      whileInView={shown}
      viewport={VIEWPORT}
      transition={transition}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

type RevealGroupProps = {
  children: ReactNode;
  className?: string;
  /** Gap between children starts (seconds). */
  stagger?: number;
  immediate?: boolean;
};

/** Parent for staggered children — each child must be `RevealItem`. */
export function RevealGroup({
  children,
  className,
  stagger = 0.055,
  immediate = false,
}: RevealGroupProps) {
  const reduce = useReducedMotion();
  const ready = useRevealReady();
  const variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : stagger,
        delayChildren: reduce ? 0 : 0.02,
      },
    },
  };

  if (!ready || reduce) {
    return <div className={cn(className)}>{children}</div>;
  }

  if (immediate) {
    return (
      <motion.div
        className={cn(className)}
        initial="hidden"
        animate="show"
        variants={variants}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={cn(className)}
      initial="hidden"
      whileInView="show"
      viewport={VIEWPORT}
      variants={variants}
    >
      {children}
    </motion.div>
  );
}

type RevealItemProps = {
  children: ReactNode;
  className?: string;
  variant?: RevealVariant;
  as?: "div" | "article" | "li";
};

export function RevealItem({
  children,
  className,
  variant = "up",
  as = "div",
}: RevealItemProps) {
  const reduce = useReducedMotion();
  const ready = useRevealReady();
  const variants = {
    hidden: reduce || !ready ? shown : hidden[variant],
    show: {
      ...shown,
      transition: { duration: reduce ? 0 : DURATION, ease: EASE },
    },
  };

  // Before motion parent mounts, keep a static node (hydration-safe).
  if (!ready || reduce) {
    const staticClass = cn(className);
    if (as === "article") {
      return <article className={staticClass}>{children}</article>;
    }
    if (as === "li") {
      return <li className={staticClass}>{children}</li>;
    }
    return <div className={staticClass}>{children}</div>;
  }

  const props = { className: cn(className), variants };

  if (as === "article") {
    return <motion.article {...props}>{children}</motion.article>;
  }
  if (as === "li") {
    return <motion.li {...props}>{children}</motion.li>;
  }
  return <motion.div {...props}>{children}</motion.div>;
}
