import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Flame,
  Gift,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { COMBO, COMBO_TRIO, LINE_URL } from "@/lib/catalog";
import {
  askNightConciergeAi,
  cleanReferralCode,
  type ConciergeRecommendation,
} from "@/lib/marketing-api";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useShopCart } from "@/lib/loyalty";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const ACTIVE_PROMO_STORAGE_KEY = "jg-active-promo-code";
export const REFERRAL_STORAGE_KEY = "jg-referral-code";
export const PROMO_APPLY_EVENT = "jg-promo-apply";

type PromoSlide = {
  id: string;
  badge: string;
  title: string;
  highlight: string;
  desc: string;
  addSku?: string;
  ctaLabel: string;
  image: string;
  accentCls: string;
};

const PROMO_SLIDES: readonly PromoSlide[] = [
  {
    id: "combo-150",
    badge: "HOT DEAL",
    title: "ชุดคอมโบหน้าร้าน ฿150",
    highlight: "น้ำ 1L + ดอกคัดเกรด · รับที่ร้าน 24 ชม.",
    desc: "คละสูตรน้ำสมุนไพร 1L คู่ดอกคัดเกรด รับที่หน้าร้านซอยบุญศิริ 6 ชำระเงินสดหรือโอน QR",
    addSku: COMBO.id,
    ctaLabel: "หยิบชุดคอมโบ ฿150",
    image: "/brand/menu-v2/kratom-red.webp",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#fef9e7] border-emerald-500/35",
  },
  {
    id: "promo-gy-150",
    badge: "PROMO SET",
    title: "เซตโปรเขียว-เหลือง ฿150",
    highlight: "แคป 2 แผง + ฟาเทค 1 ขวด",
    desc: "หมวดโปรเขียว-เหลืองสุดคุ้ม แวะรับหน้าร้านเปิด 24 ชม.",
    addSku: "set-150-cap2fa1",
    ctaLabel: "หยิบเซต 150 (แคป2ฟา1)",
    image: "/icons/3d/pro-set-150.webp",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#fef9e7] border-amber-400/50",
  },
  {
    id: "party-trio",
    badge: "PARTY PACK",
    title: "เซต 3 ขวดคละสูตร",
    highlight: "ต้มสดแช่เย็น · รับหน้าร้าน 24 ชม.",
    desc: "จัดยกแก๊งคละสูตรแดง เงิน ไก่ พร้อมหยิบที่หน้าร้านซอยบุญศิริ 6",
    addSku: COMBO_TRIO.id,
    ctaLabel: "หยิบเซต 3 ขวด",
    image: "/icons/3d/krt-gold-fire.webp",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#e8f8ee] border-emerald-500/40",
  },
] as const;

const CONCIERGE_PRESETS = [
  "งบ 150 คุ้มสุด แวะรับหน้าร้านคืนนี้",
  "จัดเซตโปรเขียว-เหลือง คุ้มๆ",
  "สายเขียวคัดเกรด เน้นหอมคุ้ม",
  "สายดื่มง่าย ผสมน้ำตาลสดเย็นๆ",
] as const;

