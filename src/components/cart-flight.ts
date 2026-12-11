"use client";
import styles from "./cart-flight.module.css";

const pulses = new WeakMap<HTMLElement, Animation>();

function visible(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth &&
    getComputedStyle(element).visibility !== "hidden"
  );
}

function pulse(element: HTMLElement | null | undefined) {
  if (!element || !visible(element) || !element.animate) return;
  pulses.get(element)?.cancel();
  const animation = element.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.24)" },
      { transform: "scale(0.94)" },
      { transform: "scale(1)" },
    ],
    { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
  pulses.set(element, animation);
  void animation.finished
    .catch(() => {})
    .finally(() => {
      if (pulses.get(element) === animation) pulses.delete(element);
    });
}

function resolveMediaBox(source: HTMLElement): HTMLElement {
  return (
    source.querySelector<HTMLElement>(
      ".product-card-media-wrap, .product-gallery-main, .compare-product-thumb",
    ) ?? source
  );
}

function createFlightToken(mediaBox: HTMLElement): HTMLElement {
  const token = document.createElement("div");
  token.className = styles.token;

  const img = mediaBox.querySelector<HTMLImageElement>("img");
  const imgSrc = img?.currentSrc || img?.getAttribute("src");
  if (imgSrc) {
    const thumb = document.createElement("img");
    thumb.src = imgSrc;
    thumb.alt = "";
    thumb.decoding = "async";
    token.append(thumb);
    return token;
  }

  const svg = mediaBox.querySelector<SVGSVGElement>("svg");
  if (svg) {
    const svgClone = svg.cloneNode(true) as SVGSVGElement;
    token.append(svgClone);
    return token;
  }

  const dot = document.createElement("span");
  dot.className = styles.dot;
  token.append(dot);
  return token;
}

export function flyToCart(source: HTMLElement | null, fallback?: HTMLElement | null) {
  if (!source || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let flight: HTMLDivElement | undefined;
  try {
    const target = [...document.querySelectorAll<HTMLElement>("[data-cart-target]")].find(visible);
    const mediaBox = resolveMediaBox(source);
    if (!target || !visible(mediaBox) || !mediaBox.animate) {
      pulse(target ?? fallback ?? source);
      return;
    }

    const from = mediaBox.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const tokenSize = Math.min(72, Math.max(52, Math.round(Math.min(from.width, from.height) * 0.42)));

    const startX = from.left + from.width / 2;
    const startY = from.top + from.height / 2;
    const endX = to.left + to.width / 2;
    const endY = to.top + to.height / 2;

    const dx = endX - startX;
    const dy = endY - startY;
    const arcLift = Math.min(130, Math.max(48, Math.hypot(dx, dy) * 0.22));
    const controlX = startX + dx * 0.48;
    const controlY = Math.min(startY, endY) - arcLift;

    flight = document.createElement("div");
    const activeFlight = flight;
    flight.className = styles.flight;
    flight.dataset.cartFlight = "";
    flight.setAttribute("aria-hidden", "true");
    flight.inert = true;
    Object.assign(flight.style, {
      left: `${startX - tokenSize / 2}px`,
      top: `${startY - tokenSize / 2}px`,
      width: `${tokenSize}px`,
      height: `${tokenSize}px`,
    });
    flight.append(createFlightToken(mediaBox));
    document.body.append(flight);

    const steps = 14;
    const frames = Array.from({ length: steps + 1 }, (_, index) => {
      const t = index / steps;
      const x = (1 - t) ** 2 * startX + 2 * (1 - t) * t * controlX + t ** 2 * endX;
      const y = (1 - t) ** 2 * startY + 2 * (1 - t) * t * controlY + t ** 2 * endY;
      const scale = t < 0.16 ? 1 + t * 0.5 : Math.max(0.24, 1.08 - 0.84 * ((t - 0.16) / 0.84));
      const opacity = t < 0.78 ? 1 : Math.max(0, (1 - t) / 0.22);
      return {
        offset: t,
        transform: `translate3d(${(x - startX).toFixed(1)}px, ${(y - startY).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
        opacity,
      };
    });

    const animation = flight.animate(frames, {
      duration: 560,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    });

    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", cleanup);
      activeFlight.remove();
    };
    const timer = window.setTimeout(cleanup, 900);
    window.addEventListener("pagehide", cleanup, { once: true });
    void animation.finished.then(() => {
      cleanup();
      if (target.isConnected) pulse(target);
    }, cleanup);
  } catch {
    flight?.remove();
  }
}
