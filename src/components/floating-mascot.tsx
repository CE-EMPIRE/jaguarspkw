import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { MessageCircle, ShoppingBag, Ticket, X } from "lucide-react";
import { LINE_URL } from "@/lib/catalog";
import { useShopCart } from "@/lib/loyalty";
import { isBackofficePath } from "@/components/staff-gate";

/** What the buddy says when a part of the page reaches the middle of the screen. */
const PAGE_LINES: readonly { id: string; say: string }[] = [
  { id: "club-title", say: "เปิดบัตรฟรี แตะผมได้เลยครับ" },
  { id: "how-title", say: "แวะรับหน้าร้านได้ 24 ชม." },
  { id: "track-form", say: "หาออเดอร์ไม่เจอ แตะผมทัก LINE ได้" },
];
const SAY_MS = 4500;

/**
 * Floating Mascot (เวอร์ชันเล็ก) — circular Jaguar buddy hovering above the bottom dock.
 * Tapping opens a quick radial mini-menu (Order Menu, VIP Stamp Card, Chat LINE).
 */
export function FloatingMascot() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const shop = useShopCart();
  const [open, setOpen] = useState(false);
  const [menuInView, setMenuInView] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // On the card pages it would sit on top of the sign-up and QR buttons
  const onCardPage = path === "/login" || path === "/card" || path === "/cannabis-card";
  const hidden = onCardPage || isBackofficePath(path) || path.startsWith("/qr") || shop.count > 0 || menuInView;

  useEffect(() => {
    if (typeof window === "undefined" || isBackofficePath(path) || path.startsWith("/qr")) {
      setMenuInView(false);
      return;
    }
    const target = document.getElementById("menu");
    if (!target || typeof IntersectionObserver === "undefined") {
      setMenuInView(false);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setMenuInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.08 },
    );
    io.observe(target);
    return () => io.disconnect();
  }, [path]);

  // Speaks up once per part of the page, only while the buddy is on screen
  const [say, setSay] = useState<string | null>(null);
  const saidRef = useRef(new Set<string>());
  useEffect(() => {
    if (hidden || typeof IntersectionObserver === "undefined") return;
    let timer: number | undefined;
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting && !saidRef.current.has(entry.target.id));
        const line = PAGE_LINES.find((item) => item.id === seen?.target.id);
        if (!line) return;
        saidRef.current.add(line.id);
        setSay(line.say);
        window.clearTimeout(timer);
        timer = window.setTimeout(() => setSay(null), SAY_MS);
      },
      { rootMargin: "-15% 0px -35% 0px" },
    );
    for (const { id } of PAGE_LINES) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
      setSay(null);
    };
  }, [hidden, path]);

  // Dismiss popover on outside pointer tap or Escape key
  useEffect(() => {
    if (!open || hidden) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, hidden]);

  // Close popover cleanly on route navigation
  useEffect(() => {
    setOpen(false);
  }, [path]);

  // Hide on backoffice routes, printable /qr, when cart has items, or when #menu is in view
  if (hidden) return null;

  const cartRaised = shop.count > 0;

  return (
    <div
      ref={boxRef}
      className={`jg-float-buddy ${cartRaised ? "is-cart-raised" : ""}`}
      data-cart-raised={cartRaised ? "1" : undefined}
      id="floating-mascot"
    >
      {open && (
        <div className="jg-float-menu" role="dialog" aria-label="ทางลัดด่วน JAGUAR SPK">
          <p className="px-1 text-[11px] font-extrabold text-amber-300">เสือ JAGUAR พร้อมรับออเดอร์ครับ!</p>
          <Link
            to="/"
            hash="menu"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-menu"
          >
            <ShoppingBag size={14} className="text-em-hi" /> เลือกเมนูคืนนี้
          </Link>
          <Link
            to="/card"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-card"
          >
            <Ticket size={14} className="text-gold" /> เปิดบัตรสะสมแต้ม
          </Link>
          {shop.count > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                shop.setCartOpen(true);
              }}
              className="jg-float-action"
              id="float-open-cart"
            >
              <ShoppingBag size={14} className="text-amber-300" /> ตะกร้า ({shop.count}) · ฿{shop.total}
            </button>
          )}
          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-line"
          >
            <MessageCircle size={14} className="text-[#4ade80]" /> ทักแชท LINE ร้าน
          </a>
        </div>
      )}

      {say && !open && <span key={say} className="jm-say jm-say--float">{say}</span>}

      <button
        type="button"
        data-talking={say && !open ? "true" : undefined}
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "ปิดทางลัดมาสคอต" : "เปิดทางลัดมาสคอตเสือ JAGUAR SPK"}
        aria-expanded={open}
        className={`jg-float-btn ${open ? "is-open" : ""}`}
        id="floating-mascot-btn"
      >
        <img
          src="/brand/mascot/3067.webp"
          alt="มาสคอตลอย JAGUAR SPK"
          width={64}
          height={64}
          loading="eager"
          decoding="async"
          className="jg-float-avatar pointer-events-none size-full select-none rounded-full object-cover"
        />
        {open ? (
          <span className="jg-float-close" aria-hidden="true">
            <X size={12} />
          </span>
        ) : (
          <span className="jg-float-dot" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
