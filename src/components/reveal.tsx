"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Distance to rise from (px). Default 18. */
  distance?: number;
  /** Animation duration (s). Default 0.42. */
  duration?: number;
  /** Base delay (s). Default 0. */
  delay?: number;
  /** When set, enables staggered column progression. */
  ladderIndex?: number | null;
  /** Number of columns for stagger calculation. Default 4. */
  columns?: number;
  /** Trigger once or every time element enters viewport. Default true. */
  once?: boolean;
  /** Fraction of element visible to trigger. Default 0.08. */
  amount?: number;
}

/**
 * GPU-only staggered rise reveal (transform + opacity only — zero expensive CSS blur filter
 * and zero per-card resize listeners, preventing scroll stutter across large product grids).
 */
export function Reveal({
  children,
  className = "",
  distance = 18,
  duration = 0.42,
  delay = 0,
  ladderIndex = null,
  columns = 4,
  once = true,
  amount = 0.08,
}: RevealProps) {
  const reduceMotion = useReducedMotion();

  const hasLadder = ladderIndex !== null && ladderIndex !== undefined;
  const col = hasLadder ? ladderIndex % Math.max(1, columns) : 0;
  const initialY = hasLadder ? 14 + col * 4 : distance;
  const computedDelay = hasLadder ? delay + col * 0.045 : delay;

  if (reduceMotion) {
    return <div className={`reveal-motion ${className}`.trim()}>{children}</div>;
  }

  return (
    <motion.div
      className={`reveal-motion ${className}`.trim()}
      initial={{ opacity: 0, y: initialY }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{
        once,
        amount,
        margin: "0px 0px -24px 0px",
      }}
      transition={{
        duration,
        delay: computedDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

export function ProductReveal({
  children,
  index = 0,
  columns = 4,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  index?: number;
  columns?: number;
  className?: string;
  delay?: number;
}) {
  return (
    <Reveal
      className={`product-reveal ${className}`.trim()}
      ladderIndex={index}
      columns={columns}
      delay={delay}
    >
      {children}
    </Reveal>
  );
}

export function CategoryReveal({
  children,
  index = 0,
  columns = 4,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  index?: number;
  columns?: number;
  className?: string;
  delay?: number;
}) {
  return (
    <Reveal className={className} ladderIndex={index} columns={columns} delay={delay}>
      {children}
    </Reveal>
  );
}
