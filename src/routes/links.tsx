import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { LINE_URL, MAPS_URL } from "@/lib/catalog";
import { SceneStage } from "@/components/living/scene-stage";

export const Route = createFileRoute("/links")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · ลิงก์ลูกค้า" },
      { name: "description", content: "ลิงก์สำหรับลูกค้า JAGUAR SPK สั่งของ ดูเมนู บัตรสะสมแต้ม ติดตามออเดอร์ แชท LINE และแผนที่ร้าน" },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/links" }],
  }),
  component: CustomerLinksPage,
});

type HubLink = { id: string; icon: string; title: string; sub: string; to?: "/" | "/card" | "/cannabis-card" | "/track"; hash?: string; href?: string };

const HUB_LINKS: HubLink[] = [
  { id: "hub-menu", icon: "/brand/ui/ic-menu.webp", title: "ดูเมนูและสั่งของ", sub: "รับที่ร้าน จ่ายสดหรือโอน QR", to: "/", hash: "menu" },
  { id: "hub-card", icon: "/brand/ui/ic-stamp-coin.webp", title: "บัตรสะสมแต้ม", sub: "ครบ 10 แถม 1 ดูแต้มคงเหลือ", to: "/card" },
  { id: "hub-cannabis-card", icon: "/brand/ui/ic-cannabis-pass.webp", title: "บัตรกัญชา", sub: "ดูแต้มคงเหลือ", to: "/cannabis-card" },
  { id: "hub-track", icon: "/brand/ui/ic-bag.webp", title: "ตรวจออเดอร์", sub: "ใส่รหัส SPK-XXXX", to: "/track" },
  { id: "hub-line", icon: "/brand/ui/ic-line-3d.webp", title: "แชท LINE สั่งของ", sub: "สอบถาม สั่งด่วน ส่งถึงบ้าน", href: LINE_URL },
  { id: "hub-map", icon: "/brand/v4/png/128/map-pin-spk.png", title: "แผนที่ร้าน", sub: "ซอยบุญศิริ 6 สมุทรปราการ", href: MAPS_URL },
];

const SPK_PLACES = [
  { file: "01-spk-phra-samut-chedi", name: "ปากน้ำ" },
  { file: "02-spk-erawan-crest", name: "เอราวัณ" },
  { file: "03-spk-tower-bridge", name: "หอชมเมือง" },
  { file: "04-spk-bangpu-seagull", name: "บางปู" },
];

function CustomerLinksPage() {
  const [copied, setCopied] = useState(false);

  const copyHubUrl = async () => {
    try {
      const url = typeof window !== "undefined" ? `${window.location.origin}/links` : "https://jaguarspk.vercel.app/links";
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="nx hub wrap mx-auto max-w-md py-6 pb-24">
      <SceneStage place="stage" light="16 150 90" lay="room" />
      <img className="hub-cat" src="/brand/scene/jaguar-point.webp" alt="" decoding="async" />
      <header className="hub-head">
        <div>
          <h1>
            <span className="sr-only">JAGUAR SPK </span>ลิงก์ของร้าน
          </h1>
          <p>เปิดหน้าร้าน 24 ชม.</p>
        </div>
        <button type="button" data-tone="green" onClick={() => void copyHubUrl()} className="jc-btn jc-btn-soft" id="copy-hub-url">
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
        </button>
      </header>

      <nav className="hub-list" aria-label="ลิงก์สำหรับลูกค้า JAGUAR SPK">
        {HUB_LINKS.map((l) => {
          const body = (
            <>
              <img src={l.icon} alt="" width={44} height={44} decoding="async" />
              <span>
                <strong>{l.title}</strong>
                <small>{l.sub}</small>
              </span>
              <ArrowUpRight size={20} aria-hidden="true" />
            </>
          );
          return l.to ? (
            <Link key={l.id} id={l.id} to={l.to} hash={l.hash}>
              {body}
            </Link>
          ) : (
            <a key={l.id} id={l.id} href={l.href} target="_blank" rel="noopener noreferrer">
              {body}
            </a>
          );
        })}
      </nav>
      <ul className="hub-places" id="hub-spk-badges" aria-label="สมุทรปราการ บ้านของเรา">
        {SPK_PLACES.map((b) => (
          <li key={b.name}>
            <img src={`/brand/master-2026/04_spk_cultural_badges/webp_256/${b.file}.webp`} alt="" width={64} height={64} loading="lazy" decoding="async" />
            {b.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
