'use client';
import React from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

export type Pos3DIconKey =
  | 'bottle-gold'
  | 'bottle-red'
  | 'cigarette-pack'
  | 'herb-gram'
  | 'combo-set'
  | 'tx-cash'
  | 'tx-qr'
  | 'tx-expense'
  | 'tx-staff-quota'
  | 'wallet-counter'
  | 'wallet-gold-reserve'
  | 'wallet-safe'
  | 'drawer-balanced'
  | 'telegram-sync';

/**
 * Resolves the exact 3D Motion icon key for JAGUAR SPK (/staff & ปิดกะ/เงิน),
 * including staff quota / cost-price bills with custom Thai notes.
 */
export function resolvePos3DIconKey(nameOrNote: string, unit?: string): Pos3DIconKey {
  const s = (nameOrNote || '').toLowerCase();
  if (unit === 'ซอง' || /กรองทิพย์|vess|บุหรี่|ซอง/.test(s)) return 'cigarette-pack';
  if (/ฝาแดง/.test(s)) return 'bottle-red';
  if (/ฝาไก่|ขวด|1l/.test(s) || unit === 'ขวด') return 'bottle-gold';
  if (unit === 'กรัม' || /กรัม|ดอก|กัญชา|สมุนไพร/.test(s)) return 'herb-gram';
  if (unit === 'ชุด' || /ชุด|โปร|คอมโบ/.test(s)) return 'combo-set';
  if (/telegram|เทเลแกรม/.test(s)) return 'telegram-sync';
  if (/ตรงเป๊ะ|balanced/.test(s)) return 'drawer-balanced';
  if (/เซฟ|safe/.test(s)) return 'wallet-safe';
  if (/พักทุน|สำรองทุน|ทอง/.test(s)) return 'wallet-gold-reserve';
  if (/เก๊ะ|เคาน์เตอร์/.test(s)) return 'wallet-counter';
  if (/เบิก|จ่าย/.test(s)) return 'tx-expense';
  if (/โควต้า|ราคาทุน|พนง/.test(s)) return 'tx-staff-quota';
  if (/qr|โอน/.test(s)) return 'tx-qr';
  return 'tx-cash';
}

interface Icon3DMotionProps {
  name: Pos3DIconKey;
  size?: number;
  /**
   * 'apng'   = uses native Animated 3D Motion .png (/icons/motion_apng_256/*.png) with zero JS loop overhead
   * 'framer' = uses 512px Static 3D PNG (/icons/static_3d_512/*.png) animated at 60fps via Framer Motion
   */
  mode?: 'apng' | 'framer';
  interactiveTilt?: boolean;
  className?: string;
  alt?: string;
}

export const Icon3DMotion: React.FC<Icon3DMotionProps> = ({
  name,
  size = 48,
  mode = 'apng',
  interactiveTilt = true,
  className = '',
  alt,
}) => {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [16, -16]), { stiffness: 260, damping: 20 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-16, 16]), { stiffness: 260, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const src =
    mode === 'apng'
      ? `/icons/motion_apng_256/${name}.png`
      : `/icons/static_3d_512/${name}.png`;

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        width: size,
        height: size,
        perspective: 600,
        rotateX: interactiveTilt ? rotateX : 0,
        rotateY: interactiveTilt ? rotateY : 0,
        transformStyle: 'preserve-3d',
      }}
      animate={
        mode === 'framer'
          ? {
              y: [0, -4, 0],
              rotateZ: [-1.5, 1.5, -1.5],
            }
          : undefined
      }
      transition={
        mode === 'framer'
          ? {
              duration: 2.8,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : undefined
      }
      whileHover={{ scale: 1.12 }}
      whileTap={{ scale: 0.92 }}
      className={`inline-flex items-center justify-center select-none shrink-0 ${className}`}
    >
      <img
        src={src}
        alt={alt || name}
        width={size}
        height={size}
        draggable={false}
        className="w-full h-full object-contain pointer-events-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
      />
    </motion.div>
  );
};
