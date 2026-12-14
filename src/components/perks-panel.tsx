import { useCallback, useEffect, useState } from "react";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { getPosMiniIcon } from "@/lib/brand-assets";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffDeletePerk, staffRecordPerk, type PerkKind, type PerksListResult } from "@/lib/perks-api";
import { fetchStaffPerks, fetchStaffStock, getCachedStaffStock, invalidateStaffGroups } from "@/lib/staff-query";
import type { StockRow } from "@/lib/stock.server";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { PERK_TAB_COLORS } from "@/lib/domain-colors";

type Toast = { msg: string; error?: boolean } | null;
type PerkTab = "giveaway" | "freebie" | "quota";

const TABS: { id: PerkTab; label: string; desc: string; icon: "ui-crown" | "pt-plus-gold" | "ui-shift" }[] = [
  { id: "giveaway", label: "หมวดแจก", desc: "แจกฟรี / ชิม / การตลาด (ตัดสต็อก + บันทึกต้นทุน)", icon: "ui-crown" },
  { id: "freebie", label: "หมวดแถม", desc: "แถมลูกค้าตามโปรโมชั่น (ตัดสต็อก + ระบุผู้รับ)", icon: "pt-plus-gold" },
  { id: "quota", label: "โควต้า พนง", desc: "โควต้าเบิกใช้ของพนักงาน (ไม่จำกัดเพดาน · บันทึกตามจริง)", icon: "ui-shift" },
];

export function StaffPerksPanel({
  token,
  staffName,
  canEdit = true,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [tab, setTab] = useState<PerkTab>("giveaway");
  const [data, setData] = useState<PerksListResult | null>(null);
  const [stock, setStock] = useState<StockRow[]>(() => getCachedStaffStock()?.items ?? []);
  const [itemId, setItemId] = useState("red");
  const [qty, setQty] = useState("1");
  const [emp, setEmp] = useState("นอต");
  const [recipient, setRecipient] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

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
          recipient: recipient.trim() || null,
          note: note.trim() || null,
          staffLabel: staffName,
        },
      });
      playSfx("stockOut");
      setToast({ msg: `บันทึกแล้ว · ตัดสต็อก ${q} ชิ้น (ต้นทุน ฿${Math.round(res.totalCost)})` });
      setQty("1");
      setRecipient("");
      setNote("");
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "dashboard"]),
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
      setToast({ msg: "ลบรายการและคืนสต็อกแล้ว" });
      await Promise.all([
        invalidateStaffGroups(["perks", "stock", "salesAnalysis", "ledger", "pockets", "dashboard"]),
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

      <div className="grid grid-cols-3 gap-2">
        {TABS.map((t) => {
          const kindStat = data?.totalsByKind[t.id];
          const tc = PERK_TAB_COLORS[t.id];
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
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
                <span className={`font-mono text-[10px] font-bold ${active ? tc.subActiveCls : tc.subIdleCls}`}>
                  {kindStat.count} รายการ · ฿{Math.round(kindStat.cost).toLocaleString("th-TH")}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white">{tabMeta.label}</h3>
            <p className="text-xs text-[#94A3B8]">{tabMeta.desc}</p>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-[#94A3B8]">ต้นทุนรวมช่วงนี้</span>
            <p className="font-mono text-lg font-black tabular-nums text-[#FFC400]">
              ฿{Math.round(data?.totalsByKind[tab]?.cost ?? 0).toLocaleString("th-TH")}
            </p>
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

        <form onSubmit={submit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          >
            {stock.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (ทุน ฿{Math.round(s.packCost)})
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="จำนวน"
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />

          <input
            type="text"
            list="perks-emp-list"
            value={emp}
            onChange={(e) => setEmp(e.target.value)}
            placeholder="พนักงาน (เช่น นอต / หนอน)"
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />
          <datalist id="perks-emp-list">
            {employees.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>

          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder={tab === "quota" ? "หมายเหตุ (ถ้ามี)" : "ผู้รับ / ลูกค้า (ถ้ามี)"}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#060B08] px-3 text-xs font-bold text-white"
          />

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] rounded-xl bg-[#A6FF00] px-4 text-xs font-black text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
          >
            {busy ? "กำลังบันทึก..." : `+ บันทึก${tabMeta.label}`}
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
                <span className="font-mono text-xs font-black tabular-nums text-[#FFC400]">
                  ทุน ฿{Math.round(r.totalCost).toLocaleString("th-TH")}
                </span>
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
