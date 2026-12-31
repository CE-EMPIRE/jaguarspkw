import { useState, type CSSProperties } from "react";
import { AnimatedMoney } from "@/components/ui/animated-money";
import { formatOverviewBaht, salesSplit } from "@/lib/overview-summary";
import { bangkokHour, hourSpan, hourTotal, peakHour, type HourSales } from "@/lib/day-hours";
import type { OrderTotals } from "@/lib/sales-totals";

export type OverviewTarget = "orders" | "pos" | "ledger" | "shift" | "stock";

export interface StaffDayPulseProps {
  /** Every non-cancelled sale today; null until loaded. */
  sales: Pick<OrderTotals, "net" | "count" | "cash" | "transfer" | "other"> | null;
  /** The same sales by hour, from the same query; undefined until loaded. */
  hours?: readonly HourSales[];
  /** Today's shop expenses and staff withdrawals from every pocket; null until loaded. */
  expenses: number | null;
  withdrawals: number | null;
  lowStockCount: number;
  onOpen: (view: OverviewTarget) => void;
  /** The phone and the desktop overview are both in the page, so ids need a prefix. */
  idPrefix?: string;
}

const NO_HOURS: readonly HourSales[] = Array.from({ length: 24 }, () => ({ cash: 0, qr: 0, other: 0, orders: 0 }));
const CHANNELS = ["cash", "qr", "other"] as const;
const DONUT_R = 38;