export function TeslaMarketingShowcase() {
  const cart = useShopCart();
  const { user } = useCurrentUserState();
  const [slideIdx, setSlideIdx] = useState(0);

  // Modals: "concierge" | "referral" | null
  const [activeModal, setActiveModal] = useState<"concierge" | "referral" | null>(null);
  const [referredBy, setReferredBy] = useState<string | null>(null);
  const [myRefInput, setMyRefInput] = useState("");
  const [refCopied, setRefCopied] = useState(false);

  // AI Concierge state
  const [aiPrompt, setAiPrompt] = useState<string>(CONCIERGE_PRESETS[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRec, setAiRec] = useState<ConciergeRecommendation | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);

  // Capture `?ref=` query param & clear any legacy stored promo code
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
        const params = new URLSearchParams(window.location.search);
        const incomingRef = cleanReferralCode(params.get("ref"));
        if (incomingRef) {
          localStorage.setItem(REFERRAL_STORAGE_KEY, incomingRef);
          setReferredBy(incomingRef);
        } else {
          const storedRef = cleanReferralCode(localStorage.getItem(REFERRAL_STORAGE_KEY));
          if (storedRef) setReferredBy(storedRef);
        }
      } catch {
        /* ignore */
      }
    }
  }, []);

  // Auto-advance banner every 5.5s unless modal open
  useEffect(() => {
    if (activeModal) return;
    const t = window.setInterval(() => {
      setSlideIdx((cur) => (cur + 1) % PROMO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(t);
  }, [activeModal]);

  const handleSlideAction = (slide: PromoSlide) => {
    unlockSfx();
    playSfx("tap");
    if (slide.addSku) {
      cart.add(slide.addSku);
    }
    cart.setCartOpen(true);
  };

  const runAiConcierge = useCallback(async (promptText: string) => {
    const q = promptText.trim();
    if (!q) return;
    unlockSfx();
    playSfx("tap");
    setAiLoading(true);
    setAiErr(null);
    try {
      const rec = await askNightConciergeAi({ data: { prompt: q } });
      setAiRec(rec);
    } catch (e) {
      setAiErr(e instanceof Error ? e.message : "จัดเซตไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setAiLoading(false);
    }
  }, []);

  const acceptAiBundle = () => {
    if (!aiRec) return;
    unlockSfx();
    playSfx("cashier");
    for (const item of aiRec.items) {
      for (let i = 0; i < item.qty; i++) {
        cart.add(item.id);
      }
    }
    setActiveModal(null);
    cart.setCartOpen(true);
  };

  const derivedRefCode =
    cleanReferralCode(myRefInput) ||
    cleanReferralCode(user?.displayName) ||
    "VIPSPK";
  const shareUrl = `https://jaguarspk.vercel.app/?ref=${encodeURIComponent(derivedRefCode)}`;

  const copyReferralLink = async () => {
    unlockSfx();
    playSfx("tap");
    try {
      await navigator.clipboard.writeText(
        `แวะรับน้ำสมุนไพร 1L โปรเขียว-เหลือง & ดอกคัดเกรด 24 ชม. ที่หน้าร้าน JAGUAR SPK ซอยบุญศิริ 6 (${derivedRefCode}) สะสม 10 แถม 1!\n${shareUrl}`,
      );
      setRefCopied(true);
      window.setTimeout(() => setRefCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const activeSlide = PROMO_SLIDES[slideIdx] ?? PROMO_SLIDES[0];

  return (
    <section id="tesla-marketing-hub" aria-label="สิทธิพิเศษและเครื่องมือช่วยเลือกหน้าร้าน" className="mt-4 grid gap-2.5">
      {/* Referred-by Welcome Strip (when opened via ?ref=...) */}
      {referredBy && (
        <div
          id="referral-welcome-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-50 px-3.5 py-2 text-xs text-amber-950"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Gift size={14} className="text-amber-700" />
            <span>ลิงก์ชวนเพื่อนจาก <b>{referredBy}</b> · แวะรับหน้าร้านเปิด 24 ชม. + สะสมแต้ม 10 แถม 1</span>
          </span>
        </div>
      )}

      {/* Slim Single-Strip Bundle Highlight & AI Concierge Bar */}
      <div
        id="promo-banner-slider"
        className="flex min-w-0 flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-emerald-600/25 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:px-4"
      >
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:justify-start">
          <button
            type="button"
            onClick={() => handleSlideAction(activeSlide)}
            id={`promo-slide-cta-${activeSlide.id}`}
            className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left transition hover:opacity-90 sm:flex-initial"
          >
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/60 bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-extrabold text-amber-900 sm:px-2.5 sm:text-[11px]">
              <Flame size={11} />
              {activeSlide.badge}
            </span>
            <span className="min-w-0 truncate text-xs font-extrabold text-[#0A1F14] sm:text-sm">
              {activeSlide.title} · <span className="text-[#008744]">{activeSlide.highlight}</span>
            </span>
          </button>
        </div>

        <div className="grid w-full min-w-0 grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:shrink-0 sm:items-center" id="marketing-quick-actions">
          <button
            type="button"
            id="mkt-btn-ai-concierge"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setActiveModal("concierge");
              if (!aiRec && !aiLoading) {
                void runAiConcierge(CONCIERGE_PRESETS[0]);
              }
            }}
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-emerald-600/35 bg-[#E8F8EE] px-2.5 text-[11px] font-extrabold text-emerald-950 transition hover:bg-emerald-100 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Sparkles size={13} className="shrink-0 text-[#00A651]" />
            <span className="truncate">AI จัดเซต</span>
          </button>

          <button
            type="button"
            id="mkt-btn-referral"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setActiveModal("referral");
            }}
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-slate-200 bg-[#F6FAF7] px-2.5 text-[11px] font-bold text-slate-800 transition hover:border-emerald-400 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Users size={13} className="shrink-0 text-[#00A651]" />
            <span className="truncate">ชวนเพื่อน</span>
          </button>
        </div>
      </div>

      {/* Portaled Modals to document.body */}
      {typeof document !== "undefined" &&
        activeModal !== null &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
            onClick={() => setActiveModal(null)}
          >
            {/* Modal: AI Night Concierge */}
            {activeModal === "concierge" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="AI จัดเซตโปรคืนนี้"
                onClick={(e) => e.stopPropagation()}
                id="ai-concierge-modal"
                className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-emerald-400/50 bg-[#07140e] p-5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles size={20} className="text-emerald-300" />
                    <div>
                      <h3 className="font-display text-lg font-black text-white">AI บัดดี้จัดเซตคืนนี้</h3>
                      <p className="text-[11px] text-emerald-200/75">
                        เลือกงบหรือสไตล์ แล้วหยิบทั้งเซตลงตะกร้าใน 1 แตะ
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดผู้ช่วย AI"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {CONCIERGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAiPrompt(preset);
                        void runAiConcierge(preset);
                      }}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        aiPrompt === preset
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-white/12 bg-white/5 text-white/75 hover:border-emerald-400/40"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <form
                  className="mt-2.5 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAiConcierge(aiPrompt);
                  }}
                >
                  <input
                    type="text"
                    value={aiPrompt}
                    maxLength={160}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="พิมพ์งบหรือฟีล เช่น งบ 200 เอาสูตรแดงกับดอกหอมๆ..."
                    className="min-h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 text-xs text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>จัดเซต</span>
                  </button>
                </form>

                {aiErr && <p className="mt-2 text-xs font-semibold text-amber-300">{aiErr}</p>}

                {aiLoading && !aiRec ? (
                  <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-black/35 py-8 text-xs text-emerald-200">
                    <Loader2 size={16} className="animate-spin" />
                    <span>กำลังคำนวณเซตที่คุ้มที่สุดให้คุณ...</span>
                  </div>
                ) : aiRec ? (
                  <div className="mt-3.5 rounded-2xl border border-amber-400/35 bg-black/45 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-black text-amber-300">{aiRec.headline}</p>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        {aiRec.providerLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/80">{aiRec.reason}</p>

                    <ul className="mt-2.5 grid gap-1.5">
                      {aiRec.items.map((it) => (
                        <li
                          key={it.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img src={it.image} alt="" width={28} height={28} className="size-7 rounded object-contain" />
                            <span className="truncate font-semibold text-white">
                              {it.name} ×{it.qty}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-amber-300">฿{it.price * it.qty}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                      <div>
                        <p className="text-[11px] text-white/65">รวมทั้งหมด</p>
                        <p className="font-mono text-lg font-black text-emerald-300">
                          สุทธิ ฿{aiRec.subtotal}{" "}
                          {aiRec.freeShippingUnlocked && (
                            <span className="text-xs font-bold text-amber-300">· ส่งฟรี!</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        id="ai-concierge-accept"
                        onClick={acceptAiBundle}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 text-xs font-black text-zinc-950 shadow transition active:scale-95"
                      >
                        <Plus size={15} /> หยิบทั้งเซตลงตะกร้า
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Modal 3: Referral Share Hub */}
            {activeModal === "referral" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="ชวนเพื่อนรับแต้มโบนัส"
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-purple-400/50 bg-[#091210] p-5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users size={20} className="text-purple-300" />
                    <h3 className="font-display text-lg font-black text-white">ชวนเพื่อนสั่ง · รับแต้มคู่</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดหน้าต่างชวนเพื่อน"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  ใส่ชื่อเล่นหรือเบอร์สมาชิกของคุณเพื่อสร้างลิงก์ชวนเพื่อน เมื่อเพื่อนสั่งผ่านลิงก์นี้ ระบบจะบันทึกชื่อผู้แนะนำลงบิลอัตโนมัติ รับแต้มสะสมพิเศษที่หน้าร้าน!
                </p>

                <label className="mt-3 grid gap-1 text-xs font-semibold text-emerald-200">
                  ชื่อเล่นสมาชิกของคุณ (ใช้สร้างลิงก์ชวนเพื่อน)
                  <input
                    type="text"
                    value={myRefInput}
                    maxLength={20}
                    onChange={(e) => setMyRefInput(e.target.value)}
                    placeholder={user?.displayName || "เช่น บอสปากน้ำ, เอกบุญศิริ..."}
                    className="min-h-10 rounded-xl border border-white/15 bg-black/45 px-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <div className="mt-3 rounded-2xl border border-white/12 bg-black/45 p-3">
                  <p className="text-[10px] font-bold text-amber-300">ลิงก์ชวนเพื่อนส่วนตัวของคุณ</p>
                  <p className="mt-0.5 break-all font-mono text-xs text-white/90">{shareUrl}</p>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void copyReferralLink()}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 transition active:scale-95"
                  >
                    {refCopied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{refCopied ? "คัดลอกแล้ว!" : "คัดลอกลิงก์ชวน"}</span>
                  </button>
                  <a
                    href={`${LINE_URL}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-600/25 px-3 text-xs font-extrabold text-emerald-200 no-underline transition hover:bg-emerald-600/35"
                  >
                    <Share2 size={15} />
                    <span>ส่งให้แอดมิน LINE</span>
                  </a>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
