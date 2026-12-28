import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readStaffSession } from "@/components/staff-gate";

type Account = {
  id: number;
  name: string;
  role: "owner" | "staff";
  active: boolean;
  created_at: string;
  updated_at: string;
};

export const Route = createFileRoute("/staff-accounts")({
  head: () => ({
    meta: [{ title: "จัดการบัญชีพนักงาน · JAGUAR SPK" }, { name: "robots", content: "noindex" }],
  }),
  component: StaffAccountsPage,
});

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}

function StaffAccountsPage() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", pin: "", role: "staff" });
  const [rowPins, setRowPins] = useState<Record<number, string>>({});

  const session = readStaffSession();
  const isOwner = session?.role === "owner";

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff-accounts", { credentials: "include" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; accounts?: Account[]; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "โหลดรายชื่อไม่สำเร็จ");
      setAccounts(data.accounts ?? []);
    } catch (e) {
      setError(msgOf(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (isOwner) void load();
  }, [isOwner, load]);

  useEffect(() => {
    if (!ok) return;
    const id = window.setTimeout(() => setOk(null), 2400);
    return () => window.clearTimeout(id);
  }, [ok]);

  const api = async (method: "POST" | "PATCH", body: unknown, successMsg: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff-accounts", {
        method,
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "ไม่สำเร็จ");
      setOk(successMsg);
      await load();
      return true;
    } catch (e) {
      setError(msgOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!session) return null; // StaffGate shows the login screen on this path.

  if (!isOwner) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#050816] p-6 text-center text-sm font-bold text-[#9AB0A8]">
        หน้านี้สำหรับเจ้าของร้านเท่านั้น
      </div>
    );
  }

  const addAccount = async () => {
    if (!form.name.trim() || !/^\d{4,12}$/.test(form.pin)) {
      setError("กรอกชื่อผู้ใช้ (2-40 ตัวอักษร) และ PIN ตัวเลข 4-12 หลัก");
      return;
    }
    const done = await api("POST", { name: form.name, pin: form.pin, role: form.role }, `เพิ่มบัญชี ${form.name.trim()} แล้ว`);
    if (done) setForm({ name: "", pin: "", role: "staff" });
  };

  return (
    <div className="min-h-dvh bg-[#050816] px-4 py-8 text-[#F1F6F4]">
      <div className="mx-auto w-full max-w-2xl">
        <a href="/staff" className="text-xs font-bold text-[#9AB0A8] no-underline hover:text-[#A6FF00]">
          ← กลับหลังบ้าน
        </a>
        <h1 className="mt-2 font-display text-2xl font-bold text-white">จัดการบัญชีพนักงาน</h1>
        <p className="mt-1 text-xs font-medium text-[#9AB0A8]">
          แต่ละคนล็อกอินหน้า /staff ด้วยชื่อผู้ใช้ + PIN ของตัวเอง · ปิดใช้งานได้รายคน · เปลี่ยน PIN ได้ทุกเมื่อ
        </p>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-rose-500/45 bg-rose-500/15 p-2.5 text-xs font-bold text-rose-200">
            {error}
          </p>
        )}
        {ok && (
          <p role="status" className="mt-4 rounded-xl border border-[#A6FF00]/45 bg-[#A6FF00]/10 p-2.5 text-xs font-bold text-[#A6FF00]">
            {ok}
          </p>
        )}

        <div className="mt-5 rounded-2xl border border-[#00A651]/35 bg-[#0D1F10] p-4">
          <p className="text-sm font-bold text-white">เพิ่มบัญชีใหม่</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="ชื่อผู้ใช้"
              className="rounded-xl border border-[#00A651]/40 bg-[#050816] px-3 py-2 text-sm text-white outline-none focus:border-[#A6FF00]"
            />
            <input
              type="text"
              inputMode="numeric"
              value={form.pin}
              onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, "").slice(0, 12) }))}
              placeholder="PIN 4-12 หลัก"
              className="rounded-xl border border-[#00A651]/40 bg-[#050816] px-3 py-2 text-sm tabular-nums text-white outline-none focus:border-[#A6FF00]"
            />
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className="rounded-xl border border-[#00A651]/40 bg-[#050816] px-3 py-2 text-sm text-white outline-none focus:border-[#A6FF00]"
              aria-label="สิทธิ์"
            >
              <option value="staff">พนักงาน</option>
              <option value="owner">เจ้าของ</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void addAccount()}
              className="rounded-xl border border-[#A6FF00]/55 bg-[#A6FF00] px-4 py-2 text-sm font-extrabold text-[#050816] transition active:scale-95 disabled:opacity-50"
            >
              เพิ่มบัญชี
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#00A651]/35 bg-[#0D1F10]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#00A651]/25 text-[11px] font-extrabold text-[#9AB0A8]">
                <th className="px-3 py-2">ชื่อผู้ใช้</th>
                <th className="px-3 py-2">สิทธิ์</th>
                <th className="px-3 py-2">สถานะ</th>
                <th className="px-3 py-2">PIN ใหม่</th>
                <th className="px-3 py-2">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {(accounts ?? []).map((a) => (
                <tr key={a.id} className="border-b border-[#00A651]/15 last:border-0">
                  <td className="px-3 py-2.5 font-bold text-white">{a.name}</td>
                  <td className="px-3 py-2.5">
                    <span className={a.role === "owner" ? "font-bold text-[#FFC400]" : "font-bold text-[#00A651]"}>
                      {a.role === "owner" ? "เจ้าของ" : "พนักงาน"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={a.active ? "font-bold text-[#A6FF00]" : "font-bold text-[#FF453A]"}>
                      {a.active ? "ใช้งาน" : "ปิดใช้งาน"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={rowPins[a.id] ?? ""}
                      onChange={(e) =>
                        setRowPins((prev) => ({ ...prev, [a.id]: e.target.value.replace(/\D/g, "").slice(0, 12) }))
                      }
                      placeholder="ตัวเลข 4-12 หลัก"
                      className="w-32 rounded-xl border border-[#00A651]/40 bg-[#050816] px-2.5 py-1.5 text-xs tabular-nums text-white outline-none focus:border-[#A6FF00]"
                      aria-label={`PIN ใหม่ของ ${a.name}`}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy || !/^\d{4,12}$/.test(rowPins[a.id] ?? "")}
                        onClick={() => void api("PATCH", { id: a.id, pin: rowPins[a.id] }, `ตั้ง PIN ใหม่ของ ${a.name} แล้ว`)}
                        className="rounded-lg border border-[#0088FF]/55 bg-[#0088FF]/15 px-2.5 py-1 text-[11px] font-bold text-[#8FD3FF] transition active:scale-95 disabled:opacity-40"
                      >
                        บันทึก PIN
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void api(
                            "PATCH",
                            { id: a.id, role: a.role === "owner" ? "staff" : "owner" },
                            `เปลี่ยนสิทธิ์ ${a.name} แล้ว`,
                          )
                        }
                        className="rounded-lg border border-[#FFC400]/55 bg-[#FFC400]/10 px-2.5 py-1 text-[11px] font-bold text-[#FFC400] transition active:scale-95 disabled:opacity-40"
                      >
                        เปลี่ยนสิทธิ์
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void api(
                            "PATCH",
                            { id: a.id, active: !a.active },
                            a.active ? `ปิดใช้งาน ${a.name} แล้ว` : `เปิดใช้งาน ${a.name} แล้ว`,
                          )
                        }
                        className="rounded-lg border border-[#FF453A]/55 bg-[#FF453A]/10 px-2.5 py-1 text-[11px] font-bold text-[#FF9B94] transition active:scale-95 disabled:opacity-40"
                      >
                        {a.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {accounts !== null && accounts.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-xs text-[#9AB0A8]">
                    ยังไม่มีบัญชีในระบบ (คนแรกที่ล็อกอินหน้า /staff ด้วยชื่อ + PIN จะเป็นเจ้าของอัตโนมัติ)
                  </td>
                </tr>
              )}
              {accounts === null && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-xs text-[#9AB0A8]">
                    กำลังโหลด...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
