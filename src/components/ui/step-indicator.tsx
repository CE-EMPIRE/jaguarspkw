import { Check } from "@/components/staff/StaffLucide3DBridge";
import type { LucideIcon } from "@/components/staff/StaffLucide3DBridge";

export interface StepItem {
  id: string;
  label: string;
  sub?: string;
  icon?: LucideIcon;
  imageSrc?: string;
}

/**
 * Cyber-Chill Semantic Steps (`<ol>` + `aria-current="step"`):
 * Supports both Lucide icons and 3D Cyber PNG badges (`imageSrc`).
 */
export function Steps({
  items,
  activeStep,
  orientation = "horizontal",
  className = "",
  id,
}: {
  items: StepItem[];
  /** Zero-based index of the current stage. Pass `items.length` when all stages are complete. */
  activeStep: number;
  orientation?: "horizontal" | "vertical";
  className?: string;
  id?: string;
}) {
  if (orientation === "vertical") {
    return (
      <ol id={id} className={`grid gap-0 ${className}`} aria-label="ขั้นตอนสถานะ">
        {items.map((step, idx) => {
          const completed = idx < activeStep;
          const current = idx === activeStep;
          const isLast = idx === items.length - 1;
          const Icon = step.icon;

          return (
            <li
              key={step.id}
              aria-current={current ? "step" : undefined}
              className="relative flex items-start gap-3.5 pb-5 last:pb-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute top-11 bottom-0 left-[21px] w-0.5 transition-colors ${
                    completed ? "bg-[#A6FF00]" : "bg-white/15"
                  }`}
                />
              )}

              <span
                aria-hidden="true"
                className={`relative z-10 grid size-11 shrink-0 place-items-center rounded-2xl border font-mono text-xs font-black transition ${
                  completed
                    ? "border-[#A6FF00]/70 bg-[#00A651]/25 text-[#A6FF00] shadow-[0_0_14px_rgba(0,166,81,0.35)]"
                    : current
                      ? "border-[#FFC400] bg-[#FFC400]/18 text-[#FFC400] ring-4 ring-[#FFC400]/20"
                      : "border-white/15 bg-[#050816]/80 text-slate-400 opacity-70"
                }`}
              >
                {step.imageSrc ? (
                  <img
                    src={step.imageSrc}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                    decoding="async"
                    className="size-7 object-contain"
                  />
                ) : completed ? (
                  <Check size={16} strokeWidth={3} />
                ) : Icon ? (
                  <Icon size={16} />
                ) : (
                  idx + 1
                )}
              </span>

              <div className="min-w-0 pt-1">
                <p
                  className={`font-display text-sm font-extrabold ${
                    completed ? "text-[#A6FF00]" : current ? "text-[#FFC400]" : "text-slate-400"
                  }`}
                >
                  <span className="sr-only">ขั้นตอนที่ {idx + 1}: </span>
                  {step.label}
                </p>
                {step.sub && (
                  <p className={`mt-0.5 text-xs ${current || completed ? "text-slate-200" : "text-slate-400"}`}>
                    {step.sub}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol
      id={id}
      className={`flex w-full items-start justify-between gap-1 ${className}`}
      aria-label="ขั้นตอนการทำรายการ"
    >
      {items.map((step, idx) => {
        const completed = idx < activeStep;
        const current = idx === activeStep;
        const isLast = idx === items.length - 1;

        return (
          <li
            key={step.id}
            aria-current={current ? "step" : undefined}
            className="relative flex flex-1 flex-col items-center text-center"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute top-5 right-[calc(-50%+22px)] left-[calc(50%+22px)] h-0.5 transition-colors ${
                  completed ? "bg-[#A6FF00]" : "bg-white/15"
                }`}
              />
            )}

            <span
              aria-hidden="true"
              className={`relative z-10 grid size-10 place-items-center rounded-2xl border font-mono text-[11px] font-black transition ${
                completed
                  ? "border-[#A6FF00]/70 bg-[#00A651]/25 text-[#A6FF00]"
                  : current
                    ? "border-[#FFC400] bg-[#FFC400]/18 text-[#FFC400] ring-3 ring-[#FFC400]/20"
                    : "border-white/15 bg-[#050816]/80 text-slate-400"
              }`}
            >
              {step.imageSrc ? (
                <img
                  src={step.imageSrc}
                  alt=""
                  width={28}
                  height={28}
                  loading="lazy"
                  decoding="async"
                  className="size-6 object-contain"
                />
              ) : completed ? (
                <Check size={13} strokeWidth={3} />
              ) : (
                idx + 1
              )}
            </span>

            <span
              className={`mt-1.5 line-clamp-1 text-[11px] font-bold ${
                completed ? "text-[#A6FF00]" : current ? "text-[#FFC400]" : "text-slate-400"
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
