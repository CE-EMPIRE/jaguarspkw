import { useEffect, useRef, useState } from "react";
import { PosBodyPortal } from "@/components/staff/pos-active-context";
import { ChevronDown, Minus, Plus, Printer, X } from "lucide-react";
import { JaguarHoldConfirmButton } from "@/components/ui/jaguar-button";
import { JaguarIcon3D } from "@/components/ui/jaguar-icon-3d";
import type { StaffMemberRow } from "@/lib/loyalty-api";
import { pointsText } from "@/lib/member-helpers";
import type { PosSaleResult } from "@/lib/ops-api";
import "@/styles/jaguar-pos-bill-panel.css";

export interface PosBillPanelLine {
  id: string;
  name: string;
  image: string;
  qty: number;
  amount: number;
  onAdd: () => void;
  onRemove: () => void;
}

export interface JaguarPosBillPanelProps {
  /** POS root: the panel disappears with it when another staff tab is open. */
  rootId: string;
  /** Full register: the panel steps aside once the cashier scrolls down to it. */
  registerId: string;
  lines: PosBillPanelLine[];
  totalCount: number;
  listTotal: number;
  total: number;
  cashReceived: number;
  cashInput: string;
  onCashInput: (value: string) => void;
  actualInput: string;
  onActualInput: (value: string) => void;
  busy: boolean;
  onPay: (method: "cash" | "qr") => void;
  onClear: () => void;
  memberCode: string;
  onMemberCode: (value: string) => void;
  members: StaffMemberRow[];
  member: StaffMemberRow | null;
  newMemberName: string | null;
  onPickMember: (member: StaffMemberRow) => void;
  earnedStamps: number;
  receipt: PosSaleResult | null;
  onReceiptSlip: () => void;
  onReceiptPrint: () => void;
  onReceiptClose: () => void;
}

const CASH_CHIPS = [100, 500, 1000];
const baht = (n: number) => `฿${n.toLocaleString("th-TH")}`;

/** True while the POS is the visible tab and the full register is still below the fold. */
function usePanelVisible(rootId: string, registerId: string) {
  const [rootOn, setRootOn] = useState(false);
  const [registerOn, setRegisterOn] = useState(false);
  useEffect(() => {
    const root = document.getElementById(rootId);
    const register = document.getElementById(registerId);
    if (!root || !register) return;
    const last = (entries: IntersectionObserverEntry[]) => entries[entries.length - 1]!.isIntersecting;
    const rootIo = new IntersectionObserver((e) => setRootOn(last(e)));
    const registerIo = new IntersectionObserver((e) => setRegisterOn(last(e)), {
      rootMargin: "0px 0px -45% 0px",
    });
    rootIo.observe(root);
    registerIo.observe(register);
    return () => {
      rootIo.disconnect();
      registerIo.disconnect();
    };
  }, [rootId, registerId]);
  return rootOn && !registerOn;
}

export function JaguarPosBillPanel(props: JaguarPosBillPanelProps) {
  const visible = usePanelVisible(props.rootId, props.registerId);
  if (!visible || (props.lines.length === 0 && !props.receipt)) return null;
  return (
    <PosBodyPortal>
      <section className="jg-pos-panel jg-layer-float md:hidden" id="pos-bill-panel" aria-label="บิลปัจจุบัน">
        {props.lines.length > 0 ? <OpenBill {...props} /> : <SavedBill {...props} />}
      </section>
    </PosBodyPortal>
  );
}

