import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";
import { staffQuickPocketsSnapshot } from "@/lib/batch-api";
import {
  advancePayerStyle,
  type PocketBalances,
  type WorkingCapitalAuditData,
} from "@/lib/batch-constants";
import type { OwnerView } from "@/lib/staff-views";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { playNavSfx, playSfx, unlockSfx } from "@/lib/sfx";

const baht = (n: number) => `฿${Math.round(n).toLocaleString("th-TH")}`;

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(5, 16);
  }
}

/**
 * 1-tap Quick Working Capital & Live 3-Pocket Drawer.
 * Reachable from the sticky Staff Header, POS Counter, and Overview so owners/staff
 * can verify real-time Working Capital (linked to customer transfers), Counter Cash,
 * and Advance Balances (นอต / หนอน) without leaving their current workflow.
 */
export function QuickWorkingCapitalDrawer({
  open,
  onClose,
  token,
  onNavigate,
  onPocketsLoaded,
}: {
  open: boolean;
  onClose: () => void;
  token: string;
  onNavigate: (view: OwnerView) => void;
  onPocketsLoaded?: (p: PocketBalances) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [pockets, setPockets] = useState<PocketBalances | null>(null);
  const [audit, setAudit] = useState<WorkingCapitalAuditData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await staffQuickPocketsSnapshot({ data: { token, preset: "7d" } });
      setPockets(res.pockets);
      setAudit(res.audit);
      onPocketsLoaded?.(res.pockets);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "โหลดข้อมูลเงินพักทุนไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token, onPocketsLoaded]);

  useEffect(() => {
    if (!open) return;
    void load();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, load, onClose]);

  if (!open || typeof document === "undefined") return null;

  const jump = (v: OwnerView) => {
    unlockSfx();
    playNavSfx(v);
    onClose();
    onNavigate(v);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="ดูเงินพักทุนและกระเป๋าเงินแบบรวดเร็ว"
      id="quick-working-capital-modal"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#FFC400]/30 bg-[#08100C] text-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0C1712] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <BadgeIcon name="ui-qr-scan" size="md" />
            <div>
              <h2 className="text-sm font-black text-white">ดูเงินพักทุน &amp; กระเป๋าเงินสดด่วน</h2>
              <p className="text-[11px] text-[#94A3B8]">
                เงินพักทุนปรับขึ้น–ลงอัตโนมัติตามยอดลูกค้าโอน/QR ทุกบิล
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("refresh");
                void load();
              }}
              disabled={loading}
              aria-label="รีเฟรชยอดเงินพักทุน"
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-refresh" size="sm" className={loading ? "animate-spin" : ""} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-close" size="sm" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid gap-3.5 overflow-y-auto p-4">
          {loading && !pockets ? (
            <div className="flex items-center justify-center py-10 text-[#94A3B8]">
              <Loader2 className="animate-spin" />
            </div>
          ) : err ? (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">{err}</p>
          ) : pockets ? (
            <>
              {/* Hero Working Capital Card */}
              <div className="rounded-2xl border border-[#FFC400]/40 bg-[#141A0E] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FFC400]">
                      <BadgeIcon name="ui-qr-scan" size="xs" /> เงินพักทุนคงเหลือจริง ณ ตอนนี้
                    </span>
                    <p
                      className="mt-1 font-mono text-3xl font-black tabular-nums text-[#FFC400]"
                      id="quick-wc-available"
                    >
                      {baht(pockets.workingCapital.available)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0A1C28] px-3 py-1.5 text-right">
                    <span className="block text-[10px] font-bold text-[#7DD3FC]">ลูกค้าโอนวันนี้</span>
                    <b className="font-mono text-sm font-black text-[#38BDF8]">
                      +{baht(pockets.workingCapital.transferInToday)}
                    </b>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                  <div className="rounded-xl bg-[#090F0B] px-2.5 py-1.5">
                    <span className="block text-[#94A3B8]">ยอดโอนสะสม</span>
                    <b className="font-mono text-[#38BDF8]">+{baht(pockets.workingCapital.transferInTotal)}</b>
                  </div>
                  <div className="rounded-xl bg-[#090F0B] px-2.5 py-1.5">
                    <span className="block text-[#94A3B8]">เติม/โอนเข้า</span>
                    <b className="font-mono text-white">
                      +{baht(pockets.workingCapital.manualFunded + pockets.workingCapital.sweepIn)}
                    </b>
                  </div>
                  <div className="rounded-xl bg-[#090F0B] px-2.5 py-1.5">
                    <span className="block text-[#94A3B8]">จ่ายออกแล้ว</span>
                    <b className="font-mono text-rose-300">−{baht(pockets.workingCapital.totalSpent)}</b>
                  </div>
                </div>
                {pockets.workingCapital.transferSince && (
                  <p className="mt-2 text-[10px] text-[#94A3B8]">
                    เริ่มนับยอดโอนลูกค้าตั้งแต่: {fmtTime(pockets.workingCapital.transferSince)}
                  </p>
                )}
              </div>

              {/* Counter Cash + Advance (นอต / หนอน) */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#00A651]/35 bg-[#0D1E13] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#A6FF00]">
                    <BadgeIcon name="ui-cash" size="xs" /> สดหน้าเคาน์เตอร์ (กะนี้)
                  </div>
                  <p className="mt-1 font-mono text-2xl font-black text-[#00A651]">
                    {baht(pockets.counterCash.available)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    เปิดเก๊ะ {baht(pockets.counterCash.openingFloat)} · รับสด +{baht(pockets.counterCash.todayCashIn)} · จ่าย −{baht(pockets.counterCash.todaySpent)}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#38BDF8]/35 bg-[#0B1722] p-3.5">
                  <div className="flex items-center justify-between gap-1 text-xs font-extrabold text-[#7DD3FC]">
                    <span className="inline-flex items-center gap-1.5">
                      <BadgeIcon name="ui-verify" size="xs" /> สำรองจ่าย (รอคืน)
                    </span>
                    <span className="font-mono text-sm font-black text-white">
                      {baht(pockets.advance.pendingReimburse)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {(pockets.advance.byPayer ?? []).slice(0, 2).map((p) => {
                      const st = advancePayerStyle(p.payer);
                      return (
                        <div key={p.payer} className={`rounded-xl border px-2.5 py-1.5 ${st.cardCls}`}>
                          <span className={`block text-[10px] font-bold ${st.accentText}`}>โดย {p.payer}</span>
                          <b className="font-mono text-sm font-black text-white">{baht(p.pending)}</b>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Recent 6 Working Capital Movements */}
              <div className="rounded-2xl border border-white/10 bg-[#0C1510] p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-white">
                  <span>ความเคลื่อนไหวเงินพักทุนล่าสุด (7 วัน)</span>
                  <span className="text-[11px] font-bold text-[#94A3B8]">{audit?.items.length ?? 0} รายการ</span>
                </div>
                {!audit?.items.length ? (
                  <p className="py-4 text-center text-xs text-[#94A3B8]">
                    ยังไม่มีรายการโอนเข้าหรือจ่ายออกจากเงินพักทุนในช่วงนี้
                  </p>
                ) : (
                  <ul className="grid max-h-52 gap-1.5 overflow-y-auto pr-1">
                    {audit.items.slice(0, 6).map((it) => (
                      <li
                        key={it.key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#070E0A] px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold text-white">{it.label}</p>
                          <p className="truncate text-[10px] text-[#94A3B8]">
                            {it.sub} · {fmtTime(it.at)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right font-mono">
                          <span
                            className={`inline-flex items-center gap-0.5 text-xs font-extrabold ${
                              it.direction === "in" ? "text-[#38BDF8]" : "text-rose-400"
                            }`}
                          >
                            {it.direction === "in" ? <ArrowDownLeft size={11} /> : <ArrowUpRight size={11} />}
                            {it.direction === "in" ? "+" : "−"}
                            {baht(it.amount)}
                          </span>
                          <span className="block text-[10px] text-[#FFC400]">คงเหลือ {baht(it.runningBalance)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer 1-Tap Shortcuts */}
        <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-[#0C1712] p-3">
          <button
            type="button"
            id="quick-wc-goto-ledger"
            onClick={() => jump("ledger")}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#FFC400]/40 bg-[#1B2214] px-2 text-xs font-extrabold text-[#FFC400] transition hover:bg-[#26301B] active:scale-95"
          >
            <BadgeIcon name="ui-ledger" size="xs" />
            <span>เปิดบัญชีเต็ม</span>
          </button>
          <button
            type="button"
            id="quick-wc-goto-shift"
            onClick={() => jump("shift")}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#A6FF00] bg-[#A6FF00] px-2 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
          >
            <BadgeIcon name="staff-cashbox" size="xs" />
            <span>ไปปิดกะ</span>
          </button>
          <button
            type="button"
            id="quick-wc-goto-boil"
            onClick={() => jump("boil")}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#00A651]/45 bg-[#14231A] px-2 text-xs font-extrabold text-white transition hover:bg-[#1B3024] active:scale-95"
          >
            <BadgeIcon name="pot-boil" size="xs" />
            <span>คำนวณต้นทุน</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
