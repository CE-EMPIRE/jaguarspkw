import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, ClipboardList, Loader2, RefreshCw, Search, XCircle } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import {
  getMyOrders,
  parseOrderCode,
  trackOrder,
  type OrderStatus,
  type OrderView,
} from "@/lib/ops-api";
import { LINE_ID, LINE_URL } from "@/lib/catalog";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { pushDataLayer } from "@/lib/gtm";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { StampCard } from "@/components/stamp-card";
import { Steps, type StepItem } from "@/components/ui/step-indicator";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "ตรวจรหัสรับหน้าร้าน · JAGUAR SPK" },
      {
        name: "description",
        content:
          "ตรวจสถานะคิวรับสินค้าที่หน้าร้าน JAGUAR SPK แบบเรียลไทม์ด้วยรหัส SPK-XXXX ซอยบุญศิริ 6 สมุทรปราการ เปิด 24 ชม.",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/track" }],
  }),
  component: TrackPage,
});

export const LAST_ORDER_KEY = "jaguar-spk-last-order";

const STEPS: (StepItem & { id: OrderStatus })[] = [
  {
    id: "received",
    label: "รับรายการจองแล้ว",
    sub: "ร้านรับออเดอร์และกำลังเตรียมขวด/ดอกคัดเกรด",
    icon: ClipboardList,
    imageSrc: BRAND_ASSETS.screens_front.status_received,
  },
  {
    id: "delivering",
    label: "แพ็กเย็น พร้อมรับ",
    sub: "แช่เย็นจัดรอที่เคาน์เตอร์ ซอยบุญศิริ 6 (เงินสด / โอน QR)",
    icon: CheckCircle2,
    imageSrc: BRAND_ASSETS.screens_front.status_packing_ice,
  },
  {
    id: "delivered",
    label: "รับสินค้าเรียบร้อย",
    sub: "ขอบคุณที่แวะอุดหนุนหน้าร้าน JAGUAR SPK",
    icon: CheckCircle2,
    imageSrc: BRAND_ASSETS.screens_front.status_ready_pickup,
  },
];

