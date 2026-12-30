/**
 * The water card's own picture: a cold bottle of the shop's brew among red-vein leaves,
 * and the brew itself rising behind the card as points are collected (`--pc-fill` on the card).
 */
export function BrewScene() {
  return (
    <div className="bw" aria-hidden="true">
      <div className="bw-room">
        <i className="bw-brew" />
        <img className="bw-leaf" data-n="1" src="/ui/icons/fresh-herbal-leaf.webp" alt="" />
        <img className="bw-leaf" data-n="2" src="/ui/icons/fresh-herbal-leaf.webp" alt="" />
        <img className="bw-leaf" data-n="3" src="/ui/icons/fresh-herbal-leaf.webp" alt="" />
      </div>
      <img className="bw-leaf" data-n="4" src="/ui/icons/fresh-herbal-leaf.webp" alt="" />
      <img className="bw-bottle" src="/brand/menu-v2/kratom-kai-cut.webp" alt="" width={493} height={720} />
      <img className="bw-leaf" data-n="5" src="/ui/icons/fresh-herbal-leaf.webp" alt="" />
    </div>
  );
}
