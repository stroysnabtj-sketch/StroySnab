"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Snowfall from "react-snowfall";

function makeCanvas(size = 64): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext("2d")];
}

function drawCrystalDendrite(): HTMLCanvasElement {
  const size = 64;
  const cx = size / 2;
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  ctx.translate(cx, cx);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(20, 68, 130, 0.28)";
  ctx.shadowBlur = 3;

  const drawArms = (stroke: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      // Outer branches
      ctx.moveTo(0, -16);
      ctx.lineTo(-6, -21);
      ctx.moveTo(0, -16);
      ctx.lineTo(6, -21);
      // Inner branches
      ctx.moveTo(0, -9);
      ctx.lineTo(-5, -13);
      ctx.moveTo(0, -9);
      ctx.lineTo(5, -13);
      ctx.stroke();
      ctx.restore();
    }
  };

  drawArms("#7eb2e6", 4.2);
  ctx.shadowBlur = 0;
  drawArms("#ffffff", 2.2);

  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  return canvas;
}

function drawStarCrystal(): HTMLCanvasElement {
  const size = 64;
  const cx = size / 2;
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  ctx.translate(cx, cx);
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(20, 68, 130, 0.26)";
  ctx.shadowBlur = 3;

  const drawShape = (stroke: string, fill: string, width: number) => {
    ctx.strokeStyle = stroke;
    ctx.fillStyle = fill;
    ctx.lineWidth = width;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -22);
      ctx.moveTo(0, -12);
      ctx.lineTo(-4.5, -16.5);
      ctx.moveTo(0, -12);
      ctx.lineTo(4.5, -16.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -22, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Inner hexagon
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = Math.sin(a) * 8;
      const y = -Math.cos(a) * 8;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  };

  drawShape("#88bae8", "#88bae8", 3.8);
  ctx.shadowBlur = 0;
  drawShape("#ffffff", "#ffffff", 1.9);
  return canvas;
}

function drawSoftFlake(): HTMLCanvasElement {
  const size = 48;
  const cx = size / 2;
  const [canvas, ctx] = makeCanvas(size);
  if (!ctx) return canvas;

  const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx - 4);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.55, "rgba(222, 238, 255, 0.92)");
  grad.addColorStop(0.82, "rgba(145, 190, 235, 0.5)");
  grad.addColorStop(1, "rgba(145, 190, 235, 0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 4, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

export function SnowfallOverlay() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 640px)");

    const update = () => {
      setReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
    };
    update();

    motionQuery.addEventListener("change", update);
    mobileQuery.addEventListener("change", update);
    return () => {
      motionQuery.removeEventListener("change", update);
      mobileQuery.removeEventListener("change", update);
    };
  }, []);

  const images = useMemo<CanvasImageSource[]>(() => {
    if (!mounted) return [];
    const dendrite = drawCrystalDendrite();
    const star = drawStarCrystal();
    const soft = drawSoftFlake();
    return [dendrite, star, soft, soft];
  }, [mounted]);

  if (
    !mounted ||
    reducedMotion ||
    !images.length ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/checkout")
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
        snowflakeCount={isMobile ? 95 : 190}
        radius={isMobile ? [8, 18] : [10, 24]}
        opacity={[0.55, 0.95]}
        speed={[0.7, 2.2]}
        wind={[-0.6, 1.1]}
        rotationSpeed={[-1.2, 1.2]}
        enable3DRotation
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
