import { useQuery } from "@tanstack/react-query";
import { staffSystemHealth } from "@/lib/admin-api";

const JOB_LABEL: Record<string, string> = {
  daily_summary: "ส่งสรุปยอดประจำวัน (21:00 น.)",
  unclosed_shift: "เตือนกะที่ยังไม่ปิด",
};

/** "3 นาทีที่แล้ว", "5 ชั่วโมงที่แล้ว". */
export function agoThai(iso: string | null, nowMs = Date.now()): string {
  if (!iso) return "ยังไม่เคย";
  const min = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 60_000));
  if (min < 1) return "เมื่อกี้";
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} ชั่วโมงที่แล้ว`;
  return `${Math.floor(h / 24)} วันที่แล้ว`;
}

function Dot({ tone }: { tone: "ok" | "warn" | "bad" }) {
  const c = tone === "ok" ? "#a6ff00" : tone === "warn" ? "#ffc400" : "#ff6b5e";
  return <i aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />;
}

/** Back-office health: tells the owner whether the scheduled work and the shift are really running. */
export function SystemHealthCard({ token }: { token: string }) {
  const { data, isError } = useQuery({
    queryKey: ["staff", "system-health"],
    queryFn: () => staffSystemHealth({ data: { token } }),
    enabled: Boolean(token),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  if (isError) {
    return (
      <section className="kit-card p-3.5 text-[13px]" data-system-health="error">
        โหลดสถานะระบบไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง
      </section>
    );
  }
  if (!data) return null;

  const now = Date.parse(data.nowIso);
  const sched = data.scheduler;
  const rows: { key: string; tone: "ok" | "warn" | "bad"; title: string; detail: string }[] = [
    {
      key: "scheduler",
      tone: sched.alive ? "ok" : "bad",
      title: sched.alive ? "ตัวตั้งเวลาทำงานอยู่" : "ตัวตั้งเวลาเงียบไปนานผิดปกติ",
      detail: sched.lastTickAt
        ? `เช็กล่าสุด ${agoThai(sched.lastTickAt, now)}${sched.alive ? "" : " · สรุปยอดและแจ้งเตือนอัตโนมัติจะไม่ส่งจนกว่าจะกลับมา"}`
        : "ยังไม่เคยมีการเรียกตัวตั้งเวลา · สรุปยอดและแจ้งเตือนอัตโนมัติยังไม่ทำงาน",
    },
    ...Object.keys(JOB_LABEL).map((name) => {
      const j = data.jobs.find((x) => x.name === name);
      const tone: "ok" | "warn" | "bad" =
        j?.status === "error" ? "bad" : j?.status === "running" || j?.status === "skipped" ? "warn" : "ok";
      const detail = !j
        ? "ยังไม่เคยทำงาน · จะทำงานเมื่อถึงเวลา"
        : j.status === "skipped"
          ? `ข้ามไป: ${j.error ?? "ไม่มีอะไรให้ส่ง"}`
          : j.status === "error"
            ? `ล่าสุดไม่สำเร็จ${j.error ? `: ${j.error}` : ""} · สำเร็จครั้งสุดท้าย ${agoThai(j.lastOkAt, now)}`
          : `สำเร็จล่าสุด ${agoThai(j.lastOkAt, now)}`;
      return { key: name, tone, title: JOB_LABEL[name], detail };
    }),
    {
      key: "shift",
      tone: data.shift.overdue ? "warn" : "ok",
      title: data.shift.overdue ? "กะเปิดค้างนาน" : "กะปัจจุบัน",
      detail: data.shift.sinceIso
        ? `เปิดมา ${Math.floor(data.shift.hours)} ชั่วโมง · ปิดกะล่าสุด ${agoThai(data.lastCloseAt, now)}`
        : "ยังไม่มีรายการในกะนี้",
    },
    {
      key: "orders",
      tone: "ok",
      title: "บิลล่าสุด",
      detail: agoThai(data.lastOrderAt, now),
    },
    {
      key: "bot",
      tone: data.telegramLinked > 0 ? "ok" : "warn",
      title: "แจ้งเตือน Telegram",
      detail: data.telegramLinked > 0 ? `ส่งถึง ${data.telegramLinked} แชต` : "ยังไม่มีแชตที่เปิดรับแจ้งเตือน",
    },
  ];

  return (
    <section className="kit-card grid gap-2 p-3.5" data-system-health="ok" aria-label="สถานะระบบ">
      <h3 className="text-[15px] font-bold">สถานะระบบ</h3>
      <ul className="grid gap-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-2.5 text-[13px] leading-snug" data-health-row={r.key} data-tone={r.tone}>
            <span className="mt-1"><Dot tone={r.tone} /></span>
            <span className="min-w-0">
              <b className="block text-[13.5px]">{r.title}</b>
              <span className="opacity-80">{r.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
