import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const JAGUAR_DECOR_ASSETS = {
  HERO_BANNER: "/brand/decor/hero-banner-panther-16x9.jpg",
  AMBIENT_WALLPAPER: "/brand/decor/app-ambient-wallpaper-9x16.jpg",
  GOLD_CROWN: "/brand/decor/gold-crown-crest.png",
  ICE_LEAF_GARNISH: "/brand/decor/crystal-ice-leaf-garnish.png",
} as const;

export function JgHeroBanner({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("jg-decor-hero jg-card-elevated", className)}>
      <img
        src={JAGUAR_DECOR_ASSETS.HERO_BANNER}
        alt=""
        aria-hidden="true"
        className="jg-decor-hero-image"
        loading="lazy"
        decoding="async"
      />
      <span className="jg-decor-hero-shade" aria-hidden="true" />
      <div className="relative z-10">{children}</div>
      <img
        src={JAGUAR_DECOR_ASSETS.ICE_LEAF_GARNISH}
        alt=""
        aria-hidden="true"
        className="jg-decor-garnish"
        loading="lazy"
        decoding="async"
      />
    </section>
  );
}

export function JgCrest({ className }: { className?: string }) {
  return (
    <img
      src={JAGUAR_DECOR_ASSETS.GOLD_CROWN}
      alt=""
      aria-hidden="true"
      width={40}
      height={40}
      loading="lazy"
      decoding="async"
      className={cn("jg-decor-crest", className)}
    />
  );
}

export function JgGarnish({ className }: { className?: string }) {
  return (
    <img
      src={JAGUAR_DECOR_ASSETS.ICE_LEAF_GARNISH}
      alt=""
      aria-hidden="true"
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      className={cn("jg-decor-garnish", className)}
    />
  );
}
