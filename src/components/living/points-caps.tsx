/** Points as the bottle caps they come from: one bottle bought, one cap kept. The last cap is the free one. */
export function PointsCaps({ points, goal }: { points: number; goal: number }) {
  const kept = Math.min(points, goal);
  return (
    <div className="pc-caps" role="img" aria-label={`มี ${kept} แต้ม จาก ${goal} แต้ม`}>
      {Array.from({ length: goal }, (_, i) => (
        <i key={i} data-on={i < kept || undefined} data-free={i === goal - 1 || undefined}>
          {i === goal - 1 ? "ฟรี" : i + 1}
        </i>
      ))}
    </div>
  );
}
