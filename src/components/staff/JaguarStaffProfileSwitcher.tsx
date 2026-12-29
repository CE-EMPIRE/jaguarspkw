import React, { useState } from "react";

export interface StaffProfileSpec {
  id: "not" | "diw" | "hnon" | "not't";
  nickname: string;
  roleTh: string;
  accentHex: string;
  avatarWebp: string;
  avatarPng: string;
}

export const JAGUAR_STAFF_PROFILES: readonly StaffProfileSpec[] = [
  {
    id: "not",
    nickname: "not",
    roleTh: "หัวหน้ากะ / Admin Lead",
    accentHex: "#FFC400",
    avatarWebp: "/assets/ui/users/user-staff-not-lead.webp",
    avatarPng: "/assets/ui/users/user-staff-not-lead.png",
  },
  {
    id: "diw",
    nickname: "diw",
    roleTh: "แคชเชียร์ POS หน้าร้าน",
    accentHex: "#A6FF00",
    avatarWebp: "/assets/ui/users/user-staff-diw-pos.webp",
    avatarPng: "/assets/ui/users/user-staff-diw-pos.png",
  },
  {
    id: "hnon",
    nickname: "hnon",
    roleTh: "ตรวจสลิป QR & ไรเดอร์",
    accentHex: "#0088FF",
    avatarWebp: "/assets/ui/users/user-staff-hnon-rider.webp",
    avatarPng: "/assets/ui/users/user-staff-hnon-rider.png",
  },
  {
    id: "not't",
    nickname: "not't",
    roleTh: "คลังสต็อก & หม้อต้ม JG01",
    accentHex: "#A855F7",
    avatarWebp: "/assets/ui/users/user-staff-nott-stock.webp",
    avatarPng: "/assets/ui/users/user-staff-nott-stock.png",
  },
] as const;

export interface JaguarStaffProfileSwitcherProps {
  isOwner?: boolean;
  staffName: string;
  onStaffNameChange: (nextName: string) => void;
}

export const JaguarStaffProfileSwitcher: React.FC<JaguarStaffProfileSwitcherProps> = React.memo(
  ({ isOwner = false, staffName, onStaffNameChange }) => {
    const [open, setOpen] = useState(false);
    const active =
      JAGUAR_STAFF_PROFILES.find((p) => p.nickname.toLowerCase() === (staffName || "").trim().toLowerCase()) ??
      JAGUAR_STAFF_PROFILES[0];

    const avatarWebp = isOwner && !staffName ? "/assets/ui/users/user-owner-executive.webp" : active.avatarWebp;
    const accent = isOwner && !staffName ? "#FFC400" : active.accentHex;

    return (
      <div className="relative">
        <button
          type="button"
          id="staff-3d-profile-switcher-btn"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title="สลับโปรไฟล์พนักงานเข้ากะ (not / diw / hnon / not't)"
          className="jg-action-spring inline-flex min-h-8 items-center gap-1.5 rounded-full border bg-[#0D1F10]/90 px-2 py-0.5 text-xs font-extrabold text-white sm:min-h-8.5 sm:px-2.5"
          style={{ borderColor: `${accent}77`, boxShadow: `0 4px 14px -4px ${accent}55` }}
        >
          <img
            src={avatarWebp}
            alt={active.nickname}
            width={24}
            height={24}
            decoding="async"
            className="size-6 shrink-0 object-contain"
          />
          <span className="max-w-20 truncate font-mono text-[11px] font-bold sm:max-w-40" style={{ color: accent }}>
            {staffName || active.nickname}
          </span>
          <img
            src="/assets/ui/users/user-switch-profile.webp"
            alt=""
            aria-hidden="true"
            width={14}
            height={14}
            className="hidden size-3.5 shrink-0 object-contain opacity-85 sm:block"
          />
        </button>

        {open && (
          <div
            role="menu"
            className="absolute right-0 top-10 z-50 w-60 rounded-2xl border border-[#A6FF00]/35 bg-[#050816]/96 p-2 shadow-2xl backdrop-blur-xl"
          >
            <p className="px-2 py-1 text-[10px] font-bold tracking-wider text-[#94A3B8] uppercase">
              เลือกพนักงานประจำกะ (บันทึก Audit Log)
            </p>
            <div className="mt-1 grid gap-1">
              {JAGUAR_STAFF_PROFILES.map((p) => {
                const isCurrent = p.nickname === (staffName || active.nickname);
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onStaffNameChange(p.nickname);
                      setOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition ${
                      isCurrent
                        ? "border-[#A6FF00]/65 bg-[#0D1F10] text-white"
                        : "border-white/8 bg-white/[0.03] text-[#E0F4FF] hover:border-white/25"
                    }`}
                  >
                    <picture>
                      <source srcSet={p.avatarWebp} type="image/webp" />
                      <img src={p.avatarPng} alt={p.nickname} width={32} height={32} className="size-8 object-contain" />
                    </picture>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-extrabold" style={{ color: p.accentHex }}>
                        {p.nickname}
                      </p>
                      <p className="truncate text-[10.5px] text-[#94A3B8]">{p.roleTh}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
);
JaguarStaffProfileSwitcher.displayName = "JaguarStaffProfileSwitcher";
