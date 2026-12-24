import type { Interview } from "../../types";

const code = `const express = require("express");

const router = express.Router();
const BOOKINGS_URL = process.env.BOOKINGS_URL;
const TTL_MS = 60_000;
const cache = new Map();

async function cached(key, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return hit.value;
  }
  const value = await load();
  cache.set(key, { value, expires: Date.now() + TTL_MS });
  return value;
}

async function loadLanes(poolId, date) {
  const url = \`\${BOOKINGS_URL}/pools/\${poolId}/lanes?date=\${date}\`;
  const reply = await fetch(url, { signal: AbortSignal.timeout(2_000) });
  return reply.json();
}

router.get("/pools/:poolId/lanes", async (req, res) => {
  const { poolId } = req.params;
  const date = String(req.query.date || "");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) {
    return res.status(400).json({ error: "date must look like 2026-07-14" });
  }
  const lanes = await cached(\`lanes:\${poolId}\`, () => loadLanes(poolId, date));
  const view = lanes.map((lane) => ({ ...lane, mine: lane.bookedBy === req.user.id }));
  res.set("Cache-Control", "private, max-age=30");
  res.json(view);
});

module.exports = router;
`;

export const interview: Interview = {
  id: "pool-lanes-review",
  title: "Code review: caching swimming lane bookings",
  kind: "review",
  level: "Mid",
  minutes: 25,
  summary: "Review an Express handler that caches lane availability from a slow booking system. Find the real problems, two of which leak data, and avoid false alarms.",
  brief: `A teammate at a leisure centre has opened a pull request that adds an endpoint showing which swimming lanes are free on a given day, with an in-memory cache in front of the slow booking system.

You have twenty-five minutes. Comment on the lines that are wrong and say how serious each problem is. You are scored on the real issues your comments land on, weighted by how serious they are, and you lose a point for each line you flag that is actually fine.

For each comment, say what goes wrong for a member or for the service, not just that the line is "bad".`,
  chapters: ["systems-at-scale/04-caching-with-care", "systems-at-scale/07-when-things-fail"],
  review: {
    file: "routes/lanes.js",
    lang: "javascript",
    description: `**Show free lanes, with a cache in front of the booking system**

The lane page was slow because every view called the booking system, which takes about 800 ms to answer. This adds \`GET /pools/:poolId/lanes?date=YYYY-MM-DD\`, which reads the lanes through a one-minute in-memory cache and marks the lanes the signed-in member has booked.

The router sits behind the members' sign-in middleware, which sets \`req.user\`. We run Express 4 on Node 20, as four processes behind the load balancer. At 07:00 on weekdays about 300 members open the page within a few minutes, when the early lanes are released.`,
    code,
    issues: [
      {
        id: "key-ignores-date",
        lines: [30],
        severity: "high",
        title: "The cache key leaves out the date",
        explain: "The key is the pool alone, but the loader fetches one date. Whichever date is asked for first is then served for every date at that pool for a minute: a member planning Saturday sees today's lanes, books one shown as free, and finds it taken. Everything the loader uses must be in the key, so the key needs the pool and the date.",
      },
      {
        id: "path-injection",
        lines: [19],
        severity: "high",
        title: "An unchecked pool id is pasted into an internal URL",
        explain: "Express decodes %2F inside route parameters, so a request for /pools/..%2Fmembers%3F/lanes gives poolId = \"../members?\". The URL becomes .../pools/../members?/lanes..., which fetch tidies into /members on the booking system, called with this server's access, and the reply goes back to the caller. Check that poolId is digits only, and build the URL with encodeURIComponent or URLSearchParams.",
      },
      {
        id: "errors-cached",
        lines: [21],
        severity: "medium",
        title: "Error replies are parsed and cached as if they were lanes",
        explain: "reply.json() is called whatever the status. A 503 with a JSON body is stored for a minute, and lanes.map then throws on it for every member who asks; a 404 for a pool that does not exist is stored too. Check reply.ok, throw on anything else, and never put a failure in the cache.",
      },
      {
        id: "stampede",
        lines: [13],
        severity: "medium",
        title: "Every request that misses calls the booking system",
        explain: "The value is stored only after the load finishes. While an 800 ms load runs, every request for the same key also misses and starts its own load, so at 07:00, the busiest moment, the slow booking system gets dozens of identical calls each time the entry expires. Store the promise in the map straight away so later callers wait for the same load, and remove it if the load fails.",
      },
      {
        id: "unbounded",
        lines: [6],
        severity: "medium",
        title: "A cache that never forgets",
        explain: "Nothing is ever removed from the Map: expired entries stay, and every new key adds one. Keys come from the URL, so anyone can ask for made-up pool ids (and, once the date is in the key, every date for years) and grow the process's memory until it is killed. Use a cache with a size limit that evicts the least recently used entries, and delete expired entries when they are read.",
      },
      {
        id: "async-rejection",
        lines: [24],
        severity: "high",
        title: "Errors in an async handler are never handled",
        explain: "Express 4 ignores the promise an async handler returns. When the booking system times out, line 20 throws, nothing catches it, and the member's request hangs until the browser gives up. On Node 15 and later an unhandled rejection also stops the process by default, so one bad minute at the booking system can restart all four processes. Wrap the body in try/catch and pass the error to next, or use a small wrapper that does.",
      },
      {
        id: "leaks-bookers",
        lines: [31],
        severity: "high",
        title: "Every member can see who booked every lane",
        explain: "The spread copies every field the booking system returns, including bookedBy, the member id of whoever holds each lane. Anyone signed in can now see when other members swim, and the ids can be matched to people elsewhere. Build the view from the fields the page needs: the lane, its times, whether it is free, and mine.",
      },
    ],
    herrings: [
      { lines: [5], explain: "60_000 is valid JavaScript (numeric separators have been standard since 2021) and means 60,000 milliseconds, one minute, in the same unit as Date.now(). The expiry arithmetic on lines 10 and 14 is right." },
      { lines: [20], explain: "AbortSignal.timeout(2_000) gives the call to the booking system a two-second limit, which is exactly what it needs. The problem is what happens after the limit fires (line 24), not the limit itself." },
      { lines: [32], explain: "private stops shared caches, such as a proxy, from storing a response that is personal to one member, and thirty seconds in the member's own browser is harmless for a list of lanes. This header is correct." },
    ],
  },
};
