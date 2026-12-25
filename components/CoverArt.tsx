/** Deterministic pseudo-random numbers, so a cover is the same drawing on every build. */
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
const n = (v: number) => Number(v.toFixed(2));

/** A row of values with a window resting on part of it. */
function Patterns() {
  // The first and last two stand outside the square, for covers wider than it.
  const bars = [44, 18, 30, 52, 22, 40, 66, 58, 74, 34, 48, 20, 38, 26];
  return (
    <>
      {bars.map((h, i) => (
        <rect key={i} x={(i - 2) * 10} y={100 - h} width={10.05} height={h} className={i >= 6 && i <= 8 ? "art-light" : "art-deep"} />
      ))}
      <path d="M41.2 100V14H68.8V100" className="art-line" strokeWidth={2.4} />
    </>
  );
}

/** One machine becomes two, then four, eight and sixteen. */
function Scale() {
  const rows = [38, 24, 16, 12, 10];
  return (
    <>
      {rows.flatMap((h, r) => {
        const machines = 2 ** r;
        const w = 100 / machines;
        const y = rows.slice(0, r).reduce((a, b) => a + b, 0);
        return Array.from({ length: machines }, (_, i) => (
          <rect
            key={`${r}-${i}`}
            x={n(i * w + 0.6)}
            y={y + 0.6}
            width={n(w - 1.2)}
            height={h - 1.2}
            className={(i * 7 + r * 3) % 5 === 0 ? "art-light" : (i + r) % 2 ? "art-deep" : "art-mid"}
          />
        ));
      })}
    </>
  );
}

/** Pieces shaped to fit one another and nothing else. */
function Objects() {
  return (
    <>
      <path className="art-light" d="M0 6H100V38H66a16 16 0 0 1-32 0H0Z" />
      <path className="art-deep" d="M0 38H34a16 16 0 0 0 32 0H100V70H82L70 84 58 70H0Z" />
      <path className="art-mid" d="M0 70H58L70 84 82 70H100V100H0Z" />
    </>
  );
}

/** Two kinds of thing and the line that tells them apart. */
function Learning() {
  const r = rng(23);
  const edge = (x: number) => (x < 42 ? 78 - 30 * (x / 42) ** 1.8 : 48 - 38 * ((x - 42) / 58) ** 0.8);
  const placed: { x: number; y: number; below: boolean }[] = [];
  for (let tries = 0; tries < 900 && placed.length < 52; tries++) {
    const x = 5 + r() * 90;
    const y = 8 + r() * 87;
    const d = y - edge(x);
    if (Math.abs(d) < 7 || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 8.4)) continue;
    placed.push({ x, y, below: d > 0 });
  }
  return (
    <>
      <path className="art-deep" d="M0 78C22 74 30 60 42 48S70 14 100 10V100H0Z" />
      {placed.map(({ x, y, below }, i) =>
        below ? (
          <circle key={i} className="art-light" cx={n(x)} cy={n(y)} r={3.1} />
        ) : (
          <rect key={i} className="art-mid" x={n(x - 2.7)} y={n(y - 2.7)} width={5.4} height={5.4} />
        ),
      )}
    </>
  );
}

/** Noise on the left settles into a form on the right. */
function Generative() {
  const r = rng(9);
  const size = 14;
  return (
    <>
      {Array.from({ length: size * size }, (_, i) => {
        const col = i % size;
        const k = col / (size - 1);
        const cx = ((col + 0.5) * 100) / size;
        const cy = ((Math.floor(i / size) + 0.5) * 100) / size;
        const form = Math.max(0, 1 - Math.hypot(cx - 62, cy - 50) / 46);
        const radius = Math.min(3.55, (r() * (1 - k) * 0.8 + form * (0.25 + k * 0.95)) * 4);
        if (radius < 0.5) return null;
        return <circle key={i} className={form > 0.55 && k > 0.35 ? "art-light" : "art-deep"} cx={n(cx)} cy={n(cy)} r={n(radius)} />;
      })}
    </>
  );
}

/** A phone, in a pocket. */
function Pocket() {
  return (
    <>
      <rect className="art-light" x={27} y={6} width={46} height={90} rx={8} />
      <rect className="art-mid" x={33} y={14} width={34} height={24} rx={2} />
      <rect className="art-deep" x={33} y={43} width={34} height={3.4} />
      <rect className="art-deep" x={33} y={49.5} width={22} height={3.4} />
      <path className="art-deep" d="M8 58H92V84L74 100H26L8 84Z" />
      <path className="art-line" strokeWidth={1.1} strokeDasharray="3 2.2" d="M12.500 82.500V64H87.500V82.500L72.500 96H27.500Z" />
    </>
  );
}

const ART: Record<string, () => React.JSX.Element> = {
  patterns: Patterns,
  scale: Scale,
  objects: Objects,
  learning: Learning,
  generative: Generative,
  pocket: Pocket,
};

/** The picture on a book's cover, printed in the tones of its cloth (see bookStyle). */
export function CoverArt({ motif, className }: { motif: string; className?: string }) {
  const Art = ART[motif];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio={`xMidYMax ${motif === "patterns" ? "meet" : "slice"}`} className={className} aria-hidden>
      <Art />
    </svg>
  );
}
