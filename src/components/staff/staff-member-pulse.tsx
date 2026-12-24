import type { StaffDashboardData } from "@/lib/ops-api";
import { Crown, Sparkles } from "@/components/staff/StaffLucide3DBridge";

const CLOCK_FMT = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});
const SHORT_DATE_FMT = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

/** Postgres `timestamptz::text` uses a space separator and a `+00` offset — normalize for Date.parse. */
function parseTimestamp(raw: string | null): Date | null {
  if (!raw) return null;
  const normalized = raw.trim().replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

function formatWhen(raw: string | null, withDate = false): string {
  const date = parseTimestamp(raw);
  if (!date) return "—";
  return (withDate ? SHORT_DATE_FMT : CLOCK_FMT).format(date);
}

const KIND_LABEL: Record<string, string> = { kratom: "กระท่อม", cannabis: "กัญชา" };

const ACTION_META: Record<string, { label: string; tone: "in" | "out" | "adjust" }> = {
  stamp: { label: "ปั๊มแต้ม", tone: "in" },
  redeem: { label: "แลกแต้ม", tone: "out" },
  adjust: { label: "ปรับแต้ม", tone: "adjust" },
};

const TONE_CLASS: Record<"in" | "out" | "adjust", string> = {
  in: "text-[#00E676]",
  out: "text-[#FFC400]",
  adjust: "text-[#38BDF8]",
};

export interface StaffMemberPulseProps {
  dash: StaffDashboardData | null;
  /** Open that member's card in the member console (ปั๊มแต้ม / แลกแต้ม). */
  onPickMember?: (code: string) => void;
  /** Open the member console without preselecting anyone. */
  onOpenMembers?: () => void;
}

/**
 * Member & stamp activity from the real dashboard data (`staffDashboard`):
 * today's stamps/redeems, total members, top members and the latest stamp events.
 * Tapping a top member opens their card in the member console.
 */
export function StaffMemberPulse({ dash, onPickMember, onOpenMembers }: StaffMemberPulseProps) {
  const topMembers = dash?.topMembers ?? [];
  const recentEvents = dash?.recentEvents ?? [];
  const stats = [
    { id: "stamps", label: "แต้มวันนี้", value: dash?.todayStamps ?? 0, color: "#A6FF00" },
    { id: "redeems", label: "แลกแต้มวันนี้", value: dash?.todayRedeems ?? 0, color: "#FFC400" },
    { id: "members", label: "สมาชิกทั้งหมด", value: dash?.totalMembers ?? 0, color: "#38BDF8" },
  ] as const;

  return (
    <div id="staff-member-pulse" className="grid min-w-0 gap-2.5">
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.id} className="min-w-0 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-1.5">
            <p className="text-[10px] leading-tight font-bold text-[var(--fy-fg-m)]">{s.label}</p>
            <p className="mt-0.5 truncate font-mono text-base font-black tabular-nums" style={{ color: s.color }}>
              {s.value.toLocaleString("th-TH")}
            </p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
            <Crown size={14} />
            <span>สมาชิก VIP แต้มสูงสุด</span>
          </h3>
          {onOpenMembers && (
            <button
              type="button"
              id="member-pulse-open-console"
              onClick={onOpenMembers}
              className="inline-flex min-h-7 items-center rounded-full border border-[#FFC400]/45 bg-[#FFC400]/10 px-2 text-[10.5px] font-extrabold text-[#FFC400] transition active:scale-95"
            >
              เปิดบัตรสมาชิก &amp; ตอกแต้ม
            </button>
          )}
        </div>
        {topMembers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--fy-border)] px-3 py-3 text-center text-[11px] font-semibold text-[var(--fy-fg-m)]">
            ยังไม่มีสมาชิกในระบบ — เปิดหน้าสมาชิกเพื่อสมัครและเริ่มสะสมแต้ม
          </p>
        ) : (
          <ul className="grid gap-1.5">
            {topMembers.slice(0, 5).map((m, i) => (
              <li key={m.memberCode}>
                <button
                  type="button"
                  disabled={!onPickMember}
                  onClick={() => onPickMember?.(m.lookupKey || m.memberCode)}
                  aria-label={`เปิดบัตรสมาชิก ${m.memberCode} แต้มสะสม ${m.totalStamps}`}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-1.5 text-left transition hover:border-[#00E676]/60 active:scale-[0.99] disabled:opacity-70"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-[#FFC400]/35 bg-[#FFC400]/15 font-mono text-[11px] font-black text-[#FFC400]">
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[var(--fy-fg)]">{m.memberCode}</span>
                      <span className="block truncate text-[10px] font-semibold text-[var(--fy-fg-m)]">
                        แต้มสะสม {m.totalStamps.toLocaleString("th-TH")} · กระท่อม{" "}
                        {m.kratomPoints.toLocaleString("th-TH")} · กัญชา {m.cannabisPoints.toLocaleString("th-TH")}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--fy-fg-m)]">
                    {formatWhen(m.lastAt, true)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--fy-fg)]">
          <Sparkles size={14} />
          <span>ความเคลื่อนไหวแต้มล่าสุด</span>
        </h3>
        {recentEvents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--fy-border)] px-3 py-2.5 text-center text-[11px] font-semibold text-[var(--fy-fg-m)]">
            ยังไม่มีการตอกหรือแลกแต้มวันนี้
          </p>
        ) : (
          <ul className="grid gap-1">
            {recentEvents.slice(0, 5).map((ev) => {
              const meta = ACTION_META[ev.action] ?? { label: ev.action, tone: "adjust" as const };
              const sign = ev.delta > 0 ? "+" : "";
              return (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-1 text-[11px]"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-bold text-[var(--fy-fg)]">{ev.memberCode}</span>
                    <span className="shrink-0 text-[10px] font-semibold text-[var(--fy-fg-m)]">
                      {meta.label} {KIND_LABEL[ev.kind] ?? ev.kind}
                      {ev.staffLabel ? ` · ${ev.staffLabel}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className={`font-mono text-[11px] font-black tabular-nums ${TONE_CLASS[meta.tone]}`}>
                      {sign}
                      {ev.delta}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-[var(--fy-fg-m)]">
                      {formatWhen(ev.createdAt)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
