import type { FeedItem } from "@/lib/ledger-api";
import { fmtBillClock, type StructuredBillView } from "@/lib/bill-format";
import { badgeIconSrc } from "@/lib/badge-icons";
import { BILL_HISTORY_GROUPS, classifyBillHistoryRow } from "@/lib/bill-history-groups";
import { JaguarMiniIcon } from "@/components/ui/jaguar-mini-icon";
import { BillChannelIcon } from "@/components/ui/bill-channel-icon";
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
      <div id="tx-grouped-history" className="mt-3 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--jg-border)] bg-[var(--jg-card)] py-8 text-center">
        <JaguarMiniIcon
          name="empty orders"
          src={JAGUAR_EMPTY_STATE_ASSETS.emptyOrders}
          size="empty"
          alt=""
        />
        <p className="font-sans text-xs text-[var(--jg-text-secondary)]">{emptyText}</p>
      </div>
    );
  }

  return (
    <div id="tx-grouped-history" className="mt-3 grid gap-3">
      {BILL_HISTORY_GROUPS.map((group) => {
        const groupRows = rows.filter((row) => classifyBillHistoryRow(row.item, row.bill) === group.id);
        return (
          <section
            key={group.id}
            id={`tx-group-${group.id}`}
            className="jg-card overflow-hidden !p-0"
            style={{ borderLeft: `3px solid ${group.color}` }}
          >
            <header className="flex items-center gap-3 border-b border-[var(--jg-border)] bg-[var(--jg-card-elevated)] p-3">
              <JaguarMiniIcon
                name={group.title}
                src={badgeIconSrc(group.icon)}
                size="thumb"
                alt=""
                className="!size-11"
              />
              <div className="min-w-0 flex-1">
                <h3 className="jg-heading truncate text-sm font-semibold text-[var(--jg-text-primary)]">{group.title}</h3>
                <p className="font-sans text-[11px] text-[var(--jg-text-secondary)]">{groupRows.length} รายการ</p>
              </div>
              <span className="jg-pill shrink-0" style={{ color: group.color, borderColor: group.color }}>
                {groupRows.length}
              </span>
            </header>
            {groupRows.length === 0 ? (
              <p className="p-3 font-sans text-[11px] text-[var(--jg-text-muted)]">ไม่มีรายการในกลุ่มนี้</p>
            ) : (
              <ul className="divide-y divide-[var(--jg-border)]">
                {groupRows.map((row) => {
                  const editable = canEdit && onEditRow && (row.item.id != null || row.item.orderCode);
                  const firstLine = row.bill.lines[0];
                  return (
                    <li key={row.item.key} className="jg-bill-row p-3" data-group={group.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <BillChannelIcon group={row.bill.paymentGroup} size="chip" className="shrink-0" />
                          <span className="jg-num shrink-0 text-[11px] font-bold text-[var(--jg-text-secondary)]">#{row.seqNo}</span>
                          <span className="jg-num truncate text-[11px] text-[var(--jg-text-secondary)]">{row.bill.billCode ?? row.item.label}</span>
                          <span className="jg-num shrink-0 text-[11px] text-[var(--jg-text-secondary)]">{fmtBillClock(row.item.at)} น.</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="jg-num text-sm font-bold" style={{ color: group.color }}>
                            {row.item.kind === "expense" ? "−" : "+"}{baht(row.item.amount)}
                          </span>
                          {editable && (
                            <button
                              type="button"
                              className="jg-btn jg-btn--ghost min-h-8 rounded-lg px-2 text-[11px]"
                              onClick={() => onEditRow(row)}
                            >
                              แก้
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 flex min-w-0 items-center gap-2">
                        <JaguarMiniIcon
                          name={row.item.label}
                          src={firstLine?.iconSrc}
                          size="nav"
                          alt=""
                        />
                        <span className="truncate font-sans text-xs font-semibold text-[var(--jg-text-primary)]">{row.item.label}</span>
                        <span
                          className="jg-pill ml-auto shrink-0 px-1.5 py-0.5 text-[10px]"
                          style={{ color: group.color, borderColor: group.color }}
                        >
                          {row.bill.paymentLabel}
                        </span>
                      </div>
                      {row.bill.lines.length > 0 && (
                        <ul className="mt-2 grid gap-1 pl-7">
                          {row.bill.lines.map((line, index) => (
                            <li key={`${line.rawName}-${index}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <JaguarMiniIcon name={line.rawName} src={line.iconSrc} size="chip" alt="" />
                                <span className="truncate text-[var(--jg-text-secondary)]">{line.shortName}</span>
                              </span>
                              <span className="jg-num shrink-0 text-[var(--jg-text-secondary)]">×{line.qty}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