const STEP_INDEX: Record<OrderStatus, number> = {
  received: 0,
  delivering: 1,
  delivered: 2,
  cancelled: -1,
};

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function TrackPage() {
  const { user } = useCurrentUserState();
  const [mounted, setMounted] = useState(false);
  const [input, setInput] = useState("");
  const [order, setOrder] = useState<OrderView | null>(null);
  const [myOrders, setMyOrders] = useState<OrderView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = useCallback(async (raw: string, silent = false) => {
    const code = parseOrderCode(raw);
    if (!code) {
      if (!silent) setError("รหัสออเดอร์ไม่ถูกต้อง (ตัวอย่าง: SPK-4A9K)");
      return;
    }
    if (!silent) {
      setBusy(true);
      setError(null);
    }
    try {
      const found = await trackOrder({ data: { code } });
      setOrder(found);
      setInput(found.orderCode);
      if (!silent) {
        pushDataLayer("track_order_view", { order_status: found.status });
      }
      try {
        localStorage.setItem(LAST_ORDER_KEY, found.orderCode);
      } catch {
        /* ignore private browsing / storage quota errors */
      }
    } catch (e) {
      if (!silent) {
        setOrder(null);
        setError(e instanceof Error ? e.message : "ไม่พบรหัสออเดอร์นี้");
      }
    } finally {
      if (!silent) setBusy(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("code");
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(LAST_ORDER_KEY);
    } catch {
      /* ignore */
    }
    const saved = fromUrl || stored;
    if (saved) {
      setInput(saved);
      void lookup(saved);
    }
  }, [lookup]);

  useEffect(() => {
    if (!mounted || !user) return;
    getMyOrders()
      .then((list) => {
        setMyOrders(list);
        let hasSaved = false;
        try {
          hasSaved = Boolean(localStorage.getItem(LAST_ORDER_KEY));
        } catch {
          hasSaved = false;
        }
        if (!order && list[0] && !hasSaved) {
          setOrder(list[0]);
          setInput(list[0].orderCode);
        }
      })
      .catch(() => {});
  }, [mounted, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-refresh while active (skip when tab is hidden)
  useEffect(() => {
    if (!order || (order.status !== "received" && order.status !== "delivering")) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void lookup(order.orderCode, true);
      }
    }, 12_000);
    return () => window.clearInterval(id);
  }, [order, lookup]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(input);
  };

  const activeIdx = order ? STEP_INDEX[order.status] : -1;

  return (
    <div className="nx ts wrap max-w-lg py-3 pb-20" data-status={order?.status}>
      <div className="spk-scene" data-at="bridge" aria-hidden="true">
        <img src="/brand/scene/jaguar-ride.webp" alt="" height={320} width={308} decoding="async" />
      </div>
      <div className="ts-light" aria-hidden="true" />
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="track-back">
        <ArrowLeft size={16} /> กลับหน้าร้าน
      </Link>

      <h1 className="ts-title">ตรวจออเดอร์</h1>
      <p className="ts-note">ใส่รหัสที่ได้ตอนสั่ง ดูได้เลยว่าของพร้อมรับหรือยัง</p>

      <form onSubmit={onSubmit} className="ts-form" id="track-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
          placeholder="SPK-XXXX"
          aria-label="รหัสออเดอร์"
          className="ts-code"
          id="track-input"
        />
        <button type="submit" data-tone="blue" className="jc-btn" disabled={busy} id="track-submit">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
          <span>ค้นหา</span>
        </button>
      </form>

      {!order && !error && (
        <section className="panel mt-5 p-4 sm:p-5" id="track-steps-preview" aria-label="ขั้นตอนรับสินค้าหน้าร้าน">
          <h2 className="font-display text-base font-semibold">ของจะผ่าน 3 ขั้นนี้</h2>
          <div className="mt-4">
            <Steps orientation="horizontal" activeStep={0} items={STEPS} />
          </div>
        </section>
      )}

      {error && (
        <div className="panel mt-4 flex items-center gap-3 p-3.5 text-sm text-gold" role="alert" id="track-error">
          <JaguarMascot pose="confused" confused className="h-20 w-16 shrink-0" />
          <div>
            <p className="font-display font-bold text-ink">หาออเดอร์ไม่เจอครับ?</p>
            <p className="mt-0.5 text-xs text-gold">{error}</p>
          </div>
        </div>
      )}

      {order && (
        <section className="panel mt-6 p-5" id="track-card" aria-label="สถานะออเดอร์">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="ts-now" role="status">
                {order.status === "cancelled" ? "ออเดอร์นี้ถูกยกเลิก" : STEPS[activeIdx]?.label}
              </h2>
              <p className="order-code ts-id" id="track-code" data-selectable="true">
                {order.orderCode}
              </p>
              <p className="text-sm text-muted">สั่งเมื่อ {fmtTime(order.createdAt)}</p>
            </div>
            <button
              type="button"
              data-tone="cyan"
              className="jc-btn jc-btn-soft shrink-0"
              onClick={() => void lookup(order.orderCode)}
              disabled={busy}
              id="track-refresh"
            >
              <RefreshCw size={16} aria-hidden="true" className={busy ? "animate-spin" : ""} /> อัปเดต
            </button>
          </div>

          {order.status === "cancelled" ? (
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-bg/70 p-4 text-sm text-gold ring-1 ring-line">
              <XCircle size={22} className="shrink-0" />
              <div>
                <p className="text-sm">ติดต่อแอดมินผ่าน LINE {LINE_ID} หากมีข้อสงสัย</p>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <Steps
                id="track-steps"
                orientation="vertical"
                activeStep={order.status === "delivered" ? STEPS.length : activeIdx}
                items={STEPS}
              />
            </div>
          )}

          <div className="mt-6 border-t border-line pt-4">
            <p className="text-xs font-medium text-muted">รายการสินค้า</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {order.items.map((item, idx) => (
                <li key={`${item.id}-${idx}`} className="flex justify-between gap-2">
                  <span>
                    {item.name} <span className="text-muted">×{item.qty}</span>
                  </span>
                  <span className="price text-gold">฿{item.price * item.qty}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
              <span className="font-medium">ยอดรวม</span>
              <span className="price text-2xl text-ink">฿{order.total}</span>
            </div>
            {order.area && <p className="mt-2 text-xs text-muted">โซนส่ง: {order.area}</p>}
            {order.note && <p className="mt-1 text-xs text-muted">หมายเหตุ: {order.note}</p>}
          </div>

          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost mt-5 w-full text-sm"
          >
            <img
              src="/brand/ui/ic-line-3d.webp"
              alt=""
              width={24}
              height={24}
              loading="lazy"
              decoding="async"
              className="size-6 object-contain"
            />
            ทักแอดมินทาง LINE {LINE_ID}
          </a>
        </section>
      )}

      {mounted && myOrders.length > 0 && (
        <section className="mt-7" aria-label="ออเดอร์ล่าสุดของคุณ">
          <h2 className="font-display text-lg font-semibold">ออเดอร์ล่าสุดของคุณ</h2>
          <div className="mt-3 space-y-2">
            {myOrders.map((o) => (
              <button
                key={o.orderCode}
                type="button"
                className="nx-row flex min-h-14 w-full items-center justify-between text-left"
                onClick={() => void lookup(o.orderCode)}
              >
                <div>
                  <p className="order-code font-mono text-sm font-bold text-gold" data-selectable="true">
                    {o.orderCode}
                  </p>
                  <p className="text-xs text-muted">{fmtTime(o.createdAt)} · {o.items.length} รายการ</p>
                </div>
                <div className="text-right">
                  <p className="price text-base">฿{o.total}</p>
                  <p className="text-xs text-em-hi">
                    {o.status === "received"
                      ? "รับออเดอร์"
                      : o.status === "delivering"
                        ? "กำลังส่ง"
                        : o.status === "delivered"
                          ? "ถึงแล้ว"
                          : "ยกเลิก"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-7" id="track-vip-stamp-section" aria-label="บัตรสะสมแต้ม VIP 10 แถม 1">
        <StampCard kind="kratom" />
      </section>
    </div>
  );
}
