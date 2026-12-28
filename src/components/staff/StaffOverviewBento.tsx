import type { CSSProperties } from "react";
import type { OrderTotals } from "@/lib/sales-totals";
import { formatOverviewBaht, salesSplit } from "@/lib/overview-summary";
import "@/styles/staff-overview-bento.css";

export type OverviewTarget = "orders" | "pos" | "ledger" | "shift" | "stock";

export interface StaffOverviewBentoProps {
  /** Every non-cancelled sale today; null until loaded. */
  sales: Pick<OrderTotals, "net" | "count" | "cash" | "transfer" | "other"> | null;
  /** Today's shop expenses and staff withdrawals from every pocket; null until loaded. */
  expenses: number | null;
  withdrawals: number | null;
  lowStockCount: number;
  onOpen: (view: OverviewTarget) => void;
}

const COLORS = { cash: "#A6FF00", transfer: "#00D4FF", other: "#FFC400" } as const;

/** Mobile overview: total sales with its channel split, then the day's money out and low stock. */
export function StaffOverviewBento({
  sales,
  expenses,
  withdrawals,
  lowStockCount,
  onOpen,
}: StaffOverviewBentoProps) {
  const split = salesSplit(sales ?? { cash: 0, transfer: 0, other: 0 });
  const channels = [
    { key: "transfer", label: "ยอดขายโอนวันนี้", icon: "/icons/3d/ui-qr-scan.webp", view: "orders" },
    { key: "cash", label: "ยอดขายหน้าร้านวันนี้", icon: "/icons/3d/ui-cash.webp", view: "pos" },
    // Shown only when it has money, so the rows always add up to the total above.
    ...(sales && sales.other > 0
      ? [{ key: "other", label: "ช่องทางอื่นวันนี้", icon: "/icons/3d/ui-ledger.webp", view: "orders" } as const]
      : []),
  ] as const;
  const tiles = [
    {
      id: "expense",
      label: "ค่าใช้จ่ายวันนี้",
      value: formatOverviewBaht(expenses),
      icon: "/icons/3d/ui-trash-red.webp",
      color: "#FF6B6B",
      view: "ledger",
    },
    {
      id: "withdraw",
      label: "เบิกเงินวันนี้",
      value: formatOverviewBaht(withdrawals),
      icon: "/icons/3d/fin-safe-out.webp",
      color: "#FFC400",
      view: "shift",
    },
    {
      id: "stock",
      label: "สต๊อกใกล้หมด",
      value: `${lowStockCount.toLocaleString("th-TH")} รายการ`,
      icon: "/icons/3d/ui-box-in.webp",
      color: "#34D399",
      view: "stock",
    },
  ] as const;

  let offset = 0;
  const arcs = (["cash", "transfer", "other"] as const).map((key) => {
    const arc = { key, pct: split[key], offset };
    offset += split[key];
    return arc;
  });

  return (
    <section id="staff-overview-bento" className="sob" aria-label="สรุปยอดวันนี้">
      <div className="sob-hero">
        <div className="sob-total">
          <div className="min-w-0">
            <p className="sob-label">ยอดขายรวมวันนี้</p>
            <p id="sob-total-value" className="sob-total-value">{formatOverviewBaht(sales?.net)}</p>
            <p className="sob-label">{sales ? `${sales.count.toLocaleString("th-TH")} บิล` : "กำลังโหลด"}</p>
          </div>
          <svg viewBox="0 0 42 42" className="sob-donut" aria-hidden="true">
            <circle cx="21" cy="21" r="15.9155" className="sob-donut-track" />
            {arcs.map((a) =>
              a.pct > 0 ? (
                <circle
                  key={a.key}
                  cx="21"
                  cy="21"
                  r="15.9155"
                  stroke={COLORS[a.key]}
                  strokeDasharray={`${a.pct} ${100 - a.pct}`}
                  strokeDashoffset={-a.offset}
                />
              ) : null,
            )}
          </svg>
        </div>
        <div className="sob-channels">
          {channels.map((c) => (
            <button
              key={c.key}
              type="button"
              id={`sob-${c.key}`}
              className="sob-channel"
              style={{ "--sob-c": COLORS[c.key] } as CSSProperties}
              onClick={() => onOpen(c.view)}
            >
              <img src={c.icon} alt="" width={28} height={28} decoding="async" />
              <span className="sob-channel-label">{c.label}</span>
              <span className="sob-pct">{split[c.key]}%</span>
              <span className="sob-channel-value">{formatOverviewBaht(sales?.[c.key])}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="sob-tiles">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            id={`sob-${t.id}`}
            className="sob-tile"
            style={{ "--sob-c": t.color } as CSSProperties}
            onClick={() => onOpen(t.view)}
          >
            <img src={t.icon} alt="" width={32} height={32} decoding="async" />
            <span className="sob-label">{t.label}</span>
            <span className="sob-tile-value">{t.value}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