/** Today at a glance: the total, the 24 hours it came from, and where the money sits. */
export function StaffDayPulse({
  sales,
  hours = NO_HOURS,
  expenses,
  withdrawals,
  lowStockCount,
  onOpen,
  idPrefix = "sob",
}: StaffDayPulseProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const now = bangkokHour(new Date());
  const peak = peakHour(hours);
  const top = peak < 0 ? 1 : hourTotal(hours[peak]);
  const split = salesSplit(sales ?? { cash: 0, transfer: 0, other: 0 });
  const hour = picked === null ? null : hours[picked];

  const parts = [
    { key: "cash", label: "เงินสด", value: sales?.cash, pct: split.cash, color: "#4ade80", view: "pos" },
    { key: "transfer", label: "โอน QR", value: sales?.transfer, pct: split.transfer, color: "#5fb0ff", view: "orders" },
    // Shown only when it has money, so the parts always add up to the total above.
    ...(sales && sales.other > 0
      ? [{ key: "other", label: "อื่นๆ", value: sales.other, pct: split.other, color: "#ffc400", view: "orders" } as const]
      : []),
  ] as const;
  const facts = [
    { key: "expense", label: "รายจ่ายวันนี้", value: formatOverviewBaht(expenses), view: "ledger", warn: false, img: "/brand/scene/obj-folder.webp" },
    { key: "withdraw", label: "เบิกเงินจากเก๊ะ", value: formatOverviewBaht(withdrawals), view: "shift", warn: false, img: "/brand/scene/obj-vault.webp" },
    { key: "stock", label: "สต็อกใกล้หมด", value: `${lowStockCount.toLocaleString("th-TH")} รายการ`, view: "stock", warn: lowStockCount > 0, img: "/brand/scene/obj-crate.webp" },
  ] as const;
  let at = 0;
  const donut = parts
    .filter((p) => p.pct > 0)
    .map((p) => {
      const d = { key: p.key, color: p.color, start: at, len: p.pct };
      at += p.pct;
      return d;
    });

  return (
    <section className="dp" aria-label="ยอดขายวันนี้">
      <div className="spk-scene" data-at="tower" aria-hidden="true">
        <img src="/brand/scene/jaguar-chill.webp" alt="" height={320} width={216} decoding="async" />
      </div>
      <div>
        <p className="dp-label">ยอดขายวันนี้</p>
        <p className="dp-total">
          <strong id={`${idPrefix}-total-value`}>{sales ? <AnimatedMoney value={sales.net} /> : "—"}</strong>
          <span>{sales ? `${sales.count.toLocaleString("th-TH")} บิล` : "กำลังโหลด"}</span>
        </p>
      </div>

      <div>
        <div className="dp-chart" data-picked={picked === null ? undefined : ""}>
          <div className="dp-bars" aria-hidden="true">
            {hours.map((h, i) => (
              <i
                key={i}
                data-now={i === now || undefined}
                data-later={i > now || undefined}
                data-on={i === picked || undefined}
              >
                {CHANNELS.map((ch) =>
                  h[ch] > 0 ? <b key={ch} data-ch={ch} style={{ height: `${(h[ch] / top) * 88}%` }} /> : null,
                )}
              </i>
            ))}
          </div>
          <input
            type="range"
            id={`${idPrefix}-hour`}
            min={0}
            max={23}
            step={1}
            value={picked ?? now}
            aria-label="เลือกชั่วโมงเพื่อดูยอดขาย"
            aria-valuetext={`${hourSpan(picked ?? now)} ${formatOverviewBaht(hourTotal(hours[picked ?? now]))}`}
            onChange={(e) => setPicked(Number(e.target.value))}
            // A tap on the hour the slider already stands on changes nothing, so it needs its own event
            onPointerUp={(e) => setPicked(Number(e.currentTarget.value))}
          />
        </div>
        <div className="dp-axis" aria-hidden="true">
          {["00", "06", "12", "18", "24"].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="dp-read" aria-live="polite">
          {picked !== null && hour ? (
            <>
              <p>
                <b>{hourSpan(picked)}</b> ขายได้ <b>{formatOverviewBaht(hourTotal(hour))}</b> จาก {hour.orders} บิล
              </p>
              <button type="button" onClick={() => setPicked(null)}>
                ทั้งวัน
              </button>
            </>
          ) : peak >= 0 ? (
            <p>
              ขายดีสุด <b>{hourSpan(peak)}</b> ได้ <b>{formatOverviewBaht(top)}</b>
            </p>
          ) : (
            <p>{sales ? "ยังไม่มียอดขายวันนี้ บิลแรกจะขึ้นเป็นแท่งตรงชั่วโมงที่ขาย" : "กำลังโหลด"}</p>
          )}
        </div>
      </div>

      <div className="dp-mix">
        <svg className="dp-donut" viewBox="0 0 100 100" role="img" aria-label="สัดส่วนรายรับวันนี้">
          <circle cx="50" cy="50" r={DONUT_R} className="dp-donut-track" />
          {donut.map((d) => (
            <circle
              key={d.key}
              cx="50"
              cy="50"
              r={DONUT_R}
              pathLength={100}
              className="dp-donut-arc"
              stroke={d.color}
              strokeDasharray={`${d.len} ${100 - d.len}`}
              strokeDashoffset={-d.start}
            />
          ))}
        </svg>
        <p className="dp-donut-mid">
          <small>รายรับ</small>
          <b>{sales ? formatOverviewBaht(sales.net) : "—"}</b>
        </p>
        <div className="dp-split" role="group" aria-label="แยกตามวิธีจ่ายเงิน">
          {parts.map((p) => (
            <button
              key={p.key}
              type="button"
              id={`${idPrefix}-${p.key}`}
              style={{ "--dp-c": p.color } as CSSProperties}
              onClick={() => onOpen(p.view)}
            >
              <i aria-hidden="true" />
              <span>{p.label}</span>
              <b>{formatOverviewBaht(p.value)}</b>
              <small>{p.pct}%</small>
            </button>
          ))}
        </div>
      </div>
      <p className="dp-avg">
        บิลทั้งหมด <b>{sales ? sales.count.toLocaleString("th-TH") : "—"}</b> · เฉลี่ย/บิล{" "}
        <b>{formatOverviewBaht(sales && sales.count > 0 ? sales.net / sales.count : sales ? 0 : null)}</b>
      </p>

      <div className="dp-kpis">
        {facts.map((f) => (
          <button key={f.key} type="button" id={`${idPrefix}-${f.key}`} data-k={f.key} onClick={() => onOpen(f.view)}>
            <span>
              <small>{f.label}</small>
              <b data-warn={f.warn || undefined}>{f.value}</b>
            </span>
            <img src={f.img} alt="" width={64} height={64} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
    </section>
  );
}
