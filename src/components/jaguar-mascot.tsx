import { useCallback, useEffect, useRef, useState } from "react";
import { playSfx } from "@/lib/sfx";

export type MascotVariant = "jaguar" | "admin" | "admin-vip";
export type JaguarPose = "idle" | "celebrate" | "confused" | "pointing" | "chill";

/** One thing the jaguar does: a pose, and what it says with it. */
export interface MascotAct {
  pose: JaguarPose;
  say: string;
}

const ACT_MS = 3200;

interface JaguarMascotProps {
  variant?: MascotVariant;
  /** Explicit starting/active pose for the 5-pose Jaguar state machine. */
  pose?: JaguarPose;
  className?: string;
  alt?: string;
  width?: number;
  height?: number;
  /** Load eagerly without `loading="lazy"` (use ONLY for above-the-fold hero mascot). */
  eager?: boolean;
  /** Periodically cycle poses / wink so the mascot feels alive. */
  autoWink?: boolean;
  /** Switch to Late-Night Chill pose automatically between 22:00–05:00 Bangkok time. */
  autoNightChill?: boolean;
  /** Trigger celebratory jump + emerald-gold sparkles (returns to base in 1.2s). */
  celebrate?: boolean;
  /** Trigger confused head-tilt + floating '?' (e.g. not-found / empty state). */
  confused?: boolean;
  /** Optional speech hint shown briefly when tapped. */
  tapLine?: string;
  /** Each tap plays the next one. Used instead of `tapLine`. */
  acts?: readonly MascotAct[];
  /** Said once, shortly after the page opens. */
  greeting?: MascotAct;
  /** Said once if the mascot is on screen and nobody has tapped it for a while. */
  nudge?: MascotAct;
  /** Played at once each time it changes, for example when another bottle is picked. */
  cue?: MascotAct;
}

const JAGUAR_POSE_SRC: Record<JaguarPose, string> = {
  idle: "/brand/mascot/3062.webp",
  celebrate: "/brand/mascot/3063.webp",
  confused: "/brand/mascot/3064.webp",
  pointing: "/brand/mascot/3065.webp",
  chill: "/brand/mascot/3066.webp",
};

const JAGUAR_POSE_DIMS: Record<JaguarPose, { w: number; h: number }> = {
  idle: { w: 504, h: 760 },
  celebrate: { w: 520, h: 760 },
  confused: { w: 540, h: 747 },
  pointing: { w: 527, h: 760 },
  chill: { w: 514, h: 760 },
};

const ADMIN_PAIRS: Record<
  Exclude<MascotVariant, "jaguar">,
  {
    base: string;
    baseDims: { w: number; h: number };
    altPose: string;
    altDims: { w: number; h: number };
    defaultAlt: string;
  }
> = {
  admin: {
    base: "/brand/mascot/3062.webp",
    baseDims: { w: 504, h: 760 },
    altPose: "/brand/mascot/3063.webp",
    altDims: { w: 520, h: 760 },
    defaultAlt: "มาสคอตเสือ JAGUAR SPK ถือขวดน้ำสมุนไพรเย็นจัด",
  },
  "admin-vip": {
    base: "/brand/mascot/3066.webp",
    baseDims: { w: 514, h: 760 },
    altPose: "/brand/mascot/3062.webp",
    altDims: { w: 504, h: 760 },
    defaultAlt: "มาสคอตเสือ JAGUAR SPK VIP คลับสะสมแต้ม",
  },
};

function isBangkokLateNight() {
  try {
    const h = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Bangkok" }).format(new Date()),
    );
    return h >= 22 || h < 5;
  } catch {
    return false;
  }
}

