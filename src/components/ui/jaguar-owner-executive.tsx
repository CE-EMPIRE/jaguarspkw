import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  Stamp,
  Users,
} from "lucide-react";
import { useShop } from "@/lib/loyalty";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { FeedItem } from "@/lib/ledger-api";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { playSfx } from "@/lib/sfx";
import { readStaffSession, STAFF_EVENT } from "@/components/staff-gate";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { JaguarVipRetentionRadar } from "@/components/ui/jaguar-vip-retention-radar";
import { JaguarPeakHeatmap } from "@/components/ui/jaguar-peak-heatmap";
import {
  CorbelSalesDashboard,
  type CorbelLiveOrder,
  type CorbelLiveProduct,
  type CorbelTheme,
} from "@/components/ui/corbel-sales-dashboard";
import { BrandPngButton } from "@/components/ui/brand-locked-assets";
import { BadgeIcon, badgeIconSrc, productBadgeIconName } from "@/components/ui/badge-icon";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { DOMAIN_STYLES, getViewDomainStyle } from "@/lib/domain-colors";
import { staffStockOverview, type StockRow } from "@/lib/stock-api";
import { advancePayerStyle, type PocketBalances } from "@/lib/batch-constants";

export type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  theme?: CorbelTheme;
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  pockets?: PocketBalances | null;
  onOpenQuickWorkingCapital?: () => void;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onRequestOwnerUnlock?: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  setToast?: (t: StaffToast) => void;
  onError?: (e: unknown) => void;
}

const CAT_LABEL: Record<string, string> = {
  bottle: "น้ำสมุนไพร 1L",
  flower: "ดอกคัดเกรด",
  smoke: "บุหรี่",
  addon: "มิกเซอร์ & เสริม",
};

