import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readStaffSession } from "@/components/staff-gate";

type PipedreamAccount = Record<string, unknown> & { id?: string };

export const Route = createFileRoute("/integrations")({
  head: () => ({
    meta: [
      { title: "เชื่อมต่อแอปภายนอก · JAGUAR SPK" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: IntegrationsPage,
});

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}

function accountLabel(a: PipedreamAccount): string {
  const app = a.app as Record<string, unknown> | undefined;
  const slug = app?.name_slug ?? app?.name;
  if (typeof slug === "string" && slug) return slug;
  if (typeof a.name === "string" && a.name) return a.name;
  return typeof a.id === "string" ? a.id : "บัญชีที่เชื่อมต่อแล้ว";
}

function IntegrationsPage() {
  const [accounts, setAccounts] = useState<PipedreamAccount[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const session = readStaffSession();
  const isOwner = session?.role === "owner";

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/pipedream", { credentials: "include" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        accounts?: PipedreamAccount[];
        error?: string;
      };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "โหลดรายการเชื่อมต่อไม่สำเร็จ");
      setAccounts(data.accounts ?? []);
    } catch (e) {
      setError(msgOf(e));
      setAccounts([]);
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

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/pipedream", { method: "POST", credentials: "include" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        connectLinkUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.connectLinkUrl) {
        throw new Error(data.error ?? "สร้างลิงก์เชื่อมต่อไม่สำเร็จ");
      }
      setOk("เปิดหน้าเชื่อมต่อแล้ว เมื่อเชื่อมต่อเสร็จกดรีเฟรชรายการ");
      window.open(data.connectLinkUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(msgOf(e));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/pipedream", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "ยกเลิกการเชื่อมต่อไม่สำเร็จ");
      setOk("ยกเลิกการเชื่อมต่อแล้ว");
      await load();
    } catch (e) {
      setError(msgOf(e));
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

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl bg-[#050816] p-4 pb-24 text-[#F4F9F5]">
      <h1 className="mt-4 text-2xl font-extrabold">เชื่อมต่อแอปภายนอก</h1>
      <p className="mt-2 text-sm text-[#9CB3A4]">
        เชื่อมต่อบัญชีแอปต่าง ๆ (เช่น LINE, Slack, Google Sheets) ผ่าน Pipedream Connect
        เพื่อให้ระบบใช้งานแทนคุณได้โดยไม่ต้องเก็บรหัสผ่านใด ๆ
      </p>

      <button
        type="button"
        onClick={() => void connect()}
        disabled={busy}
        className="mt-4 w-full rounded-2xl bg-gradient-to-br from-[#A6FF00] to-[#3F7A00] py-3 text-base font-bold text-[#041208] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_18px_rgba(166,255,0,0.18)] disabled:opacity-50"
      >
        {busy ? "กำลังดำเนินการ..." : "+ เพิ่มการเชื่อมต่อ"}
      </button>

      {error ? (
        <p className="mt-3 rounded-xl bg-[#FF453A]/10 p-3 text-sm font-semibold text-[#FF453A]">{error}</p>
      ) : null}
      {ok ? (
        <p className="mt-3 rounded-xl bg-[#A6FF00]/10 p-3 text-sm font-semibold text-[#A6FF00]">{ok}</p>
      ) : null}

      <h2 className="mt-6 text-lg font-bold">การเชื่อมต่อที่ใช้งานอยู่</h2>
      {accounts === null ? (
        <p className="mt-2 text-sm text-[#9CB3A4]">กำลังโหลด...</p>
      ) : accounts.length === 0 ? (
        <p className="mt-2 text-sm text-[#9CB3A4]">ยังไม่มีการเชื่อมต่อ</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {accounts.map((a) => {
            const id = typeof a.id === "string" ? a.id : "";
            return (
              <li
                key={id || accountLabel(a)}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#0D1F10] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{accountLabel(a)}</p>
                  <p className="truncate text-xs text-[#9CB3A4]">{id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => id && void disconnect(id)}
                  disabled={busy || !id}
                  className="shrink-0 rounded-lg border border-[#FF453A]/40 px-3 py-1.5 text-xs font-bold text-[#FF453A] disabled:opacity-50"
                >
                  ยกเลิกเชื่อมต่อ
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={() => void load()}
        disabled={busy}
        className="mt-4 w-full rounded-xl border border-[#A6FF00]/30 py-2 text-sm font-bold text-[#A6FF00] disabled:opacity-50"
      >
        รีเฟรชรายการ
      </button>
    </main>
  );
}
