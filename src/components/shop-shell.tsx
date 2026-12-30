import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Download,
  LogIn,
  LogOut,
  
} from "lucide-react";
import { LINE_URL, MAPS_URL, STAMP_GOAL } from "@/lib/catalog";
import { useMyCard } from "@/lib/use-my-card";
import { useShop } from "@/lib/loyalty";
import { AgeGate } from "@/components/age-gate";
import { isBackofficePath } from "@/components/staff-gate";
import { InstallAppPrompt, usePwaInstall } from "@/components/install-app-prompt";
import { FloatingMascot } from "@/components/floating-mascot";
import { AlignRightIcon } from "@/components/ui/align-right-icon";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { getStorefrontHref, isMemberPortalMode } from "@/lib/domain-mode";
import { Jaguar3DPill } from "@/components/ui/jaguar-3d-kit";
import { BadgeIcon, BrandLogo } from "@/components/ui/badge-icon";
import { CART_LANDED_EVENT } from "@/lib/fly-to-cart";

const CartSheet = lazy(() =>
  import("@/components/cart-sheet").then((m) => ({ default: m.CartSheet })),
);

/** The brand guide asks for the 20+ line at the foot of every page; these two carry their own. */
const PAGES_WITH_OWN_AGE_LINE = new Set(["/", "/promo"]);

export function ShopShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (isBackofficePath(path)) {
    // StaffLayout renders the single <main> landmark for the backoffice.
    return (
      <div className="min-h-dvh" data-backoffice="true">
        {children}
      </div>
    );
  }
  return <CustomerShopShell path={path}>{children}</CustomerShopShell>;
}

/** True while the product menu crosses the middle of the screen. */
function useMenuInView(active: boolean) {
  const [inView, setInView] = useState(false);
  // The page mounts after the path changes, so look again once the route has settled
  const settledPath = useRouterState({ select: (s) => s.resolvedLocation?.pathname });
  useEffect(() => {
    setInView(false);
    const target = active ? document.getElementById("menu") : null;
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "-40% 0px -60% 0px",
    });
    io.observe(target);
    return () => io.disconnect();
  }, [active, settledPath]);
  return inView;
}