function OpenBill({
  registerId,
  lines,
  totalCount,
  listTotal,
  total,
  cashReceived,
  cashInput,
  onCashInput,
  actualInput,
  onActualInput,
  busy,
  onPay,
  onClear,
  memberCode,
  onMemberCode,
  members,
  member,
  newMemberName,
  onPickMember,
  earnedStamps,
}: JaguarPosBillPanelProps) {
  const [adjusting, setAdjusting] = useState(false);
  const [picking, setPicking] = useState(false);
  const linesRef = useRef<HTMLUListElement | null>(null);
  const lineCount = lines.length;

  // A newly picked product lands at the end of the list: keep it in view.
  useEffect(() => {
    const el = linesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lineCount]);

  const short = cashReceived < total;
  const memberHint = member
    ? `น้ำ ${pointsText(member.kratomPoints)} · ดอก ${pointsText(member.cannabisPoints)}`
    : newMemberName
      ? "สร้างบัตรใหม่"
      : earnedStamps > 0
        ? `+${earnedStamps} แต้ม`
        : "";

  return (
    <>
      <div className="jg-pos-panel__head">
        <div className="jg-pos-panel__total">
          <small>
            {totalCount} ชิ้น
            {total !== listTotal && ` · ราคาป้าย ${baht(listTotal)}`}
          </small>
          {adjusting ? (
            <label className="jg-pos-panel__adjust">
              <span>฿</span>
              <input
                id="pos-panel-actual"
                type="number"
                min={0}
                inputMode="numeric"
                autoFocus
                aria-label="ยอดรับจริง"
                placeholder={String(listTotal)}
                value={actualInput}
                onChange={(e) => onActualInput(e.target.value)}
                onBlur={() => setAdjusting(false)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
            </label>
          ) : (
            <b id="pos-panel-total">{baht(total)}</b>
          )}
        </div>
        <button type="button" className="is-info" id="pos-panel-adjust" onClick={() => setAdjusting(true)}>
          ปรับยอด
        </button>
        <button type="button" className="is-danger" id="pos-panel-clear" disabled={busy} onClick={onClear}>
          ล้าง
        </button>
        <button
          type="button"
          id="pos-panel-more"
          aria-label="ดูบิลเต็ม"
          onClick={() => document.getElementById(registerId)?.scrollIntoView({ behavior: "smooth", block: "start" })}
        >
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>

      <ul className="jg-pos-panel__lines" ref={linesRef}>
        {lines.map((line) => (
          <li key={line.id}>
            <img src={line.image} alt="" width={36} height={36} decoding="async" />
            <p>
              <span>{line.name}</span>
              <b>{baht(line.amount)}</b>
            </p>
            <button type="button" aria-label={`ลด ${line.name}`} disabled={busy} onClick={line.onRemove}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <strong>{line.qty}</strong>
            <button type="button" aria-label={`เพิ่ม ${line.name}`} disabled={busy} onClick={line.onAdd}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <div
        className="jg-pos-panel__member"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPicking(false);
        }}
      >
        {picking && memberCode.trim() !== "" && !member && members.length > 0 && (
          <ul aria-label="เลือกสมาชิก">
            {members.slice(0, 3).map((m) => (
              <li key={m.userId}>
                <button
                  type="button"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPickMember(m);
                    setPicking(false);
                  }}
                >
                  <span>{m.displayName}</span>
                  <small>
                    น้ำ {pointsText(m.kratomPoints)} · ดอก {pointsText(m.cannabisPoints)}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <JaguarIcon3D name="vip-crown" size={28} alt="" glow={false} className="jg-ui-icon-frameless" />
        <input
          id="pos-panel-member"
          autoComplete="off"
          aria-label="ชื่อหรือเบอร์ลูกค้า"
          placeholder="ชื่อหรือเบอร์ลูกค้า"
          value={memberCode}
          onFocus={() => setPicking(true)}
          onChange={(e) => {
            onMemberCode(e.target.value);
            setPicking(true);
          }}
        />
        {memberHint && <small id="pos-panel-member-hint">{memberHint}</small>}
      </div>

      <div className="jg-pos-panel__chips" role="group" aria-label="เงินสดที่ลูกค้าให้มา">
        <button type="button" id="pos-panel-cash-exact" aria-pressed={cashInput === ""} onClick={() => onCashInput("")}>
          พอดี
        </button>
        {CASH_CHIPS.map((n) => (
          <button
            key={n}
            type="button"
            id={`pos-panel-cash-${n}`}
            aria-pressed={cashInput === String(n)}
            onClick={() => onCashInput(String(n))}
          >
            {baht(n)}
          </button>
        ))}
        <input
          id="pos-panel-cash-input"
          type="number"
          min={0}
          inputMode="numeric"
          aria-label="ใส่เงินสดที่รับเอง"
          placeholder="อื่นๆ"
          value={cashInput}
          onChange={(e) => onCashInput(e.target.value)}
        />
      </div>

      <p className="jg-pos-panel__change" data-short={short || undefined}>
        <span>{short ? "เงินสดขาดอีก" : "เงินทอน (เงินสด)"}</span>
        <b id="pos-panel-change">{baht(Math.abs(cashReceived - total))}</b>
      </p>

      <div className="jg-pos-panel__pay">
        <JaguarHoldConfirmButton
          id="pos-panel-pay-cash"
          ariaLabel="กดค้างเพื่อรับเงินสดและบันทึกขาย"
          labelTh="รับเงินสด"
          confirmedLabelTh="รับเงินสด"
          sublabelTh="กดค้างเพื่อบันทึก"
          confirmedSublabelTh="กำลังบันทึก..."
          icon="cash-drawer"
          disabled={busy || short}
          onConfirm={() => onPay("cash")}
        />
        <JaguarHoldConfirmButton
          id="pos-panel-pay-qr"
          ariaLabel="กดค้างเพื่อรับโอน QR และบันทึกขาย"
          labelTh="โอน QR"
          confirmedLabelTh="โอน QR"
          sublabelTh="กดค้างเพื่อบันทึก"
          confirmedSublabelTh="กำลังบันทึก..."
          icon="promptpay-qr-mobile"
          disabled={busy}
          onConfirm={() => onPay("qr")}
        />
      </div>
    </>
  );
}

function SavedBill({ receipt, onReceiptSlip, onReceiptPrint, onReceiptClose }: JaguarPosBillPanelProps) {
  if (!receipt) return null;
  const cash = receipt.paymentMethod === "cash";
  return (
    <div role="status" id="pos-panel-receipt">
      <div className="jg-pos-panel__head">
        <div className="jg-pos-panel__total">
          <small>
            บันทึกแล้ว {receipt.orderCode} · {cash ? "เงินสด" : "โอน QR"} {baht(receipt.total)}
          </small>
          <b>{cash ? `ทอน ${baht(receipt.changeDue)}` : baht(receipt.total)}</b>
        </div>
        <button type="button" aria-label="ปิด" onClick={onReceiptClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="jg-pos-panel__after">
        <button type="button" id="pos-panel-slip" onClick={onReceiptSlip}>
          <JaguarIcon3D name="vip-crown" size={28} alt="" glow={false} className="jg-ui-icon-frameless" />
          การ์ดสลิป VIP
        </button>
        <button type="button" id="pos-panel-print" onClick={onReceiptPrint}>
          <Printer size={18} aria-hidden="true" />
          พิมพ์ใบเสร็จ
        </button>
      </div>
    </div>
  );
}
