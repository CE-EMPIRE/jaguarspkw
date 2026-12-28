import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/**
 * The light of the shop. One lamp hangs behind the whole page and takes the
 * colour of the chosen category, so the chips, cards and background read as
 * one place. Colours come from [data-scene] in jaguar-living-surface-v1.css.
 * Moves with transform and opacity only.
 */
export function AmbientScene({ scene }: { scene: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="jl-ambient" aria-hidden="true">
      <div className="jl-ambient-view">
        <AnimatePresence initial={false}>
          <motion.div
            key={scene}
            data-scene={scene}
            className="jl-ambient-light"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.7, ease: "easeInOut" }}
          >
            <i className="jl-lamp" />
            <i className="jl-pool" />
          </motion.div>
        </AnimatePresence>
        <i className="jl-mist jl-mist-a" />
        <i className="jl-mist jl-mist-b" />
      </div>
    </div>
  );
}
