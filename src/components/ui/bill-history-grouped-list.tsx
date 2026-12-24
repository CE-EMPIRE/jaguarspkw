import type { CSSProperties } from "react";
import type { FeedItem } from "@/lib/ledger-api";
import { fmtBillClock, type StructuredBillView } from "@/lib/bill-format";
import { BILL_HISTORY_GROUPS, classifyBillHistoryRow } from "@/lib/bill-history-groups";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { JAGUAR_EMPTY_STATE_ASSETS } from "@/components/ui/JaguarButtonsAndEmptyStates";

export type BillHistoryGroupedRow = {
  item: FeedItem;
  bill: StructuredBillView;
  seqNo: number;
};

function baht(value: number): string {
  return `฿${Math.round(value).toLocaleString("th-TH")}`;
}

export function BillHistoryGroupedList({
  rows,
  canEdit = false,
  onEditRow,
  emptyText = "ยังไม่มีรายการบิลในช่วงเวลานี้",
}: {
  rows: BillHistoryGroupedRow[];
  canEdit?: boolean;
  onEditRow?: (row: BillHistoryGroupedRow) => void;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return (
      <div
        id="tx-grouped-history"
        className="jg-bill-view-panel mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--jg-border)] bg-[var(--jg-card)] py-8 text-center"
      >
        <img
          src={JAGUAR_EMPTY_STATE_ASSETS.emptyOrders}
          alt=""
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          className="jg-icon-empty object-contain"
        />
        <p className="font-sans text-xs text-[var(--jg-text-secondary)]">{emptyText}</p>
      </div>
    );
  }

  return (
    <div id="tx-grouped-history" className="jg-bill-view-panel mt-3 grid gap-3">
      {BILL_HISTORY_GROUPS.map((group) => {
        const groupRows = rows.filter((row) => classifyBillHistoryRow(row.item, row.bill) === group.id)
          .sort((a, b) => (a.item.category?.trim() || "ไม่ระบุหมวด").localeCompare(b.item.category?.trim() || "ไม่ระบุหมวด", "th"));
        const income = groupRows.filter((row) => row.item.kind === "income").reduce((sum, row) => sum + row.item.amount, 0);
        const expense = groupRows.filter((row) => row.item.kind === "expense").reduce((sum, row) => sum + row.item.amount, 0);
        if (groupRows.length === 0) return null;
        const categoryCounts = new Map<string, number>();
        for (const entry of groupRows) {
          const category = entry.item.category?.trim() || "ไม่ระบุหมวด";
          categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
        }

        return (
          <section
            key={group.id}
            id={`tx-group-${group.id}`}
            className="jg-card jg-bill-group overflow-hidden"
            style={{ "--jg-group-accent": group.color } as CSSProperties}
          >
            <header className="jg-bill-group-header flex items-center gap-3 border-b border-[var(--jg-border)] p-3">
              <BadgeIcon name={group.icon} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="jg-heading truncate text-sm font-semibold text-[var(--jg-text-primary)]">
                  {group.title}
                </h3>
                <p className="font-sans text-[11px] text-[var(--jg-text-secondary)]">
                  {groupRows.length} รายการ · รับ ฿{income.toLocaleString("th-TH")} · จ่าย ฿{expense.toLocaleString("th-TH")}
                </p>
              </div>
              <span
                className="jg-pill shrink-0"
                style={{
                  color: group.color,
                  borderColor: group.color,
                  backgroundColor: `color-mix(in srgb, ${group.color} 14%, transparent)`,
                }}
              >
                {groupRows.length}
              </span>
            </header>
            <ul className="divide-y divide-[var(--jg-border)]">
              {groupRows.map((row, rowIndex) => {
                const category = row.item.category?.trim() || "ไม่ระบุหมวด";
                const startsCategory = rowIndex === 0 || category !== (groupRows[rowIndex - 1].item.category?.trim() || "ไม่ระบุหมวด");

                const editable = Boolean(
                  canEdit && onEditRow && (row.item.id != null || row.item.orderCode),
                );
                const firstLine = row.bill.lines[0];
                return (
                  <li
                    key={row.item.key}
                    className="jg-bill-group-row p-3"
                    data-group={group.id}
                    data-payment={row.bill.paymentGroup}
                  >
                    {startsCategory && <div className="sw-bill-category"><strong>{category}</strong><span>{categoryCounts.get(category)} รายการ</span></div>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="jg-num shrink-0 text-[11px] font-bold text-[var(--jg-text-secondary)]">
                          #{row.seqNo}
                        </span>
                        <span className="jg-num truncate text-[11px] text-[var(--jg-text-secondary)]">
                          {row.bill.billCode ?? row.item.label}
                        </span>
                        <span className="jg-num shrink-0 text-[11px] text-[var(--jg-text-secondary)]">
                          {fmtBillClock(row.item.at)} น.
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="jg-num text-sm font-bold" style={{ color: group.color }}>
                          {row.item.kind === "expense" ? "−" : "+"}
                          {baht(row.item.amount)}
                        </span>
                        {editable && (
                          <button
                            type="button"
                            className="jg-btn jg-btn--ghost min-h-8 rounded-lg px-2 text-[11px]"
                            onClick={() => onEditRow?.(row)}
                          >
                            แก้
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 flex min-w-0 items-center gap-2">
                      {firstLine ? (
                        <img
                          src={firstLine.iconSrc}
                          alt=""
                          width={22}
                          height={22}
                          loading="lazy"
                          decoding="async"
                          className="jg-icon-nav shrink-0 object-contain"
                        />
                      ) : (
                        <BadgeIcon name={group.icon} size="sm" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-sans text-xs font-semibold text-[var(--jg-text-primary)]">
                          {row.item.label}
                        </p>
                        <p className="truncate font-sans text-[11px] text-[var(--jg-text-secondary)]">
                          หมวด: {category} · {row.bill.actorName}
                          {row.bill.paymentSubLabel ? ` · ${row.bill.paymentSubLabel}` : ""}
                        </p>
                      </div>
                      <span
                        className="jg-pill ml-auto shrink-0 px-1.5 py-0.5 text-[10px]"
                        style={{
                          color: group.color,
                          borderColor: group.color,
                          backgroundColor: `color-mix(in srgb, ${group.color} 14%, transparent)`,
                        }}
                      >
                        {row.bill.paymentLabel}
                      </span>
                    </div>
                    {row.bill.lines.length > 0 && (
                      <ul className="mt-2 grid gap-1 pl-7">
                        {row.bill.lines.map((line, index) => (
                          <li
                            key={`${line.rawName}-${index}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <img
                                src={line.iconSrc}
                                alt=""
                                width={18}
                                height={18}
                                loading="lazy"
                                decoding="async"
                                className="jg-icon-chip shrink-0 object-contain"
                              />
                              <span className="truncate text-[var(--jg-text-secondary)]">
                                {line.shortName}
                              </span>
                            </span>
                            <span className="jg-num shrink-0 text-[var(--jg-text-secondary)]">
                              ×{line.qty}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