export function JaguarMascot({
  variant = "jaguar",
  pose = "idle",
  className = "",
  alt,
  width,
  height,
  eager = false,
  autoWink = false,
  autoNightChill = false,
  celebrate = false,
  confused = false,
  tapLine,
  acts,
  greeting,
  nudge,
  cue,
}: JaguarMascotProps) {
  const [nightChill, setNightChill] = useState(false);
  const [tempPose, setTempPose] = useState<JaguarPose | null>(null);
  const [adminCheers, setAdminCheers] = useState(false);
  const [popText, setPopText] = useState(false);
  const tapTimerRef = useRef<number | undefined>(undefined);
  const [act, setAct] = useState<MascotAct | null>(null);
  const tapsRef = useRef(0);
  const wrapRef = useRef<HTMLSpanElement>(null);

  const play = useCallback((next: MascotAct) => {
    setAct(next);
    window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => setAct(null), ACT_MS);
  }, []);

  useEffect(() => {
    if (!cue) return;
    tapsRef.current += 1; // The shopper is already taking part: no unprompted lines
    play(cue);
  }, [cue, play]);

  const greetPose = greeting?.pose;
  const greetSay = greeting?.say;
  const nudgePose = nudge?.pose;
  const nudgeSay = nudge?.say;
  useEffect(() => {
    const lines = [
      { pose: greetPose, say: greetSay, wait: 1200 },
      { pose: nudgePose, say: nudgeSay, wait: 12_000 },
    ];
    let timer: number | undefined;
    const speakUnprompted = (i: number) => {
      const { pose, say } = lines[i] ?? {};
      if (!pose || !say || tapsRef.current > 0) return;
      const box = wrapRef.current?.getBoundingClientRect();
      const seen = box && box.bottom > 80 && box.top < window.innerHeight;
      // Waits while a dialog, such as the age check, covers the page
      if (!seen || document.querySelector('[aria-modal="true"]')) {
        timer = window.setTimeout(() => speakUnprompted(i), 1500);
        return;
      }
      play({ pose, say });
      timer = window.setTimeout(() => speakUnprompted(i + 1), lines[i + 1]?.wait);
    };
    timer = window.setTimeout(() => speakUnprompted(0), lines[0].wait);
    return () => window.clearTimeout(timer);
  }, [greetPose, greetSay, nudgePose, nudgeSay, play]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== undefined) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (autoNightChill) setNightChill(isBangkokLateNight());
  }, [autoNightChill]);

  // Keep mascot calm between user interactions (tap/celebrate still triggers pose animation on demand)
  void autoWink;

  // Admin Girl / Admin VIP 2-pose path
  if (variant !== "jaguar") {
    const pair = ADMIN_PAIRS[variant];
    const active = celebrate || adminCheers;
    const onTap = () => {
      playSfx("cheers");
      setAdminCheers(true);
      if (tapLine) setPopText(true);
      if (tapTimerRef.current !== undefined) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = window.setTimeout(() => {
        setAdminCheers(false);
        setPopText(false);
      }, 1500);
    };
    return (
      <span
        role="button"
        tabIndex={0}
        aria-label={alt ?? pair.defaultAlt}
        onClick={onTap}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTap()}
        className={`jg-mascot-wrap ${active ? "is-cheers" : ""} ${className}`}
      >
        <img
          src={pair.base}
          alt={alt ?? pair.defaultAlt}
          width={width ?? pair.baseDims.w}
          height={height ?? pair.baseDims.h}
          loading={eager ? undefined : "lazy"}
          decoding="async"
          className="jg-mascot-layer jg-mascot-cool"
          draggable={false}
        />
        <img
          src={pair.altPose}
          alt=""
          aria-hidden="true"
          width={pair.altDims.w}
          height={pair.altDims.h}
          decoding="async"
          loading="lazy"
          className="jg-mascot-layer jg-mascot-cheers"
          draggable={false}
        />
        {active && (
          <span className="jg-mascot-sparks" aria-hidden="true"><i /><i /><i /><i /></span>
        )}
        {popText && tapLine && <span className="jg-mascot-pop">{tapLine}</span>}
      </span>
    );
  }

  // 5-Pose Official Jaguar State Machine
  const basePose: JaguarPose = nightChill && pose === "idle" ? "chill" : pose;
  const activePose: JaguarPose = celebrate
    ? "celebrate"
    : confused
      ? "confused"
      : act?.pose ?? tempPose ?? basePose;

  const handleJaguarTap = () => {
    playSfx("cheers");
    if (acts?.length) {
      play(acts[tapsRef.current % acts.length]);
      tapsRef.current += 1;
      return;
    }
    setTempPose("celebrate");
    if (tapLine) setPopText(true);
    if (tapTimerRef.current !== undefined) window.clearTimeout(tapTimerRef.current);
    // Spec #2 Celebrate: exact 1.35s one-shot -> return to Idle/Chill
    tapTimerRef.current = window.setTimeout(() => {
      setTempPose(null);
      setPopText(false);
    }, 1350);
  };

  const poseDims = JAGUAR_POSE_DIMS[activePose];

  return (
    <span
      ref={wrapRef}
      role="button"
      tabIndex={0}
      aria-label={alt ?? "มาสคอตเสือจากัวร์ JAGUAR SPK"}
      onClick={handleJaguarTap}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && handleJaguarTap()}
      data-pose={activePose}
      className={`jg-mascot-wrap jg-pose-${activePose} ${className}`}
    >
      <img
        src={JAGUAR_POSE_SRC[activePose]}
        alt={alt ?? "มาสคอตเสือจากัวร์ JAGUAR SPK"}
        width={width ?? poseDims.w}
        height={height ?? poseDims.h}
        loading={eager ? undefined : "lazy"}
        decoding="async"
        className="jg-mascot-layer jg-pose-img"
        draggable={false}
      />

      {/* Spec #4 Pointing: subtle emerald finger glow */}
      {activePose === "pointing" && <span className="jg-point-glow" aria-hidden="true" />}

      {/* Spec #2 Celebrate: emerald-gold bottle sparkles */}
      {activePose === "celebrate" && (
        <span className="jg-mascot-sparks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}

      {/* Spec #3 Confused: floating '?' above head */}
      {activePose === "confused" && (
        <span className="jg-confused-q" aria-hidden="true">?</span>
      )}

      {popText && tapLine && <span className="jg-mascot-pop">{tapLine}</span>}
      {act && <span key={act.say} className="jm-say">{act.say}</span>}
    </span>
  );
}
