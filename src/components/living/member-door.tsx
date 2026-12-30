import { MemberAuthForm } from "@/components/member-auth-form";
import { STAMP_GOAL } from "@/lib/loyalty-api";
import { PointsCaps } from "./points-caps";

/** The way in to a points card: what the card gives, then the sign-up form. */
export function MemberDoor({ id, title, buy, onDone }: { id: string; title: string; buy: string; onDone: () => void }) {
  return (
    <section className="pc pc-door" id={id}>
      <div className="spk-scene" data-at="chedi" aria-hidden="true" />
      <div className="pc-light" aria-hidden="true" />
      <img
        src="/brand/mascot/3062.webp"
        alt="มาสคอตเสือ JAGUAR SPK ถือขวดล้วงกระเป๋า"
        width={900}
        height={900}
        decoding="async"
        className="pc-cat"
      />
      <h1>{title}</h1>
      <p className="pc-note">
        {buy} ได้ 1 แต้ม ครบ {STAMP_GOAL} แต้ม รับฟรี 1
      </p>
      <PointsCaps points={0} goal={STAMP_GOAL} />
      <MemberAuthForm onDone={onDone} />
    </section>
  );
}
