import type { Ground } from "./companies";

type Post = { title: string; url: string };

/** Titles come cut short, and an address often holds all of one: /blog/scaling-radar-fighting-fraud-with-machine-learning. */
const wordsOf = ({ title, url }: Post) => `${title} ${new URL(url).pathname.split("/").filter(Boolean).pop()?.replaceAll("-", " ") ?? ""}`;

const hits = (text: string, words: string) => new Set((text.match(new RegExp(words, "gi")) ?? []).map((w) => w.toLowerCase())).size;

/** Puts each post with the ground it belongs to, the fullest first. Those that fit none come last, under null. */
export function byGround<P extends Post>(posts: P[], grounds: Ground[]): { ground: Ground | null; posts: P[] }[] {
  const piles = new Map<Ground | null, P[]>();
  for (const post of posts) {
    let best: Ground | null = null;
    let most = 0;
    for (const ground of grounds) {
      // The last ground is for posts that fit no other.
      const n = ground === grounds.at(-1) ? Math.min(1, hits(wordsOf(post), ground.words)) : hits(wordsOf(post), ground.words);
      if (n > most) [best, most] = [ground, n];
    }
    piles.set(best, [...(piles.get(best) ?? []), post]);
  }
  const other = piles.get(null);
  piles.delete(null);
  const sorted = [...piles].sort((a, b) => b[1].length - a[1].length).map(([ground, own]) => ({ ground, posts: own }));
  return other ? [...sorted, { ground: null, posts: other }] : sorted;
}

/** The grounds a few words touch, in the order they are listed. */
export const groundsOf = (text: string, grounds: Ground[]) => grounds.filter((ground) => hits(text, ground.words) > 0);
