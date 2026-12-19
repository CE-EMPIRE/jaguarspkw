import { useState, type ComponentPropsWithoutRef } from "react";
import { isProtectedRealProductPhoto } from "@/lib/asset-map";
import { JAGUAR_MINI_ICONS, resolveJaguarMiniIcon } from "@/lib/iconMap";
import { cn } from "@/lib/utils";

export type JaguarMiniIconSize = "chip" | "nav" | "kpi" | "thumb" | "empty";

type JaguarMiniIconProps = Omit<ComponentPropsWithoutRef<"img">, "src" | "onError"> & {
  name: string;
  src?: string | null;
  productPhotoUrl?: string | null;
  size?: JaguarMiniIconSize;
  onError?: ComponentPropsWithoutRef<"img">["onError"];
  onLoad?: ComponentPropsWithoutRef<"img">["onLoad"];
};

export function JaguarMiniIcon({
  name,
  src,
  productPhotoUrl,
  size = "chip",
  className,
  alt = "",
  onError,
  onLoad,
  ...props
}: JaguarMiniIconProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const protectedPhoto =
    productPhotoUrl ||
    (src && (src.startsWith("/brand/menu/") || src.startsWith("/brand/menu-v2/") || isProtectedRealProductPhoto(src))
      ? src
      : null);
  const resolvedSrc = protectedPhoto ?? src ?? resolveJaguarMiniIcon(name, { productPhotoUrl });
  const renderSrc = failedSrc === resolvedSrc ? JAGUAR_MINI_ICONS.GENERIC_FALLBACK : resolvedSrc;
  const showSkeleton = !protectedPhoto && loadedSrc !== renderSrc;

  return (
    <img
      loading="lazy"
      decoding="async"
      {...props}
      src={renderSrc}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      className={cn(`jg-icon-${size}`, showSkeleton && "jg-img-skeleton", className)}
      onLoad={(event) => {
        setLoadedSrc(renderSrc);
        onLoad?.(event);
      }}
      ref={(el) => {
        if (el?.complete && el.naturalWidth > 0) setLoadedSrc(renderSrc);
      }}
      onError={(event) => {
        if (!protectedPhoto && renderSrc !== JAGUAR_MINI_ICONS.GENERIC_FALLBACK) {
          setFailedSrc(resolvedSrc);
        } else {
          setLoadedSrc(renderSrc);
        }
        onError?.(event);
      }}
    />
  );
}
