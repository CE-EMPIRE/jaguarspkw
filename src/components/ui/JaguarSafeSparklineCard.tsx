import React from "react";

export interface JaguarSafeSparklineProps {
  netSafeThb: number;
  cashThb: number;
  qrThb: number;
  expenseThb: number;
  points?: number[];
}

export const JaguarSafeSparklineCard: React.FC<JaguarSafeSparklineProps> = ({
  netSafeThb,
  cashThb,
  qrThb,
  expenseThb,
  points = [],
}) => {
  const safePoints = points.length > 0 ? points : [0];
  const max = Math.max(...safePoints, 1);
  const min = Math.min(...safePoints, 0);
  const span = Math.max(max - min, 1);
  const w = 320;
  const h = 86;
  const coords = safePoints.map((v, i) => {
    const x = (i / Math.max(safePoints.length - 1, 1)) * (w - 16) + 8;
    const y = h - 12 - ((v - min) / span) * (h - 24);
    return [x, y] as const;
  });
  const pathD = coords
    .map(([x, y], i) => (i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : `L ${x.toFixed(1)} ${y.toFixed(1)}`))
    .join(" ");
  const last = coords[coords.length - 1] ?? [w - 8, 16];
  const areaD = `${pathD} L ${last[0].toFixed(1)} ${h} L ${coords[0][0].toFixed(1)} ${h} Z`;

  return (
    <section
      className="relative overflow-hidden rounded-[22px] border border-emerald-400/35 bg-[#0A1812]/90 p-4 shadow-[inset_0_1px_0_rgba(166,255,0,0.45),0_18px_38px_-12px_rgba(0,0,0,0.78)] backdrop-blur-xl"
      aria-label="ยอดสุทธิเข้าตู้เซฟ"
    >
      <div className="pointer-events-none absolute inset-x-10 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#A6FF00] to-transparent opacity-90" />
      <div className="grid items-center gap-3 sm:grid-cols-[1.05fr_0.95fr]">
        <div>
          <div className="flex items-center gap-2">
            <img
              src="/assets/ui/user-style/staff-pos/safe-dial-24k-gold.webp"
              alt=""
              className="size-7 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.6)]"
            />
            <span className="font-display text-base font-extrabold text-white">ยอดสุทธิเข้าตู้เซฟ</span>
          </div>
          <p className="mt-1 bg-gradient-to-b from-[#FFF3B0] via-[#FFC400] to-[#CA8A04] bg-clip-text font-mono text-3xl font-extrabold tracking-tight text-transparent tabular-nums sm:text-4xl">
            ฿{netSafeThb.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="relative h-22 w-full">
          <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="jspkSafeArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#A6FF00" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#00A651" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={areaD} fill="url(#jspkSafeArea)" />
            <path
              d={pathD}
              fill="none"
              stroke="#A6FF00"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 0 8px rgba(166,255,0,0.65))" }}
            />
            <circle
              cx={last[0]}
              cy={last[1]}
              r="5"
              fill="#A6FF00"
              style={{ filter: "drop-shadow(0 0 10px #A6FF00)" }}
            />
          </svg>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-white/10 bg-[#050816]/80 p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>เงินสด</span>
            <img src="/assets/ui/user-style/fintech-ops/ops-cash-drawer-thai.webp" alt="" className="size-4 object-contain" />
          </div>
          <p className="mt-1 font-mono text-sm font-extrabold text-white tabular-nums sm:text-base">
            ฿{cashThb.toLocaleString("th-TH")}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#050816]/80 p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>โอน QR</span>
            <img src="/assets/ui/user-style/fintech-ops/ops-qr-slip-blue-laser.webp" alt="" className="size-4 object-contain" />
          </div>
          <p className="mt-1 font-mono text-sm font-extrabold text-[#38BDF8] tabular-nums sm:text-base">
            ฿{qrThb.toLocaleString("th-TH")}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#050816]/80 p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>รายจ่าย</span>
            <img src="/assets/ui/user-style/fintech-ops/ops-expense-red-arrow.webp" alt="" className="size-4 object-contain" />
          </div>
          <p className="mt-1 font-mono text-sm font-extrabold text-[#FF6B6B] tabular-nums sm:text-base">
            -฿{Math.abs(expenseThb).toLocaleString("th-TH")}
          </p>
        </div>
      </div>
    </section>
  );
};
