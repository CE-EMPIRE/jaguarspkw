import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readStaffSession } from "@/components/staff-gate";
import { StaffSubpage, StaffSubpageNotice } from "@/components/staff/staff-subpage";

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

  if (!isOwner) return <StaffSubpage title="บัญชีพนักงาน" lead="หน้านี้สำหรับเจ้าของร้านเท่านั้น" />;

  const addAccount = async () => {
    if (!form.name.trim() || !/^\d{4,12}$/.test(form.pin)) {
      setError("กรอกชื่อผู้ใช้ (2-40 ตัวอักษร) และ PIN ตัวเลข 4-12 หลัก");
      return;
    }
    const done = await api("POST", { name: form.name, pin: form.pin, role: form.role }, `เพิ่มบัญชี ${form.name.trim()} แล้ว`);
    if (done) setForm({ name: "", pin: "", role: "staff" });
  };

  return (
    <StaffSubpage
      title="บัญชีพนักงาน"
      lead="แต่ละคนเข้าหลังบ้านด้วยชื่อและ PIN ของตัวเอง ปิดใช้งานหรือเปลี่ยน PIN ได้ทุกเมื่อ"
    >
      <StaffSubpageNotice error={error} ok={ok} />

      <form
        className="ssp-card"
        onSubmit={(e) => {
          e.preventDefault();
          void addAccount();
        }}
      >
        <h2>เพิ่มบัญชีใหม่</h2>
        <div className="ssp-form">
          <label className="ssp-field">
            <span>ชื่อผู้ใช้</span>
            <input
              type="text"
              value={form.name}
              autoComplete="off"
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>
          <label className="ssp-field">
            <span>PIN ตัวเลข 4-12 หลัก</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={form.pin}
              onChange={(e) => setForm((f) => ({ ...f, pin: e.target.value.replace(/\D/g, "").slice(0, 12) }))}
            />
          </label>
          <label className="ssp-field">
            <span>สิทธิ์</span>
            <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
              <option value="staff">พนักงาน</option>
              <option value="owner">เจ้าของ</option>
            </select>
          </label>
          <button type="submit" disabled={busy} className="ssp-btn" data-tone="main">
            เพิ่มบัญชี
          </button>
        </div>
      </form>

      {accounts === null && !error && <p className="ssp-empty">กำลังโหลด...</p>}
      {accounts !== null && accounts.length === 0 && (
        <p className="ssp-empty">ยังไม่มีบัญชี คนแรกที่เข้าหน้าหลังบ้านด้วยชื่อและ PIN จะเป็นเจ้าของอัตโนมัติ</p>
      )}
      <ul className="ssp-list" aria-label="บัญชีทั้งหมด">
        {(accounts ?? []).map((a) => {
          const pin = rowPins[a.id] ?? "";
          return (
            <li key={a.id} className="ssp-card" data-off={a.active ? undefined : "true"}>
              <div className="ssp-row">
                <b className="ssp-name">{a.name}</b>
                <span className="ssp-tag" data-tone={a.role === "owner" ? "gold" : "green"}>
                  {a.role === "owner" ? "เจ้าของ" : "พนักงาน"}
                </span>
                {!a.active && (
                  <span className="ssp-tag" data-tone="coral">
                    ปิดใช้งานอยู่
                  </span>
                )}
              </div>
              <form
                className="ssp-pin"
                onSubmit={(e) => {
                  e.preventDefault();
                  void api("PATCH", { id: a.id, pin }, `ตั้ง PIN ใหม่ของ ${a.name} แล้ว`);
                }}
              >
                <label className="ssp-field">
                  <span>ตั้ง PIN ใหม่</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="4-12 หลัก"
                    value={pin}
                    onChange={(e) =>
                      setRowPins((prev) => ({ ...prev, [a.id]: e.target.value.replace(/\D/g, "").slice(0, 12) }))
                    }
                    aria-label={`PIN ใหม่ของ ${a.name}`}
                  />
                </label>
                <button type="submit" disabled={busy || !/^\d{4,12}$/.test(pin)} className="ssp-btn" data-tone="blue">
                  บันทึก PIN
                </button>
              </form>
              <div className="ssp-row">
                <button
                  type="button"
                  disabled={busy}
                  className="ssp-btn"
                  onClick={() =>
                    void api(
                      "PATCH",
                      { id: a.id, role: a.role === "owner" ? "staff" : "owner" },
                      `เปลี่ยนสิทธิ์ ${a.name} แล้ว`,
                    )
                  }
                >
                  {a.role === "owner" ? "เปลี่ยนเป็นพนักงาน" : "เปลี่ยนเป็นเจ้าของ"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="ssp-btn"
                  data-tone={a.active ? "coral" : "main"}
                  onClick={() =>
                    void api(
                      "PATCH",
                      { id: a.id, active: !a.active },
                      a.active ? `ปิดใช้งาน ${a.name} แล้ว` : `เปิดใช้งาน ${a.name} แล้ว`,
                    )
                  }
                >
                  {a.active ? "ปิดใช้งาน" : "เปิดใช้งาน"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </StaffSubpage>
  );
}
