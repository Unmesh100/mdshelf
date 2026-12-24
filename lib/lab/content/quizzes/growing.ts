import type { Quiz } from "../../types";

export const growingQuiz: Quiz = {
  id: "quiz-growing",
  kind: "quiz",
  title: "Growing: six decisions",
  blurb: "More servers, more copies, more caches. Six small sites, and what each change really does to them.",
  level: "beginner",
  minutes: 4,
  lesson: "cdn",
  questions: [
    {
      q: "A choir’s site runs on two app servers at 40% and a database at 95%. Pages are slow, so somebody orders four more app servers. What happens?",
      options: ["Pages get faster, since each server does less", "Nothing good: they all wait for the same database", "The database gets quieter, with six servers sharing it", "Pages get faster until the balancer is full"],
      answer: 1,
      why: "The database is the narrow part, and new app servers only put more questions to it. Ask it less often with a cache, or give it replicas to read from.",
      see: "scaling/8",
    },
    {
      q: "Your health check runs a small query on the database that all servers share. One evening the database is slow for a minute. What do visitors see?",
      options: ["An error page, because every server fails its check", "Slower pages only, because the servers are fine", "Nothing unusual, because the balancer asks again", "Slow pages on one server and quick ones elsewhere"],
      answer: 0,
      why: "The check asks about something all servers share, so they leave the list together. Some balancers then send traffic to everyone anyway, but don’t count on it. Check what one server can answer for by itself.",
      see: "load-balancing/4",
    },
    {
      q: "A tax app writes a PDF to its own disk and gives the browser a link to fetch it a minute later. That worked with one server. What happens with four?",
      options: ["All downloads work, a little more slowly", "About one download in four fails", "Downloads fail only after a restart", "About three downloads in four fail"],
      answer: 3,
      why: "The PDF is on the disk of the one server that made it, and the second click may land on any of the four. Put it in an object store, where all of them can reach it.",
      see: "stateless/7",
    },
    {
      q: "A currency app keeps rates in a cache for ten minutes. A new rate reaches the database, and the app crashes before it deletes the cached copy. What do people see?",
      options: ["The new rate, because the database is the truth", "An error, because the two stores disagree", "The old rate, until the entry expires", "The old rate, until somebody restarts the app"],
      answer: 2,
      why: "Nothing compares the two stores, so the old copy is served for as long as it lives. That is why you keep an expiry time even when you delete on every write.",
      see: "caching/5",
    },
    {
      q: "After a release the cache answers 92% of reads, where it used to answer 96%. How does the database feel that?",
      options: ["About 4% more queries", "Hardly at all, since 92% is still high", "About four times as many queries", "About twice as many queries"],
      answer: 3,
      why: "The database only sees the misses, and those went from 4% to 8%. The hit rate hides it, because 96 and 92 look so alike.",
      see: "caching/8",
    },
    {
      q: "A newspaper redraws its logo. Edges and browsers may keep `logo.png` for a year. How do you get the new one to every reader today?",
      options: ["Purge the old logo from every edge", "Publish it under a new name and link to that", "Shorten the expiry time on the old name", "Replace the file on the origin server"],
      answer: 1,
      why: "No cache anywhere has seen the new name, so everyone has to fetch it. A purge empties the edges but can’t reach copies in browsers, and a shorter expiry only counts for copies fetched from now on.",
      see: "cdn/8",
    },
  ],
};
