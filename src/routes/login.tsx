import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { authEnabled } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { MemberDoor } from "@/components/living/member-door";

type Search = { next?: string };

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const next = typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//") ? s.next : undefined;
    return { next };
  },
  head: () => ({
    meta: [
      { title: "เข้าสู่ระบบ · JAGUAR SPK" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "เข้าสู่ระบบหรือสมัครสมาชิกบัตรสะสมแต้ม JAGUAR SPK ง่ายใน 10 วินาที",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const dest = next ?? "/card";
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();

  useEffect(() => {
    if (!isPending && user) void navigate({ to: dest });
  }, [isPending, user, dest, navigate]);

  return (
    <div className="wrap max-w-md py-3">
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="login-back">
        <ArrowLeft size={16} /> กลับหน้าแรก
      </Link>
      {authEnabled ? (
        <MemberDoor id="login-door" title="บัตรสะสมแต้ม" buy="น้ำ 1 ขวด" onDone={() => window.location.assign(dest)} />
      ) : (
        <p className="mt-6 text-gold">ระบบสมาชิกปิดอยู่</p>
      )}
    </div>
  );
}
