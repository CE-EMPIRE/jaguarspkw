import { lazy, memo, Suspense, useDeferredValue, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShopCart, useShopCartActions, useShopMenu, type CartLine, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { getBackofficeHref, getConfiguredBackofficeHost, isBackofficeHost, isMemberCardHost } from "@/lib/domain-mode";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { CleanWordmark, GreenYellowChips } from "@/components/ui/badge-icon";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { MenuSubcatChips } from "@/components/menu-subcat-chips";
import { filterItemsBySubcat, subcatChipsForCat, validSubcatSelection } from "@/lib/menu-subcats";
import { useMenuSubcats } from "@/lib/menu-subcats-store";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
import { isItemVisibleOnStorefront, isStorefrontFilterShown } from "@/lib/storefront-visibility";
import { useScrollReveal } from "@/components/ui/holo-tilt";
import { flyToCart } from "@/lib/fly-to-cart";
import { ShimmerBadge } from "@/components/motion/jaguar-magicui";
import { AmbientScene } from "@/components/living/ambient-scene";
import { ChipPlate } from "@/components/living/chip-plate";

const TeslaMarketingShowcase = lazy(() =>
  import("@/components/tesla-marketing-showcase").then((m) => ({ default: m.TeslaMarketingShowcase })),
);
const StoreLocator = lazy(() =>
  import("@/components/store-locator").then((m) => ({ default: m.StoreLocator })),
);

function ViewportLazySection({
  children,
  minHeight = 280,
  rootMargin = "360px",
}: {
  children: ReactNode;
  minHeight?: number;
  rootMargin?: string;
}) {
  const [visible, setVisible] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  if (visible) {
    return <Suspense fallback={null}>{children}</Suspense>;
  }
  return <div ref={hostRef} style={{ minHeight }} aria-hidden="true" />;
}

const SHOP_LOCATION = {
  title: "JAGUAR SPK · ซอยบุญศิริ 6 สมุทรปราการ",
  address1: "ซอยบุญศิริ 6 ต.บางเมือง อ.เมืองสมุทรปราการ",
  lat: 13.6064,
  lng: 100.6067,
};

const STORE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "Store"],
  "@id": "https://jaguarspk.vercel.app/#store",
  name: "JAGUAR SPK น้ำกระท่อม สมุทรปราการ",
  alternateName: ["JAGUAR SPK", "JSPK", "จาร์ กัวร์ เอสพีเค"],
  slogan: "BREAK ALL LIMIT · สดชื่นเต็มร้อย พรีเมี่ยมทุกหยด",
  description:
    "ร้านน้ำกระท่อมแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ และโปรเขียว-เหลือง เปิดบริการหน้าร้านตลอด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ รับชำระเงินสดและโอนสแกน QR (สำหรับผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไปเท่านั้น)",
  url: "https://jaguarspk.vercel.app/",
  image: "https://jaguarspk.vercel.app/og.jpg",
  logo: "https://jaguarspk.vercel.app/icons/icon-512.png",
  telephone: "+66996125914",
  priceRange: "฿",
  currenciesAccepted: "THB",
  paymentAccepted: "Cash, PromptPay, Bank Transfer",
  openingHours: "Mo-Su 00:00-23:59",
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "00:00",
      closes: "23:59",
    },
  ],
  areaServed: [
    { "@type": "City", "name": "สมุทรปราการ" },
    { "@type": "AdministrativeArea", "name": "อำเภอเมืองสมุทรปราการ" },
    { "@type": "Place", "name": "ปากน้ำ" },
    { "@type": "Place", "name": "บางเมือง" },
    { "@type": "Place", "name": "ซอยบุญศิริ 6" },
  ],
  address: {
    "@type": "PostalAddress",
    streetAddress: "97/56 ซอยบุญศิริ 6 ต.บางเมือง",
    addressLocality: "อำเภอเมืองสมุทรปราการ",
    addressRegion: "สมุทรปราการ",
    postalCode: "10270",
    addressCountry: "TH",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 13.6100137,
    longitude: 100.6007439,
  },
  hasMap: "https://www.google.com/maps/place/?q=place_id:ChIJDxvJJHuh4jARidTbyNYu1S0",
  sameAs: ["https://line.me/R/ti/p/@880beqva"],
}).replace(/</g, "\\u003c");

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · หน้าร้านสมุทรปราการ ซอยบุญศิริ 6 เปิด 24 ชม." },
      {
        name: "description",
        content:
          "หน้าร้านน้ำกระท่อมแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ โปรเขียว-เหลือง และดอกคัดเกรด เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ รับเงินสดและเงินโอน (20+ เท่านั้น)",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/" }],
    scripts: [{ type: "application/ld+json", children: STORE_JSON_LD }],
  }),
  component: Home,
});

type Filter = "all" | "hot" | MenuCat;

const TAPE = ["หน้าร้านเปิด 24 ชม.", "รับเงินสด & โอน QR", "สะสม 10 แถม 1", "โปรเขียว-เหลือง", "ซอยบุญศิริ 6", "เฉพาะ 20+"];

const FILTERS: { id: Filter; label: string; sub: string; icon: string; gy?: boolean }[] = [
  { id: "all", label: "ทั้งหมด", sub: "เมนูครบหน้าร้าน", icon: "/assets/icons/chips/basket.webp" },
  { id: "hot", label: "ขายดีอันดับ 1", sub: "ยอดนิยมประจำร้าน", icon: "/assets/icons/chips/crown.webp" },
  { id: "bottle", label: "น้ำสมุนไพร", sub: "แช่เย็นจัด 1L", icon: "/assets/icons/chips/bottle.webp" },
  { id: "promo_gy", label: "โปรเขียว-เหลือง", sub: "แคปซูล · ฟาเทค · เซต", icon: BRAND_ASSETS.products_modern.pro_green_yellow, gy: true },
  { id: "flower", label: "ดอกกัญชา", sub: "โหลแก้วคัดเกรด", icon: "/assets/icons/chips/crystal.webp" },
  { id: "smoke", label: "บุหรี่", sub: "ซองพร้อมหยิบ", icon: BRAND_ASSETS.products_modern.cigarettes },
  { id: "addon", label: "มิกเซอร์", sub: "น้ำตาลสดแท้แช่เย็น", icon: "/assets/icons/chips/palm.webp" },
];

/** Cut-out bottles for the lit card stage. Photos uploaded by the shop are never replaced. */
const STAGE_CUTOUTS: Record<string, string> = {
  red: "/brand/menu-v2/kratom-red-cut.webp",
  silver: "/brand/menu-v2/kratom-silver-cut.webp",
  kai: "/brand/menu-v2/kratom-kai-black-cut.webp",
};
const isBundledImage = (src: string) => src.startsWith("/assets/") || src.startsWith("/brand/");

