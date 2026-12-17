import React from "react";

export type JaguarUserRoleIcon =
  | "guest"
  | "vip"
  | "verified-20plus"
  | "not"
  | "diw"
  | "hnon"
  | "nott"
  | "owner"
  | "switch";

export const JAGUAR_USER_ICON_PATHS: Record<JaguarUserRoleIcon, string> = {
  "guest": "/assets/ui/users/user-member-guest.webp",
  "vip": "/assets/ui/users/user-member-vip-24k.webp",
  "verified-20plus": "/assets/ui/users/user-member-verified-20plus.webp",
  "not": "/assets/ui/users/user-staff-not-lead.webp",
  "diw": "/assets/ui/users/user-staff-diw-pos.webp",
  "hnon": "/assets/ui/users/user-staff-hnon-rider.webp",
  "nott": "/assets/ui/users/user-staff-nott-stock.webp",
  "owner": "/assets/ui/users/user-owner-executive.webp",
  "switch": "/assets/ui/users/user-switch-profile.webp",
};

export const JaguarUserAvatar3D: React.FC<{
  role: JaguarUserRoleIcon;
  size?: number;
  className?: string;
  alt?: string;
}> = ({ role, size = 32, className = "", alt = "" }) => {
  const webp = JAGUAR_USER_ICON_PATHS[role];
  const png = webp.replace(".webp", ".png");
  return (
    <picture className={`inline-flex shrink-0 items-center justify-center ${className}`.trim()}>
      <source srcSet={webp} type="image/webp" />
      <img
        src={png}
        alt={alt}
        width={size}
        height={size}
        decoding="async"
        className="object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)]"
        style={{ width: size, height: size }}
      />
    </picture>
  );
};
