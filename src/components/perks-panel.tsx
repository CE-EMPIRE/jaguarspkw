import { useCallback, useEffect, useMemo, useState } from "react";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { getPosMiniIcon } from "@/lib/brand-assets";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffDeletePerk, staffRecordPerk, type PerkKind, type PerksListResult } from "@/lib/perks-api";
import { fetchStaffPerks, fetchStaffStock, getCachedStaffStock, invalidateStaffGroups } from "@/lib/staff-query";
import type { StockRow } from "@/lib/stock.server";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import { PERK_TAB_COLORS } from "@/lib/domain-colors";

type Toast = { msg: string; error?: boolean } | null;
export type PerkTab = "giveaway" | "freebie" | "quota";

const TABS: { id: PerkTab; label: string; desc: string; icon: "ui-crown" | "pt-plus-gold" | "ui-shift" }[] = [
  { id: "giveaway", label: "หมวดแจก", desc: "แจกฟรี / ชิม / การตลาด (ตัดสต็อก + บันทึกต้นทุน)", icon: "ui-crown" },
  { id: "freebie", label: "หมวดแถม", desc: "แถมลูกค้าตามโปรโมชั่น (ตัดสต็อก + ระบุผู้รับ)", icon: "pt-plus-gold" },
  { id: "quota", label: "โควต้า พนง", desc: "โควต้าพนักงาน (เลือกได้จะจ่าย ฿0 หรือจ่ายยอดใดก็ได้ · ตัดสต็อกจริง)", icon: "ui-shift" },
];