function Home() {
  const navigate = useNavigate();
  const [hostRedirectLabel, setHostRedirectLabel] = useState<string | null>(null);

  useEffect(() => {
    if (isBackofficeHost()) {
      setHostRedirectLabel("กำลังเข้าสู่ระบบหลังบ้าน...");
      void navigate({ to: "/staff", replace: true });
      return;
    }
    if (isMemberCardHost()) {
      setHostRedirectLabel("กำลังเปิดหน้าบัตรสะสมแต้ม...");
      void navigate({ to: "/card", replace: true });
    }
  }, [navigate]);

  const { menu, visibility, findLiveProduct } = useShopMenu();
  const cart = useShopCart();
  // The tapped pill highlights at once; the product grid follows in an
  // interruptible render, so a tap never waits for the cards.
  const [selectedFilter, setFilter] = useState<Filter>("all");
  const filter = useDeferredValue(selectedFilter);
  const [promoSlide, setPromoSlide] = useState<0 | 1>(1);
  const subcatSnap = useMenuSubcats();
  const [subcatSel, setSubcatSel] = useState("all");
  const [comboFormula, setComboFormula] = useState<"สูตรแดง" | "สูตรเงิน" | "สูตรไก่">("สูตรแดง");
  const [comboFlower, setComboFlower] = useState<"Superboof" | "Mochi" | "คิง" | "ไมอามี่" | "Trim">("Superboof");
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const segRef = useRef<HTMLDivElement>(null);
  const filterMountedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useScrollReveal(
    [
      filter,
      subcatSel,
      subcatSnap.subcats.length,
      Object.keys(subcatSnap.assignments).length,
      visibility.hiddenCategories.join(","),
      visibility.showComboPromo ? "1" : "0",
    ].join("|"),
  );

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("jg-last-cart") ?? "[]");
      if (Array.isArray(saved)) setLastCart(saved);
    } catch {
      /* ignore */
    }
  }, []);

  // Keep the chosen filter pill centered horizontally ONLY on user tab change (never scroll window vertically!)
  useEffect(() => {
    if (!filterMountedRef.current) {
      filterMountedRef.current = true;
      return;
    }
    const rail = segRef.current;
    const btn = rail?.querySelector<HTMLElement>(`#filter-${selectedFilter}`);
    if (!rail || !btn) return;
    const targetLeft = btn.offsetLeft - rail.clientWidth / 2 + btn.clientWidth / 2;
    rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [selectedFilter]);

  const storefrontMenu = menu.filter((m) => isItemVisibleOnStorefront(m, visibility));
  const superboof1Item = storefrontMenu.find((m) => m.id === "superboof1");
  const hasSuperboof3 = storefrontMenu.some((m) => m.id === "superboof");
  // Deduplicate superboof1 into the unified superboof card (1G / 3G selector)
  const dedupedMenu = hasSuperboof3 ? storefrontMenu.filter((m) => m.id !== "superboof1") : storefrontMenu;
  const hotItems = dedupedMenu
    .filter((m) => Boolean(m.hotRank && m.hotRank <= 4 && m.inStock))
    .sort((a, b) => (a.hotRank ?? 99) - (b.hotRank ?? 99));
  const isCatFilter = filter !== "all" && filter !== "hot";
  const subcatChips = isCatFilter ? subcatChipsForCat(dedupedMenu, filter, subcatSnap) : [];
  const activeSubcat = isCatFilter ? validSubcatSelection(subcatSel, filter, subcatSnap) : "all";
  const visible =
    filter === "hot"
      ? hotItems
      : filterItemsBySubcat(
          dedupedMenu.filter((item) => filter === "all" || item.cat === filter),
          activeSubcat,
          subcatSnap,
        );
  const showComboCard = filter === "all" && visibility.showComboPromo;
  const displayCount = visible.length + (showComboCard ? 1 : 0);
  const counts: Record<Filter, number> = {
    all: dedupedMenu.length + (visibility.showComboPromo ? 1 : 0),
    hot: hotItems.length,
    bottle: dedupedMenu.filter((m) => m.cat === "bottle").length,
    promo_gy: dedupedMenu.filter((m) => m.cat === "promo_gy").length,
    flower: dedupedMenu.filter((m) => m.cat === "flower").length,
    smoke: dedupedMenu.filter((m) => m.cat === "smoke").length,
    addon: dedupedMenu.filter((m) => m.cat === "addon").length,
  };
  // A category with nothing to sell has no tab; it comes back with its first product
  const visibleFilters = FILTERS.filter((f) => isStorefrontFilterShown(f.id, counts[f.id], visibility));
  const selectedFilterShown = visibleFilters.some((f) => f.id === selectedFilter);

  // Return to "all" when the open category is hidden by staff or runs empty
  useEffect(() => {
    if (!selectedFilterShown) setFilter("all");
  }, [selectedFilterShown]);

  if (hostRedirectLabel) {
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-muted">
        {hostRedirectLabel}
      </div>
    );
  }
  const comboQty = cart.qty(COMBO.id);

  return (
    <div className="jl-home">
      <AmbientScene scene={filter} />
      {/* ── Hero ── */}
      <section className="hero-street relative overflow-hidden" aria-labelledby="hero-title">
        <img
          src={BRAND_ASSETS.decor_front.hero}
          alt=""
          aria-hidden="true"
          width={1024}
          height={576}
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover opacity-85"
        />
        {/* Subtle icicle corner accents */}
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={120}
          height={120}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-14 left-0 z-[2] size-18 select-none object-contain opacity-65 sm:size-24"
        />
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={120}
          height={120}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-14 right-0 z-[2] size-18 -scale-x-100 select-none object-contain opacity-65 sm:size-24"
        />
        {/* Floating 24H Cyber Badge top-right */}
        <img
          src={BRAND_ASSETS.decor_front.badge_24h}
          alt="เปิดบริการหน้าร้าน 24 ชม."
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-16 right-3 z-20 size-16 select-none object-contain sm:top-18 sm:right-6 sm:size-20"
        />
        <img
          src={BRAND_ASSETS.decor_front.crown_banner}
          alt=""
          aria-hidden="true"
          width={1024}
          height={106}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-x-0 top-[4.25rem] z-[2] mx-auto hidden h-7 w-auto max-w-[92vw] select-none object-contain opacity-95 sm:block"
        />
        <div className="wrap hero-grid relative z-10">
          <div className="hero-art">
            <img
              src="/brand/logo-hd-2026/logo-clean-2026.webp"
              alt="JAGUAR SPK · สมุทรปราการ · ซอยบุญศิริ 6"
              className="hero-logo"
              width={720}
              height={360}
              fetchPriority="high"
              decoding="async"
            />
            <JaguarMascot
              className="hero-mascot"
              pose="celebrate"
              eager
              autoWink
              tapLine="แช่เย็นเจี๊ยบ พร้อมรับที่หน้าร้าน!"
            />
            <img
              src={BRAND_ASSETS.decor_front.ice_splash}
              alt=""
              aria-hidden="true"
              width={180}
              height={180}
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute right-1 -bottom-2 z-10 size-24 select-none object-contain opacity-95 sm:size-28"
            />
            <span className="bubble">แวะรับหน้าร้าน 24 ชม.!</span>
          </div>

          <div>
            <div className="rise inline-flex flex-wrap items-center gap-2">
              <p className="eyebrow">เปิด 24 ชม. · ซอยบุญศิริ 6 สมุทรปราการ</p>
            </div>
            <h1 id="hero-title" className="street-title rise rise-1 mt-3">
              <span className="tilt">ต้มสด</span> <span className="hl">เย็นเจี๊ยบ</span>
              <br />
              <span className="gold">แวะรับหน้าร้าน</span>
            </h1>
            <p className="lede rise rise-2 mt-4 max-w-md">
              น้ำสมุนไพรแช่เย็นขวด 1 ลิตร มีทั้งโปรเขียว-เหลืองและดอกคัดเกรด แวะหน้าร้านซอยบุญศิริ 6 ได้ตลอด 24 ชม. จ่ายเงินสดหรือสแกน QR ก็ได้
            </p>
            <div className="rise rise-3 mt-6 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link to="/" hash="menu" className="jg-cyber-cta-primary !min-h-12 !px-6 !text-sm" id="hero-cta-menu">
                <span>ดูเมนูแล้วสั่งเลย</span> <ArrowRight size={18} />
              </Link>
              {visibility.showComboPromo && (
                <button
                  type="button"
                  className="btn btn-gold relative inline-flex items-center gap-2"
                  onClick={() => {
                    cart.add(COMBO.id);
                    cart.setCartOpen(true);
                  }}
                  id="hero-cta-combo"
                >
                  <img
                    src={BRAND_ASSETS.decor_front.badge_hex}
                    alt=""
                    aria-hidden="true"
                    width={28}
                    height={28}
                    loading="lazy"
                    decoding="async"
                    className="size-6 shrink-0 object-contain"
                  />
                  <span>ชุดคอมโบหน้าร้าน ฿{COMBO.price}</span>
                </button>
              )}
            </div>

            <div
              id="hero-status-pill"
              className="rise rise-3 mt-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-[#A6FF00]/30 bg-[#050816]/92 px-3.5 py-1.5 text-xs font-bold text-[#F4F9F5] shadow-sm"
            >
              <img
                src={BRAND_ASSETS.decor_front.badge_24h}
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>เปิดบริการหน้าร้าน 24 ชม. · รับเงินสด &amp; เงินโอน QR · สะสม {STAMP_GOAL} แถม 1</span>
            </div>
            <div>
              <Link
                to="/track"
                className="jg-glass-pill rise rise-3 mt-2.5 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#A6FF00]/25 bg-[#0D1F10]/92 px-3.5 py-1 text-xs font-bold text-[#F4F9F5] shadow-xs transition hover:border-[#A6FF00]/55"
                id="hero-track-link"
              >
                <Package size={14} className="shrink-0 text-[#A6FF00]" />
                <span>จองคิวรับหน้าร้านแล้ว? ตรวจรหัสออเดอร์</span>
                <ArrowRight size={13} className="shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* ── Cyber-Chill Promo Banner (Left 55% Clean Dark Zone strictly; Combo slide only if showComboPromo) ── */}
        {visibility.showPromoBanner && (
          <section
            id="cyber-promo-carousel"
            aria-label="โปรโมชันพิเศษหน้าร้าน"
            className="mt-4"
          >
            <div
              data-reveal=""
              className="relative overflow-hidden rounded-2xl border border-[#A6FF00]/25 bg-[#050816] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)]"
            >
              {visibility.showComboPromo && promoSlide === 0 ? (
                <div
                  key="slide-combo-150"
                  id="promo-slide-combo-150"
                  className="promo-slide relative min-h-[188px] w-full bg-cover bg-right bg-no-repeat sm:min-h-[230px]"
                  style={{
                    backgroundImage: `url(${BRAND_ASSETS.banners.combo_150})`,
                  }}
                >
                  {/* Left 55% Clean Dark Zone */}
                  <div className="flex min-h-[188px] w-[55%] max-w-[55%] flex-col justify-center py-4 pr-2 pl-4 sm:min-h-[230px] sm:py-6 sm:pl-7">
                    <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#FFC400]/45 bg-[#050816]/85 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#FFC400] uppercase">
                      HOT COMBO · ฿150
                    </span>
                    <h2 className="mt-1.5 font-display text-lg leading-tight font-black text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-2xl md:text-3xl">
                      ชุดคอมโบ ฿{COMBO.price}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-200 sm:text-xs">
                      น้ำสมุนไพร 1L (แดง/เงิน/ไก่) + ดอกคัดเกรด (ซุปเปอร์บูฟ/โมชิ/คิง/ไมอามี่/ทริม)
                    </p>
                    <div className="mt-3">
                      <button
                        type="button"
                        id="banner-combo-cta"
                        onClick={() => {
                          cart.add(COMBO.id);
                          cart.setCartOpen(true);
                        }}
                        className="jg-cyber-cta-primary !min-h-9 !px-3.5 !text-xs sm:!min-h-10 sm:!px-5 sm:!text-sm"
                      >
                        <span>สั่งชุดคอมโบ ฿{COMBO.price}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key="slide-vip-10plus1"
                  id="promo-slide-vip-10plus1"
                  className="promo-slide relative min-h-[188px] w-full bg-cover bg-right bg-no-repeat sm:min-h-[230px]"
                  style={{
                    backgroundImage: `url(${BRAND_ASSETS.banners.vip_10plus1})`,
                  }}
                >
                  {/* Left 55% Clean Dark Zone */}
                  <div className="flex min-h-[188px] w-[55%] max-w-[55%] flex-col justify-center py-4 pr-2 pl-4 sm:min-h-[230px] sm:py-6 sm:pl-7">
                    <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#A6FF00]/45 bg-[#050816]/85 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#A6FF00] uppercase">
                      VIP CLUB · 10 แถม 1
                    </span>
                    <h2 className="mt-1.5 font-display text-lg leading-tight font-black text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-2xl md:text-3xl">
                      บัตร VIP สะสม {STAMP_GOAL} แถม 1
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-200 sm:text-xs">
                      ทุกขวด 1L และทุกถุงรับ 1 แต้มทันที แต้มไม่หายแม้เปลี่ยนเครื่อง
                    </p>
                    <div className="mt-3">
                      <Link
                        to="/card"
                        id="banner-vip-cta"
                        className="jg-cyber-cta-primary !min-h-9 !px-3.5 !text-xs sm:!min-h-10 sm:!px-5 sm:!text-sm"
                      >
                        <span>เปิดบัตร VIP 10+1</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Carousel Controls (only shown when Combo promo is also enabled) */}
              {visibility.showComboPromo && (
                <div className="flex items-center justify-between border-t border-[#A6FF00]/15 bg-[#050816]/90 px-3.5 py-2">
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="เลือกแบนเนอร์โปรโมชัน">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={promoSlide === 0}
                      onClick={() => setPromoSlide(0)}
                      id="promo-dot-0"
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        promoSlide === 0
                          ? "bg-[#A6FF00] text-[#050816]"
                          : "bg-[#0D1F10] text-slate-300 hover:text-white"
                      }`}
                    >
                      1 · คอมโบ ฿150
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={promoSlide === 1}
                      onClick={() => setPromoSlide(1)}
                      id="promo-dot-1"
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                        promoSlide === 1
                          ? "bg-[#FFC400] text-[#050816]"
                          : "bg-[#0D1F10] text-slate-300 hover:text-white"
                      }`}
                    >
                      2 · VIP 10 แถม 1
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="แบนเนอร์ก่อนหน้า"
                      onClick={() => setPromoSlide((s) => (s === 0 ? 1 : 0))}
                      className="inline-flex size-7 items-center justify-center rounded-full border border-[#A6FF00]/25 bg-[#0D1F10] text-slate-200 hover:border-[#A6FF00]"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="แบนเนอร์ถัดไป"
                      onClick={() => setPromoSlide((s) => (s === 0 ? 1 : 0))}
                      className="inline-flex size-7 items-center justify-center rounded-full border border-[#A6FF00]/25 bg-[#0D1F10] text-slate-200 hover:border-[#A6FF00]"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── Slim Promo & AI Concierge Bar ── */}
        {visibility.showAiConciergeBar && (
          <Suspense fallback={null}>
            <TeslaMarketingShowcase showComboPromo={visibility.showComboPromo} />
          </Suspense>
        )}

        {/* ── Menu (3D Dimensional JAGUAR SPK Showcase Banner + Live Grid) ── */}
        <section id="menu" data-scene={filter} className="section wall wall-menu !mt-5" aria-labelledby="menu-title">
          <div
            data-reveal=""
            className="relative overflow-hidden rounded-3xl border border-[#A6FF00]/30 bg-[#07150C]/90 px-4 py-4 sm:px-6 sm:py-5"
            style={{
              boxShadow:
                "inset 0 1.5px 0 rgba(166,255,0,0.24), inset 0 -1px 0 rgba(0,0,0,0.45), 0 20px 44px -18px rgba(0,230,118,0.34)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-[62%] select-none overflow-hidden sm:w-[50%]"
            >
              <img
                src={BRAND_ASSETS.layouts_3d.front}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-right opacity-55 saturate-125"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, #07150C 0%, rgba(7,21,12,0.84) 38%, rgba(7,21,12,0.22) 80%, transparent 100%)",
                }}
              />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00E676] via-[#A6FF00] to-[#FFC400]"
            />

            <div className="relative z-10 flex flex-wrap items-end justify-between gap-3">
              <div>
                <BrandEyebrow>รับที่หน้าร้าน ซอยบุญศิริ 6 · เงินสด &amp; โอน QR · {STAMP_GOAL} แถม 1</BrandEyebrow>
                <BrandDisplay as="h2" id="menu-title" className="mt-1 text-2xl sm:text-3xl">
                  เมนูหน้าร้านพร้อมหยิบวันนี้
                </BrandDisplay>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CyberLiveRadarGif label="LIVE 24 ชม." accent="#00E676" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A6FF00]/35 bg-[#0D1F10]/95 px-2.5 py-1 text-[11px] font-bold text-[#A6FF00] shadow-xs">
                  <img
                    src={BRAND_ASSETS.decor_front.ice_splash}
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none size-5 shrink-0 select-none object-contain"
                  />
                  ต้มสด · แช่เย็นเจี๊ยบ
                </span>
                <p className="jl-count tabular-nums">
                  {displayCount} รายการ
                </p>
              </div>
            </div>
          </div>

          {lastCart.length > 0 && cart.count === 0 && (() => {
            const validLines = lastCart.flatMap((line) => {
              const p = findLiveProduct(line.id);
              return p ? [{ ...p, qty: line.qty }] : [];
            });
            if (validLines.length === 0) return null;
            const totalUnits = validLines.reduce((s, l) => s + l.qty, 0);
            const totalAmt = validLines.reduce((s, l) => s + l.price * l.qty, 0);
            const previewNames = validLines
              .slice(0, 2)
              .map((l) => `${l.name} ×${l.qty}`)
              .join(" · ");
            return (
              <div
                id="home-reorder-bar"
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#A6FF00]/25 bg-[#0D1F10]/95 px-3.5 py-2.5 text-[#F4F9F5] shadow-2xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-[#FFC400]">
                    สั่งซ้ำรายการเดิม · {totalUnits} ชิ้น
                  </p>
                  <p className="truncate text-xs font-semibold text-slate-300">
                    {previewNames}
                    {validLines.length > 2 ? ` +อีก ${validLines.length - 2}` : ""} · ฿{totalAmt.toLocaleString("th-TH")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    for (const l of validLines) {
                      for (let i = 0; i < Math.min(l.qty, 10); i++) cart.add(l.id);
                    }
                    cart.setCartOpen(true);
                  }}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#00A651] bg-[#A6FF00] px-3.5 text-xs font-black text-[#050816] transition active:scale-95"
                  id="home-reorder-btn"
                >
                  <RotateCcw size={13} /> สั่งซ้ำ
                </button>
              </div>
            );
          })()}

          {/* Clean Minimalist Filter Pills */}
          <div className="seg-wrap mt-3.5 mb-3">
            <div ref={segRef} className="seg jl-rail" role="tablist" aria-label="กรองเมนู">
              <ChipPlate railRef={segRef} activeId={selectedFilter} tabCount={visibleFilters.length} />
              {visibleFilters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  data-cat={f.id}
                  aria-selected={selectedFilter === f.id}
                  onClick={() => {
                    setFilter(f.id);
                    setSubcatSel("all");
                  }}
                  id={`filter-${f.id}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <img
                    src={f.icon}
                    alt=""
                    width={34}
                    height={34}
                    loading={hydrated ? "eager" : "lazy"}
                    decoding="async"
                    className="jl-chip-icon"
                  />
                  <span>{f.label}</span>
                  {f.gy && <GreenYellowChips size="xs" />}
                  <span className="seg-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {isCatFilter && subcatChips.length > 0 && (
            <MenuSubcatChips
              chips={subcatChips}
              selected={activeSubcat}
              onSelect={setSubcatSel}
              totalCount={counts[filter]}
              idPrefix={`home-subcat-${filter}`}
              ariaLabel="กรองหมวดย่อย"
              className="-mt-1 mb-3"
            />
          )}

          <div ref={gridRef} className="p-grid mt-1">
            {visible.map((item, i) => (
              <ProductCard
                key={item.id}
                item={item}
                altVariant={item.id === "superboof" ? superboof1Item : undefined}
                index={i}
                itemQty={cart.qty(item.id)}
                altQty={item.id === "superboof" ? cart.qty("superboof1") : 0}
                feature={i === 0 && item.cat === "bottle"}
              />
            ))}
            {showComboCard && <ComboMenuCard index={visible.length} existingCount={visible.length} qty={comboQty} />}
          </div>
          {filter !== "bottle" && filter !== "addon" && (
            <p className="mt-4 text-xs text-muted">
              สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ
            </p>
          )}
        </section>

        {/* ── Combo (Hidden by default; controllable via Storefront Visibility settings in /staff) ── */}
        {visibility.showComboPromo && (
          <section className="section" aria-labelledby="combo-title">
            <div
              className="panel combo relative overflow-hidden"
              style={{
                backgroundImage: `linear-gradient(90deg, rgba(11,17,20,0.92) 0%, rgba(19,28,32,0.88) 62%, rgba(11,17,20,0.72) 100%), url(${BRAND_ASSETS.banners.combo_150})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            >
              <div className="combo-media overflow-hidden">
                <img src={BRAND_ASSETS.products_modern.formula_red} alt="น้ำกระท่อมสูตรแดง 1 ลิตร" width={768} height={768} loading="lazy" decoding="async" />
                <img src={BRAND_ASSETS.products_modern.flower_jar} alt="โหลแก้วดอกกัญชาคัดเกรด" width={768} height={768} loading="lazy" decoding="async" />
                <img
                  src={BRAND_ASSETS.decor_front.ice_splash}
                  alt=""
                  aria-hidden="true"
                  width={180}
                  height={180}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none !h-20 !w-20 absolute right-2 bottom-2 z-[1] select-none !object-contain opacity-90"
                />
                <span className="combo-plus" aria-hidden>
                  <Plus size={20} />
                </span>
              </div>
              <div className="relative p-5 md:p-8 md:pl-2">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/80 bg-[#0B1114]/90 p-0.5 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
                      <img
                        src={BRAND_ASSETS.products_modern.combo_150}
                        alt="ชุดคอมโบ 150"
                        width={44}
                        height={44}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full rounded-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <BrandEyebrow tone="gold">ชุดคอมโบคุ้มสุดหน้าร้าน</BrandEyebrow>
                      <BrandDisplay as="h2" id="combo-title" gradient="gold" className="mt-0.5 text-3xl sm:text-4xl">
                        ชุดคอมโบ ฿{COMBO.price}
                      </BrandDisplay>
                    </div>
                  </div>
                  <div className="relative shrink-0">
                    <img
                      src={BRAND_ASSETS.decor_front.badge_hex}
                      alt=""
                      aria-hidden="true"
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                      className="pointer-events-none size-14 select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)] sm:size-16"
                    />
                  </div>
                </div>
                <p className="lede mt-2 text-slate-200">
                  จับคู่คุ้มสุดที่หน้าร้าน — เลือกสูตรน้ำ 1 ลิตร และดอกคัดเกรดที่ชอบได้ทันที
                </p>
                <div className="mt-3 space-y-2" id="combo-options">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-amber-300">สูตรน้ำ:</span>
                    {(["สูตรแดง", "สูตรเงิน", "สูตรไก่"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setComboFormula(f)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                          comboFormula === f
                            ? "border-[#00A651] bg-[#A6FF00] text-[#050816]"
                            : "border-white/20 bg-[#131C20] text-slate-200 hover:border-emerald-400"
                        }`}
                      >
                        {f.replace("สูตร", "")}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold text-amber-300">ดอก:</span>
                    {(["Superboof", "Mochi", "คิง", "ไมอามี่", "Trim"] as const).map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        onClick={() => setComboFlower(fl)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-extrabold transition ${
                          comboFlower === fl
                            ? "border-amber-400 bg-[#FFC400] text-[#050816]"
                            : "border-white/20 bg-[#131C20] text-slate-200 hover:border-amber-400"
                        }`}
                      >
                        {fl}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {comboQty > 0 ? (
                    <QtyStepper id={COMBO.id} qty={comboQty} label={COMBO.name} />
                  ) : (
                    <button
                      type="button"
                      className="btn btn-gold"
                      onClick={(e) => {
                        flyToCart(
                          e.currentTarget.closest(".panel.combo")?.querySelector<HTMLElement>(".combo-media img"),
                        );
                        try {
                          localStorage.setItem("jg-combo-choice", `${comboFormula} + ${comboFlower}`);
                        } catch {
                          /* ignore */
                        }
                        cart.add(COMBO.id);
                      }}
                      id="combo-add"
                    >
                      <Plus size={18} /> ใส่ตะกร้า
                    </button>
                  )}
                  <a
                    href={`https://line.me/R/oaMessage/@880beqva/?${encodeURIComponent(
                      `แวะรับหน้าร้าน ชุดคอมโบ ฿${COMBO.price} (${comboFormula} + ดอก ${comboFlower}) ครับ`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary h-10 px-4 text-xs"
                    id="combo-line-direct"
                  >
                    <MessageCircle size={15} /> ทักจองรับหน้าร้าน {LINE_ID}
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── How it works (Walk-In Storefront) ── */}
        {visibility.showHowItWorks && (
          <section className="section" aria-labelledby="how-title">
            <div className="panel rider" data-reveal="">
              <div className="rider-art">
                <img
                  src="/brand/mascot/3062.webp"
                  alt="มาสคอตเสือจากัวร์ JAGUAR SPK ต้อนรับหน้าร้าน"
                  loading="lazy"
                  decoding="async"
                  width={900}
                  height={900}
                  className="jg-rider-scooter pointer-events-none select-none object-contain"
                />
              </div>
              <div className="p-5 md:p-8">
                <p className="eyebrow">แวะซื้อหน้าร้านซอยบุญศิริ 6</p>
                <span className="mt-2 inline-flex w-fit items-center rounded-full border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#00D4FF]">
                  3 ขั้นตอนง่ายๆ
                </span>
                <h2 id="how-title" className="h-section mt-2">
                  สั่งง่าย แค่ 3 ขั้นตอน
                </h2>
                <ol className="mt-5 grid gap-3">
                  {[
                    { n: "01", icon: "/icons/3d/krt-red.webp", t: "เลือกเมนูที่ชอบ", d: "ดูเมนูสดใหม่หรือกดจองคิวไว้ล่วงหน้า" },
                    { n: "02", icon: "/icons/3d/pro-cat-gy.webp", t: "แวะรับที่หน้าร้าน", d: "ซอยบุญศิริ 6 เปิดต้อนรับ 24 ชม. ทุกวัน" },
                    { n: "03", icon: "/icons/3d/fin-cashier.webp", t: "ชำระเงินสด หรือ โอน QR", d: "สะสมแต้ม 10 แถม 1 ทันทีทุกขวดและทุกถุง" },
                  ].map((s, i) => (
                    <li
                      key={s.n}
                      className="step"
                      data-reveal=""
                      style={{ "--reveal-delay": `${140 + i * 95}ms` } as CSSProperties}
                    >
                      <img src={s.icon} alt="" width={128} height={128} loading="lazy" decoding="async" />
                      <div>
                        <p className="step-n">ขั้นตอน {s.n}</p>
                        <p className="mt-1 font-display text-lg font-semibold">{s.t}</p>
                        <p className="text-sm text-muted">{s.d}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>
        )}

        {/* ── Loyalty ── */}
        {visibility.showVipClub && <ClubSection />}

        {/* ── Store Locator & Map (Viewport-deferred so Google Maps SDK never blocks initial load) ── */}
        {visibility.showStoreMap && (
          <ViewportLazySection minHeight={320} rootMargin="360px">
            <StoreLocator />
          </ViewportLazySection>
        )}

        {/* ── Footer ── */}
        <footer className="section pb-6">
          <div data-reveal="" className="flex flex-wrap items-center gap-3">
            <CleanWordmark showAvatar showCrown />
            <p className="text-xs text-muted">หน้าร้านเปิด 24 ชม. · ซอยบุญศิริ 6 สมุทรปราการ</p>
          </div>
          <div
            data-reveal=""
            className="mt-5 grid gap-2 text-sm sm:grid-cols-3"
            style={{ "--reveal-delay": "90ms" } as CSSProperties}
          >
            <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-map">
              <MapPin size={16} className="text-gold" /> 97/56 ซอยบุญศิริ 6
            </a>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-line">
              <MessageCircle size={16} className="text-em-hi" /> LINE {LINE_ID}
            </a>
            <span className="btn btn-ghost justify-start">
              <Clock3 size={16} className="text-gold" /> เปิดหน้าร้าน 24 ชม. (เงินสด &amp; โอน QR)
            </span>
          </div>
          <p className="footer-legal mt-4">
            จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร
            ห้ามสูบหรือบริโภคในที่สาธารณะ ผลิตภัณฑ์จำหน่ายตามกฎหมายที่เกี่ยวข้องของประเทศไทย
            ดื่มและใช้อย่างมีสติ
          </p>
          <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>© 2026 JAGUAR SPK · สมุทรปราการ</span>
            {getConfiguredBackofficeHost() ? (
              <a
                href={getBackofficeHref("/")}
                className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline"
                id="footer-staff"
              >
                <ShieldCheck size={14} /> สำหรับพนักงาน
              </a>
            ) : (
              <Link to="/staff" className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline" id="footer-staff">
                <ShieldCheck size={14} /> สำหรับพนักงาน
              </Link>
            )}
          </p>
        </footer>
      </div>
    </div>
  );
}

function ClubSection() {
  const my = useMyCard();
  const points = my.card?.balances ?? { kratom: 0, cannabis: 0 };
  return (
    <section className="section wall wall-club" aria-labelledby="club-title">
      <div data-reveal="" className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-2">
            <img
              src={BRAND_ASSETS.decor_front.crown_banner}
              alt=""
              aria-hidden="true"
              width={512}
              height={53}
              loading="lazy"
              decoding="async"
              className="pointer-events-none h-6 w-auto max-w-full select-none object-contain opacity-95 sm:h-7"
            />
            <img
              src={BRAND_ASSETS.vip.badge_vip}
              alt=""
              aria-hidden="true"
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className="pointer-events-none size-7 shrink-0 select-none object-contain drop-shadow-[0_2px_8px_rgba(255,196,0,0.45)] sm:size-8"
            />
          </div>
          <BrandEyebrow>คลับสมาชิก VIP · JAGUAR SPK</BrandEyebrow>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
            <BrandDisplay as="h2" id="club-title" className="text-3xl sm:text-4xl">
              บัตรสะสมแต้ม
            </BrandDisplay>
            <p
              className="jg-glass-pill inline-flex shrink-0 items-center rounded-full border border-emerald-600/25 bg-white px-3 py-1 text-xs font-bold text-[#0A1F14] shadow-2xs"
              id="club-member"
              data-selectable="true"
            >
              {my.card ? `สมาชิก ${my.card.memberCode}` : my.signedOut ? "ยังไม่เป็นสมาชิก" : "····"}
            </p>
          </div>
          <p className="jg-glass-pill jg-glass-pill-multi mt-2.5 inline-block max-w-2xl rounded-2xl border border-emerald-600/20 bg-white/95 px-4 py-2 text-xs font-semibold leading-relaxed text-[#0A1F14] shadow-2xs sm:text-sm">
            น้ำ 1 ขวด = 1 แต้ม · กัญชา 1 ถุง (ทุกพันธุ์) = 1 แต้ม · ครบ {STAMP_GOAL} แต้มรับฟรี 1 · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานปั๊มให้ทันทีที่หน้าร้าน
          </p>
        </div>
        <JaguarMascot
          variant="admin"
          className="h-28 w-24 shrink-0 sm:h-36 sm:w-28"
          autoWink
          tapLine="สะสมครบ 10 แถมฟรี 1 ค่ะ!"
        />
      </div>
      {my.signedOut && (
        <Link to="/login" search={{ next: "/card" }} className="btn btn-primary mt-4 w-full sm:w-auto" id="club-login">
          <LogIn size={18} /> เข้าสู่ระบบเพื่อสะสมแต้ม
        </Link>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <PassCard
          to="/card"
          skin="pass-kratom"
          bgImage={BRAND_ASSETS.vip.vip_emerald}
          label="บัตร VIP น้ำกระท่อม"
          title="บัตรน้ำกระท่อม"
          points={points.kratom}
          icon={BRAND_ASSETS.vip.badge_vip}
          index={0}
        />
        <PassCard
          to="/cannabis-card"
          skin="pass-flower"
          bgImage={BRAND_ASSETS.vip.vip_gold}
          label="บัตร VIP กัญชา"
          title="บัตรกัญชา"
          points={points.cannabis}
          icon={BRAND_ASSETS.vip.badge_vip}
          index={1}
        />
      </div>
    </section>
  );
}

const QtyStepper = memo(function QtyStepper({ id, qty, label }: { id: string; qty: number; label: string }) {
  const cart = useShopCartActions();
  return (
    <div className="stepper">
      <button type="button" aria-label={`ลด ${label}`} onClick={() => cart.remove(id)} id={`qty-minus-${id}`}>
        <Minus size={15} />
      </button>
      <span aria-live="polite">
        <span key={qty} className="jg-qty-pop">
          {qty}
        </span>
      </span>
      <button
        type="button"
        aria-label={`เพิ่ม ${label}`}
        onClick={(e) => {
          flyToCart(e.currentTarget.closest(".p-card, .panel.combo")?.querySelector<HTMLElement>("img.p-img, .combo-media img"));
          cart.add(id);
        }}
        id={`qty-plus-${id}`}
      >
        <Plus size={15} />
      </button>
    </div>
  );
});

const ProductCard = memo(function ProductCard({
  item,
  altVariant,
  index,
  itemQty,
  altQty,
  feature = false,
}: {
  item: LiveMenuItem;
  altVariant?: LiveMenuItem;
  index: number;
  itemQty: number;
  altQty: number;
  /** Lays the card out on its side across two columns */
  feature?: boolean;
}) {
  const cart = useShopCartActions();
  const [useAlt, setUseAlt] = useState(false);
  const activeItem = useAlt && altVariant ? altVariant : item;
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const pulseTimerRef = useRef<number | undefined>(undefined);
  const qty = activeItem === item ? itemQty : altQty;
  const isTopHot = Boolean(item.hotRank && item.hotRank <= 3 && activeItem.inStock);
  const isSuperboof3g = activeItem.id === "superboof";

  const tagLabel = !activeItem.inStock
    ? "หมดชั่วคราว"
    : isTopHot
      ? item.hotRank === 1
        ? "TOP #1 ขายดี"
        : item.soldCount && item.soldCount >= 3
          ? `ขายดี · ออก ${item.soldCount}`
          : "TOP ขายดี"
      : isSuperboof3g
        ? "แพ็กคุ้ม 3G"
        : activeItem.tag;

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const handleAdd = (trigger: HTMLElement) => {
    if (!activeItem.inStock) return;
    flyToCart(trigger.closest(".p-card")?.querySelector<HTMLElement>("img.p-img"));
    setBurstKey((k) => k + 1);
    setPulsing(true);
    if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulsing(false), 220);
    cart.add(activeItem.id);
  };

  const kindLabel =
    activeItem.cat === "bottle"
      ? "น้ำสมุนไพร · 1L"
      : activeItem.cat === "promo_gy"
        ? "โปรเขียว-เหลือง"
        : activeItem.cat === "smoke"
          ? "บุหรี่ซอง"
          : activeItem.cat === "addon"
            ? "มิกเซอร์ & เสริม"
            : "ดอกกัญชา";

  // Drinks stand on a lit stage; every other category keeps a still picture
  const onStage = activeItem.cat === "bottle" || activeItem.cat === "addon";
  const cutout = isBundledImage(activeItem.image) ? STAGE_CUTOUTS[activeItem.id] : undefined;
  const isLow = activeItem.stockQty !== undefined && activeItem.stockQty <= (activeItem.stockLow ?? 5);

  return (
    <article
      data-cat={activeItem.cat}
      data-reveal=""
      data-tone={cutout ? activeItem.id : undefined}
      className={`p-card jl-card ${onStage ? "is-stage" : ""} ${feature ? "is-feature" : ""} ${isTopHot ? "is-hot-card" : ""} ${
        !activeItem.inStock ? "is-out-card" : ""
      } ${pulsing ? "is-pulsing" : ""}`}
      style={
        {
          "--reveal-delay": `${(index % 4) * 65}ms`,
          "--jl-level": qty > 0 ? Math.min(0.2 + qty * 0.1, 0.9) : 0,
        } as CSSProperties
      }
    >
      <span className="p-spotlight" aria-hidden="true" />
      <div className="p-media relative">
        <div className="p-media-badges">
          <span className={`p-tag ${isTopHot ? "is-hot" : ""} ${!activeItem.inStock ? "is-out" : ""}`}>{tagLabel}</span>
          {activeItem.cat === "promo_gy" && (
            <ShimmerBadge variant="lime" style={{ padding: "2px 8px", fontSize: "10px" }}>
              <img
                src={BRAND_ASSETS.products_modern.pro_green_yellow}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="size-3.5 shrink-0 object-contain"
              />
              <GreenYellowChips size="xs" />
              <span>โปรคุ้ม</span>
          </ShimmerBadge>
          )}
          {isSuperboof3g && (
            <span className="p-gold-3g-badge" id="badge-superboof-3g">
              <Sparkles size={11} aria-hidden="true" />
              โปร 3G ร้อย
            </span>
          )}
        </div>
        {onStage && (
          <>
            <i className="jl-beam" aria-hidden="true" />
            <i className="jl-liquid" aria-hidden="true" />
          </>
        )}
        <img
          src={cutout ?? activeItem.image}
          alt={activeItem.name}
          className={`p-img ${cutout ? "is-cutout" : ""}`}
          loading="lazy"
          decoding="async"
          width={768}
          height={768}
        />
      </div>
      <div className="p-body">
        <div className="jl-meta">
          <p className="p-kind">
            <span>{kindLabel}</span>
            {activeItem.cat === "promo_gy" && <GreenYellowChips size="xs" />}
          </p>
          {activeItem.stockQty !== undefined && activeItem.inStock && (
            <span className={`p-stock ${isLow ? "is-low" : ""}`}>
              <i aria-hidden />
              {isLow ? `เหลือ ${activeItem.stockQty}` : "พร้อม"}
            </span>
          )}
        </div>
        <h3 className="p-name">{altVariant ? "ซุปเปอร์บูฟ (Superboof)" : activeItem.name}</h3>
        {altVariant ? (
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border border-[#A6FF00]/20 bg-[#050816]/80 p-0.5">
            <button
              type="button"
              onClick={() => setUseAlt(false)}
              className={`min-h-[30px] rounded-lg px-2 text-[11px] font-extrabold transition ${
                !useAlt
                  ? "bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              โปร 3G · ฿{item.price}
            </button>
            <button
              type="button"
              onClick={() => setUseAlt(true)}
              className={`min-h-[30px] rounded-lg px-2 text-[11px] font-extrabold transition ${
                useAlt
                  ? "bg-[#A6FF00] text-[#050816] shadow-xs"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              1G · ฿{altVariant.price}
            </button>
          </div>
        ) : (
          <p className="p-note">{activeItem.note}</p>
        )}
        <div className="p-foot relative flex items-center justify-between gap-2">
          <span className="jl-price" aria-label={`ราคา ${activeItem.price} บาท`}>
            ฿{activeItem.price.toLocaleString("th-TH")}
          </span>
          <div className="relative">
            {burstKey > 0 && (
              <span key={burstKey} className="spray-burst" aria-hidden>
                <i className="sp sp-1" />
                <i className="sp sp-2" />
                <i className="sp sp-3" />
                <i className="sp sp-4" />
                <i className="sp sp-5" />
                <i className="sp sp-6" />
                <span className="sp-plus">+1</span>
              </span>
            )}
            {!activeItem.inStock ? (
              <span className="inline-flex min-h-10 items-center rounded-full border border-white/15 bg-[#050816]/80 px-3 text-xs font-semibold text-slate-400">
                หมด
              </span>
            ) : qty > 0 ? (
              <QtyStepper id={activeItem.id} qty={qty} label={activeItem.name} />
            ) : (
              <button
                type="button"
                className="jg-cyber-cta-primary"
                aria-label={`เพิ่ม ${activeItem.name} ลงตะกร้า`}
                onClick={(e) => handleAdd(e.currentTarget)}
                id={`add-${activeItem.id}`}
              >
                <Plus size={14} className="text-[#A6FF00]" />
                <span>สั่งซื้อ</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});

const ComboMenuCard = memo(function ComboMenuCard({
  index,
  existingCount,
  qty,
}: {
  index: number;
  existingCount: number;
  qty: number;
}) {
  const cart = useShopCartActions();
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);

  const spanSm = existingCount % 2 === 0 ? 2 : 1;
  const spanMd = existingCount % 3 === 0 ? 3 : 3 - (existingCount % 3);
  const spanLg = existingCount % 4 === 0 ? 4 : 4 - (existingCount % 4);

  const handleAdd = (trigger: HTMLElement) => {
    flyToCart(trigger.closest(".p-card")?.querySelector<HTMLElement>("img.p-img"));
    setBurstKey((k) => k + 1);
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 220);
    cart.add(COMBO.id);
  };

  return (
    <article
      id="menu-combo-150"
      data-cat="combo"
      data-reveal=""
      data-wide-sm={spanSm >= 2 ? "true" : "false"}
      data-wide-md={spanMd >= 2 ? "true" : "false"}
      data-wide-lg={spanLg >= 2 ? "true" : "false"}
      className={`p-card p-combo-card is-hot-card transition-all duration-150 ${
        pulsing ? "scale-[0.985] !border-amber-400 ring-4 ring-emerald-400/50" : ""
      }`}
      style={
        {
          "--reveal-delay": `${(index % 4) * 65}ms`,
          "--span-sm": spanSm,
          "--span-md": spanMd,
          "--span-lg": spanLg,
        } as CSSProperties
      }
    >
      <span className="p-spotlight" aria-hidden="true" />
      <div className="p-media p-combo-media">
        <div className="p-media-badges">
          <span className="jg-cyber-top1-ribbon" aria-label="TOP 1 ชุดคุ้มหน้าร้าน">
            TOP 1
          </span>
          <span className="p-gold-3g-badge">
            <img
              src={BRAND_ASSETS.decor_front.badge_hex}
              alt=""
              aria-hidden="true"
              width={14}
              height={14}
              loading="lazy"
              decoding="async"
              className="size-3.5 shrink-0 object-contain"
            />
            คุ้มสุดวันนี้
          </span>
        </div>
        <div className="p-combo-pair">
          <img
            src={BRAND_ASSETS.products_modern.kratom_red_1l}
            alt="น้ำกระท่อมสูตรแดง 1 ลิตร"
            className="p-img"
            loading="lazy"
            decoding="async"
            width={512}
            height={512}
          />
          <img
            src={BRAND_ASSETS.products_modern.cannabis_jar}
            alt="โหลแก้วดอกกัญชาคัดเกรด"
            className="p-img"
            loading="lazy"
            decoding="async"
            width={512}
            height={512}
          />
        </div>
        <span className="p-combo-plus" aria-hidden="true">
          <Plus size={16} />
        </span>
      </div>
      <div className="p-body p-combo-body">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="p-kind inline-flex items-center gap-1.5">
            <img
              src={BRAND_ASSETS.products_modern.combo_150}
              alt=""
              aria-hidden="true"
              width={16}
              height={16}
              loading="lazy"
              decoding="async"
              className="size-4 shrink-0 object-contain"
            />
            <span>ชุดคอมโบหน้าร้าน · 1L + ดอกคัดเกรด</span>
          </p>
          <span className="p-stock">
            <i aria-hidden />
            พร้อมหยิบหน้าร้าน
          </span>
        </div>
        <h3 className="p-name">ชุดคอมโบหน้าร้าน ฿{COMBO.price}</h3>
        <p className="p-note">
          น้ำสมุนไพร 1L (สูตรแดง/เงิน/ไก่) + ดอกคัดเกรด (ซุปเปอร์บูฟ/โมชิ/คิง/ไมอามี่/ทริม) แวะรับที่หน้าร้านซอยบุญศิริ 6
        </p>
        <div className="p-foot relative flex items-center justify-between gap-2">
          <span className="jg-cyber-price-pill text-base" aria-label={`ราคา ${COMBO.price} บาท`}>
            ฿{COMBO.price.toLocaleString("th-TH")}
          </span>
          <div className="relative">
            {burstKey > 0 && (
              <span key={burstKey} className="spray-burst" aria-hidden>
                <i className="sp sp-1" />
                <i className="sp sp-2" />
                <i className="sp sp-3" />
                <i className="sp sp-4" />
                <i className="sp sp-5" />
                <i className="sp sp-6" />
                <span className="sp-plus">+1</span>
              </span>
            )}
            {qty > 0 ? (
              <QtyStepper id={COMBO.id} qty={qty} label={COMBO.name} />
            ) : (
              <button
                type="button"
                className="jg-cyber-cta-primary"
                aria-label={`เพิ่ม ${COMBO.name} ลงตะกร้า`}
                onClick={(e) => handleAdd(e.currentTarget)}
                id="add-combo-150-card"
              >
                <Plus size={14} className="text-[#A6FF00]" />
                <span>เพิ่มลงตะกร้า</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});

function PassCard({
  to,
  skin,
  bgImage,
  label,
  title,
  points,
  icon,
  index = 0,
}: {
  to: "/card" | "/cannabis-card";
  skin: string;
  bgImage?: string;
  label: string;
  title: string;
  points: number;
  icon: string;
  index?: number;
}) {
  return (
    <Link
      to={to}
      className={`pass ${skin} holo-tilt-card jg-fx-holo-card transition-transform duration-200 hover:-translate-y-0.5`}
      id={`pass-${to.slice(1)}`}
      data-reveal=""
      style={
        {
          "--reveal-delay": `${index * 90}ms`,
          ...(bgImage
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(11,17,20,0.16), rgba(11,17,20,0.68)), url(${bgImage})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : {}),
        } as CSSProperties
      }
    >
      <span className="holo-foil" aria-hidden="true" />
      <span className="holo-glare" aria-hidden="true" />
      <img src={icon} alt="" className="pass-icon" width={512} height={512} loading="lazy" decoding="async" />
      <div className="relative z-10">
        <p className="kicker">{label}</p>
        <p className="mt-1 font-display text-2xl font-semibold text-white">{title}</p>
      </div>
      <div className="relative z-10">
        <div className="pips" aria-label={`${points} จาก ${STAMP_GOAL} แต้ม`}>
          {Array.from({ length: STAMP_GOAL }, (_, i) => (
            <i key={i} className={i < points ? "on" : ""} style={{ "--pip-i": i } as CSSProperties} />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1 text-sm text-white/90">
          {points}/{STAMP_GOAL} แต้ม · เปิดบัตร <ArrowRight size={14} />
        </p>
      </div>
    </Link>
  );
}
