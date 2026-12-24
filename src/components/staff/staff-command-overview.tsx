import type { LegacyOwnerView } from "../../lib/staff-views";
import { STAFF_REFERENCE_ICONS as ICON } from "../../lib/staff-reference-icons";
import { ArrowRight } from "../ui/staff-svg-controls";

type Props = {
  todayRevenue?: number;
  todayStamps?: number;
  activeOrders: number;
  lowStockCount: number;
  counterCashBalance?: number;
  loading?: boolean;
  onSelect: (view: LegacyOwnerView) => void;
};
const number = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 2 });
const money = (value: number | undefined) => value === undefined ? "—" : `฿${number.format(value)}`;

/** First-screen operational overview. Values come from existing queries, never demo data. */
export function StaffCommandOverview({ todayRevenue, todayStamps, activeOrders, lowStockCount, counterCashBalance, loading = false, onSelect }: Props) {
  const cards = [
    { view: "orders" as const, label: "ยอดขายวันนี้", value: money(todayRevenue), note: "ยอดวันนี้จากระบบร้าน", icon: ICON.chart, tone: "mint" },
    { view: "orders" as const, label: "ออเดอร์ที่ต้องดูแล", value: number.format(activeOrders), note: "เปิดดูและอัปเดตสถานะ", icon: ICON.delivery, tone: "sky" },
    { view: "ledger" as const, label: "เงินสดในเก๊ะ", value: money(counterCashBalance), note: "ยอดคงเหลือ ไม่ใช่กำไร", icon: ICON.cash, tone: "gold" },
    { view: "stock" as const, label: "สินค้าใกล้หมด", value: number.format(lowStockCount), note: "ตรวจรายการก่อนรับออเดอร์", icon: ICON.stock, tone: "neutral" },
  ];
  const actions = [
    { view: "pos" as const, label: "เปิดบิลขาย", detail: "เลือกสินค้าและรับชำระ", icon: ICON.pos },
    { view: "orders" as const, label: "รายการบิล", detail: "ดูตามสถานะและช่องทางเงิน", icon: ICON.history },
    { view: "ledger" as const, label: "บันทึกรายจ่าย", detail: "เปิดบัญชีและเลือกหมวด", icon: ICON.expense },
    { view: "shift" as const, label: "ตรวจยอดปิดกะ", detail: "นับเงินและเทียบยอดระบบ", icon: ICON.safe },
  ];
  return (
    <section className="sc-overview" aria-label="ศูนย์ควบคุมร้าน" aria-busy={loading}>
      <div className="sc-section-heading"><div><p>YOUR STORE, AT A GLANCE</p><h2>วันนี้ ร้านเป็นอย่างไร</h2></div><span className="sc-period">ข้อมูลจากระบบจริง · ไม่ใช่ยอดตัวอย่าง</span></div>
      <div className="sc-metrics">
        {cards.map((card) => <button key={card.label} type="button" className="sc-metric" data-tone={card.tone} onClick={() => onSelect(card.view)}>
          <span className="sc-metric-top"><span>{card.label}</span><img src={card.icon} alt="" width={40} height={40} decoding="async" /></span>
          <strong className="sc-metric-value">{card.value}</strong>
          <span className="sc-metric-note">{card.note}<ArrowRight size={16} /></span>
        </button>)}
      </div>
      <div className="sc-workbench">
        <div className="sc-workbench-intro"><p>START HERE</p><h2>เริ่มงานได้ทันที</h2><span>เลือกงานหลักโดยไม่ต้องเลื่อนหาเมนู</span><div className="sc-stamp-note">แต้มที่บันทึกวันนี้ <strong>{todayStamps === undefined ? "—" : number.format(todayStamps)}</strong></div></div>
        <nav className="sc-actions" aria-label="เริ่มงานหลัก">
          {actions.map((action) => <button key={action.view} type="button" onClick={() => onSelect(action.view)} className="sc-action"><img src={action.icon} alt="" width={36} height={36} decoding="async" /><span><strong>{action.label}</strong><small>{action.detail}</small></span><ArrowRight size={17} /></button>)}
        </nav>
      </div>
      <div className="sc-details-heading"><span>รายละเอียดและการวิเคราะห์</span><span aria-hidden="true">↓</span></div>
    </section>
  );
}
