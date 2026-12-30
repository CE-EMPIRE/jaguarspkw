/**
 * The water card's own pattern: the jaguar and kratom leaves of the bottle's label,
 * and the brew rising behind the card as points are collected (`--pc-fill` on the card).
 */
export function BrewScene() {
  return (
    <div className="bw" aria-hidden="true">
      <div className="bw-room">
        <i className="bw-leaves" />
        <i className="bw-brew" />
      </div>
      <img className="bw-label" src="/brand/scene/label-jaguar.webp" alt="" width={560} height={563} />
    </div>
  );
}
