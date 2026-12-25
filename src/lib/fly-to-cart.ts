const FLY_DURATION_MS = 640;
const CART_TARGETS = "#header-cart, #dock-cartbar";
export const CART_LANDED_EVENT = "jg:cart-landed";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function visibleCartTarget(): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(CART_TARGETS));
  return (
    candidates.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
    }) ?? candidates[0] ?? null
  );
}

/**
 * Sends a product image swooping from its card into the cart button, then
 * announces the landing so the cart icon can hop. No-ops with reduced motion.
 */
export function flyToCart(source: HTMLElement | null | undefined): void {
  if (!source || typeof window === "undefined" || prefersReducedMotion()) return;

  const src =
    source instanceof HTMLImageElement ? source.currentSrc || source.src : source.querySelector("img")?.currentSrc;
  if (!src) return;

  const target = visibleCartTarget();
  if (!target) return;

  const from = source.getBoundingClientRect();
  if (from.width <= 0 || from.height <= 0) return;

  const to = target.getBoundingClientRect();
  const size = Math.min(Math.max(from.width * 0.7, 72), 132);
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - (startX + size / 2);
  const dy = to.top + to.height / 2 - (startY + size / 2);
  const lift = Math.min(130, Math.max(48, Math.abs(dx) * 0.16));
  const endScale = Math.max(0.24, Math.min(0.42, 44 / size));

  const flyer = document.createElement("img");
  flyer.src = src;
  flyer.alt = "";
  flyer.setAttribute("aria-hidden", "true");
  flyer.className = "jg-fly-to-cart";
  flyer.style.left = `${startX}px`;
  flyer.style.top = `${startY}px`;
  flyer.style.width = `${size}px`;
  flyer.style.height = `${size}px`;
  document.body.appendChild(flyer);

  if (typeof flyer.animate !== "function") {
    flyer.remove();
    return;
  }

  const flight = flyer.animate(
    [
      { transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
      {
        transform: `translate3d(${dx * 0.58}px, ${dy * 0.42 - lift}px, 0) scale(${(1 + endScale) / 2 + 0.1}) rotate(-9deg)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${endScale}) rotate(7deg)`,
        opacity: 0.25,
        offset: 1,
      },
    ],
    { duration: FLY_DURATION_MS, easing: "cubic-bezier(0.3, 0.08, 0.24, 1)", fill: "forwards" },
  );

  flight.addEventListener("finish", () => {
    flyer.remove();
    window.dispatchEvent(new CustomEvent(CART_LANDED_EVENT));
  });
  flight.addEventListener("cancel", () => flyer.remove());
}
