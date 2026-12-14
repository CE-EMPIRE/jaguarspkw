import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { getStaffMode } from "@/lib/loyalty-api";
import { parsePageParam } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { isLegacyOrOwnerView, type LegacyOwnerView } from "@/lib/staff-views";
import {
  PinScreen,
  STAFF_TOKEN_KEY,
  fetchStaffPinStatus,
  logoutStaffSession,
  readCachedPinMode,
  readStaffSession,
  type StaffSession,
} from "@/components/staff-gate";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";
import { JaguarOwnerDashboard } from "@/components/ui/jaguar-owner-dashboard";
import { prefetchAllStaffCoreTabs } from "@/lib/staff-query";

const StaffMemberConsole = lazy(() =>
  import("@/components/staff-member-console").then((m) => ({
    default: m.StaffMemberConsole,
  })),
);

export type StaffSearchParams = {
  view?: LegacyOwnerView;
  pick?: string;
  page?: number;
};

export const Route = createFileRoute("/staff")({
  validateSearch: (s: Record<string, unknown>): StaffSearchParams => {
    const view = isLegacyOrOwnerView(s.view) ? s.view : undefined;
    const toSearchStr = (val: unknown): string | undefined => {
      if (typeof val === "string") return val.trim().slice(0, 64) || undefined;
      if (typeof val === "number" && Number.isFinite(val)) return String(val).trim().slice(0, 64) || undefined;
      return undefined;
    };
    const pick = toSearchStr(s.pick) ?? toSearchStr(s.member);
    const page = parsePageParam(s.page);
    const out: StaffSearchParams = {};
    if (view) out.view = view;
    if (pick) out.pick = pick;
    if (page !== undefined) out.page = page;
    return out;
  },
  head: () => ({
    meta: [{ title: "พนักงาน · ระบบหลังบ้าน · JAGUAR SPK" }, { name: "robots", content: "noindex" }],
    links: [
      { rel: "preload", as: "image", href: "/assets/icons/extra_ops/ic-overview.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-pos-tablet.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-orders-list.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-shift-safe.png" },
      { rel: "preload", as: "image", href: "/assets/icons/extra_ops/ic-settings.png" },
    ],
  }),
  component: StaffPage,
});

const NAME_KEY = "jg-staff-name";

type Toast = { msg: string; error?: boolean } | null;

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}

function isExpired(msg: string) {
  return msg.includes("PIN ใหม่");
}

function safeSaveSession(session: StaffSession) {
  try {
    sessionStorage.setItem(STAFF_TOKEN_KEY, JSON.stringify(session));
  } catch {
    /* ignore storage write errors in restricted browsing contexts */
  }
}

