import { isStampReturn, STAMP_RETURN_LABEL } from "@/lib/member-helpers";
import type { CSSProperties } from "react";
import type { StaffDashboardData } from "@/lib/ops-api";
import { Crown, Sparkles } from "@/components/staff/StaffLucide3DBridge";
import { StaffLiveEmpty } from "@/components/staff/staff-live-empty";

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

const KIND_LABEL: Record<string, string> = { kratom: "น้ำสมุนไพร", cannabis: "ดอกคัดเกรด" };

const ACTION_META: Record<string, { label: string; tone: "in" | "out" | "adjust" }> = {
  stamp: { label: "ปั๊มแต้ม", tone: "in" },
  redeem: { label: "แลกแต้ม", tone: "out" },
  adjust: { label: "ปรับแต้ม", tone: "adjust" },
};

const TONE_CLASS: Record<"in" | "out" | "adjust", string> = {
  in: "dash-income",
  out: "dash-gold",
  adjust: "dash-info",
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
    { id: "stamps", label: "แต้มวันนี้", value: dash?.todayStamps ?? 0, cls: "dash-income" },
    { id: "redeems", label: "แลกแต้มวันนี้", value: dash?.todayRedeems ?? 0, cls: "dash-gold" },
    { id: "members", label: "สมาชิกทั้งหมด", value: dash?.totalMembers ?? 0, cls: "dash-info" },
  ] as const;

  return (
    <div id="staff-member-pulse" className="grid min-w-0 gap-4">
      <div className="grid grid-cols-3 gap-2">
        {stats.map((s, i) => (
          <div
            key={s.id}
            className="dash-inset sf-reveal min-w-0 px-2.5 py-2"
            style={{ "--i": i } as CSSProperties}
          >
            <p className="dash-sub !text-[11px] leading-tight">{s.label}</p>
            <p className={`dash-num mt-1 truncate text-lg font-extrabold leading-none ${s.cls}`}>
              {s.value.toLocaleString("th-TH")}
            </p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="dash-label inline-flex items-center gap-1.5 text-[var(--dash-text)]">
            <Crown size={14} className="dash-gold" />
            <span>สมาชิก VIP แต้มสูงสุด</span>
          </h3>
          {onOpenMembers && (
            <button
              type="button"
              id="member-pulse-open-console"
              onClick={onOpenMembers}
              className="dash-btn dash-btn-sm"
            >
              เปิดบัตรสมาชิก
            </button>
          )}
        </div>
        {topMembers.length === 0 ? (
          <StaffLiveEmpty
            variant="member"
            tone="amber"
            title="ยังไม่มีสมาชิกในระบบ"
            hint="เปิดบัตรสมาชิกคนแรก แล้วอันดับแต้มจะขึ้นที่นี่"
          />
        ) : (
          <ul className="grid gap-1.5">
            {topMembers.slice(0, 5).map((m, i) => (
              <li key={m.memberCode}>
                <button
                  type="button"
                  disabled={!onPickMember}
                  onClick={() => onPickMember?.(m.lookupKey || m.memberCode)}
                  aria-label={`เปิดบัตรสมาชิก ${m.memberCode} แต้มสะสม ${m.totalStamps}`}
                  className="dash-row !bg-[var(--dash-inset)] disabled:opacity-60"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="dash-rank">{i + 1}</span>
                    <span className="min-w-0 text-left">
                      <span className="dash-num block truncate text-[13px] font-bold">{m.memberCode}</span>
                      <span className="dash-sub block truncate !text-[11px]">
                        แต้ม {m.totalStamps.toLocaleString("th-TH")} · น้ำสมุนไพร{" "}
                        {m.kratomPoints.toLocaleString("th-TH")} · ดอกคัดเกรด {m.cannabisPoints.toLocaleString("th-TH")}
                      </span>
                    </span>
                  </span>
                  <span className="dash-num dash-muted shrink-0 text-[11px]">{formatWhen(m.lastAt, true)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="dash-label mb-2 inline-flex items-center gap-1.5 text-[var(--dash-text)]">
          <Sparkles size={14} className="dash-gold" />
          <span>ความเคลื่อนไหวแต้มล่าสุด</span>
        </h3>
        {recentEvents.length === 0 ? (
          <StaffLiveEmpty
            variant="stamp"
            rows={2}
            title="ยังไม่มีการตอกหรือแลกแต้มวันนี้"
            hint="ทุกครั้งที่ตอกหรือแลกแต้ม รายการจะไหลเข้าที่นี่"
          />
        ) : (
          <ul className="grid gap-1.5">
            {recentEvents.slice(0, 5).map((ev) => {
              const meta = isStampReturn(ev) ? { label: STAMP_RETURN_LABEL, tone: "adjust" as const } : ACTION_META[ev.action] ?? { label: ev.action, tone: "adjust" as const };
              const sign = ev.delta > 0 ? "+" : "";
              return (
                <li
                  key={ev.id}
                  className="dash-inset flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="dash-num truncate text-[13px] font-bold">{ev.memberCode}</span>
                    <span className="dash-sub truncate !text-[11px]">
                      {meta.label} {KIND_LABEL[ev.kind] ?? ev.kind}
                      {ev.staffLabel ? ` · ${ev.staffLabel}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={`dash-num text-[13px] font-extrabold ${TONE_CLASS[meta.tone]}`}>
                      {sign}
                      {ev.delta}
                    </span>
                    <span className="dash-num dash-sub !text-[11px]">{formatWhen(ev.createdAt)}</span>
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