export function StaffPerksPanel({
  token,
  staffName,
  initialTab = "giveaway",
  canEdit = true,
  standalone = false,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  initialTab?: PerkTab;
  canEdit?: boolean;
  standalone?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [selectedTab, setTab] = useState<PerkTab>(initialTab);
  const tab = standalone ? initialTab : selectedTab;
  const [data, setData] = useState<PerksListResult | null>(null);
  const [stock, setStock] = useState<StockRow[]>(() => getCachedStaffStock()?.items ?? []);
  const [itemId, setItemId] = useState("red");
  const [qty, setQty] = useState("1");
  const [emp, setEmp] = useState(() =>
    staffName && staffName !== "เจ้าของร้าน" && staffName !== "พนักงานกะ" ? staffName : "นอต",
  );
  const [recipient, setRecipient] = useState("");
  const [note, setNote] = useState("");
  const [quotaPayInput, setQuotaPayInput] = useState("0");
  const [quotaPayMethod, setQuotaPayMethod] = useState<"cash" | "qr" | "deduct">("cash");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const load = useCallback(async (force = false) => {
    try {
      const [res, ov] = await Promise.all([
        fetchStaffPerks(
          token,
          {
            preset: eco.query.preset,
            from: eco.query.from,
            to: eco.query.to,
            granularity: eco.query.granularity,
            kind: tab,
            employee: eco.query.employee,
            category: eco.query.category,
          },
          force,
        ),
        stock.length && !force ? Promise.resolve(null) : fetchStaffStock(token, force),
      ]);
      setData(res);
      if (ov?.items?.length) setStock(ov.items);
    } catch (e) {
      onError(e);
    }
  }, [token, eco.query, tab, stock.length, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedItem = useMemo(
    () => stock.find((s) => s.id === itemId) ?? stock[0] ?? null,
    [stock, itemId],
  );
  const qtyNum = Math.max(1, Math.floor(Number(qty) || 1));
  const estCostTotal = selectedItem ? Math.max(0, Math.round(selectedItem.packCost * qtyNum)) : 0;
  const estRetailTotal = selectedItem ? Math.max(0, Math.round(selectedItem.price * qtyNum)) : 0;
  const quotaPaidNum =
    quotaPayInput.trim() === ""
      ? 0
      : Math.max(0, Math.round((Number(quotaPayInput) || 0) * 100) / 100);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const q = Math.max(1, Math.floor(Number(qty) || 0));
    setBusy(true);
    try {
      unlockSfx();
      const res = await staffRecordPerk({
        data: {
          token,
          kind: tab as PerkKind,
          itemId,
          qty: q,
          employeeName: emp.trim() || staffName,
          recipient: tab === "quota" ? null : recipient.trim() || null,
          note: (tab === "quota" ? recipient.trim() || note.trim() : note.trim()) || null,
          customPaidAmount: tab === "quota" ? quotaPaidNum : null,
          payMethod: tab === "quota" && quotaPaidNum > 0 ? quotaPayMethod : null,
          staffLabel: staffName,
        },
      });
      playSfx(tab === "quota" && res.paidAmount > 0 ? "cashier" : "stockOut");
      announceVoice(tab === "quota" ? "pos_quota" : "pos_giveaway");
      setToast({
        msg:
          tab === "quota"
            ? res.paidAmount > 0
              ? `บันทึกโควต้าพนักงานแล้ว · จ่าย ฿${Math.round(res.paidAmount).toLocaleString("th-TH")} (ทุน ฿${Math.round(res.totalCost)})`
              : `บันทึกใช้โควต้าฟรีแล้ว · ตัดสต็อก ${q} ชิ้น (ทุน ฿${Math.round(res.totalCost)})`
            : `บันทึกแล้ว · ตัดสต็อก ${q} ชิ้น (ต้นทุน ฿${Math.round(res.totalCost)})`,
      });
      setQty("1");
      setRecipient("");
      setNote("");
      setQuotaPayInput("0");
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "shift", "dashboard"]),
        load(true),
      ]);
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!canEdit) return;
    try {
      unlockSfx();
      await staffDeletePerk({ data: { token, id } });
      playSfx("tap");
      announceVoice("tx_cancelled");
      setToast({ msg: "ลบรายการและคืนสต็อกแล้ว" });
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "shift", "dashboard"]),
        load(true),
      ]);
    } catch (err) {
      onError(err);
    }
  };

  const tabMeta = TABS.find((t) => t.id === tab) ?? TABS[0];
  const employees = data?.employees ?? ["นอต", "หนอน"];

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="perks">
      <EcosystemFilterBar employees={employees} showEmployee showCategory showBranch />

      {!standalone && <div className="grid grid-cols-3 gap-2">
        {TABS.map((t) => {
          const kindStat = data?.totalsByKind[t.id];
          const tc = PERK_TAB_COLORS[t.id];
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              id={`perks-tab-${t.id}`}
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                setTab(t.id);
              }}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 text-xs font-extrabold transition active:scale-[0.98] ${
                active ? tc.activeCls : tc.idleCls
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <BadgeIcon name={t.icon} size="xs" />
                <span>{t.label}</span>
              </span>
              {kindStat && (
                <span className={`font-sans tabular-nums text-[10px] font-bold ${active ? tc.subActiveCls : tc.subIdleCls}`}>
                  {kindStat.count} รายการ · ทุน ฿{Math.round(kindStat.cost).toLocaleString("th-TH")}
                </span>
              )}
            </button>
          );
        })}
      </div>}

      <section className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white">{tabMeta.label}</h3>
            <p className="text-xs text-[#94A3B8]">{tabMeta.desc}</p>
          </div>
          <div className="flex items-center gap-3 text-right">
            {tab === "quota" && (
              <div>
                <span className="text-[11px] text-[#94A3B8]">พนง.จ่ายรวม</span>
                <p className="font-sans text-lg font-black tabular-nums text-[#A6FF00]">
                  ฿{Math.round(data?.totalsByKind.quota?.paid ?? 0).toLocaleString("th-TH")}
                </p>
              </div>
            )}
            <div>
              <span className="text-[11px] text-[#94A3B8]">ต้นทุนรวมช่วงนี้</span>
              <p className="font-sans text-lg font-black tabular-nums text-[#FFC400]">
                ฿{Math.round(data?.totalsByKind[tab]?.cost ?? 0).toLocaleString("th-TH")}
              </p>
            </div>
          </div>
        </div>

        {/* 1-tap staff selector */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#94A3B8]">พนักงาน:</span>
          {["นอต", "หนอน"].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setEmp(name);
              }}
              className={`min-h-[34px] rounded-full border px-3 text-xs font-extrabold transition active:scale-95 ${
                emp === name
                  ? name === "นอต"
                    ? "border-[#38BDF8] bg-[#38BDF8] text-[#050816]"
                    : "border-[#C084FC] bg-[#C084FC] text-[#050816]"
                  : "border-white/15 bg-[#14231A] text-white hover:border-white/35"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {/* 1-tap Mini-Icon Product Quick Strip */}
        {stock.length > 0 && (
          <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {stock.map((s) => {
              const on = itemId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setItemId(s.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition active:scale-95 ${
                    on
                      ? "border-[#A6FF00] bg-[#142B1B] text-white ring-1 ring-[#A6FF00]/40"
                      : "border-white/12 bg-[#060B08] text-slate-300 hover:border-white/30"
                  }`}
                >
                  <img
                    src={getPosMiniIcon(s.id, s.cat)}
                    alt=""
                    width={32}
                    height={32}
                    loading="lazy"
                    decoding="async"
                    className="size-7 shrink-0 rounded-lg object-contain"
                  />
                  <span className="max-w-[96px] truncate text-[11px] font-bold">{s.name}</span>
                </button>
              );
            })}
          </div>
        )}

        <form onSubmit={submit} className="grid grid-cols-1 gap-2.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid min-w-0 gap-1 text-xs font-medium text-[#94A3B8]">
              <span>สินค้า</span>
              <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="w-full min-w-0 min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
            >
              {stock.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (ทุน ฿{Math.round(s.packCost)} · ขาย ฿{s.price})
                </option>
              ))}
            </select>
            </label>

            <label className="grid min-w-0 gap-1 text-xs font-medium text-[#94A3B8]">
              <span>จำนวน</span>
              <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="จำนวน"
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
            />
            </label>

            <label className="grid min-w-0 gap-1 text-xs font-medium text-[#94A3B8]">
              <span>พนักงานที่ทำรายการ</span>
              <input
              type="text"
              list="perks-emp-list"
              value={emp}
              onChange={(e) => setEmp(e.target.value)}
              placeholder="พนักงาน (เช่น นอต / หนอน)"
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
            />
            </label>
            <datalist id="perks-emp-list">
              {employees.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>

            <label className="grid min-w-0 gap-1 text-xs font-medium text-[#94A3B8]">
              <span>{tab === "quota" ? "หมายเหตุ (ถ้ามี)" : "ผู้รับ (ถ้ามี)"}</span>
              <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={tab === "quota" ? "เช่น เบิกหลังเลิกกะ" : "ชื่อลูกค้า"}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
            />
            </label>
          </div>

          {/* Custom amount staff chooses to pay when using Staff Quota */}
          {tab === "quota" && (
            <div
              className="grid grid-cols-1 gap-2 rounded-2xl border border-[#B266FF]/40 bg-[#120D1D] p-3"
              id="perks-quota-pay-box"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label
                    htmlFor="perks-quota-pay-input"
                    className="block text-xs font-extrabold text-[#E9D5FF]"
                  >
                    พนักงานเลือกจ่ายเท่าไหร่ (฿)
                  </label>
                  <p className="text-[11px] text-slate-400">
                    เลือกจ่าย ฿0 (ฟรีโควต้า), จ่ายราคาทุน ฿{estCostTotal} หรือกรอกยอดที่ต้องการจ่ายเองได้ทันที
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-400">฿</span>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    id="perks-quota-pay-input"
                    value={quotaPayInput}
                    onChange={(e) => setQuotaPayInput(e.target.value)}
                    placeholder="0"
                    className="min-h-[42px] w-28 rounded-xl border border-[#B266FF]/50 bg-[#060B08] px-3 text-right font-mono text-base font-extrabold tabular-nums text-[#A6FF00] [appearance:textfield] focus:border-[#A6FF00] focus:outline-none sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: "ฟรี ฿0", val: 0 },
                    { label: `ราคาทุน ฿${estCostTotal}`, val: estCostTotal },
                    { label: `ครึ่งราคา ฿${Math.round(estRetailTotal / 2)}`, val: Math.round(estRetailTotal / 2) },
                    { label: `ราคาป้าย ฿${estRetailTotal}`, val: estRetailTotal },
                  ].map((preset) => {
                    const active = quotaPaidNum === preset.val;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setQuotaPayInput(String(preset.val));
                        }}
                        className={`min-h-[34px] rounded-xl border px-2.5 text-xs font-extrabold tabular-nums transition active:scale-95 ${
                          active
                            ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                            : "border-white/15 bg-[#060B08] text-slate-200 hover:border-white/35"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {quotaPaidNum > 0 && (
                  <div className="inline-flex rounded-xl border border-white/15 bg-[#060B08] p-1">
                    {(
                      [
                        { id: "cash", label: "เงินสด", cls: "bg-[#00A651] text-white" },
                        { id: "qr", label: "โอน / QR", cls: "bg-[#38BDF8] text-[#050816]" },
                        { id: "deduct", label: "หักกะ/เบิก", cls: "bg-[#FFC400] text-[#050816]" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setQuotaPayMethod(m.id);
                        }}
                        className={`min-h-[32px] rounded-lg px-2.5 text-xs font-extrabold transition ${
                          quotaPayMethod === m.id ? m.cls : "text-slate-400 hover:text-white"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] rounded-xl bg-[#A6FF00] px-4 text-xs font-black text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
          >
            {busy
              ? "กำลังบันทึก..."
              : tab === "quota"
                ? `+ บันทึกใช้โควต้า (${emp.trim() || "พนง"}) · จ่าย ฿${Math.round(quotaPaidNum).toLocaleString("th-TH")}`
                : `+ บันทึก${tabMeta.label}`}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-[rgba(0,166,81,0.22)] bg-[#0C1510] p-4">
        <h4 className="mb-2.5 text-xs font-extrabold text-[#94A3B8]">
          รายการล่าสุด ({data?.rows.length ?? 0})
        </h4>
        <div className="grid gap-2">
          {(data?.rows ?? []).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#060B08] px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={getPosMiniIcon(r.itemId, r.cat)}
                  alt=""
                  width={36}
                  height={36}
                  loading="lazy"
                  decoding="async"
                  className="size-9 shrink-0 rounded-lg object-contain"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-white">
                    {r.itemName} ×{r.qty}
                  </p>
                  <p className="truncate text-[11px] text-[#94A3B8]">
                    โดย {r.employeeName}
                    {r.recipient ? ` → ${r.recipient}` : ""}
                    {r.note ? ` · ${r.note}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="text-right">
                  {r.kind === "quota" && (
                    <p
                      className={`font-sans text-xs font-black tabular-nums ${
                        r.paidAmount > 0 ? "text-[#A6FF00]" : "text-[#C4B5FD]"
                      }`}
                    >
                      {r.paidAmount > 0
                        ? `จ่าย ฿${Math.round(r.paidAmount).toLocaleString("th-TH")}${
                            r.payMethod === "qr" ? " (QR)" : r.payMethod === "deduct" ? " (หักกะ)" : " (สด)"
                          }`
                        : "โควต้าฟรี ฿0"}
                    </p>
                  )}
                  <span className="font-sans text-[11px] font-bold tabular-nums text-[#FFC400]">
                    ทุน ฿{Math.round(r.totalCost).toLocaleString("th-TH")}
                  </span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void remove(r.id)}
                    aria-label="ลบรายการ"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/35 bg-[#1F0D0D] active:scale-95"
                  >
                    <BadgeIcon name="ui-trash-red" size="xs" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {(!data || data.rows.length === 0) && (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
              <img src="/brand/mascot/3064.webp" alt="ยังไม่มีรายการ" className="h-16 w-16 object-contain" />
              <p className="text-xs text-[#94A3B8]">ยังไม่มีรายการในช่วงเวลาที่เลือก</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