function safeReadStaffName(): string {
  try {
    return sessionStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function safeSaveStaffName(name: string) {
  try {
    sessionStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

function BackofficeLoadingFallback({ label = "กำลังโหลดระบบหลังบ้าน..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 rounded-2xl border border-[#00A651]/25 bg-white px-6 py-12 text-center text-[#0A1F14] shadow-sm"
    >
      <BadgeIcon name="ui-crown" size="lg" />
      <div className="flex items-center gap-2 text-sm font-bold text-[#475569]">
        <Loader2 size={16} className="animate-spin text-[#00A651]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function StaffPage() {
  const [mode, setMode] = useState<{ configured: boolean; previewPin: string | null } | null>(null);
  const [session, setSession] = useState<StaffSession | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  useEffect(() => {
    unlockSfx();
  }, []);

  useEffect(() => {
    let active = true;
    const cachedMode = readCachedPinMode();
    const local = readStaffSession();
    if (cachedMode) setMode(cachedMode);
    if (local) {
      setSession(local);
      setMode((prev) => prev ?? cachedMode ?? { configured: true, previewPin: null });
      setReady(true);
    } else if (cachedMode) {
      setReady(true);
    }
    fetchStaffPinStatus(getStaffMode)
      .then((status) => {
        if (!active) return;
        setMode({ configured: status.configured, previewPin: status.previewPin });
        if (status.session) {
          safeSaveSession(status.session);
          setSession(status.session);
        }
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Wave-staggered SWR & chunk prefetch after PIN unlock keeps first paint fast and bottom tabs instant
  useEffect(() => {
    if (!session) return;
    void prefetchAllStaffCoreTabs(session.token, false);
  }, [session]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const logout = useCallback(() => {
    void logoutStaffSession().finally(() => {
      setSession(null);
    });
  }, []);

  const handleExpired = useCallback(() => {
    logout();
    setToast({ msg: "หมดเวลาใช้งาน กรุณาใส่ PIN ใหม่", error: true });
  }, [logout]);

  return (
    <div
      id={session ? undefined : "staff-gate"}
      className={
        session
          ? "min-h-dvh w-full p-0"
          : "relative flex min-h-dvh w-full flex-col items-center justify-center bg-[#0B1114] px-4 pt-24 pb-16 text-[#F1F6F4] md:pt-16"
      }
    >
      {!session && (
        <>
          <Link
            to="/"
            onClick={() => playSfx("tap")}
            className="fixed top-3 left-3 z-40 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/15 bg-[#131C20]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#F1F6F4] no-underline shadow-sm transition hover:border-[#A6FF00] active:scale-95 md:top-6 md:left-6 md:min-h-11 md:px-3.5 md:py-1 md:text-xs"
            id="staff-back"
          >
            <BadgeIcon name="ui-back" size="sm" />
            <span>กลับหน้าหลัก</span>
          </Link>
          <div className="hidden md:block">
            <CleanWordmark showAvatar showCrown />
          </div>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#00E676]/35 bg-[#131C20]/92 px-3 py-1 text-[11px] font-extrabold text-[#A6FF00] md:mt-4">
            <BadgeIcon name="ui-unlock" size="2xs" />
            <span>JAGUAR SPK · ระบบหลังบ้านหน้าร้าน</span>
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">เข้าสู่ระบบพนักงาน &amp; เจ้าของร้าน</h1>
        </>
      )}

      {!ready || !mode ? (
        <div
          role="status"
          aria-busy="true"
          className="mt-10 flex items-center justify-center gap-2 text-sm font-medium text-[#9AB0A8]"
        >
          <Loader2 className="animate-spin text-[#00E676]" size={18} />
          <span>กำลังตรวจสอบสิทธิ์...</span>
        </div>
      ) : !mode.configured ? (
        <div className="mx-auto mt-8 w-full max-w-sm rounded-[24px] border border-white/15 bg-[#131C20] p-6 text-left shadow-sm" id="staff-off">
          <p className="font-display text-lg font-bold text-white">ระบบพนักงานยังไม่เปิด</p>
          <p className="mt-2 text-sm text-[#9AB0A8]">
            เจ้าของร้านต้องตั้งรหัส PIN พนักงาน (ตัวเลข 4–12 หลัก) ในการตั้งค่าโปรเจกต์ก่อน
          </p>
        </div>
      ) : session ? (
        <Console
          session={session}
          onLogout={logout}
          onExpired={handleExpired}
          setToast={setToast}
        />
      ) : (
        <PinScreen
          previewPin={mode.previewPin}
          onUnlock={(s) => {
            const normalized: StaffSession = {
              token: s.token,
              expiresAt: s.expiresAt,
              role: s.role ?? (s.token.startsWith("owner.") ? "owner" : "staff"),
            };
            safeSaveSession(normalized);
            void prefetchAllStaffCoreTabs(normalized.token, true);
            setSession(normalized);
          }}
        />
      )}

      {toast && (
        <div className={`toast ${toast.error ? "is-error" : ""}`} role="status" id="staff-toast">
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Console({
  session,
  onLogout,
  onExpired,
  setToast,
}: {
  session: StaffSession;
  onLogout: () => void;
  onExpired: () => void;
  setToast: (t: Toast) => void;
}) {
  const { view, pick, page } = Route.useSearch();
  const navigate = Route.useNavigate();
  const role: "owner" | "staff" =
    session.role === "owner" || session.token.startsWith("owner.") ? "owner" : "staff";
  const [tab, setTab] = useState<LegacyOwnerView>(view ?? (pick ? "stamp" : "dash"));
  const [staffName, setStaffName] = useState("");
  const pickSeqRef = useRef(pick ? 1 : 0);
  const [pickedMember, setPickedMember] = useState<{ key: string; seq: number } | null>(() =>
    pick ? { key: pick, seq: 1 } : null,
  );
  const lastRoutePickRef = useRef<string | undefined>(pick);

  useEffect(() => {
    setStaffName(safeReadStaffName());
  }, []);

  useEffect(() => {
    if (view) {
      setTab(view);
    }
  }, [view]);

  useEffect(() => {
    if (pick && pick !== lastRoutePickRef.current) {
      lastRoutePickRef.current = pick;
      if (!view || view === "stamp") {
        setTab("stamp");
      }
      pickSeqRef.current += 1;
      setPickedMember({ key: pick, seq: pickSeqRef.current });
    } else if (!pick) {
      lastRoutePickRef.current = undefined;
    }
  }, [pick, view]);

  const handleStaffNameChange = useCallback((name: string) => {
    setStaffName(name);
    safeSaveStaffName(name);
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      playSfx("error");
      const m = msgOf(e);
      if (isExpired(m)) onExpired();
      else setToast({ msg: m, error: true });
    },
    [onExpired, setToast],
  );

  const handlePickMember = useCallback(
    (memberCode: string) => {
      const clean = memberCode.trim();
      if (!clean) return;
      pickSeqRef.current += 1;
      const nextSeq = pickSeqRef.current;
      setTab("stamp");
      setPickedMember({ key: clean, seq: nextSeq });
      if (page !== undefined) {
        void navigate({
          search: (prev) => {
            const next: StaffSearchParams = { ...prev, view: "stamp" };
            delete next.page;
            return next;
          },
          replace: true,
        });
      }
    },
    [navigate, page],
  );

  const handlePickConsumed = useCallback(() => {
    setPickedMember(null);
  }, []);

  const handleViewChange = useCallback(
    (nextView: LegacyOwnerView) => {
      setTab((prev) => (prev === nextView ? prev : nextView));
      if (nextView !== "stamp") {
        setPickedMember((prev) => (prev === null ? prev : null));
      }
      if (page !== undefined) {
        void navigate({
          search: (prev) => {
            const next: StaffSearchParams = { ...prev, view: nextView };
            delete next.page;
            if (nextView !== "stamp") {
              delete next.pick;
            }
            return next;
          },
          replace: true,
        });
      }
    },
    [navigate, page],
  );

  const stampConsole = (
    <Suspense fallback={<BackofficeLoadingFallback label="กำลังโหลดระบบสมาชิกและตอกบัตร..." />}>
      <StaffMemberConsole
        token={session.token}
        role={role}
        staffName={staffName}
        onStaffNameChange={handleStaffNameChange}
        onError={fail}
        setToast={setToast}
        selectedLookupKey={pickedMember?.key}
        pickSeq={pickedMember?.seq}
        onPickConsumed={handlePickConsumed}
        initialPage={page}
      />
    </Suspense>
  );

  return (
    <JaguarOwnerDashboard
      token={session.token}
      staffName={staffName}
      onStaffNameChange={handleStaffNameChange}
      onLogout={onLogout}
      onError={fail}
      setToast={setToast}
      onPickMember={handlePickMember}
      stampConsole={stampConsole}
      activeView={tab}
      onViewChange={handleViewChange}
    />
  );
}
