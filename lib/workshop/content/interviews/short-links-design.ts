import type { Interview } from "../../types";

export const interview: Interview = {
  id: "short-links-design",
  title: "System design: short links for a newsletter",
  kind: "design",
  level: "Senior",
  minutes: 50,
  summary: "Design a link shortener in five parts, from rough numbers to failure, and sketch it on the Board.",
  brief: `A newsletter company sends two million emails each morning, and every link in them goes through its own short-link service so it can count clicks. You are asked to design that service.

You will go through five parts. Write each answer the way you would say it at the whiteboard: the decision first, then the reason. You can sketch the design on the Board in another tab as you go.

The debrief shows a model answer for each part and a rubric to score yourself.`,
  chapters: ["systems-at-scale/01-asking-better-questions", "systems-at-scale/02-rough-numbers", "systems-at-scale/03-choosing-where-data-lives", "systems-at-scale/04-caching-with-care"],
  board: "short-links",
  beats: [
    {
      id: "questions",
      title: "Questions and rough numbers",
      minutes: 10,
      prompt: `What do you ask before designing? Then estimate the reads and writes per second, and the storage for a year.`,
      rubric: [
        "Asks whether links can be edited or must expire, and whether custom names are needed.",
        "Separates the morning burst from the daily average.",
        "Estimates writes (new links) and reads (clicks) separately, with reads much higher.",
        "Gets storage for a year to the right order of magnitude.",
      ],
      model: `Questions: do links ever expire? Are custom names needed? How fast must a click redirect? Do we need click counts live, or by the next morning?

Numbers, assuming 2 million emails with 10 links each, and 5% of links clicked:
- **Writes**: 20 million new links a day, but created in a batch before sending, so about 230 a second if spread out.
- **Reads**: 1 million clicks a day, but most land in the first hour after 7 a.m., so plan for about 1,000 a second at peak, not the 12 a second average.
- **Storage**: about 200 bytes a link, 20 million a day, about 1.5 TB a year. Fine for one database with room to grow.`,
    },
    {
      id: "api",
      title: "The interface",
      minutes: 7,
      prompt: `Write the two or three calls the service exposes and what each returns.`,
      rubric: [
        "A create call that takes the long URL (and campaign) and returns the short code.",
        "A redirect that returns a 301 or 302, with a reason for the choice.",
        "Creation is idempotent or batched, since the newsletter creates many links at once.",
      ],
      model: `- \`POST /links\` with a batch of \`{url, campaign}\` returns short codes. Batched, because the newsletter creates thousands at once, and idempotent on \`(campaign, url)\` so a retried send does not double-create.
- \`GET /{code}\` returns **302** to the long URL. Not 301: browsers cache a 301 for ever and we would stop counting repeat clicks.
- \`GET /links/{code}/stats\` returns click counts.`,
    },
    {
      id: "codes",
      title: "Making the codes",
      minutes: 10,
      prompt: `How are short codes generated so that two servers never hand out the same one? How long are they?`,
      rubric: [
        "Works out how many characters are needed for the number of links.",
        "Uses a counter with ranges handed out to servers, or random codes with a uniqueness check.",
        "Explains why plain hashing of the URL has a collision or duplicate problem.",
        "Considers guessable codes if that matters for privacy.",
      ],
      model: `Base-62 with 7 characters gives 62⁷ ≈ 3.5 trillion codes: decades at 20 million a day.

Each server takes a **range of 100,000 numbers** from a counter in the database at start-up, and encodes the next number in base 62. No two servers share a range, and a crash only wastes the unused part of one range.

Hashing the URL fails when the same URL appears in two campaigns that must be counted apart, and truncated hashes collide. If guessable codes matter (people walking through other people's links), shuffle the numbers with a fixed permutation before encoding.`,
    },
    {
      id: "reads",
      title: "Serving the morning rush",
      minutes: 13,
      prompt: `Draw the read path. Where do you cache, and how do clicks get counted without slowing redirects down?`,
      rubric: [
        "Puts a cache in front of the store for code to URL lookups, and says why hit rates are high.",
        "Counts clicks off the redirect path, through a queue or log.",
        "Aggregates counts in batches rather than one database write per click.",
        "Mentions the burst: warming the cache, since links are created just before sending.",
      ],
      model: `Redirect: load balancer, then stateless web servers, then a **cache** (code to URL), then the database on a miss. A morning's links are a small, hot set, so the hit rate is very high. We can even **warm** the cache when the batch is created, minutes before the send.

Counting: the redirect writes a click event to a **queue** and returns at once. A consumer adds the clicks up per code per minute and writes the totals in batches. A slow counter never slows a redirect.`,
    },
    {
      id: "failure",
      title: "When things fail",
      minutes: 10,
      prompt: `What happens when the cache, the database or the click queue goes down? And how do you stop the service being used to hide harmful links?`,
      rubric: [
        "Redirects keep working from the cache if the database is down, for links already cached.",
        "If the queue is down, redirects still succeed and click events are buffered or dropped knowingly.",
        "A cache failure falls back to the database with a limit, so the database is not flooded.",
        "Abuse: only the newsletter's own systems can create links, and destinations are checked.",
      ],
      model: `- **Database down**: cached codes still redirect; new links cannot be made, so the send waits. 
- **Cache down**: fall back to the database, but cap concurrent lookups so the morning burst does not take it down too.
- **Queue down**: still redirect. Buffer click events on each server for a short while, and accept losing some counts rather than losing redirects.
- **Abuse**: creation is only open to the newsletter's own services with a key, and destination domains are checked against a block list at creation time.`,
    },
  ],
};
