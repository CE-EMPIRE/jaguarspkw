import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Lock } from "lucide-react";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { FeedItem } from "@/lib/ledger-api";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { playSfx } from "@/lib/sfx";
import { readStaffSession, STAFF_EVENT } from "@/components/staff-gate";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { BrandPngButton } from "@/components/ui/brand-locked-assets";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { SalesAnalysisPanel } from "@/components/ui/sales-analysis-panel";
import { advancePayerStyle, type PocketBalances } from "@/lib/batch-constants";

export type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  theme?: "dark" | "light";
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

export function JaguarOwnerExecutive({
  isOwner = true,
  dash,
  orders,
  pockets,
  onOpenQuickWorkingCapital,
  onViewChange,
  onExportCsv,
  onRequestOwnerUnlock,
  onEditOrder,
  token,
  setToast,
  onError,
}: JaguarOwnerExecutiveProps) {
  const [fallbackToken, setFallbackToken] = useState<string>("");

  useEffect(() => {
    if (token !== undefined) return;
    const sync = () => setFallbackToken(readStaffSession()?.token ?? "");
    sync();
    window.addEventListener(STAFF_EVENT, sync);
    return () => window.removeEventListener(STAFF_EVENT, sync);
  }, [token]);

  const effectiveToken = token !== undefined ? token : fallbackToken;

  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders],
  );

  const navigate = (view: LegacyOwnerView) => {
    playSfx("tap");
    onViewChange(view);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-dash-panel">
      {!isOwner && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFC400]/28 bg-[#131C20] px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFC400]">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูยอดขายและวิเคราะห์สต็อกได้ครบทุกหมวด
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

      {/* Clean Compact Executive Header + 3 Primary Actions (zero duplicate multi-row button piles) */}
      <MedallionSectionHeader
        domain="sales"
        icon="/icons/3d/staff-chart.webp"
        title="ภาพรวม & วิเคราะห์ยอดขาย JAGUAR SPK"
        subtitle={
          dash
            ? `วันนี้ส่งสำเร็จ ${dash.todayDelivered} บิล${dash.activeOrders > 0 ? ` · ค้าง ${dash.activeOrders} บิล` : ""} · สมาชิก ${dash.totalMembers.toLocaleString("th-TH")} คน`
            : "สรุปกระเป๋าเงินสด พักทุน และยอดขายรายสินค้าแบบเรียลไทม์"
        }
        actions={
          <>
            <button
              type="button"
              id="dash-quick-close-shift"
              onClick={() => navigate("shift")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFC400] px-3.5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
            >
              <BadgeIcon name="staff-cashbox" size="xs" />
              <span>สรุปปิดกะ</span>
            </button>
            <button
              type="button"
              id="dash-goto-ledger"
              onClick={() => navigate("ledger")}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#192429] px-3.5 text-xs font-bold text-[#F8FAFC] transition hover:border-white/25 active:scale-95"
            >
              <BadgeIcon name="ui-ledger" size="xs" />
              <span>บัญชี &amp; พักทุน</span>
            </button>
            <button
              type="button"
              id="dash-export-csv"
              onClick={() => {
                playSfx("save");
                onExportCsv();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#192429] px-3.5 text-xs font-bold text-[#F8FAFC] transition hover:border-white/25 active:scale-95"
            >
              <BadgeIcon name="ui-export" size="xs" />
              <span>ส่งออก CSV</span>
            </button>
          </>
        }
      />

      {/* 3 Live Money Pockets (Clean Flat Matte Slate Cards, Subtle Left Accent Bar) */}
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
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 pl-4 text-left transition hover:border-emerald-400/45 active:scale-[0.99]"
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
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/8 bg-[#192429]">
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
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 pl-4 text-left transition hover:border-[#FFC400]/50 active:scale-[0.99]"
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
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/8 bg-[#192429]">
              <BadgeIcon name="ui-qr-scan" size="md" />
            </div>
          </button>

          <button
            type="button"
            id="dash-pulse-advance"
            onClick={() => navigate("ledger")}
            className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#131C20] p-3.5 pl-4 text-left transition hover:border-violet-400/45 active:scale-[0.99]"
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
            <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/8 bg-[#192429]">
              <BadgeIcon name="ui-shift" size="md" />
            </div>
          </button>
        </section>
      )}

      {/* Centerpiece Time-Range Analytics & Native-Unit Product Breakdown */}
      {effectiveToken && (
        <SalesAnalysisPanel
          token={effectiveToken}
          isOwner={isOwner}
          setToast={setToast}
          onError={onError}
        />
      )}

      {/* Recent Editable Bills */}
      <TransactionHistoryList
        title="ประวัติบิลขายล่าสุด"
        emptyText="ยังไม่มีรายการบิลขายในระบบ"
        canEdit={isOwner}
        onEdit={isOwner ? onEditOrder : undefined}
        items={validOrders.slice(0, 20).map<FeedItem>((o) => ({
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
    </div>
  );
}
