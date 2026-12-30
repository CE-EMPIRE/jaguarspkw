import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Crown, Gift, History, Loader2, LogOut, QrCode, RefreshCw, ShoppingBag } from "lucide-react";
import { QrNight } from "@/components/qr-night";
import { MemberAuthForm } from "@/components/member-auth-form";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { useHoloTilt } from "@/components/ui/holo-tilt";
import { signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { getMemberPortalUrl, getStorefrontHref, isMemberCardHost } from "@/lib/domain-mode";
import { STAMP_GOAL, type StampEvent, type StampKind } from "@/lib/loyalty-api";
import { isStampReturn, STAMP_RETURN_LABEL } from "@/lib/member-helpers";
import { useMyCard } from "@/lib/use-my-card";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { playSfx, unlockSfx } from "@/lib/sfx";

const COPY: Record<
  StampKind,
  { title: string; buy: string; skin: string }
> = {
  kratom: {
    title: "บัตรกระท่อม 1L",
    buy: "น้ำ 1 ขวด",
    skin: "skin-kratom",
  },
  cannabis: {
    title: "บัตรสายดอก",
    buy: "1 ถุง",
    skin: "skin-flower",
  },
};

function getTier(points: number) {
  if (points >= STAMP_GOAL) return { name: "แลกฟรีได้แล้ว", cls: "tier-vip" };
  if (points >= 7) return { name: "VIP ทอง", cls: "tier-gold" };
  if (points >= 4) return { name: "ระดับเงิน", cls: "tier-silver" };
  return { name: "สมาชิก", cls: "tier-member" };
}

function coinSrc(index: number, points: number) {
  return index <= points
    ? BRAND_ASSETS.screens_front.stamp_coin_active
    : BRAND_ASSETS.screens_front.stamp_slot_empty;
}

const ACTION_LABEL: Record<StampEvent["action"], string> = {
  stamp: "ปั๊มแต้ม",
  redeem: "แลกของฟรี",
  adjust: "แก้ไขแต้ม",
};

function when(ts: string) {
  const d = new Date(ts.includes("T") ? ts : ts.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return ts;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

export function StampCard({ kind }: { kind: StampKind }) {
  const copy = COPY[kind];
  const holo = useHoloTilt<HTMLDivElement>(6);
  const [night, setNight] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [canSignOut, setCanSignOut] = useState(true);
  const [onMemberDomain, setOnMemberDomain] = useState(false);
  const [cardLinkCopied, setCardLinkCopied] = useState(false);
  const my = useMyCard(night ? 3000 : 20000);
  const points = my.card?.balances[kind] ?? 0;
  const pct = Math.min(100, Math.round((points / STAMP_GOAL) * 100));
  const ready = points >= STAMP_GOAL;
  const tier = getTier(points);
  const [flash, setFlash] = useState<string | null>(null);
  const prev = useRef<number | null>(null);

  useEffect(() => {
    setCanSignOut(!hasGateSessionMarker());
    setOnMemberDomain(isMemberCardHost());
  }, [my.card]);

  useEffect(() => {
    if (!my.card) return;
    const before = prev.current;
    prev.current = points;
    if (before === null || before === points) return;
    if (points >= STAMP_GOAL && before < STAMP_GOAL) playSfx("vipFanfare");
    else if (points > before) playSfx("stamp");
    else playSfx("tap");
    setFlash(points > before ? `+${points - before} แต้ม!` : points === 0 && before >= STAMP_GOAL ? "แลกของฟรีแล้ว!" : "อัปเดตแต้มแล้ว");
    const t = window.setTimeout(() => setFlash(null), 3200);
    return () => window.clearTimeout(t);
  }, [my.card, points]);

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await my.refresh();
    } finally {
      window.setTimeout(() => setSyncing(false), 400);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    unlockSfx();
    playSfx("tap");
    setSigningOut(true);
    const returnTo = kind === "cannabis" ? "/cannabis-card" : "/card";
    try {
      await signOut(returnTo);
    } catch {
      window.location.assign(returnTo);
    }
  };

  const handleCopyCardLink = async () => {
    unlockSfx();
    playSfx("tap");
    const cardPath = kind === "cannabis" ? "/cannabis-card" : "/card";
    const targetUrl = getMemberPortalUrl(cardPath);
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCardLinkCopied(true);
      window.setTimeout(() => setCardLinkCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  if (my.loading) {
    return (
      <section className="grid gap-6 lg:grid-cols-2" aria-busy="true">
        <div className="panel grid min-h-60 place-items-center p-6 text-muted">
          <Loader2 className="animate-spin" />
        </div>
        <div className="vip-stage skin-kratom opacity-40" />
      </section>
    );
  }

  if (my.signedOut) {
    return (
      <section className="panel relative mx-auto max-w-lg overflow-hidden p-6 text-center" id="card-signin">
        <img
          src="/brand/fx/03_brand_fx_webp/fx-06-neothai-corner-brackets.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={342}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-x-3 top-3 w-[calc(100%-1.5rem)] select-none object-contain opacity-75 mix-blend-screen"
        />
        <img
          src="/brand/mascot/3062.webp"
          alt="มาสคอตเสือ JAGUAR SPK ถือขวดล้วงกระเป๋า"
          width={900}
          height={900}
          decoding="async"
          className="relative z-10 mx-auto h-28 w-24 object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.75)]"
        />
        <h1 className="jg-type-display is-emerald-gold relative z-10 mt-1 text-3xl">{copy.title}</h1>
        <p className="lede relative z-10 mt-1 text-sm">
          {copy.buy} ได้ 1 แต้ม ครบ {STAMP_GOAL} แต้ม รับฟรี 1
        </p>
        <div className="relative z-10 mt-4">
          <MemberAuthForm onDone={() => window.location.reload()} />
        </div>
      </section>
    );
  }

  if (!my.card) {
    return (
      <section className="panel mx-auto max-w-lg p-6 text-center" role="alert">
        <p className="font-display text-xl">โหลดบัตรไม่สำเร็จ</p>
        <p className="lede mt-1 text-sm">{my.error ?? "ลองใหม่อีกครั้ง"}</p>
        <button type="button" className="btn btn-ghost mt-4" onClick={() => void my.refresh()} id="card-retry">
          <RefreshCw size={16} /> ลองใหม่
        </button>
      </section>
    );
  }

  const history = my.card.history.filter((e) => e.kind === kind);
  const isNew = my.card.history.length === 0 && my.card.balances.kratom + my.card.balances.cannabis === 0;

  return (
    <section className="grid items-start gap-6 lg:grid-cols-2">
      {/* ── Left Column: VIP Card Switcher + Mascot + Holographic Card ── */}
      <div className="grid gap-4">
        {isNew && (
          <div className="jc-welcome" role="status" id="card-welcome">
            <Check size={22} aria-hidden="true" />
            <p>
              <strong>บัตรของ {my.card.memberCode} พร้อมใช้แล้ว</strong>
              <span>ซื้อของครั้งต่อไป เปิด QR ให้พนักงานสแกน</span>
            </p>
          </div>
        )}

        <div className="vip-switch" role="tablist" aria-label="เลือกประเภทบัตรสะสมแต้ม">
          <Link to="/card" data-tone="green" className={`vip-switch-btn ${kind === "kratom" ? "is-on" : ""}`} id="switch-kratom">
            <BadgeIcon name="krt-red" size="xs" />
            บัตรกระท่อม
            <span className="vip-switch-count">{my.card.balances.kratom}/{STAMP_GOAL}</span>
          </Link>
          <Link to="/cannabis-card" data-tone="purple" className={`vip-switch-btn ${kind === "cannabis" ? "is-on" : ""}`} id="switch-cannabis">
            <BadgeIcon name="cnb-cat" size="xs" />
            บัตรสายดอก
            <span className="vip-switch-count">{my.card.balances.cannabis}/{STAMP_GOAL}</span>
          </Link>
        </div>

        {/* New VIP Holographic Tiered Card */}
        <div
          ref={holo.ref}
          {...holo.handlers}
          className={`vip-stage vip-card-v2 holo-tilt-card ${copy.skin} ${ready ? "is-ready" : ""}`}
          style={{
            backgroundImage: `url(${ready ? BRAND_ASSETS.decor_front.card_vip_gold : BRAND_ASSETS.decor_front.card_vip_emerald})`,
          }}
        >
          <div className="vip-scrim" />
          <div className="vip-shine" aria-hidden="true" />
          <span className="holo-foil" aria-hidden="true" />
          <span className="holo-glare" aria-hidden="true" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-4">
            {/* Card Header: Mascot (3062 normal / 3066 VIP) + Title + Tier Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <img
                  src={points >= 7 ? "/brand/mascot/3066.webp" : "/brand/mascot/3062.webp"}
                  alt="มาสคอตบัตรสมาชิก JAGUAR SPK"
                  width={900}
                  height={900}
                  decoding="async"
                  className="h-18 w-16 shrink-0 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={`vip-tier-pill ${tier.cls}`}>
                      <Crown size={11} /> {tier.name}
                    </span>
                  </div>
                  <h1 className="mt-0.5 font-display text-2xl leading-tight font-extrabold">{copy.title}</h1>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-4xl leading-none font-extrabold text-gold" id="card-points">
                  {points}
                  <span className="text-sm font-semibold text-white/60">/{STAMP_GOAL}</span>
                </p>
                <p className="mt-1 text-xs font-semibold text-white/80">แต้ม</p>
              </div>
            </div>

            <div>
              <div className="jc-meter" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-2 text-sm font-semibold text-white" id="coupon-status">
                {ready ? "ครบแล้ว กดปุ่มด้านล่างเพื่อรับฟรี 1" : `อีก ${STAMP_GOAL - points} แต้ม รับฟรี 1`}
              </p>
            </div>

            {/* 10-Stamp Grid */}
            <div className="grid grid-cols-5 gap-2 rounded-2xl border border-[#A6FF00]/25 bg-black/50 p-2.5">
              {Array.from({ length: STAMP_GOAL }, (_, i) => {
                const n = i + 1;
                const src = coinSrc(n, points);
                const stamped = n <= points;
                return (
                  <div key={`${n}-${stamped ? "on" : "off"}`} className={`vip-slot relative ${stamped ? "is-stamped" : ""} ${n === STAMP_GOAL ? "is-free" : ""}`}>
                    <img
                      src={src}
                      alt={n === STAMP_GOAL ? "ช่องแถมฟรี" : stamped ? `แต้มที่ ${n} ปั๊มแล้ว` : `ช่องที่ ${n} ว่าง`}
                      width={200}
                      height={200}
                      loading="lazy"
                      decoding="async"
                      className="aspect-square w-full object-contain"
                    />
                    {!stamped && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 flex items-center justify-center font-display text-xs font-extrabold ${
                          n === STAMP_GOAL ? "text-[#FFC400]" : "text-white/45"
                        }`}
                      >
                        {n === STAMP_GOAL ? "ฟรี" : n}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-2.5">
          <button
            type="button"
            data-tone={ready ? "gold" : "blue"}
            className="jc-btn jc-btn-lg w-full"
            onClick={() => setNight(true)}
            id="open-qr"
          >
            {ready ? <Gift size={24} aria-hidden="true" /> : <QrCode size={24} aria-hidden="true" />}
            {ready ? "เปิด QR รับของฟรี" : "เปิด QR สะสมแต้ม"}
          </button>
          {onMemberDomain ? (
            <a href={getStorefrontHref("/#menu")} data-tone="green" className="jc-btn w-full" id="card-order-more">
              <ShoppingBag size={18} aria-hidden="true" /> สั่งของเพิ่ม
            </a>
          ) : (
            <Link to="/" hash="menu" data-tone="green" className="jc-btn w-full" id="card-order-more">
              <ShoppingBag size={18} aria-hidden="true" /> สั่งของเพิ่ม
            </Link>
          )}
        </div>
      </div>

      {/* ── Right column: how the card works, history, account ── */}
      <div className="grid gap-4">
        <div className="panel p-4" id="card-guide">
          <h2 className="font-display text-lg font-bold">ใช้บัตรยังไง</h2>
          <ol className="jc-guide">
            <li data-tone="green">
              <ShoppingBag size={20} aria-hidden="true" />
              <p>
                <strong>ซื้อของที่ร้าน</strong>
                <span>{copy.buy} ได้ 1 แต้ม</span>
              </p>
            </li>
            <li data-tone="blue">
              <QrCode size={20} aria-hidden="true" />
              <p>
                <strong>เปิด QR ให้พนักงานสแกน</strong>
                <span>แต้มขึ้นในบัตรเอง ไม่ต้องกดอะไรเพิ่ม</span>
              </p>
            </li>
            <li data-tone="gold">
              <Gift size={20} aria-hidden="true" />
              <p>
                <strong>ครบ {STAMP_GOAL} แต้ม รับฟรี 1</strong>
                <span>เปิด QR อีกครั้งเพื่อแลกของฟรี</span>
              </p>
            </li>
          </ol>
        </div>

        {/* Stamp History (Detailed Timeline) */}
        <div className="panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-display font-semibold">
              <History size={16} className="text-gold" /> ประวัติแต้ม
            </p>
            <span className="rounded-full bg-white/5 px-2.5 py-0.5 font-sans tabular-nums text-[10px] font-bold text-em-hi">
              {history.length} รายการ
            </span>
          </div>
          {history.length === 0 ? (
            <p className="mt-2.5 text-sm text-muted">ยังไม่มีรายการ แต้มแรกจะขึ้นตรงนี้หลังพนักงานสแกน QR</p>
          ) : (
            <ul className="mt-3 grid gap-2 text-sm" id="card-history">
              {history.map((e) => {
                const isRedeem = e.action === "redeem";
                const isPlus = e.delta > 0;
                return (
                  <li
                    key={e.id}
                    className={`relative overflow-hidden rounded-2xl border p-3 ${
                      isRedeem
                        ? "border-amber-400/45 bg-amber-500/10"
                        : isPlus
                          ? "border-emerald-400/25 bg-black/35"
                          : "border-rose-400/25 bg-rose-500/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              isRedeem
                                ? "bg-amber-400 text-black"
                                : isPlus
                                  ? "bg-emerald-500/20 text-em-hi"
                                  : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {isRedeem ? (
                              <span className="inline-flex items-center gap-1">
                                <img
                                  src="/brand/v4/png/128/reward-gift.png"
                                  alt=""
                                  width={14}
                                  height={14}
                                  loading="lazy"
                                  decoding="async"
                                  className="size-3.5 object-contain"
                                />
                                แลกของฟรี
                              </span>
                            ) : (
                              isStampReturn(e) ? STAMP_RETURN_LABEL : ACTION_LABEL[e.action]
                            )}
                          </span>
                          <span className="font-sans tabular-nums text-[11px] font-bold text-ink/75">
                            สะสม {e.pointsAfter}/{STAMP_GOAL}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {when(e.createdAt)}
                          {e.staffLabel ? ` · พนักงาน: ${e.staffLabel}` : ""}
                        </p>
                      </div>
                      <span
                        className={`price shrink-0 text-lg font-extrabold ${
                          isRedeem ? "text-gold" : isPlus ? "text-em-hi" : "text-rose-300"
                        }`}
                      >
                        {isPlus ? `+${e.delta}` : e.delta} แต้ม
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="panel grid gap-3 p-4" id="card-account">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 font-display font-semibold" id="member-code" data-selectable="true">
            <span className="truncate">{my.card.memberCode}</span>
            {my.card.phone && my.card.nickname && (
              <span className="text-sm font-normal text-muted">
                {my.card.phone.slice(0, 3)}-{my.card.phone.slice(3, 6)}-{my.card.phone.slice(6)}
              </span>
            )}
          </p>
          <div className="jc-account-actions">
            <button type="button" data-tone="cyan" className="jc-btn jc-btn-soft" onClick={() => void handleRefresh()} id="card-refresh">
              <RefreshCw size={16} aria-hidden="true" className={syncing ? "animate-spin" : ""} /> อัปเดตแต้ม
            </button>
            <button type="button" data-tone="purple" className="jc-btn jc-btn-soft" onClick={() => void handleCopyCardLink()} id="card-copy-portal-url">
              {cardLinkCopied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {cardLinkCopied ? "คัดลอกแล้ว" : "คัดลอกลิงก์บัตร"}
            </button>
            {canSignOut && (
              <button
                type="button"
                data-tone="coral"
                className="jc-btn jc-btn-soft"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                id="card-signout"
              >
                <LogOut size={16} aria-hidden="true" /> {signingOut ? "กำลังออก…" : "ออกจากระบบ"}
              </button>
            )}
          </div>
        </div>
      </div>

      {flash && !night && (
        <div className="toast" role="status" id="card-flash">
          {flash}
        </div>
      )}

      <QrNight
        kind={kind}
        points={points}
        memberLabel={my.card.memberCode}
        qrKey={my.card.qrKey}
        open={night}
        flash={flash}
        onClose={() => setNight(false)}
      />
    </section>
  );
}
