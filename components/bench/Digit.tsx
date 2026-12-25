/** One 8 by 8 picture, drawn from its 64 darknesses of 0 to 16. */
export function Digit({ pixels, label }: { pixels: number[]; label: string }) {
  return (
    <svg viewBox="0 0 8 8" className="aspect-square w-full rounded-[4px] bg-sunken" shapeRendering="crispEdges" role="img" aria-label={label}>
      {pixels.map((v, i) => v > 0 && <rect key={i} x={i % 8} y={Math.floor(i / 8)} width={1} height={1} fill="var(--fg)" opacity={v / 16} />)}
    </svg>
  );
}
