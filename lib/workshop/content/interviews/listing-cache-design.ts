import type { Interview } from "../../types";

export const interview: Interview = {
  id: "listing-cache-design",
  title: "System design: a cache that outgrew its machine",
  kind: "design",
  level: "Senior",
  minutes: 50,
  summary: "Spread a full cache over many machines: size it, choose who holds which key, survive a lost machine and a very popular key, and keep copies honest.",
  brief: `A marketplace for second-hand books and records has about 200 million listings. Every listing page is built from a cached copy of the listing, about 10 KB each, held in one large cache server in front of the database. That server is full, and the database cannot take the reads on its own.

You are asked to design a cache spread over many machines that behaves like one, keeps working when a machine dies, and does not forget everything when a machine is added. You will go through five beats. Write each answer the way you would say it at the whiteboard: the decision first, then the reason. You can sketch the design on the Board in another tab as you go.

The debrief shows a model answer for each beat and a rubric to score yourself.`,
  chapters: ["systems-at-scale/02-rough-numbers", "systems-at-scale/04-caching-with-care", "systems-at-scale/06-splitting-and-copying", "systems-at-scale/07-when-things-fail"],
  board: "a-growing-cache",
  beats: [
    {
      id: "numbers",
      title: "Rough numbers",
      minutes: 10,
      prompt: `Size it. The site serves 1 million listing reads a second at its peak, and 95% are answered from the cache. How many cache machines do you need, and which of memory, requests or network decides?`,
      rubric: [
        "Works out the data size: 200 million × 10 KB = 2 TB.",
        "Turns memory into a machine count (about 40 at 50 GB of data each) and adds copies or headroom.",
        "Checks requests and network per machine against what one machine can do.",
        "Works out what reaches the database at 95% hits (50,000 reads a second) and asks what the database can take.",
      ],
      model: `- **Data**: 200 million × 10 KB = 2,000,000,000 KB = 2 TB.
- **Memory**: machines with 64 GB, using 50 GB for data and leaving the rest for the process and fragmentation: 2 TB ÷ 50 GB = **40 machines**. A copy of each for failover makes 80.
- **Requests**: 1,000,000 ÷ 40 = 25,000 reads a second per machine, well under the 100,000 or more an in-memory store can serve.
- **Network**: 25,000 × 10 KB = 250 MB/s, or 2 Gbit/s, per machine: comfortable on a 10 Gbit/s card.
- **Database**: at 95% hits, 5% of 1,000,000 = 50,000 reads a second still reach it. Ask what it can take; say the database and its read copies manage about 80,000.

So memory decides the machine count. Requests and network have room to spare, until one key becomes very popular (beat 4).`,
    },
    {
      id: "placement",
      title: "Which machine holds a key",
      minutes: 12,
      prompt: `How does an application server know which cache machine holds a key? What happens when you go from 40 machines to 41?`,
      rubric: [
        "Rejects hash(key) % machines, and works out that going from 40 to 41 moves about 40/41 of the keys.",
        "Turns that into database load: a nearly empty cache sends close to a million reads a second to the database.",
        "Uses consistent hashing with many points per machine, rendezvous hashing, or fixed slots, so only about 1/41 of the keys move.",
        "Keeps the list of machines in a small, consistent configuration store with a version number that clients cache.",
      ],
      model: `With \`hash(key) % n\`, a key keeps its machine from 40 to 41 only if its hash leaves the same remainder by both, which happens for about 1 key in 41. So about 40/41 ≈ 98% of the keys move and the cache is, in effect, empty. Hits fall from 95% to about 2%, and the database is asked for about 980,000 reads a second instead of 50,000. It falls over.

Instead, give each machine **100 points on a ring** (consistent hashing). A key belongs to the next point clockwise. A new machine takes only the arcs just before its points: about 1/41 ≈ 2.4% of the keys, roughly 49 GB. Their reads, 1,000,000 ÷ 41 ≈ 24,400 a second, now miss; 5% of them missed anyway, so the database gets about 23,000 more, 73,000 in all, under its 80,000 while the keys refill.

The list of machines lives in a small, consistent configuration store with a version number. Application servers cache it and refresh when it changes. Add machines one at a time.`,
    },
    {
      id: "lost-machine",
      title: "Losing a machine at the peak",
      minutes: 10,
      prompt: `One of the 40 machines dies at the peak. What happens to its reads, and how do you keep the database standing?`,
      rubric: [
        "Works out the share of reads that lose their machine: 1/40, or 25,000 a second.",
        "Gives each key a second owner that is already warm, so its keys do not go cold.",
        "Gives calls to the cache a time limit of a few milliseconds and skips a machine that keeps failing.",
        "Shares loads for the same key and caps how many loads go to the database at once.",
      ],
      model: `Its share is 1/40 of the reads: 25,000 a second. With no copy, those keys go cold at once, and about 25,000 × 0.95 ≈ 24,000 extra reads a second hit the database: 74,000 in all, just under its 80,000, with no room for anything else to go wrong.

So each key has **two owners**: the machines for the next two points on the ring. Fills and deletes go to both; reads go to the first and fall back to the second. When a machine dies, its keys are still warm on their second owner, and the database barely notices. Memory doubles to 80 machines; that is the price.

Two more guards:
- Calls to the cache get a **time limit of a few milliseconds**, and a machine that keeps timing out is skipped for a while (a circuit breaker), so a dying machine does not slow every page.
- Each application server **shares loads** for the same key and caps loads in flight to the database, so a cold key costs one query per server, not one per request.

A replacement machine is filled from its partner before it takes traffic.`,
    },
    {
      id: "hot-key",
      title: "One very popular key",
      minutes: 10,
      prompt: `A famous musician's signed first pressing is listed, and a television programme sends 5% of all reads to that one listing. What breaks, and what do you do?`,
      rubric: [
        "Works out the load on that key: 5% of 1,000,000 = 50,000 reads a second, or 500 MB/s, all on one machine.",
        "Adds it to the machine's normal 25,000 reads and 2 Gbit/s and compares the total with what the machine can do.",
        "Keeps a very popular key in each application server's own memory for a second or two, and works out the load that leaves.",
        "Or stores several copies under different keys on different machines, and says that a delete must clear them all.",
        "Says how popular keys are found, such as by sampling the keys each server reads.",
      ],
      model: `5% of a million is **50,000 reads a second** for one key, all on one machine, on top of its normal 25,000. In bytes, 50,000 × 10 KB = 500 MB/s, or 4 Gbit/s, so that machine goes from 2 to 6 Gbit/s and from 25,000 to 75,000 requests a second. It may just cope, but its other keys slow down for everyone, and a second popular listing would finish it.

Fixes, cheapest first:
- **Keep very popular keys in the application servers' own memory** for 2 seconds. With 200 application servers, the cache then sees at most 200 ÷ 2 = 100 reads a second for that key instead of 50,000. A price change shows up 2 seconds late, which is fine for a listing page.
- If that is not enough, store **8 copies** as \`listing:812#0\` to \`listing:812#7\`, which land on different machines, and let each reader pick one at random. A change must delete all eight.

To find popular keys, each application server counts a 1% sample of the keys it reads and reports its top ten every few seconds.`,
    },
    {
      id: "freshness",
      title: "Keeping copies honest",
      minutes: 8,
      prompt: `A seller changes a price. How does the cache stop showing the old one, and what can still go wrong?`,
      rubric: [
        "Writes to the database first, then deletes the cache entry, rather than writing the new value into the cache.",
        "Names the race where a slow reader puts an old value back after the delete, and bounds it with a time to live.",
        "Gives every entry a time to live with some randomness, so entries made together do not expire together.",
        "Clears every copy (both owners, and every copy of a popular key) and accepts that in-process copies are up to 2 seconds old.",
      ],
      model: `Write the new price to the database, then **delete** the key on both owners. The next read misses, loads the new price and fills the cache. Deleting is safer than writing the new value into the cache, because two writers doing that can finish in the wrong order and leave the older price behind.

The race that remains: a reader misses, loads the old price, stalls, and fills the cache *after* the seller's delete, putting the old price back. So every entry has a **time to live**, say 10 minutes with up to 10% added at random so that entries made together do not all expire together, and that bounds how long a wrong price can last. Where a price must be right, at checkout, read the database, not the cache.

For a popular key, the delete must clear all eight copies; the 2-second copies in application memory simply run out.`,
    },
  ],
};
