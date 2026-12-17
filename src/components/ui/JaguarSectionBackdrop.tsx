import React from "react";

export type JaguarSectionId =
  | "hero"
  | "herbal-menu"
  | "craft-vault"
  | "vip-pass"
  | "qr-ocr"
  | "staff-pos"
  | "owner-ledger"
  | "seo-footer";

const SECTION_CLASS_MAP: Record<JaguarSectionId, string> = {
  "hero": "jspk-bg-hero",
  "herbal-menu": "jspk-bg-herbal-menu",
  "craft-vault": "jspk-bg-craft-vault",
  "vip-pass": "jspk-bg-vip-pass",
  "qr-ocr": "jspk-bg-qr-ocr",
  "staff-pos": "jspk-bg-staff-pos",
  "owner-ledger": "jspk-bg-owner-ledger",
  "seo-footer": "jspk-bg-seo-footer",
};

interface JaguarSectionBackdropProps {
  section: JaguarSectionId;
  className?: string;
  children: React.ReactNode;
  as?: "section" | "div" | "main" | "footer";
}

export const JaguarSectionBackdrop: React.FC<JaguarSectionBackdropProps> = ({
  section,
  className = "",
  children,
  as: Tag = "section",
}) => {
  return (
    <Tag className={`jspk-section-wrap ${SECTION_CLASS_MAP[section]} ${className}`.trim()}>
      {children}
    </Tag>
  );
};
