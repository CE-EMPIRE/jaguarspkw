import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, Loader2, Phone, User } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { playSfx } from "@/lib/sfx";

const BEARER_KEY = "grok-auth.bearer-token";
const LAST_ID_KEY = "jg-member-id";

const CODE_MSG: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง",
  USER_ALREADY_EXISTS: "เบอร์นี้สมัครแล้ว — กดแท็บ “เป็นสมาชิกแล้ว” ได้เลยครับ",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "เบอร์นี้สมัครแล้ว — กดแท็บ “เป็นสมาชิกแล้ว” ได้เลยครับ",
};

/**
 * Member auth form:
 *  - Sign in: nickname or phone, plus the 6-digit PIN.
 *  - Sign up: phone + nickname + 6-digit PIN (no OTP).
 */
export function MemberAuthForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [quickKey, setQuickKey] = useState("");
  const [signinPin, setSigninPin] = useState("");

  // Sign-up fields
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [pin, setPin] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_ID_KEY);
      if (last) {
        setQuickKey(last);
        setMode("signin");
      }
    } catch {
      /* storage blocked */
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    const payload =
      mode === "signup"
        ? { action: "signup", phone, nickname: nick, pin }
        : { action: "signin", key: quickKey.trim(), pin: signinPin };

    try {
      const res = await fetch("/api/member", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const token = res.headers.get("set-auth-token");
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        message?: string;
      };

      if (!res.ok) {
        playSfx("error");
        if (mode === "signin") setSigninPin("");
        setError(data.error ?? CODE_MSG[data.code ?? ""] ?? data.message ?? "ไม่สำเร็จ ลองใหม่อีกครั้ง");
        setBusy(false);
        return;
      }

      playSfx(mode === "signup" ? "vipFanfare" : "stamp");
      try {
        if (token) window.sessionStorage.setItem(BEARER_KEY, token);
        const remember = mode === "signup" ? nick.trim() || phone.replace(/\D/g, "") : quickKey.trim();
        // Digits that are not a phone number could be a mistyped PIN: never store them
        if (remember && !/^\d{6}$/.test(remember)) {
          window.localStorage.setItem(LAST_ID_KEY, remember);
        }
      } catch {
        /* storage blocked */
      }
      await authClient.getSession().catch(() => null);
      onDone();
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง");
      setBusy(false);
    }
  };

  return (
    <div className="text-left">
      {/* Main Mode Tabs: Sign-In vs Sign-Up */}
      <div className="seg grid grid-cols-2" role="tablist" aria-label="เข้าสู่ระบบหรือสมัครสมาชิกใหม่">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          id="member-tab-signin"
        >
          เข้าสู่ระบบ
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          id="member-tab-signup"
        >
          สมัครสมาชิกใหม่
        </button>
      </div>

      <form className="mt-4 grid gap-2.5" onSubmit={(e) => void submit(e)}>
        {mode === "signin" ? (
          <>
            <label className="field">
              <span className="sr-only">ชื่อเล่น หรือ เบอร์โทร</span>
              <span className="text-gold">
                <User size={17} />
              </span>
              <input
                id="member-quick-key"
                type="text"
                maxLength={30}
                required
                autoComplete="username"
                placeholder="ชื่อเล่น หรือ เบอร์โทร"
                value={quickKey}
                onChange={(e) => setQuickKey(e.target.value)}
                className="font-medium"
              />
            </label>
            <label className="field">
              <span className="sr-only">รหัส PIN 6 หลัก</span>
              <span className="text-gold">
                <KeyRound size={17} />
              </span>
              <input
                id="member-signin-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="current-password"
                placeholder="รหัส PIN 6 หลัก"
                value={signinPin}
                onChange={(e) => setSigninPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.35em] placeholder:font-sans placeholder:tracking-normal"
              />
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span className="sr-only">เบอร์โทร</span>
              <span className="text-muted">
                <Phone size={16} />
              </span>
              <input
                id="member-phone"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel"
                placeholder="เบอร์โทร 10 หลัก เช่น 0812345678"
                maxLength={12}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="sr-only">ชื่อเล่น</span>
              <span className="text-muted">
                <User size={16} />
              </span>
              <input
                id="member-nick"
                required
                autoComplete="nickname"
                placeholder="ชื่อเล่น (ห้ามซ้ำ) เช่น ต้นบางพลี"
                maxLength={30}
                value={nick}
                onChange={(e) => setNick(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="sr-only">ตั้งรหัส PIN 6 หลัก</span>
              <span className="text-muted">
                <KeyRound size={16} />
              </span>
              <input
                id="member-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="new-password"
                placeholder="ตั้งรหัส PIN 6 หลัก (จำง่ายๆ)"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.35em] placeholder:font-sans placeholder:tracking-normal"
              />
            </label>
          </>
        )}

        {error && (
          <p className="rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="member-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary mt-1 w-full"
          disabled={busy || (mode === "signup" ? pin.length !== 6 : signinPin.length !== 6 || quickKey.trim().length < 1)}
          id="member-submit"
        >
          {busy && <Loader2 size={18} className="animate-spin" />}
          {mode === "signup" ? "สมัครและเปิดบัตรเลย" : "เปิดบัตรสะสมแต้มทันที"}
        </button>

        <p className="text-center text-xs text-muted">
          {mode === "signin"
            ? "ลืม PIN หรือยังไม่เคยตั้ง? ให้พนักงานตั้งใหม่ให้ที่หน้าร้าน"
            : "สมัครครั้งเดียว รอบหน้าใช้ชื่อเล่นหรือเบอร์ คู่กับ PIN"}
        </p>
      </form>
    </div>
  );
}