export function JaguarOwnerExecutive({
  isOwner = true,
  theme = "dark",
  dash,
  orders,
  completionPct,
  pockets,
  onOpenQuickWorkingCapital,
  onViewChange,
  onPickMember,
  onExportCsv,
  onRequestOwnerUnlock,
  onEditOrder,
  token,
  setToast,
}: JaguarOwnerExecutiveProps) {
  const shop = useShop();
  const [fallbackToken, setFallbackToken] = useState<string>("");
  const [detailTab, setDetailTab] = useState<"tx" | "vip" | "members" | "heatmap">("tx");
  const [stockRows, setStockRows] = useState<StockRow[]>([]);

  useEffect(() => {
    if (token !== undefined) return;
    const sync = () => setFallbackToken(readStaffSession()?.token ?? "");
    sync();
    window.addEventListener(STAFF_EVENT, sync);
    return () => window.removeEventListener(STAFF_EVENT, sync);
  }, [token]);

  const effectiveToken = token !== undefined ? token : fallbackToken;

  useEffect(() => {
    if (!effectiveToken) return;
    let cancelled = false;
    void staffStockOverview({ data: { token: effectiveToken } })
      .then((ov) => {
        if (!cancelled) setStockRows(ov.items);
      })
      .catch(() => {
        /* non-fatal */
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveToken]);

  const todayRev = dash?.todayRevenue ?? 0;
  const weekRev = useMemo(
    () => (dash?.weeklyBars ?? []).reduce((s, b) => s + b.revenue, 0),
    [dash?.weeklyBars],
  );
  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders],
  );
  const avgBill = useMemo(
    () =>
      validOrders.length > 0
        ? Math.round(validOrders.reduce((s, o) => s + o.total, 0) / validOrders.length)
        : 0,
    [validOrders],
  );

  // Symmetric 2-column KPI reconciliation (เงินสด=#00A651, โอน/QR=#38BDF8, ยอดรวม/กำไร=#FFC400)
  const kpiSummary = useMemo(() => {
    const bkkFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" });
    const bkkToday = bkkFmt.format(new Date());
    let cashToday = 0;
    let qrToday = 0;
    let otherToday = 0;
    const costById = new Map(stockRows.map((r) => [r.id, r.packCost ?? r.cost ?? 0]));
    let estimatedCogsToday = 0;

    for (const o of validOrders) {
      let oDay = "";
      try {
        oDay = bkkFmt.format(new Date(o.createdAt));
      } catch {
        oDay = o.createdAt.slice(0, 10);
      }
      if (oDay !== bkkToday) continue;
      const a = o.area || "";
      if (/qr|โอน/i.test(a)) qrToday += o.total;
      else if (/เงินสด|cash/i.test(a)) cashToday += o.total;
      else otherToday += o.total;

      for (const line of o.items) {
        const unitCost = costById.get(line.id) ?? 0;
        estimatedCogsToday += unitCost * line.qty;
      }
    }

    const totalToday = Math.max(todayRev, cashToday + qrToday + otherToday);
    const seenPool = new Set<string>();
    let totalStockCost = 0;
    let totalRetailValue = 0;
    for (const r of stockRows) {
      if (!r.tracked) continue;
      const poolKey = r.sharedPoolId ?? r.id;
      if (seenPool.has(poolKey)) continue;
      seenPool.add(poolKey);
      totalStockCost += Math.max(0, r.qty) * Math.max(0, r.cost);
      const packPrice = r.packGrams > 1 ? r.price / r.packGrams : r.price;
      totalRetailValue += Math.max(0, r.qty) * Math.max(0, packPrice);
    }

    const projectedProfitToday = Math.max(0, totalToday - estimatedCogsToday);
    const projectedInventoryProfit = Math.max(0, totalRetailValue - totalStockCost);
    return {
      cashToday,
      qrToday,
      totalToday,
      totalStockCost: Math.round(totalStockCost),
      projectedProfit: Math.round(totalToday > 0 ? projectedProfitToday : projectedInventoryProfit),
      profitMode: totalToday > 0 ? "กำไรคาดการณ์วันนี้" : "กำไรคาดการณ์จากสต็อก",
    };
  }, [validOrders, stockRows, todayRev]);

  // Build real 4x7 daypart heatmap from real order timestamps (Bangkok timezone)
  const liveHeatGrid = useMemo(() => {
    const grid = [
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ];
    if (validOrders.length === 0) return undefined;
    for (const o of validOrders) {
      const dt = new Date(o.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const bkk = new Date(dt.getTime() + 7 * 3600_000);
      const dayIdx = (bkk.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
      const hr = bkk.getUTCHours();
      const partIdx = hr < 6 ? 0 : hr < 12 ? 1 : hr < 18 ? 2 : 3;
      grid[partIdx]![dayIdx]! += 1;
    }
    return grid;
  }, [validOrders]);

  // Build real category revenue split from orders & menu catalog
  const categorySplit = useMemo(() => {
    const sums: Record<string, number> = {
      "น้ำสมุนไพร 1L": 0,
      "ดอกคัดเกรด": 0,
      "มิกเซอร์ & เสริม": 0,
    };
    const catById = new Map(shop.menu.map((m) => [m.id, m.cat]));
    for (const o of validOrders) {
      for (const line of o.items) {
        const cat = catById.get(line.id);
        const amt = line.price * line.qty;
        if (cat === "flower") sums["ดอกคัดเกรด"]! += amt;
        else if (cat === "smoke" || cat === "addon") sums["มิกเซอร์ & เสริม"]! += amt;
        else sums["น้ำสมุนไพร 1L"]! += amt;
      }
    }
    const entries = Object.entries(sums)
      .map(([label, value]) => ({ label, value }))
      .filter((x) => x.value > 0);
    return entries.length > 0 ? entries : undefined;
  }, [shop.menu, validOrders]);

  const topProducts = useMemo<CorbelLiveProduct[]>(() => {
    const withSold = shop.menu.filter((m) => (m.soldCount ?? 0) > 0);
    const list =
      withSold.length > 0
        ? [...withSold].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0)).slice(0, 5)
        : shop.menu.slice(0, 5);
    return list.map((m) => {
      const iconName = productBadgeIconName(m.id, m.cat);
      return {
        id: m.id,
        name: m.name,
        price: m.price,
        soldCount: m.soldCount ?? 0,
        catLabel: CAT_LABEL[m.cat] ?? "สินค้า",
        image: iconName ? badgeIconSrc(iconName) : m.image,
      };
    });
  }, [shop.menu]);

  const recentLiveOrders = useMemo<CorbelLiveOrder[]>(
    () =>
      validOrders.slice(0, 25).map((o) => {
        const isPos =
          (o.area ?? "").includes("หน้าร้าน") ||
          (o.area ?? "").toUpperCase().includes("POS");
        return {
          orderCode: o.orderCode,
          area: o.area ?? "เดลิเวอรี่",
          total: o.total,
          status: o.status,
          itemsSummary: o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", "),
          createdAt: o.createdAt,
          channel: isPos ? "store" : "online",
        };
      }),
    [validOrders],
  );

  const navigate = (view: LegacyOwnerView) => {
    playSfx("tap");
    onViewChange(view);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5" id="staff-dash-panel">
      {!isOwner && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFC400]/30 bg-[#0C1510] px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFC400]">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูสถิติยอดขายสดได้ครบทุกหมวด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#94A3B8]">
              <Lock size={11} /> แก้ไขยอดบิลเฉพาะเจ้าของร้าน
            </span>
            {onRequestOwnerUnlock && (
              <BrandPngButton
                id="dash-enable-write-btn"
                asset="enable-write"
                size="xs"
                ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                onClick={onRequestOwnerUnlock}
              />
            )}
          </div>
        </div>
      )}

      <MedallionSectionHeader
        domain="sales"
        icon="/icons/3d/staff-chart.webp"
        title="ศูนย์บัญชาการภาพรวม JAGUAR SPK"
        subtitle="แยกสีตามหมวดงานหลัก: ขายสด (เขียว) · คลัง/โอน (ฟ้า) · การเงิน/ปิดกะ (ทอง) · หม้อต้ม (ส้ม) · สมาชิก/พนง (ม่วง)"
        badge={isOwner ? "สิทธิ์เจ้าของ" : "โหมดพนักงาน"}
      />

      {/* Compact 6-Domain Color Legend Bar */}
      <div
        id="dash-domain-legend"
        aria-label="คำอธิบายสีตามหมวดเมนู"
        className="flex flex-wrap items-center gap-1.5"
      >
        {(
          [
            { id: "sales", target: "pos", text: "ขาย & สด" },
            { id: "ops", target: "orders", text: "คลัง · ออเดอร์ · โอน" },
            { id: "finance", target: "ledger", text: "การเงิน · ปิดกะ · เซฟ" },
            { id: "production", target: "boil", text: "หม้อต้ม & ต้นทุน" },
            { id: "people", target: "perks", text: "สมาชิก · แจก/แถม · พนง" },
            { id: "system", target: "settings", text: "บอท & ตั้งค่า" },
          ] as const
        ).map((item) => {
          const dom = DOMAIN_STYLES[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.target)}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition active:scale-95 ${dom.idleChipCls}`}
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${dom.dotCls}`} />
              <span>{item.text}</span>
            </button>
          );
        })}
      </div>

      {/* Readable Daily Pulse Summary Strip (3 Live Pockets: Counter Cash, Working Capital, Advance นอต/หนอน) */}
      {pockets && (
        <section
          id="dash-daily-pulse"
          aria-label="สรุปกระเป๋าเงินประจำวันแบบด่วน"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
        >
          <button
            type="button"
            id="dash-pulse-cash"
            onClick={() => navigate("shift")}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-emerald-500/38 bg-[#0A1710] p-3.5 pl-4 text-left transition hover:border-emerald-400/75 hover:bg-emerald-500/12 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-emerald-400" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <BadgeIcon name="ui-cash" size="2xs" />
                เงินสดในเก๊ะกะนี้
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-emerald-400">
                ฿{Math.round(pockets.counterCash.available).toLocaleString("th-TH")}
              </p>
              <span className="text-[10px] text-[#94A3B8]">
                เปิดเก๊ะ ฿{Math.round(pockets.counterCash.openingFloat).toLocaleString("th-TH")} · แตะเพื่อปิดกะ
              </span>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-emerald-400/35 bg-emerald-500/12">
              <BadgeIcon name="staff-cashbox" size="md" />
            </div>
          </button>

          <button
            type="button"
            id="dash-pulse-wc"
            onClick={() => {
              playSfx("drawerOpen");
              if (onOpenQuickWorkingCapital) onOpenQuickWorkingCapital();
              else navigate("ledger");
            }}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#FFC400]/45 bg-[#161409] p-3.5 pl-4 text-left transition hover:border-[#FFC400]/80 hover:bg-[#FFC400]/12 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-[#FFC400]" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFC400]">
                <BadgeIcon name="ui-qr-scan" size="2xs" />
                เงินพักทุน (โอนเข้าอัตโนมัติ)
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-[#FFC400]">
                ฿{Math.round(pockets.workingCapital.available).toLocaleString("th-TH")}
              </p>
              <span className="text-[10px] text-[#94A3B8]">
                โอนวันนี้ <b className="text-sky-300">+฿{Math.round(pockets.workingCapital.transferInToday).toLocaleString("th-TH")}</b> · แตะดูรายการ
              </span>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#FFC400]/40 bg-[#FFC400]/12">
              <BadgeIcon name="ui-qr-scan" size="md" />
            </div>
          </button>

          <button
            type="button"
            id="dash-pulse-advance"
            onClick={() => navigate("ledger")}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-violet-400/38 bg-[#130D1B] p-3.5 pl-4 text-left transition hover:border-violet-400/75 hover:bg-violet-500/12 active:scale-[0.99]"
          >
            <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-violet-400" />
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-violet-300">
                <BadgeIcon name="ui-ledger" size="2xs" />
                สำรองจ่ายค้างคืน (นอต / หนอน)
              </span>
              <p className="mt-1 font-mono text-2xl font-black tabular-nums text-violet-300">
                ฿{Math.round(pockets.advance.pendingReimburse).toLocaleString("th-TH")}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                {pockets.advance.byPayer.slice(0, 2).map((bp) => {
                  const st = advancePayerStyle(bp.payer);
                  return (
                    <span
                      key={bp.payer}
                      className={`rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.badgeCls}`}
                    >
                      {bp.payer}: ฿{Math.round(bp.pending).toLocaleString("th-TH")}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-violet-400/35 bg-violet-500/12">
              <BadgeIcon name="ui-shift" size="md" />
            </div>
          </button>
        </section>
      )}

      {/* One KPI row = one source of truth for today's numbers, color-coded by domain */}
      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-3"
        id="dash-kpi-grid"
        aria-label="สรุปตัวชี้วัดหลักประจำวัน"
      >
        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-[#0A1710] p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-emerald-400 to-[#A6FF00]" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-300">รับเงินสดวันนี้</span>
            <span className="grid size-8 place-items-center rounded-lg border border-emerald-400/30 bg-emerald-500/12">
              <BadgeIcon name="ui-cash" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-emerald-400">
            ฿{kpiSummary.cashToday.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-sky-400/30 bg-[#09151C] p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-sky-400 to-cyan-300" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-sky-300">โอน / QR วันนี้</span>
            <span className="grid size-8 place-items-center rounded-lg border border-sky-400/30 bg-sky-500/12">
              <BadgeIcon name="ui-qr-scan" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-sky-400">
            ฿{kpiSummary.qrToday.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#FFC400]/38 bg-[#161409] p-4" id="dash-kpi-total">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#FFC400] to-amber-300" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#FFC400]">ยอดรวมสุทธิวันนี้</span>
            <span className="grid size-8 place-items-center rounded-lg border border-[#FFC400]/35 bg-[#FFC400]/12">
              <BadgeIcon name="ui-crown" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#FFC400]">
            ฿{kpiSummary.totalToday.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            7 วัน ฿{Math.round(weekRev).toLocaleString("th-TH")} · เฉลี่ย/บิล ฿
            {avgBill.toLocaleString("th-TH")}
          </p>
        </div>

        <button
          type="button"
          id="dash-kpi-orders"
          onClick={() => navigate("orders")}
          className="relative overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#09151C] p-4 text-left transition hover:border-cyan-300/70 active:scale-[0.99]"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-cyan-400 to-sky-400" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-cyan-300">บิลส่งสำเร็จวันนี้</span>
            <span className="grid size-8 place-items-center rounded-lg border border-cyan-400/30 bg-cyan-500/12">
              <BadgeIcon name="staff-delivery" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-white">
            {dash?.todayDelivered ?? 0}
            <span className="ml-1 font-sans text-xs font-semibold text-[#94A3B8]">บิล</span>
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            {(dash?.activeOrders ?? 0) > 0 ? (
              <span className="font-bold text-[#FFC400]">ค้าง {dash?.activeOrders} บิล · แตะเพื่อจัดการ</span>
            ) : (
              <>สำเร็จ {completionPct}% · ไม่มีบิลค้าง</>
            )}
          </p>
        </button>

        <button
          type="button"
          id="dash-kpi-stock"
          onClick={() => navigate("stock")}
          className="relative overflow-hidden rounded-2xl border border-orange-400/30 bg-[#17110A] p-4 text-left transition hover:border-orange-300/70 active:scale-[0.99]"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-orange-400 to-amber-400" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-orange-300">มูลค่าต้นทุนในร้าน</span>
            <span className="grid size-8 place-items-center rounded-lg border border-orange-400/30 bg-orange-500/12">
              <BadgeIcon name="ui-box-in" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-white">
            ฿{kpiSummary.totalStockCost.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">แตะเพื่อเปิดคลังสต็อก</p>
        </button>

        <div className="relative overflow-hidden rounded-2xl border border-violet-400/32 bg-[#130D1B] p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-violet-400 to-[#FFC400]" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-violet-300">{kpiSummary.profitMode}</span>
            <span className="grid size-8 place-items-center rounded-lg border border-violet-400/30 bg-violet-500/12">
              <BadgeIcon name="staff-chart" size="sm" />
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#FFC400]">
            ฿{kpiSummary.projectedProfit.toLocaleString("th-TH")}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">
            สมาชิก {(dash?.totalMembers ?? 0).toLocaleString("th-TH")} คน · ปั๊มวันนี้ <b className="text-violet-300">+{dash?.todayStamps ?? 0}</b>
          </p>
        </div>
      </section>

      {/* Domain Color-Coded Workflow Shortcut Bar */}
      <section
        id="dash-action-bar"
        aria-label="งานหลังบ้านด่วน"
        className="fy-card flex flex-wrap items-center gap-2 p-3"
      >
        <button
          type="button"
          id="dash-quick-close-shift"
          onClick={() => navigate("shift")}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#FFC400] bg-[#FFC400] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
        >
          <BadgeIcon name="staff-cashbox" size="xs" />
          <span>สรุปปิดกะ &amp; ส่งเซฟ</span>
        </button>
        {onOpenQuickWorkingCapital && (
          <button
            type="button"
            id="dash-quick-wc"
            onClick={() => {
              playSfx("drawerOpen");
              onOpenQuickWorkingCapital();
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition active:scale-95 ${DOMAIN_STYLES.finance.idleChipCls}`}
          >
            <BadgeIcon name="ui-qr-scan" size="xs" />
            <span>ดูเงินพักทุนด่วน</span>
          </button>
        )}
        <button
          type="button"
          id="dash-goto-ledger"
          onClick={() => navigate("ledger")}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${getViewDomainStyle("ledger").idleChipCls}`}
        >
          <BadgeIcon name="ui-ledger" size="xs" />
          <span>บัญชี &amp; รายจ่าย</span>
        </button>
        <button
          type="button"
          id="dash-goto-boil"
          onClick={() => navigate("boil")}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${getViewDomainStyle("boil").idleChipCls}`}
        >
          <BadgeIcon name="pot-boil" size="xs" />
          <span>คำนวณหม้อต้ม</span>
        </button>
        <button
          type="button"
          id="dash-goto-perks"
          onClick={() => navigate("perks")}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${getViewDomainStyle("perks").idleChipCls}`}
        >
          <BadgeIcon name="pt-plus-gold" size="xs" />
          <span>แจก/แถม/โควต้า</span>
        </button>
        <button
          type="button"
          id="dash-goto-staffbuy"
          onClick={() => navigate("staffbuy")}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${getViewDomainStyle("staffbuy").idleChipCls}`}
        >
          <BadgeIcon name="ui-store" size="xs" />
          <span>พนงซื้อราคาทุน</span>
        </button>
        {isOwner && (
          <button
            type="button"
            id="dash-goto-vault"
            onClick={() => navigate("vault")}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${getViewDomainStyle("vault").idleChipCls}`}
          >
            <BadgeIcon name="exp-safe" size="xs" />
            <span>ตู้เซฟ</span>
          </button>
        )}
        <button
          type="button"
          id="dash-export-csv"
          onClick={() => {
            playSfx("save");
            onExportCsv();
          }}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition active:scale-95 sm:ml-auto ${DOMAIN_STYLES.system.idleChipCls}`}
        >
          <BadgeIcon name="ui-export" size="xs" />
          <span>ส่งออก CSV</span>
        </button>
      </section>

      {/* Analytics Charts & Breakdown */}
      <CorbelSalesDashboard
        embedded
        theme={theme}
        palette="fintech"
        storeName="JAGUAR SPK"
        liveShop={{
          currencySymbol: "฿",
          todayRevenue: todayRev,
          weekRevenue: weekRev,
          todayDelivered: dash?.todayDelivered ?? 0,
          activeOrders: dash?.activeOrders ?? 0,
          completionPct,
          totalMembers: dash?.totalMembers ?? 0,
          todayStamps: dash?.todayStamps ?? 0,
          todayRedeems: dash?.todayRedeems ?? 0,
          avgBill,
          bars: (dash?.weeklyBars ?? []).map((b) => ({
            label: b.day,
            fullLabel: b.full,
            revenue: b.revenue,
            orders: b.orders,
          })),
          heatGrid: liveHeatGrid,
          categorySplit,
          topProducts,
          recentOrders: recentLiveOrders,
          // CSV + KPI strip live in the executive action bar / KPI row above (no duplicates)
          onQuickAction: (target) => navigate(target),
        }}
      />

      {/* Clean Segmented Detail Switcher */}
      <div className="grid min-w-0 gap-3.5">
        <div
          role="tablist"
          aria-label="ข้อมูลเชิงลึกเพิ่มเติม"
          className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[#0C1510] p-1"
        >
          {(
            [
              { id: "tx", label: "ประวัติบิลล่าสุด", icon: "ui-slip" },
              { id: "vip", label: "เรดาร์ลูกค้า VIP", icon: "ui-radar" },
              { id: "members", label: "อันดับสมาชิก & แต้ม", icon: "ui-crown" },
              { id: "heatmap", label: "ตารางเวลา 24 ชม.", icon: "ui-clock" },
            ] as const
          ).map((t) => {
            const on = detailTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  playSfx("filter");
                  setDetailTab(t.id);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                  on
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                <BadgeIcon name={t.icon} size="xs" />
                {t.label}
              </button>
            );
          })}
        </div>

        {detailTab === "tx" && (
          <TransactionHistoryList
            title="ประวัติบิลขาย & ธุรกรรมล่าสุด"
            emptyText="ยังไม่มีรายการบิลขายในระบบ"
            canEdit={isOwner}
            onEdit={isOwner ? onEditOrder : undefined}
            items={validOrders.slice(0, 30).map<FeedItem>((o) => ({
              key: `exec-o-${o.id}`,
              id: null,
              orderCode: o.orderCode,
              kind: "income",
              src: "order",
              amount: o.total,
              area: o.area,
              note: o.note,
              label: `บิล ${o.orderCode}`,
              sub: [
                o.area ?? "เดลิเวอรี่",
                o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", "),
                o.note ?? null,
                o.staffLabel ? `โดย ${o.staffLabel}` : null,
              ]
                .filter(Boolean)
                .join(" · "),
              at: o.createdAt,
              counted: true,
            }))}
          />
        )}

        {detailTab === "vip" && effectiveToken && (
          <JaguarVipRetentionRadar
            token={effectiveToken}
            onPickMember={onPickMember}
            setToast={setToast}
          />
        )}

        {detailTab === "heatmap" && effectiveToken && (
          <JaguarPeakHeatmap token={effectiveToken} />
        )}

        {detailTab === "members" && (
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="fy-card min-w-0 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                  <Users size={15} className="text-emerald-500" /> สมาชิกสะสมแต้มสูงสุด 10 อันดับ
                </h3>
                <span className="text-xs text-[var(--fy-fg-m)]">แตะชื่อเพื่อปั๊มแต้ม</span>
              </div>
              {!dash?.topMembers.length ? (
                <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
              ) : (
                <ul
                  className="mt-3 divide-y divide-[var(--fy-border)] overflow-hidden rounded-xl border border-[var(--fy-border)]"
                  id="dash-top-members"
                >
                  {dash.topMembers.slice(0, 10).map((m, i) => (
                    <li key={`${m.memberCode}-${i}`}>
                      <button
                        type="button"
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-[var(--fy-muted)]"
                        onClick={() => {
                          playSfx("tap");
                          onPickMember(m.memberCode);
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">
                            #{i + 1} {m.memberCode}
                          </p>
                          <p className="text-[11px] text-[var(--fy-fg-m)]">
                            กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                          {m.totalStamps} แต้ม
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="fy-card min-w-0 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <ClipboardList size={15} className="text-amber-500" /> ประวัติปั๊มแต้ม &amp; แลกฟรีล่าสุด
              </h3>
              {!dash?.recentEvents.length ? (
                <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีรายการปั๊มแต้ม</p>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--fy-border)] rounded-xl border border-[var(--fy-border)] text-xs">
                  {dash.recentEvents.slice(0, 10).map((ev) => {
                    const isRedeem = ev.action === "redeem" || ev.delta <= -10;
                    return (
                      <li
                        key={ev.id}
                        className="flex min-h-[44px] items-center justify-between gap-2 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {ev.memberCode} ·{" "}
                            <span
                              className={
                                isRedeem
                                  ? "text-amber-500"
                                  : "text-emerald-600 dark:text-emerald-300"
                              }
                            >
                              {isRedeem
                                ? "แลกฟรี"
                                : ev.delta > 0
                                  ? `+${ev.delta} แต้ม`
                                  : `${ev.delta} แต้ม`}
                            </span>
                          </p>
                          <p className="text-[11px] text-[var(--fy-fg-m)]">
                            {ev.kind === "kratom" ? "บัตรน้ำกระท่อม" : "บัตรดอกกัญชา"} · คงเหลือ{" "}
                            {ev.pointsAfter}/10
                          </p>
                        </div>
                        <Stamp size={14} className="shrink-0 text-[var(--fy-fg-m)]" />
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
