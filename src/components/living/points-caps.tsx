/** Points as the bottle caps they come from: one bottle bought, one cap kept. The last cap is the free one. */
export function PointsCaps({ points, goal, leaf }: { points: number; goal: number; leaf?: boolean }) {
  const kept = Math.min(points, goal);
  return (
    <div className="pc-caps" data-leaf={leaf || undefined} role="img" aria-label={`มี ${kept} แต้ม จาก ${goal} แต้ม`}>
      {Array.from({ length: goal }, (_, i) => (
        <i key={i} data-on={i < kept || undefined} data-free={i === goal - 1 || undefined}>
          {i === goal - 1 ? "ฟรี" : leaf && i < kept ? <img src="/ui/icons/fresh-herbal-leaf.webp" alt="" /> : i + 1}
        </i>
      ))}
    </div>
  );
}
