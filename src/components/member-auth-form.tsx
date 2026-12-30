import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Loader2, LogIn, Phone, User, UserPlus } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { playSfx } from "@/lib/sfx";

const BEARER_KEY = "grok-auth.bearer-token";
const LAST_ID_KEY = "jg-member-id";

const CODE_MSG: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง",
  USER_ALREADY_EXISTS: "เบอร์นี้สมัครแล้ว — กดปุ่ม “เคยสมัครแล้ว” ด้านบน",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "เบอร์นี้สมัครแล้ว — กดปุ่ม “เคยสมัครแล้ว” ด้านบน",
};

/**
 * Member auth form:
 *  - Sign in: nickname or phone, plus the 6-digit PIN.
 *  - Sign up: phone + nickname + 6-digit PIN (no OTP).
 * A device that has never signed in starts on sign-up; one that has starts on sign-in.
 */
export function MemberAuthForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [quickKey, setQuickKey] = useState("");
  const [signinPin, setSigninPin] = useState("");

  // Sign-up fields
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [pin, setPin] = useState("");

  const [showPin, setShowPin] = useState(false);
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

  const pinToggle = (
    <button
      type="button"
      className="jc-pin-toggle"
      aria-label={showPin ? "ซ่อน PIN" : "ดู PIN"}
      aria-pressed={showPin}
      onClick={() => setShowPin((v) => !v)}
    >
      {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  return (
    <div className="text-left">
      <div className="jc-auth-tabs" role="tablist" aria-label="สมัครใหม่หรือเข้าสู่ระบบ">
        <button
          type="button"
          role="tab"
          data-tone="gold"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          id="member-tab-signup"
        >
          <UserPlus size={18} aria-hidden="true" /> สมัครใหม่
        </button>
        <button
          type="button"
          role="tab"
          data-tone="blue"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          id="member-tab-signin"
        >
          <LogIn size={18} aria-hidden="true" /> เคยสมัครแล้ว
        </button>
      </div>

      <p className="mt-3 text-center text-sm text-muted" id="member-mode-hint">
        {mode === "signup"
          ? "กรอก 3 ช่องนี้ แล้วได้บัตรทันที"
          : "ใส่ชื่อเล่นหรือเบอร์โทรที่เคยสมัคร กับ PIN 6 หลัก"}
      </p>

      <form className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3" onSubmit={(e) => void submit(e)}>
        {mode === "signin" ? (
          <>
            <div className="jc-field">
              <label htmlFor="member-quick-key">ชื่อเล่น หรือ เบอร์โทร</label>
              <div className="field">
              <span className="text-muted">
                <User size={17} />
              </span>
              <input
                id="member-quick-key"
                type="text"
                maxLength={30}
                required
                autoComplete="username"
                placeholder="เช่น ต้นบางพลี"
                value={quickKey}
                onChange={(e) => setQuickKey(e.target.value)}
                className="font-medium"
              />
              </div>
            </div>
            <div className="jc-field">
              <label htmlFor="member-signin-pin">PIN 6 หลัก</label>
              <div className="field">
              <span className="text-muted">
                <KeyRound size={17} />
              </span>
              <input
                id="member-signin-pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="current-password"
                placeholder="ตัวเลข 6 ตัว"
                value={signinPin}
                onChange={(e) => setSigninPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.35em] placeholder:font-sans placeholder:tracking-normal"
              />
              {pinToggle}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="jc-field">
              <label htmlFor="member-phone">เบอร์โทร</label>
              <div className="field">
              <span className="text-muted">
                <Phone size={16} />
              </span>
              <input
                id="member-phone"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel"
                placeholder="เช่น 0812345678"
                maxLength={12}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              </div>
            </div>
            <div className="jc-field">
              <label htmlFor="member-nick">ชื่อเล่น <small>ห้ามซ้ำกับคนอื่น</small></label>
              <div className="field">
              <span className="text-muted">
                <User size={16} />
              </span>
              <input
                id="member-nick"
                required
                autoComplete="nickname"
                placeholder="เช่น ต้นบางพลี"
                maxLength={30}
                value={nick}
                onChange={(e) => setNick(e.target.value)}
              />
              </div>
            </div>
            <div className="jc-field">
              <label htmlFor="member-pin">ตั้ง PIN 6 หลัก <small>จำไว้ใช้ครั้งหน้า</small></label>
              <div className="field">
              <span className="text-muted">
                <KeyRound size={16} />
              </span>
              <input
                id="member-pin"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="new-password"
                placeholder="ตัวเลข 6 ตัว"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.35em] placeholder:font-sans placeholder:tracking-normal"
              />
              {pinToggle}
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="member-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          data-tone={mode === "signup" ? "gold" : "blue"}
          className="jc-btn mt-1 w-full"
          disabled={busy}
          id="member-submit"
        >
          {busy && <Loader2 size={18} className="animate-spin" />}
          {mode === "signup" ? "สมัครและเปิดบัตร" : "เข้าสู่ระบบ"}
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
