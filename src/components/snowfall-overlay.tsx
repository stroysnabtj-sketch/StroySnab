"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Snowfall from "react-snowfall";

const SPRITE_SIZE = 72;
const HALF = SPRITE_SIZE / 2;

function createSprite(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.translate(HALF, HALF);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  draw(ctx);
  return canvas;
}

function strokeTwoPass(
  ctx: CanvasRenderingContext2D,
  pathFn: () => void,
  outerWidth: number,
  innerWidth: number,
) {
  ctx.save();
  ctx.shadowColor = "rgba(16, 47, 87, 0.28)";
  ctx.shadowBlur = 4;
  ctx.strokeStyle = "#5f98d6";
  ctx.lineWidth = outerWidth;
  pathFn();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = innerWidth;
  pathFn();
  ctx.restore();
}

/** 1. Classic 6-branch dendrite crystal */
function drawClassicDendrite(): HTMLCanvasElement {
  return createSprite((ctx) => {
    strokeTwoPass(
      ctx,
      () => {
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -38);
          ctx.moveTo(0, -26);
          ctx.lineTo(-10, -34);
          ctx.moveTo(0, -26);
          ctx.lineTo(10, -34);
          ctx.moveTo(0, -15);
          ctx.lineTo(-8, -22);
          ctx.moveTo(0, -15);
          ctx.lineTo(8, -22);
          ctx.stroke();
          ctx.restore();
        }
      },
      5.5,
      2.8,
    );
  });
}

/** 2. Star crystal with inner hexagon and diamond tips */
function drawHexStarCrystal(): HTMLCanvasElement {
  return createSprite((ctx) => {
    strokeTwoPass(
      ctx,
      () => {
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -36);
          // Diamond near tip
          ctx.moveTo(0, -36);
          ctx.lineTo(-5, -29);
          ctx.lineTo(0, -22);
          ctx.lineTo(5, -29);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        // Inner hexagonal ring
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const x = Math.sin(a) * 14;
          const y = -Math.cos(a) * 14;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      },
      5.0,
      2.4,
    );
  });
}

/** 3. Fern-like 3-tier feathery snowflake */
function drawFernFlake(): HTMLCanvasElement {
  return createSprite((ctx) => {
    strokeTwoPass(
      ctx,
      () => {
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -39);
          const tiers: [number, number, number][] = [
            [-11, 6, -15],
            [-20, 10, -27],
            [-29, 8, -35],
          ];
          for (const [y0, dx, y1] of tiers) {
            ctx.moveTo(0, y0);
            ctx.lineTo(-dx, y1);
            ctx.moveTo(0, y0);
            ctx.lineTo(dx, y1);
          }
          ctx.stroke();
          ctx.restore();
        }
      },
      4.8,
      2.3,
    );
  });
}

/** 4. Geometric hexagonal plate snowflake */
function drawHexPlateCrystal(): HTMLCanvasElement {
  return createSprite((ctx) => {
    strokeTwoPass(
      ctx,
      () => {
        // Outer hexagon + radiating short prongs
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const x = Math.sin(a) * 20;
          const y = -Math.cos(a) * 20;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();

        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -35);
          ctx.moveTo(0, -27);
          ctx.lineTo(-7, -32);
          ctx.moveTo(0, -27);
          ctx.lineTo(7, -32);
          ctx.stroke();
          ctx.restore();
        }
      },
      5.2,
      2.6,
    );
  });
}

/** 5. 8-point frost star with alternating long and short rays */
function drawEightPointStar(): HTMLCanvasElement {
  return createSprite((ctx) => {
    strokeTwoPass(
      ctx,
      () => {
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 4);
          const longRay = i % 2 === 0;
          const len = longRay ? 36 : 24;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -len);
          if (longRay) {
            ctx.moveTo(0, -23);
            ctx.lineTo(-7, -30);
            ctx.moveTo(0, -23);
            ctx.lineTo(7, -30);
          } else {
            ctx.moveTo(0, -14);
            ctx.lineTo(-5, -19);
            ctx.moveTo(0, -14);
            ctx.lineTo(5, -19);
          }
          ctx.stroke();
          ctx.restore();
        }
      },
      4.8,
      2.4,
    );
  });
}

export function SnowfallOverlay() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    setMounted(true);
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 640px)");

    const update = () => {
      setReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
    };
    const onVisibility = () => {
      setTabHidden(document.hidden);
    };
    update();
    onVisibility();

    motionQuery.addEventListener("change", update);
    mobileQuery.addEventListener("change", update);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      motionQuery.removeEventListener("change", update);
      mobileQuery.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const images = useMemo<CanvasImageSource[]>(() => {
    if (!mounted) return [];
    return [
      drawClassicDendrite(),
      drawHexStarCrystal(),
      drawFernFlake(),
      drawHexPlateCrystal(),
      drawEightPointStar(),
    ];
  }, [mounted]);

  if (
    !mounted ||
    reducedMotion ||
    tabHidden ||
    !images.length ||
    pathname?.startsWith("/admin")
  ) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        pointerEvents: "none",
      }}
    >
      <Snowfall
        images={images}
        snowflakeCount={isMobile ? 60 : 115}
        radius={isMobile ? [10, 19] : [12, 24]}
        opacity={[0.58, 0.92]}
        speed={[0.55, 1.85]}
        wind={[-0.45, 0.85]}
        rotationSpeed={[-0.9, 0.9]}
        style={{
          position: "fixed",
          width: "100vw",
          height: "100vh",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
