import { getStore } from "@netlify/blobs";

/** What the desk remembers: replies it has already given, and how much has been asked for today. */
export type Store = {
  read<T>(key: string): Promise<T | null>;
  write(key: string, value: unknown): Promise<void>;
  /** Adds to a day's count (or takes from it) and gives the new count. A new day starts from nothing. */
  count(key: string, day: string, by: number): Promise<number>;
};

type Tally = { day: string; credits: number };
const next = (now: Tally | null | undefined, day: string, by: number): Tally => ({ day, credits: Math.max(0, (now?.day === day ? now.credits : 0) + by) });

/** For `npm run dev`: forgotten when the server stops. */
export function inMemory(): Store {
  const kept = new Map<string, unknown>();
  return {
    read: async <T>(key: string) => (kept.get(key) as T | undefined) ?? null,
    write: async (key, value) => void kept.set(key, value),
    async count(key, day, by) {
      const tally = next(kept.get(key) as Tally | undefined, day, by);
      kept.set(key, tally);
      return tally.credits;
    },
  };
}

/** For the live site: Netlify Blobs, which every running copy of the function shares. */
export function inBlobs(): Store {
  const blobs = getStore("desk");
  return {
    read: (key) => blobs.get(key, { type: "json" }),
    write: async (key, value) => void (await blobs.setJSON(key, value)),
    async count(key, day, by) {
      // Each write only goes through if nobody else wrote in between, so two requests at once cannot both miss the other.
      for (let tries = 0; tries < 8; tries++) {
        const now = await blobs.getWithMetadata(key, { type: "json", consistency: "strong" });
        const tally = next(now?.data as Tally | undefined, day, by);
        const { modified } = await blobs.setJSON(key, tally, now?.etag ? { onlyIfMatch: now.etag } : { onlyIfNew: true });
        if (modified) return tally.credits;
        await new Promise((resolve) => setTimeout(resolve, 20 + Math.random() * 80));
      }
      throw new Error(`could not count ${key.split("/")[0]}`);
    },
  };
}