function CustomerShopShell({ path, children }: { path: string; children: ReactNode }) {
  const routerHash = useRouterState({ select: (s) => s.location.hash });

  const shop = useShop();
  const { user, isPending } = useCurrentUserState();
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [bump, setBump] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [iconReplayKey, setIconReplayKey] = useState(0);
  const [canSignOut, setCanSignOut] = useState(false);
  const prevCount = useRef(shop.count);

  useEffect(() => setCanSignOut(!hasGateSessionMarker()), [user]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      if (scrolledRef.current !== next) {
        scrolledRef.current = next;
        setScrolled(next);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The jaguar looks over the cart bar each time something lands in it
  const [cheer, setCheer] = useState(0);
  useEffect(() => {
    let timer: number | undefined;
    const onLanded = () => {
      // On the opening stage the big jaguar is already there, and the peek would cover the buttons
      const stage = document.querySelector(".bs-order")?.getBoundingClientRect();
      if (stage && stage.bottom > 0 && stage.top < window.innerHeight) return;
      setCheer((n) => n + 1);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCheer(0), 2000);
    };
    window.addEventListener(CART_LANDED_EVENT, onLanded);
    return () => {
      window.removeEventListener(CART_LANDED_EVENT, onLanded);
      window.clearTimeout(timer);
    };
  }, []);

  const bumpTimer = useRef<number | undefined>(undefined);
  const bumpCart = useCallback(() => {
    setBump(true);
    window.clearTimeout(bumpTimer.current);
    bumpTimer.current = window.setTimeout(() => setBump(false), 480);
  }, []);

  useEffect(() => {
    if ((shop.count > prevCount.current || shop.pulseTick > 0) && shop.count > 0) {
      bumpCart();
    }
    prevCount.current = shop.count;
  }, [shop.count, shop.pulseTick, bumpCart]);

  useEffect(() => {
    window.addEventListener(CART_LANDED_EVENT, bumpCart);
    return () => {
      window.removeEventListener(CART_LANDED_EVENT, bumpCart);
      window.clearTimeout(bumpTimer.current);
    };
  }, [bumpCart]);

  // Close drawer on Escape or route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [path, routerHash]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const myCard = useMyCard(0);
  const { standalone } = usePwaInstall();
  const [sfxMuted, toggleSfx] = useSfxMuted();
  const [forceInstallOpen, setForceInstallOpen] = useState(false);
  const [cartMounted, setCartMounted] = useState(false);
  useEffect(() => {
    if (shop.cartOpen) setCartMounted(true);
  }, [shop.cartOpen]);

  const kratomPts = myCard.card?.balances.kratom ?? 0;
  const cannabisPts = myCard.card?.balances.cannabis ?? 0;
  const onHome = path === "/";
  const menuInView = useMenuInView(onHome);
  const menuOn = onHome && menuInView;
  const onCard = path === "/card" || path === "/cannabis-card";
  const isStaffPath = false;
  const routerSearchStr = useRouterState({ select: (s) => s.location.searchStr });
  const [memberPortal, setMemberPortal] = useState(false);

  useEffect(() => {
    setMemberPortal(isMemberPortalMode(undefined, routerSearchStr));
  }, [path, routerSearchStr]);

  const storefrontMenuHref = getStorefrontHref("/#menu");

  const toggleDrawer = () => {
    unlockSfx();
    playSfx("tap");
    setIconReplayKey((k) => k + 1);
    setDrawerOpen((v) => !v);
  };

  return (
    <div className="safe-dock min-h-dvh fy-dark jspk-dark-portal">
      {!isStaffPath && (
        <header className={`topbar ${scrolled || !onHome ? "is-scrolled" : ""}`}>
          <div className="wrap flex h-16 items-center justify-between gap-3">
            <Link
              to={memberPortal ? "/card" : "/"}
              className="flex min-h-11 min-w-0 items-center gap-2.5 text-ink no-underline"
              id="nav-logo"
            >
              <BrandLogo />
              <Jaguar3DPill
                status="neon"
                size="sm"
                className="hidden sm:inline-flex"
                aria-label={memberPortal ? "คลับบัตรสะสมแต้มสมาชิก" : "เปิดบริการ 24 ชั่วโมง"}
              >
                {memberPortal ? "บัตรสมาชิก" : standalone ? "แอป" : "24 ชม."}
              </Jaguar3DPill>
            </Link>

            {/* Top-Right Cluster: Dedicated Member Portal shows direct Sign-In / Sign-Out; Storefront shows Cart + Drawer */}
            <div className="flex items-center gap-2">
              {memberPortal ? (
                <>
                  {!isPending && user && canSignOut ? (
                    <button
                      type="button"
                      id="portal-header-signout"
                      onClick={async () => {
                        unlockSfx();
                        playSfx("tap");
                        try {
                          await signOut("/card");
                        } catch {
                          window.location.assign("/card");
                        }
                      }}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:border-rose-500/60 active:scale-95"
                    >
                      <LogOut size={14} />
                      <span>ออกจากระบบ</span>
                    </button>
                  ) : !isPending && !user && path !== "/card" && path !== "/cannabis-card" && path !== "/login" ? (
                    <Link
                      to="/card"
                      id="portal-header-signin"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#0A1F14] no-underline transition active:scale-95"
                    >
                      <LogIn size={14} />
                      <span>เข้าสู่ระบบ</span>
                    </Link>
                  ) : null}
                  <a
                    href={storefrontMenuHref}
                    id="portal-goto-shop"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#00A651]/45 bg-[#E8F8EE] px-3.5 text-xs font-extrabold text-[#007A3D] no-underline transition hover:border-[#00A651] active:scale-95"
                  >
                    <span>ดูเมนูหน้าร้าน</span>
                    <ArrowRight size={13} />
                  </a>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={`icon-btn ${bump ? "bag-bounce" : ""}`}
                    aria-label={`ตะกร้า ${shop.count} ชิ้น`}
                    onClick={() => shop.setCartOpen(true)}
                    id="header-cart"
                  >
                    <img
                      src="/brand/ui/ic-bag.webp"
                      alt=""
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="icon-img"
                    />
                    {shop.count > 0 && (
                      <span className={`badge-count ${bump ? "pop" : ""}`}>{shop.count}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    id="header-drawer-toggle"
                    aria-label="เปิดเมนูนำทางและตั้งค่า"
                    aria-expanded={drawerOpen}
                    onClick={toggleDrawer}
                    className="jg-drawer-btn"
                  >
                    <AlignRightIcon key={iconReplayKey} size={21} className="relative z-10" />
                  </button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      <main>
        {isStaffPath ? (
          children
        ) : (
          <div key={path} className="route-enter">
            {children}
            {!PAGES_WITH_OWN_AGE_LINE.has(path) && (
              <footer className="shop-age-line" data-age-line="">
                จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป
              </footer>
            )}
          </div>
        )}
      </main>

      {/* Bottom Navigation Bar (member portal or storefront; the drawer holds only what is not here) */}
      {!isStaffPath && (
        <div className="dock">
          {cheer > 0 && !memberPortal && shop.count > 0 && !shop.cartOpen && (
            <div className="jm-cheer" aria-hidden="true">
              <span className="jm-cheer-peek">
                <img src="/brand/mascot/3063.webp" alt="" width={520} height={760} decoding="async" />
              </span>
              <span className="jm-say jm-say--cheer">ลงตะกร้าแล้วครับ</span>
            </div>
          )}
          {!memberPortal && shop.count > 0 && !shop.cartOpen && (
            <button
              type="button"
              className={`cartbar ${bump ? "cartbar-pop" : ""} kit-key`}
              onClick={() => shop.setCartOpen(true)}
              id="dock-cartbar"
            >
              <img
                src="/brand/ui/ic-bag.webp"
                alt=""
                width={40}
                height={40}
                loading="lazy"
                decoding="async"
                className="size-10 shrink-0 object-contain drop-shadow-[0_2px_4px_rgb(10_31_20/0.18)]"
              />
              <span className="min-w-0 flex-1 leading-tight text-left">
                <span className="block text-[17px] font-semibold">
                  {shop.count} ชิ้น · ฿{shop.total}
                </span>
                <span className="block truncate text-[13px] font-medium">
                  รับที่หน้าร้าน
                </span>
              </span>
              <span className="cartbar-go">
                ดูตะกร้า <ArrowRight size={14} />
              </span>
            </button>
          )}
          {memberPortal ? (
            <nav
              className="nav nav-crown-dock !grid-cols-4"
              aria-label="เมนูบัตรสะสมแต้ม"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) playSfx("tap");
              }}
            >
              <Link
                to="/card"
                aria-current={path === "/card" ? "page" : undefined}
                className={`nav-link ${path === "/card" ? "is-on" : ""}`}
                id="dock-kratom-card"
              >
                <span className="relative inline-flex items-center justify-center">
                  <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                  {kratomPts > 0 && (
                    <span className={`nav-vip-badge ${kratomPts >= STAMP_GOAL ? "is-free" : ""}`} id="dock-stamp-badge">
                      {kratomPts >= STAMP_GOAL ? "ฟรี!" : `${kratomPts}/${STAMP_GOAL}`}
                    </span>
                  )}
                </span>
                <span>บัตรกระท่อม</span>
              </Link>
              <Link
                to="/cannabis-card"
                aria-current={path === "/cannabis-card" ? "page" : undefined}
                className={`nav-link ${path === "/cannabis-card" ? "is-on" : ""}`}
                id="dock-cannabis"
              >
                <span className="relative inline-flex items-center justify-center">
                  <img src="/brand/ui/ic-cannabis-pass.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                  {cannabisPts > 0 && (
                    <span className={`nav-vip-badge ${cannabisPts >= STAMP_GOAL ? "is-free" : ""}`}>
                      {cannabisPts >= STAMP_GOAL ? "ฟรี!" : `${cannabisPts}/${STAMP_GOAL}`}
                    </span>
                  )}
                </span>
                <span>บัตรสายดอก</span>
              </Link>
              <a
                href={storefrontMenuHref}
                className="nav-link"
                id="dock-menu"
              >
                <img src="/brand/ui/ic-menu.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>เมนูร้าน</span>
              </a>
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link"
                id="dock-line"
              >
                <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>LINE</span>
              </a>
            </nav>
          ) : (
            <nav
              className="nav nav-crown-dock !grid-cols-4"
              aria-label="เมนูหลัก"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) playSfx("tap");
              }}
            >
              <Link
                to="/"
                hash=""
                aria-current={onHome && !menuOn ? "page" : undefined}
                className={`nav-link ${onHome && !menuOn ? "is-on" : ""}`}
                id="dock-home"
              >
                <img src="/brand/ui/ic-store.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>หน้าแรก</span>
              </Link>
              <Link
                to="/"
                hash="menu"
                aria-current={menuOn ? "page" : undefined}
                className={`nav-link ${menuOn ? "is-on" : ""}`}
                id="dock-menu"
              >
                <img src="/brand/ui/ic-menu.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>เมนู</span>
              </Link>
              <Link
                to="/card"
                aria-current={onCard ? "page" : undefined}
                className={`nav-link ${onCard ? "is-on" : ""}`}
                id="dock-kratom-card"
              >
                <span className="relative inline-flex items-center justify-center">
                  <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                  {kratomPts > 0 && (
                    <span className={`nav-vip-badge ${kratomPts >= STAMP_GOAL ? "is-free" : ""}`} id="dock-stamp-badge">
                      {kratomPts >= STAMP_GOAL ? "ฟรี!" : `${kratomPts}/${STAMP_GOAL}`}
                    </span>
                  )}
                </span>
                <span>บัตรแต้ม</span>
              </Link>
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link"
                id="dock-line"
              >
                <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>LINE</span>
              </a>
            </nav>
          )}
        </div>
      )}

      {/* Storefront Slide-Over Right Drawer (Portaled to document.body — Clean Light Brand Surface) */}
      {!isStaffPath &&
        drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setDrawerOpen(false)}
            className="jg-overlay-scrim fixed inset-0 z-[120] flex justify-end backdrop-blur-xs animate-in fade-in duration-150"
          >
            <aside
              id="storefront-right-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="เมนูหน้าร้าน JAGUAR SPK"
              onClick={(e) => e.stopPropagation()}
              className="kit-drawer flex h-full w-full max-w-[340px] flex-col justify-between overflow-y-auto p-5 animate-in slide-in-from-right duration-200"
            >
                  <div className="grid gap-4">
                    {/* Drawer Header */}
                    <div className="flex items-center justify-between pb-1">
                      <div>
                        <BrandLogo />
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนู"
                        onClick={() => setDrawerOpen(false)}
                        className="inline-flex size-10 items-center justify-center rounded-full transition active:scale-95"
                      >
                        <BadgeIcon name="ui-close" size="md" />
                      </button>
                    </div>

                    {/* Member Account Card */}
                    {!isPending && (
                      <div className="kit-card kit-account p-3.5">
                        {user ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-base font-semibold text-white">
                                {user.displayName || "สมาชิก JAGUAR"}
                              </p>
                              <p className="text-[13px] text-[#b6c7bb]">
                                แต้มสมุนไพร {kratomPts}/{STAMP_GOAL} · กัญชา {cannabisPts}/{STAMP_GOAL}
                              </p>
                            </div>
                            {canSignOut && (
                              <button
                                type="button"
                                id="account-signout"
                                onClick={async () => {
                                  setDrawerOpen(false);
                                  try {
                                    await signOut("/");
                                  } catch {
                                    window.location.assign("/");
                                  }
                                }}
                                className="kit-key kit-key--square" data-tone="coral" data-quiet=""
                                aria-label="ออกจากระบบ"
                              >
                                <LogOut size={14} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <Link
                            to="/login"
                            id="header-login"
                            onClick={() => setDrawerOpen(false)}
                            className="flex min-h-11 items-center justify-between gap-2 text-base font-semibold text-[#ffc400] no-underline"
                          >
                            <span className="inline-flex items-center gap-2">
                              <BadgeIcon name="ui-crown" size="xs" />
                              <span>เข้าสู่ระบบสมาชิกสะสมแต้ม</span>
                            </span>
                            <ArrowRight size={14} />
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Clean Navigation Links with 3D Mini Icons */}
                    <nav aria-label="เมนูลัดหน้าร้าน" className="kit-rows">
                      <Link
                        to="/cannabis-card"
                        id="dock-cannabis-card"
                        onClick={() => setDrawerOpen(false)}
                        className="kit-row" data-light="gold"
                        aria-current={path === "/cannabis-card" ? "page" : undefined}
                      >
                        <span className="inline-flex items-center gap-3">
                          <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={56} height={56} loading="lazy" decoding="async" />
                          <span>บัตรแต้มดอกกัญชา</span>
                        </span>
                        <span className="ml-auto text-sm font-semibold text-[#ffc400]">
                          {cannabisPts}/{STAMP_GOAL}
                        </span>
                      </Link>
                      <Link
                        to="/track"
                        id="account-track"
                        onClick={() => setDrawerOpen(false)}
                        className="kit-row" data-light="blue"
                        aria-current={path === "/track" ? "page" : undefined}
                      >
                        <img src="/brand/scene/obj-rider.webp" alt="" width={64} height={64} loading="lazy" decoding="async" />
                        <span>ตรวจออเดอร์</span>
                      </Link>
                      <a
                        href={MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        id="account-location"
                        onClick={() => setDrawerOpen(false)}
                        className="kit-row" data-light="green"
                      >
                        <img src="/brand/ui/ic-store.webp" alt="" width={56} height={56} loading="lazy" decoding="async" />
                        <span>แผนที่ร้าน</span>
                      </a>
                    </nav>
                  </div>

                  {/* Bottom Utility Controls */}
                  <div className="mt-6 grid gap-2">
                    <button
                      type="button"
                      id="header-sfx-toggle"
                      onClick={toggleSfx}
                      className="kit-key w-full !justify-between" data-quiet=""
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <BadgeIcon name="ui-sound" size="xs" />
                        <span>เสียงเอฟเฟกต์</span>
                      </span>
                      <span
                        className={sfxMuted ? "text-[#b6c7bb]" : "text-[#a6ff00]"}
                      >
                        {sfxMuted ? "ปิดอยู่" : "เปิดอยู่"}
                      </span>
                    </button>

                    {!standalone && (
                      <button
                        type="button"
                        id="header-install"
                        onClick={() => {
                          setDrawerOpen(false);
                          setForceInstallOpen(true);
                        }}
                        className="kit-key w-full" data-tone="gold" data-quiet=""
                      >
                        <Download size={14} />
                        <span>ติดตั้งแอปลงหน้าจอมือถือ</span>
                      </button>
                    )}
                  </div>
                </aside>
              </div>,
          document.body,
        )}

      {!isStaffPath && (cartMounted || shop.cartOpen) && (
        <Suspense fallback={null}>
          <CartSheet />
        </Suspense>
      )}
      {!isStaffPath && <AgeGate />}
      {!isStaffPath && <FloatingMascot />}
      {!isStaffPath && (
        <InstallAppPrompt forceOpen={forceInstallOpen} onCloseForce={() => setForceInstallOpen(false)} />
      )}
    </div>
  );
}
