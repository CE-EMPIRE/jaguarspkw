import { MemberAuthForm } from "@/components/member-auth-form";
import { STAMP_GOAL } from "@/lib/loyalty-api";
import { PointsCaps } from "./points-caps";
import { SceneStage } from "./scene-stage";

/** The way in to a points card: what the card gives, then the sign-up form. */
export function MemberDoor({
  id,
  title,
  buy,
  night = false,
  onDone,
}: {
  id: string;
  title: string;
  buy: string;
  /** The second card has its own light, so the two are not mixed up. */
  night?: boolean;
  onDone: () => void;
}) {
  return (
    <section className="pc pc-door" id={id}>
      {night ? <SceneStage obj="crown" light="120 60 220" lay="float" /> : <SceneStage obj="card" place="erawan" light="170 118 10" lay="float" />}
      <h1>{title}</h1>
      <p className="pc-note">
        {buy} ได้ 1 แต้ม ครบ {STAMP_GOAL} แต้ม รับฟรี 1
      </p>
      <PointsCaps points={0} goal={STAMP_GOAL} />
      <MemberAuthForm onDone={onDone} />
    </section>
  );
}
