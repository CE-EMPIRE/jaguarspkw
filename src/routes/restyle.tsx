import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  AlertPill,
  CashActionButton,
  ExpenseButton,
  HoldToConfirmCheckout,
  JaguarActionButton,
  QuickCashPills,
  QtyStepper,
  RiderDispatchButton,
  ScanSlipOcrButton,
  ShiftLockButton,
  StockPotTile,
  TelegramDispatchButton,
  VipStampButton,
} from "@/components/ui/jaguar-action-buttons";
import { MagicSpotlightCard, ShimmerBadge } from "@/components/motion/jaguar-magicui";

/**
 * JAGUAR SPK · Restyle Showcase (@jaguar_spk_ui)
 * หน้ารวมทุกปุ่ม/การ์ด/badge ตาม spec เพื่อตรวจงานในครั้งเดียว
 * noindex — ไม่ใช่หน้าขายจริง, ไม่มีธุรกรรม
 */

export const Route = createFileRoute("/restyle")({
  head: () => ({
    meta: [
      { title: "Restyle Showcase · JAGUAR SPK" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RestyleShowcase,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-[430px] px-4 py-5">
      <h2 className="font-display text-lg font-black text-[#A6FF00]">{title}</h2>
      <div className="mt-3 grid gap-2.5">{children}</div>
    </section>
  );
}

function RestyleShowcase() {
  const [qty, setQty] = useState(2);
  const [preset, setPreset] = useState(200);
  const [holds, setHolds] = useState(0);
  const [note, setNote] = useState("แตะปุ่มได้เลย · ไม่มีธุรกรรมจริง");

  return (
    <main className="min-h-dvh bg-[#050816] pb-10 text-white">
      <header className="mx-auto w-full max-w-[430px] px-4 pt-6">
        <ShimmerBadge variant="gold">RESTYLE SHOWCASE · V1</ShimmerBadge>
        <h1 className="font-display mt-2 text-2xl font-black">
          JAGUAR <span className="text-[#FFC400]">SPK</span> · Component Spec
        </h1>
        <p className="mt-1 text-xs text-white/60">
          รวมทุกปุ่ม/การ์ดตาม @jaguar_spk_ui · 390px · Executive Dark v3 · คลิกทดสอบสถานะได้
        </p>
        <p className="mt-1 text-[11px] text-[#A6FF00]">{note}</p>
      </header>

      <Section title="1 · POS Checkout & Cash (เขียวมรกต / ไลม์)">
        <HoldToConfirmCheckout
          totalBaht={350}
          onConfirm={() => { setHolds((h) => h + 1); setNote(`ยืนยันสำเร็จ (hold ครั้งที่ ${holds + 1})`); }}
        />
        <CashActionButton amount={350} onClick={() => setNote("ปุ่มรับเงินสด (emerald)")} />
        <div className="flex flex-wrap items-center gap-2">
          <QtyStepper value={qty} onChange={setQty} />
          <QuickCashPills presets={[200, 500, 1000]} value={preset} onChange={setPreset} />
        </div>
      </Section>

      <Section title="2 · PromptPay QR & Dispatch (ฟ้าไซแอน)">
        <ScanSlipOcrButton onClick={() => setNote("สแกนสลิป / AI OCR (cyan + scan beam)")} />
        <div className="grid grid-cols-2 gap-2">
          <TelegramDispatchButton onClick={() => setNote("Telegram dispatch")} />
          <RiderDispatchButton onClick={() => setNote("Rider tracking")} />
        </div>
      </Section>

      <Section title="3 · Vault, VIP & Shift (ทอง / แดง / ม่วง / เงิน)">
        <VipStampButton onClick={() => setNote("VIP stamp (ทอง 24K + shimmer)")} />
        <div className="grid grid-cols-2 gap-2">
          <ExpenseButton onClick={() => setNote("บันทึกค่าใช้จ่าย (coral)")} />
          <ShiftLockButton onClick={() => setNote("ปิดกะ (เงินไทเทเนียม + trim ทอง)")} />
        </div>
        <StockPotTile onClick={() => setNote("หม้อสต็อค JG01 (ม่วง)")} />
        <AlertPill>LOW STOCK · เหลือ 2</AlertPill>
        <AlertPill>อายุ 20+ เท่านั้น</AlertPill>
      </Section>

      <Section title="4 · สถานะปุ่ม (Default / Glowing / Disabled)">
        <div className="grid grid-cols-3 gap-2">
          <JaguarActionButton accent="lime">Default</JaguarActionButton>
          <JaguarActionButton accent="lime" glow>Glowing</JaguarActionButton>
          <JaguarActionButton accent="lime" disabled>Disabled</JaguarActionButton>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <JaguarActionButton accent="cyan">Default</JaguarActionButton>
          <JaguarActionButton accent="cyan" glow>Glowing</JaguarActionButton>
          <JaguarActionButton accent="cyan" disabled>Disabled</JaguarActionButton>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <JaguarActionButton accent="gold">Default</JaguarActionButton>
          <JaguarActionButton accent="gold" glow>Glowing</JaguarActionButton>
          <JaguarActionButton accent="gold" disabled>Disabled</JaguarActionButton>
        </div>
      </Section>

      <Section title="5 · Cards & Badges (motion)">
        <MagicSpotlightCard className="p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <ShimmerBadge>TOP 1 ขายดี</ShimmerBadge>
              <p className="font-display mt-2 text-base font-black">สูตรแดง 1L</p>
              <p className="text-xs text-white/60">ชี้เมาส์ดู spotlight + ขอบ lime → gold</p>
            </div>
            <span className="font-mono text-lg font-black text-[#A6FF00]">฿50</span>
          </div>
        </MagicSpotlightCard>
        <div className="flex flex-wrap gap-2">
          <ShimmerBadge variant="lime">LIVE 24 ชม.</ShimmerBadge>
          <ShimmerBadge variant="gold">VIP · 10 แถม 1</ShimmerBadge>
          <ShimmerBadge variant="lime">โปรคุ้ม</ShimmerBadge>
        </div>
      </Section>

      <footer className="mx-auto w-full max-w-[430px] px-4 pt-4 text-center">
        <p className="text-[10px] text-white/40">
          JAGUAR SPK Restyle Showcase V1 · noindex · ไม่มีธุรกรรมจริง · reduced-motion = ปิด loop อัตโนมัติ
        </p>
      </footer>
    </main>
  );
}
