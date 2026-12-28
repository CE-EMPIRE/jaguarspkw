import React, { useCallback, useRef, useState } from "react";
import {
  Banknote,
  Crown,
  Lock,
  Minus,
  Package,
  Plus,
  QrCode,
  ScanLine,
  Send,
  ShoppingCart,
  Timer,
} from "lucide-react";

/**
 * JAGUAR SPK · Action Buttons v1 — @jaguar_spk_ui spec (additive layer).
 *
 * Semantic accents (spec): lime #A6FF00 POS/checkout, emerald #00A651 cash,
 * cyan #0088FF PromptPay QR / slip OCR / Telegram / rider, gold #FFC400 VIP,
 * coral #FF453A expense / low-stock alerts, purple #A855F7 stock pot,
 * silver #94A3B8 shift lock. Dark glass surfaces #050816 / #0D1F10.
 * Frameless lucide glyphs only — no emoji, no solid square icon boxes.
 * Styles live in src/styles/jaguar-action-buttons-v1.css (imported last).
 * Hold-to-confirm honors prefers-reduced-motion (instant confirm) and
 * never fires on touch-scroll or pointer leave.
 */

type Accent = "lime" | "em" | "cyan" | "gold" | "coral" | "purple" | "silver";

interface JaguarActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  accent?: Accent;
  /** Spec "Glowing Active" state — scan beam on cyan, gold shimmer on gold. */
  glow?: boolean;
  icon?: React.ReactNode;
}

/** Base action button with spec glass + accent + states. */
export function JaguarActionButton({
  accent = "lime",
  glow = false,
  icon,
  className,
  children,
  ...rest
}: JaguarActionButtonProps) {
  return (
    <button
      type="button"
      className={`jg-ab jg-ab--${accent}${glow ? " is-glow" : ""}${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/** POS checkout: hold-to-confirm lime CTA (spec §1). 900ms hold, progress fill. */
export function HoldToConfirmCheckout({
  totalBaht,
  onConfirm,
  disabled,
  label = "กดค้างเพื่อยืนยันชำระเงิน",
  className,
}: {
  totalBaht: number;
  onConfirm: () => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  const doneRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = undefined;
    setHolding(false);
  }, []);

  const start = useCallback(() => {
    if (disabled || doneRef.current) return;
    if (reduce) { onConfirm(); return; }
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      doneRef.current = true;
      setHolding(false);
      onConfirm();
    }, 900);
  }, [disabled, onConfirm, reduce]);

  return (
    <button
      type="button"
      disabled={disabled}
      className={`jg-ab jg-ab--lime is-glow${holding ? " is-holding" : ""}${className ? ` ${className}` : ""}`}
      onPointerDown={(e) => { e.preventDefault(); start(); }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !doneRef.current) start(); }}
      onKeyUp={clear}
      aria-label={`ยืนยันชำระเงิน ${totalBaht} บาท`}
    >
      <span className="jg-ab-hold-fill" aria-hidden="true" />
      <ShoppingCart size={18} aria-hidden="true" />
      <span>{label}</span>
      <span className="jg-ab-num">{totalBaht.toLocaleString("th-TH")} ฿</span>
    </button>
  );
}

/** Emerald secondary cash button (spec §1). */
export function CashActionButton({ onClick, amount, label = "รับเงินสด" }: { onClick?: () => void; amount?: number; label?: string }) {
  return (
    <JaguarActionButton accent="em" icon={<Banknote size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
      {typeof amount === "number" && <span className="jg-ab-num">{amount.toLocaleString("th-TH")} ฿</span>}
    </JaguarActionButton>
  );
}

/** Qty stepper with disabled state at bounds (spec §1). */
export function QtyStepper({ value, onChange, min = 0, max = 99 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <span className="jg-ab-stepper" role="group" aria-label="ปรับจำนวน">
      <button type="button" aria-label="ลด" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={16} aria-hidden="true" />
      </button>
      <span className="jg-ab-num jg-ab-count">{value}</span>
      <button type="button" aria-label="เพิ่ม" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={16} aria-hidden="true" />
      </button>
    </span>
  );
}

/** Quick cash preset pills with gold-rim active selection (spec §1). */
export function QuickCashPills({ presets, value, onChange }: { presets: number[]; value?: number; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex items-center gap-2">
      {presets.map((p) => (
        <button
          key={p}
          type="button"
          className={`jg-ab-pill${value === p ? " is-active" : ""}`}
          onClick={() => onChange(p)}
        >
          {p.toLocaleString("th-TH")}
        </button>
      ))}
    </span>
  );
}

/** PromptPay slip scan + AI OCR verify action (spec §2, cyan). */
export function ScanSlipOcrButton({ onClick, label = "สแกนสลิป / AI OCR" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="cyan" glow icon={<ScanLine size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
      <QrCode size={16} aria-hidden="true" className="opacity-70" />
    </JaguarActionButton>
  );
}

/** Telegram shift-receipt dispatch (spec §2, cyan). */
export function TelegramDispatchButton({ onClick, label = "ส่งใบเสร็จ Telegram" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="cyan" icon={<Send size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
    </JaguarActionButton>
  );
}

/** Live express rider dispatch / tracking (spec §2, cyan). */
export function RiderDispatchButton({ onClick, label = "ติดตามไรเดอร์" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="cyan" icon={<Timer size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
    </JaguarActionButton>
  );
}

/** VIP crown stamp / reward redeem (spec §3, 24K gold). */
export function VipStampButton({ onClick, label = "ประทับบัตร VIP" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="gold" glow icon={<Crown size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
    </JaguarActionButton>
  );
}

/** Expense log action (spec §3, coral). */
export function ExpenseButton({ onClick, label = "บันทึกค่าใช้จ่าย" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="coral" icon={<Banknote size={18} aria-hidden="true" />} onClick={onClick}>
      <span>{label}</span>
    </JaguarActionButton>
  );
}

/** Low-stock / 20+ alert pill (spec §3, coral). */
export function AlertPill({ children }: { children: React.ReactNode }) {
  return <span className="jg-ab-alert">{children}</span>;
}

/** Stock pot action tile (spec §3, amethyst purple). */
export function StockPotTile({ onClick, label = "สต็อค / หม้อ JG01" }: { onClick?: () => void; label?: string }) {
  return (
    <button type="button" className="jg-ab-tile" onClick={onClick} aria-label={label}>
      <Package size={26} aria-hidden="true" />
      <span style={{ fontSize: "0.68rem", fontWeight: 600 }}>{label}</span>
    </button>
  );
}

/** Shift lock button (spec §3, titanium silver with gold trim). */
export function ShiftLockButton({ onClick, label = "ปิดกะ / ล็อกเก็ร" }: { onClick?: () => void; label?: string }) {
  return (
    <JaguarActionButton accent="silver" icon={<Lock size={18} aria-hidden="true" />} onClick={onClick}>
      <span className="jg-ab-gold-trim" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true" />
      <span>{label}</span>
    </JaguarActionButton>
  );
}
