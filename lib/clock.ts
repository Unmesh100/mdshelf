/**
 * The one animation loop on the site. Smooth scrolling and the shelf's lamp both
 * ride it, so they never drift apart or fight for frames. It runs only while
 * something is subscribed.
 */
type Tick = (time: number, delta: number) => void;

const ticks = new Set<Tick>();
let frame = 0;
let last = 0;

function loop(time: number) {
  const delta = last ? Math.min(64, time - last) : 16.7;
  last = time;
  for (const tick of ticks) tick(time, delta);
  frame = ticks.size ? requestAnimationFrame(loop) : 0;
}

/** Call `tick` on every frame until the returned function is called. */
export function onFrame(tick: Tick): () => void {
  ticks.add(tick);
  if (!frame) {
    last = 0;
    frame = requestAnimationFrame(loop);
  }
  return () => {
    ticks.delete(tick);
    if (!ticks.size && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
