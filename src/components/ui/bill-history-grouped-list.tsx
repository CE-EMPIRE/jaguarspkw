import type { CSSProperties } from "react";
import type { FeedItem } from "@/lib/ledger-api";
import { fmtBillDateTime, type StructuredBillView } from "@/lib/bill-format";
import {
  BILL_HISTORY_GROUPS,
  classifyBillHistoryRow,
  sortBillHistoryRows,
} from "@/lib/bill-history-groups";
import {
  resolveStaffBillMiniIcon,
  resolveStaffBillRowIcon,
  staffBillDisplayText,
} from "@/lib/staff-bill-icons";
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
      {[
        ...BILL_HISTORY_GROUPS,
        { id: "other" as const, title: "อื่นๆ", shortTitle: "อื่นๆ", color: "var(--dom-system)", icon: "staff-pos" as const },
      ].map((group) => {
        const groupRows = sortBillHistoryRows(
          rows.filter((row) => classifyBillHistoryRow(row.item, row.bill) === group.id),
        );
        if (groupRows.length === 0) return null;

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
                  {groupRows.length} รายการ · {group.shortTitle}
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
              {groupRows.map((row) => {
                const editable = Boolean(
                  canEdit && onEditRow && (row.item.id != null || row.item.orderCode),
                );
                const rowIcon = resolveStaffBillRowIcon(row.item, row.bill, group.id);
                const title = staffBillDisplayText(row.bill.billCode ?? row.item.label);
                const when = fmtBillDateTime(row.item.at);
                return (
                  <li
                    key={row.item.key}
                    className="jg-bill-group-row sf-reveal p-3"
                    data-group={group.id}
                    data-payment={row.bill.paymentGroup}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2">
                        <img
                          src={rowIcon}
                          alt=""
                          width={28}
                          height={28}
                          loading="lazy"
                          decoding="async"
                          className="mt-0.5 size-7 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="jg-num text-[11px] font-bold text-[var(--jg-text-secondary)]">
                              #{row.seqNo}
                            </span>
                            <span className="jg-num text-[12px] font-semibold text-[var(--jg-text-primary)]">
                              {title}
                            </span>
                          </p>
                          {when ? (
                            <p className="sf-bill-when mt-0.5 font-sans text-[11px] font-semibold tabular-nums text-[var(--jg-text-primary)]">
                              {when}
                            </p>
                          ) : null}
                          <p className="mt-0.5 font-sans text-[11px] text-[var(--jg-text-secondary)]">
                            ผู้ทำรายการ {row.bill.actorName}
                            {row.bill.memberName ? ` · สมาชิก ${row.bill.memberName}` : ""}
                            {row.bill.vipTag ? ` · VIP ${row.bill.vipTag}` : ""}
                          </p>
                          <p className="font-sans text-[11px] text-[var(--jg-text-secondary)]">
                            {row.bill.paymentLabel}
                            {row.bill.paymentSubLabel ? ` · ${row.bill.paymentSubLabel}` : ""}
                            {row.item.area ? ` · ${staffBillDisplayText(row.item.area)}` : ""}
                          </p>
                        </div>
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
                    {(row.bill.priceOverrideNote ||
                      !row.item.counted ||
                      (row.item.kind === "expense" &&
                        (row.item.pocket === "advance" || row.item.pocket2 === "advance"))) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9">
                        {row.item.kind === "expense" &&
                          (row.item.pocket === "advance" || row.item.pocket2 === "advance") && (
                            <span className="rounded-full border border-[var(--jg-border)] px-2 py-px text-[10px] font-bold text-[var(--jg-text-secondary)]">
                              สำรอง {row.item.advancedBy || ""}{" "}
                              {row.item.advanceCleared ? "· คืนแล้ว" : "· รอคืน"}
                            </span>
                          )}
                        {!row.item.counted && (
                          <span className="rounded-full border border-[var(--jg-border)] px-2 py-px text-[10px] font-bold text-[var(--jg-text-secondary)]">
                            ผูกบิล
                          </span>
                        )}
                        {row.bill.priceOverrideNote && (
                          <span className="rounded-full border border-[var(--jg-gold-line,rgba(255,196,0,0.42))] px-2 py-px text-[10px] font-bold text-[var(--jg-text-primary)]">
                            {row.bill.priceOverrideNote}
                          </span>
                        )}
                      </div>
                    )}
                    {row.bill.lines.length > 0 && (
                      <ul className="mt-2 grid gap-1.5 pl-9">
                        {row.bill.lines.map((line, index) => {
                          const lineIcon = resolveStaffBillMiniIcon(line.rawName, line.id);
                          const lineTotal =
                            typeof line.price === "number" && line.price > 0
                              ? line.price * line.qty
                              : null;
                          return (
                            <li
                              key={`${line.rawName}-${index}`}
                              className="flex items-start justify-between gap-2 text-[11px]"
                            >
                              <span className="flex min-w-0 items-start gap-1.5">
                                <img
                                  src={lineIcon}
                                  alt=""
                                  width={20}
                                  height={20}
                                  loading="lazy"
                                  decoding="async"
                                  className="mt-0.5 size-5 shrink-0 object-contain"
                                />
                                <span className="text-[var(--jg-text-primary)]">
                                  {staffBillDisplayText(line.shortName)}
                                </span>
                              </span>
                              <span className="jg-num shrink-0 text-[var(--jg-text-secondary)]">
                                {lineTotal != null ? `${baht(lineTotal)} · ` : ""}×{line.qty}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {row.bill.cleanRemark && (
                      <p className="mt-2 pl-9 font-sans text-[11px] text-[var(--jg-text-secondary)]">
                        {staffBillDisplayText(row.bill.cleanRemark)}
                      </p>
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
