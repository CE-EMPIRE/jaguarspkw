import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { readStaffSession } from "@/components/staff-gate";
import { StaffSubpage, StaffSubpageNotice } from "@/components/staff/staff-subpage";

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
  if (e instanceof Error && e.message.includes("PIPEDREAM_")) {
    return "ร้านยังไม่ได้ตั้งค่าบริการ Pipedream จึงยังเชื่อมแอปไม่ได้";
  }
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

  if (!isOwner) return <StaffSubpage title="เชื่อมต่อแอปภายนอก" lead="หน้านี้สำหรับเจ้าของร้านเท่านั้น" />;

  return (
    <StaffSubpage
      title="เชื่อมต่อแอปภายนอก"
      lead="เชื่อมบัญชี LINE, Slack หรือ Google Sheets ผ่าน Pipedream โดยร้านไม่ต้องเก็บรหัสผ่าน"
    >
      <StaffSubpageNotice error={error} ok={ok} />
      <div className="ssp-row">
        <button type="button" onClick={() => void connect()} disabled={busy} className="ssp-btn" data-tone="main">
          {busy ? "กำลังดำเนินการ..." : "เพิ่มการเชื่อมต่อ"}
        </button>
        <button type="button" onClick={() => void load()} disabled={busy} className="ssp-btn">
          รีเฟรชรายการ
        </button>
      </div>

      <h2 className="ssp-h2">แอปที่เชื่อมอยู่</h2>
      {accounts === null ? (
        <p className="ssp-empty">กำลังโหลด...</p>
      ) : accounts.length === 0 ? (
        !error && <p className="ssp-empty">ยังไม่ได้เชื่อมแอปใด กดเพิ่มการเชื่อมต่อเพื่อเริ่ม</p>
      ) : (
        <ul className="ssp-list">
          {accounts.map((a) => {
            const id = typeof a.id === "string" ? a.id : "";
            return (
              <li key={id || accountLabel(a)} className="ssp-card ssp-row">
                <b className="ssp-name">{accountLabel(a)}</b>
                <button
                  type="button"
                  onClick={() => id && void disconnect(id)}
                  disabled={busy || !id}
                  className="ssp-btn"
                  data-tone="coral"
                >
                  ยกเลิกเชื่อมต่อ
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </StaffSubpage>
  );
}
