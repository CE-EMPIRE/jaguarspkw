import { useCallback, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, Package, Plus } from "lucide-react";
import { JaguarMascot, type MascotAct } from "@/components/jaguar-mascot";
import type { LiveMenuItem } from "@/lib/loyalty";

/** Light and cap colour of each recipe. The cap is how the shop tells its bottles apart. */
const RECIPE: Record<string, { light: string; cap: string; act: MascotAct }> = {
  red: { light: "214 38 30", cap: "#e2352c", act: { pose: "pointing", say: "ฝาแดง สูตรดั้งเดิมครับ" } },
  silver: { light: "112 142 172", cap: "#cfd9e2", act: { pose: "chill", say: "ฝาเงิน นุ่ม หวานน้อย" } },
  kai: { light: "206 104 18", cap: "#d6a21c", act: { pose: "celebrate", say: "สูตรไก่ เข้มสุดของร้าน!" } },
};
const DEFAULT_RECIPE = { light: "60 130 40", cap: "#a6ff00", act: undefined };
const recipeOf = (id: string) => RECIPE[id] ?? DEFAULT_RECIPE;

const shortName = (name: string) => name.replace(/^สูตร/, "").replace(/\s*1\s*L$/i, "").trim();

const GREETING: MascotAct = { pose: "pointing", say: "ปัดขวดเพื่อเลือกสูตรได้เลย" };
const TAPS: readonly MascotAct[] = [
  { pose: "celebrate", say: "แช่เย็นเจี๊ยบ พร้อมรับที่ร้าน!" },
  { pose: "pointing", say: "จ่ายเงินสดหรือสแกน QR ก็ได้" },
  { pose: "chill", say: "แวะมาตอนไหนก็ได้ครับ" },
];

/**
 * The opening of the shop: one bottle fills the screen, a swipe brings the next
 * recipe, and the light of the whole stage follows it. Bottle and word move with
 * the finger through a scroll timeline, so no script runs during a swipe.
 */
export function BottleStage({
  items,
  imageOf,
  qtyOf,
  onAdd,
  renderStepper,
  extraAction,
}: {
  items: LiveMenuItem[];
  imageOf: (item: LiveMenuItem) => string;
  qtyOf: (id: string) => number;
  onAdd: (item: LiveMenuItem, bottle: HTMLElement | null) => void;
  renderStepper: (item: LiveMenuItem, qty: number) => ReactNode;
  extraAction?: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState(0);
  const [swiped, setSwiped] = useState(false);
  const index = Math.min(picked, Math.max(items.length - 1, 0));
  const current = items[index];
  const cue = useMemo(() => (swiped && current ? recipeOf(current.id).act : undefined), [swiped, current?.id]);

  const onScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail || rail.clientWidth === 0) return;
    const next = Math.round(rail.scrollLeft / rail.clientWidth);
    setPicked((prev) => {
      if (prev !== next) setSwiped(true);
      return next;
    });
  }, []);

  const goTo = (i: number) => {
    const rail = railRef.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail?.scrollTo({ left: i * rail.clientWidth, behavior: calm ? "instant" : "smooth" });
  };

  const qty = current ? qtyOf(current.id) : 0;

  return (
    <section className="bs" aria-labelledby="hero-title">
      <div className="spk-scene" data-at="bridge" aria-hidden="true" />
      <div className="bs-lights" aria-hidden="true">
        {(items.length > 0 ? items : [{ id: "" }]).map((item, i) => (
          <i
            key={item.id}
            data-on={i === index || undefined}
            style={{ "--bs-light": recipeOf(item.id).light } as CSSProperties}
          />
        ))}
      </div>

      <div className="bs-fresh" aria-hidden="true">
        <i className="bs-mist" />
        <i className="bs-drops" />
        <img src="/brand/scene/ice-a.webp" alt="" width={220} height={288} loading="eager" decoding="async" className="bs-ice bs-ice-l" />
        <img src="/brand/scene/ice-b.webp" alt="" width={218} height={279} loading="eager" decoding="async" className="bs-ice bs-ice-r" />
      </div>

      <div className="wrap bs-grid">
        <header className="bs-head">
          <h1 id="hero-title">ต้มสด เย็นเจี๊ยบ แวะรับหน้าร้าน</h1>
          <p>ซอยบุญศิริ 6 สมุทรปราการ เปิด 24 ชม.</p>
        </header>

        <div className="bs-stage">
          {items.length > 0 && (
            <div ref={railRef} className="bs-rail" onScroll={onScroll} tabIndex={0} role="group" aria-label="ปัดเพื่อเลือกสูตร">
              {items.map((item, i) => (
                <div key={item.id} className="bs-slide" data-bottle={item.id} aria-hidden={i !== index}>
                  <span className="bs-word" aria-hidden="true">{shortName(item.name)}</span>
                  <img
                    src={imageOf(item)}
                    alt={item.name}
                    width={525}
                    height={720}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : undefined}
                    decoding="async"
                    draggable={false}
                    className={`bs-bottle ${item.inStock ? "" : "is-out"}`}
                  />
                </div>
              ))}
            </div>
          )}
          <JaguarMascot
            className="bs-mascot"
            eager
            autoNightChill
            greeting={items.length > 1 ? GREETING : undefined}
            cue={cue}
            acts={TAPS}
          />
        </div>

        <div className="bs-buy">
          {current && (
            <>
              {items.length > 1 && (
                <div className="bs-caps" role="group" aria-label="เลือกสูตร">
                  {items.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      id={`stage-pick-${item.id}`}
                      aria-pressed={i === index}
                      onClick={() => goTo(i)}
                      style={{ "--bs-cap": recipeOf(item.id).cap } as CSSProperties}
                    >
                      <i aria-hidden="true" />
                      <span>{shortName(item.name)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="bs-info" aria-live="polite">
                <div>
                  <h2>{current.name}</h2>
                  <p>{current.note}</p>
                </div>
                <strong>฿{current.price.toLocaleString("th-TH")}</strong>
              </div>
              <div className="bs-order">
                {!current.inStock ? (
                  <span className="bs-soldout">หมดชั่วคราว</span>
                ) : qty > 0 ? (
                  <>
                    {renderStepper(current, qty)}
                    <p className="bs-in-cart">
                      ในตะกร้า ฿{(qty * current.price).toLocaleString("th-TH")}
                    </p>
                  </>
                ) : (
                  <button
                    type="button"
                    className="bs-go"
                    id="stage-add"
                    onClick={() =>
                      onAdd(current, railRef.current?.querySelector<HTMLElement>(`[data-bottle="${current.id}"] img`) ?? null)
                    }
                  >
                    <Plus size={20} aria-hidden="true" /> สั่ง{current.name}
                  </button>
                )}
              </div>
            </>
          )}
          {extraAction}
          <nav className="bs-links" aria-label="ทางลัด">
            <Link to="/" hash="menu" id="hero-cta-menu">
              <ArrowDown size={18} aria-hidden="true" /> ดูเมนูทั้งหมด
            </Link>
            <Link to="/track" id="hero-track-link">
              <Package size={18} aria-hidden="true" /> ตรวจออเดอร์
            </Link>
          </nav>
        </div>
      </div>
    </section>
  );
}
