import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "@/components/staff/StaffLucide3DBridge";
import { staffQuickPocketsSnapshot } from "@/lib/batch-api";
import {
  advancePayerStyle,
  type PocketBalances,
  type WorkingCapitalAuditData,
} from "@/lib/batch-constants";
import type { OwnerView } from "@/lib/staff-views";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/lazy-staff-modules";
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

export function QuickWorkingCapitalDrawer({
  open,
  onClose,
  token,
  isOwner = true,
  staffName = "พนักงานหน้าร้าน",
  onNavigate,
  onPocketsLoaded,
}: {
  open: boolean;
  onClose: () => void;
  token: string;
  isOwner?: boolean;
  staffName?: string;
  onNavigate: (view: OwnerView) => void;
  onPocketsLoaded?: (p: PocketBalances) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [pockets, setPockets] = useState<PocketBalances | null>(null);
  const [audit, setAudit] = useState<WorkingCapitalAuditData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [financeTab, setFinanceTab] = useState<FinanceControlTab | null>(null);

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
      setErr(e instanceof Error ? e.message : "โหลดข้อมูลเงินสำรองทุนไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token, onPocketsLoaded]);

  useEffect(() => {
    if (!open) return;
    void load();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !financeTab) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, load, onClose, financeTab]);

  if (!open || typeof document === "undefined") return null;

  const jump = (v: OwnerView) => {
    unlockSfx();
    playNavSfx(v);
    onClose();
    onNavigate(v);
  };

  return (
    <>
      {createPortal(
        <div
          className="fy-dark jspk-dark-portal jg-layer-sheet fixed inset-0 flex items-end justify-center bg-[#050816]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="ดูเงินสำรองทุน เซฟ และแคชเชียร์แบบรวดเร็ว"
          id="quick-working-capital-modal"
        >
          <div
            className="jspk-dark-surface flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#A6FF00]/25 bg-[#0D1F10] text-[#E0F4FF] shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#A6FF00]/15 bg-[#050816] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <BadgeIcon name="fin-reserve" size="md" />
                <div>
                  <h2 className="text-sm font-black text-[#E0F4FF]">
                    ศูนย์ตรวจเงินด่วน (ตู้เซฟ · สำรองทุน · แคชเชียร์)
                  </h2>
                  <p className="text-[11px] font-medium text-slate-600">
                    หน้าร้านรับเฉพาะเงินสดและเงินโอน — แก้ไขยอดจริงได้เองทุกกอง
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
                  aria-label="รีเฟรชยอดการเงิน"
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

            {/* Direct Self-Service Action Strip */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-4 py-2.5">
              <button
                type="button"
                onClick={() => setFinanceTab("safe")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-50 px-3 text-xs font-black text-amber-900 active:scale-95"
              >
                <BadgeIcon name="fin-safe-edit" size="2xs" />
                <span>แก้ไขยอดในเซฟ</span>
              </button>
              <button
                type="button"
                onClick={() => setFinanceTab("reserve")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-500/50 bg-[#E8F8EE] px-3 text-xs font-black text-emerald-900 active:scale-95"
              >
                <BadgeIcon name="fin-reserve" size="2xs" />
                <span>สำรองทุน</span>
              </button>
              <button
                type="button"
                onClick={() => setFinanceTab("cashier")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-sky-400/60 bg-sky-50 px-3 text-xs font-black text-sky-900 active:scale-95"
              >
                <BadgeIcon name="fin-cashier" size="2xs" />
                <span>แคชเชียร์</span>
              </button>
              <button
                type="button"
                onClick={() => setFinanceTab("transfer")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-300 bg-[#F6FAF7] px-3 text-xs font-black text-slate-800 active:scale-95"
              >
                <BadgeIcon name="fin-transfer" size="2xs" />
                <span>โยกเงิน</span>
              </button>
              <button
                type="button"
                onClick={() => setFinanceTab("setup")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#00A651] bg-[#A6FF00] px-3 text-xs font-black text-[#0A1F14] active:scale-95"
              >
                <BadgeIcon name="fin-setup" size="2xs" />
                <span>ตั้งต้นระบบ</span>
              </button>
            </div>

            {/* Body */}
            <div className="grid gap-3 overflow-y-auto p-4">
              {loading && !pockets ? (
                <div className="flex items-center justify-center py-10 text-slate-500">
                  <Loader2 className="animate-spin" />
                </div>
              ) : err ? (
                <p className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-bold text-rose-800">{err}</p>
              ) : pockets ? (
                <>
                  {/* Owner Safe Card */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-50/70 p-3.5">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-900">
                        <BadgeIcon name="fin-safe-edit" size="xs" /> ยอดเงินในตู้เซฟเจ้าของ
                      </span>
                      <p className="mt-0.5 font-sans text-2xl font-black tabular-nums text-amber-900">
                        {baht(pockets.safe?.available ?? 0)}
                      </p>
                      <p className="text-[11px] font-semibold text-amber-800/80">
                        สะสมจากปิดกะ/เก็บกำไร {baht(pockets.safe?.sweptIn ?? 0)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFinanceTab("safe")}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500 bg-white px-3 text-xs font-black text-amber-900 shadow-2xs active:scale-95"
                    >
                      <BadgeIcon name="fin-safe-edit" size="2xs" />
                      <span>แก้ไขเซฟ</span>
                    </button>
                  </div>

                  {/* Working Capital Reserve Card */}
                  <div className="rounded-2xl border border-emerald-500/35 bg-[#F6FAF7] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-900">
                          <BadgeIcon name="fin-reserve" size="xs" /> สำรองทุน / เงินโอนคงเหลือจริง
                        </span>
                        <p
                          className="mt-1 font-sans text-3xl font-black tabular-nums text-[#00A651]"
                          id="quick-wc-available"
                        >
                          {baht(pockets.workingCapital.available)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-right">
                        <span className="block text-[10px] font-bold text-sky-800">ลูกค้าโอนวันนี้</span>
                        <b className="font-sans tabular-nums text-sm font-black text-sky-700">
                          +{baht(pockets.workingCapital.transferInToday)}
                        </b>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-emerald-600/15 pt-2.5 text-[11px]">
                      <div className="rounded-xl bg-white px-2.5 py-1.5 border border-slate-200">
                        <span className="block font-semibold text-slate-500">ยอดโอนสะสม</span>
                        <b className="font-sans tabular-nums text-sky-700">+{baht(pockets.workingCapital.transferInTotal)}</b>
                      </div>
                      <div className="rounded-xl bg-white px-2.5 py-1.5 border border-slate-200">
                        <span className="block font-semibold text-slate-500">เติม/ปรับยอด</span>
                        <b className="font-sans tabular-nums text-[#0A1F14]">
                          {pockets.workingCapital.manualFunded + pockets.workingCapital.sweepIn >= 0 ? "+" : ""}
                          {baht(pockets.workingCapital.manualFunded + pockets.workingCapital.sweepIn)}
                        </b>
                      </div>
                      <div className="rounded-xl bg-white px-2.5 py-1.5 border border-slate-200">
                        <span className="block font-semibold text-slate-500">จ่ายออกแล้ว</span>
                        <b className="font-sans tabular-nums text-rose-600">−{baht(pockets.workingCapital.totalSpent)}</b>
                      </div>
                    </div>
                    {pockets.workingCapital.transferSince && (
                      <p className="mt-2 text-[10px] font-semibold text-slate-500">
                        เริ่มนับยอดโอนลูกค้าตั้งแต่: {fmtTime(pockets.workingCapital.transferSince)}
                      </p>
                    )}
                  </div>

                  {/* Cashier Drawer + Advance (นอต / หนอน) */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-2xl border border-sky-300 bg-sky-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-sky-900">
                          <BadgeIcon name="fin-cashier" size="xs" /> แคชเชียร์หน้าเก๊ะ (กะนี้)
                        </span>
                        <button
                          type="button"
                          onClick={() => setFinanceTab("cashier")}
                          className="rounded-lg border border-sky-400 bg-white px-2 py-0.5 text-[10px] font-black text-sky-800"
                        >
                          แก้ยอด
                        </button>
                      </div>
                      <p className="mt-1 font-sans tabular-nums text-2xl font-black text-sky-900">
                        {baht(pockets.counterCash.available)}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-slate-600">
                        เปิดเก๊ะ {baht(pockets.counterCash.openingFloat)} · รับสด +{baht(pockets.counterCash.todayCashIn)} · จ่าย −{baht(pockets.counterCash.todaySpent)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-purple-200 bg-purple-50/40 p-3.5">
                      <div className="flex items-center justify-between gap-1 text-xs font-black text-purple-900">
                        <span className="inline-flex items-center gap-1.5">
                          <BadgeIcon name="ui-verify" size="xs" /> สำรองจ่าย (รอคืน)
                        </span>
                        <span className="font-sans tabular-nums text-sm font-black text-purple-900">
                          {baht(pockets.advance.pendingReimburse)}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {(pockets.advance.byPayer ?? []).slice(0, 2).map((p) => {
                          const st = advancePayerStyle(p.payer);
                          return (
                            <div key={p.payer} className={`rounded-xl border px-2.5 py-1.5 ${st.cardCls}`}>
                              <span className={`block text-[10px] font-bold ${st.accentText}`}>โดย {p.payer}</span>
                              <b className="font-sans tabular-nums text-sm font-black text-[#0A1F14]">{baht(p.pending)}</b>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Recent 6 Working Capital Movements */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 flex items-center justify-between text-xs font-black text-[#0A1F14]">
                      <span>ความเคลื่อนไหวสำรองทุนล่าสุด (7 วัน)</span>
                      <span className="text-[11px] font-bold text-slate-500">{audit?.items.length ?? 0} รายการ</span>
                    </div>
                    {!audit?.items.length ? (
                      <p className="py-4 text-center text-xs font-semibold text-slate-500">
                        ยังไม่มีรายการโอนเข้าหรือจ่ายออกจากสำรองทุนในช่วงนี้
                      </p>
                    ) : (
                      <ul className="grid max-h-48 gap-1.5 overflow-y-auto pr-1">
                        {audit.items.slice(0, 6).map((it) => (
                          <li
                            key={it.key}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F6FAF7] px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-bold text-[#0A1F14]">{it.label}</p>
                              <p className="truncate text-[10px] text-slate-500">
                                {it.sub} · {fmtTime(it.at)}
                              </p>
                            </div>
                            <div className="shrink-0 text-right font-sans tabular-nums">
                              <span
                                className={`inline-flex items-center gap-0.5 text-xs font-extrabold ${
                                  it.direction === "in" ? "text-[#00A651]" : "text-rose-600"
                                }`}
                              >
                                {it.direction === "in" ? <ArrowDownLeft size={11} /> : <ArrowUpRight size={11} />}
                                {it.direction === "in" ? "+" : "−"}
                                {baht(it.amount)}
                              </span>
                              <span className="block text-[10px] font-bold text-slate-600">
                                คงเหลือ {baht(it.runningBalance)}
                              </span>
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
            <div className="grid grid-cols-3 gap-2 border-t border-emerald-600/15 bg-[#F6FAF7] p-3">
              <button
                type="button"
                id="quick-wc-goto-ledger"
                onClick={() => jump("ledger")}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2 text-xs font-extrabold text-[#0A1F14] transition hover:border-emerald-500 active:scale-95"
              >
                <BadgeIcon name="ui-ledger" size="xs" />
                <span>เปิดบัญชีเต็ม</span>
              </button>
              <button
                type="button"
                id="quick-wc-goto-shift"
                onClick={() => jump("shift")}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#00A651] bg-[#A6FF00] px-2 text-xs font-extrabold text-[#0A1F14] transition hover:brightness-105 active:scale-95"
              >
                <BadgeIcon name="staff-cashbox" size="xs" />
                <span>ไปปิดกะ</span>
              </button>
              <button
                type="button"
                id="quick-wc-goto-boil"
                onClick={() => jump("boil")}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2 text-xs font-extrabold text-[#0A1F14] transition hover:border-emerald-500 active:scale-95"
              >
                <BadgeIcon name="pot-boil" size="xs" />
                <span>คำนวณต้นทุน</span>
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {financeTab && (
        <FinanceControlModal
          open={Boolean(financeTab)}
          initialTab={financeTab}
          onClose={() => setFinanceTab(null)}
          token={token}
          isOwner={isOwner}
          staffName={staffName}
          pockets={pockets}
          onUpdated={(next) => {
            setPockets(next);
            onPocketsLoaded?.(next);
          }}
        />
      )}
    </>
  );
}
