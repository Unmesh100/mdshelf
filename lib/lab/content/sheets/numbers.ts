import type { Sheet } from "../../types";

export const numbersSheet: Sheet = {
  id: "numbers",
  title: "Numbers to know",
  about: "Latencies, sizes, one machine’s limits, nines and seconds.",
  summary: "Orders of magnitude for a napkin. Real figures differ by hardware, provider and workload, so use these to choose a design and measurements to size it.",
  icon: "grid",
  sections: [
    {
      kind: "numbers",
      title: "How long things take",
      note: "Newer hardware moves these a little. The gaps between them stay.",
      items: [
        { n: "0.1 µs", text: "Read something from memory" },
        { n: "0.1 ms", text: "Read a random page from a solid-state disk" },
        { n: "0.5 ms", text: "There and back inside one data centre" },
        { n: "1 ms", text: "A value from a cache on another machine" },
        { n: "1–2 ms", text: "There and back between two zones of a region" },
        { n: "5–10 ms", text: "Move the arm of a spinning disk" },
        { n: "60 ms", text: "A DNS name nobody has asked for lately" },
        { n: "80 ms", text: "There and back across the Atlantic" },
        { n: "280 ms", text: "There and back between Europe and New Zealand" },
        { n: "0.1 s", text: "Still feels immediate to a person" },
        { n: "0.2 s", text: "Check a password hash that is slow on purpose" },
        { n: "1 s", text: "A person starts to notice that they are waiting" },
      ],
    },
    {
      kind: "table",
      title: "If memory took one second",
      note: "The same steps, ten million times slower. A design that crosses the wide gaps less often wins.",
      table: {
        head: ["Step", "Really", "Stretched"],
        rows: [
          { cells: ["Memory", "0.1 µs", "1 second"], see: "latency/8" },
          { cells: ["Solid-state disk", "0.1 ms", "17 minutes"], see: "latency/8" },
          { cells: ["Next machine", "0.5 ms", "83 minutes"], see: "latency/8" },
          { cells: ["Across the Atlantic", "80 ms", "9 days"], see: "replication/9" },
          { cells: ["London to Sydney", "270 ms", "a month"], see: "latency/8" },
        ],
      },
    },
    {
      kind: "numbers",
      title: "How big things are",
      note: "Before indexes and copies, unless it says so. Three copies are the usual start.",
      items: [
        { n: "8 B", text: "A 64-bit id. A UUID takes 16, or 36 as text." },
        { n: "300 B", text: "An event in a log, or a short chat message with its details" },
        { n: "500 B", text: "A typical row, indexes included" },
        { n: "8 KB", text: "One database page, the least a B-tree writes" },
        { n: "30 KB", text: "Memory for one idle open connection" },
        { n: "200 KB", text: "The thumbnails on one page" },
        { n: "1 MB", text: "A minute of music, compressed" },
        { n: "2–4 MB", text: "A photo from a phone" },
        { n: "2 GB", text: "An hour of HD video, compressed" },
        { n: "180 GB", text: "A million rows a day, 500 bytes each, after a year" },
        { n: "3×", text: "Disk space for three whole copies" },
        { n: "1.5×", text: "Disk space for four pieces plus two check pieces" },
      ],
    },
    {
      kind: "table",
      title: "What one machine can do",
      note: "Rough figures for one decent server. The work behind each request moves them by ten either way, so measure yours.",
      table: {
        head: ["Part", "Roughly", "What decides it"],
        rows: [
          { cells: ["App server", "500 requests a second, so plan for 300", "work per request, and how long it waits for others"], see: "estimation/8" },
          { cells: ["Relational database, reading", "10,000 small lookups a second", "whether the data fits in memory"], see: "replication/1" },
          { cells: ["Relational database, writing", "10,000 small writes a second", "indexes, and disk operations"], see: "sharding/1" },
          { cells: ["In-memory cache", "100,000 operations a second", "size of the values, trips over the network"], see: "caching/2" },
          { cells: ["Cloud disk volume", "tens of thousands of small operations a second", "what you pay for"], see: "storage-engines/5" },
          { cells: ["Event reader with some work to do", "5,000 events a second", "the work. Add partitions and readers."], see: "event-logs/4" },
          { cells: ["Open connections, mostly idle", "50,000 to 100,000", "memory, and how fast you must reach them all"], see: "chat/3" },
          { cells: ["10 Gbit/s network card", "1.2 GB a second at best", "size of the answers"], see: "estimation/7" },
          { cells: ["Snowflake id generator", "4 million ids a second", "12 counter bits per millisecond"], see: "unique-ids/8" },
        ],
      },
    },
    {
      kind: "table",
      title: "Nines",
      note: "In series, multiply the uptimes: three parts at 99.9% give 99.7%. In parallel, multiply the downtimes, if the failures are unrelated.",
      table: {
        head: ["Up", "Down a day", "Down a month", "Down a year"],
        rows: [
          { cells: ["99%", "14 min", "7 h 18 min", "3.7 days"], see: "availability/2" },
          { cells: ["99.9%", "1 min 26 s", "44 min", "8 h 46 min"], see: "availability/2" },
          { cells: ["99.95%", "43 s", "22 min", "4 h 23 min"], see: "availability/10" },
          { cells: ["99.99%", "9 s", "4 min 23 s", "53 min"], see: "availability/11" },
          { cells: ["99.999%", "0.9 s", "26 s", "5 min 15 s"], see: "availability/2" },
        ],
      },
    },
    {
      kind: "cards",
      title: "Time, powers and bits",
      cards: [
        {
          title: "Seconds",
          blocks: [
            {
              pairs: [
                ["A day", "86,400, call it 100,000"],
                ["A month", "2.6 million"],
                ["A year", "31.5 million, call it 30"],
                ["1 million a day", "about 10 a second"],
                ["100 million a day", "about 1,000 a second"],
                ["1 a second", "2.6 million a month"],
              ],
            },
          ],
          see: ["estimation/3"],
        },
        {
          title: "Powers",
          blocks: [
            {
              pairs: [
                ["2¹⁰", "about a thousand"],
                ["2²⁰", "about a million"],
                ["2³⁰", "about a billion"],
                ["2³²", "4.3 billion"],
                ["2⁵³", "9 × 10¹⁵, the end of exact numbers in JavaScript"],
                ["2⁶⁴", "1.8 × 10¹⁹"],
                ["62⁷", "3.5 trillion, seven characters of base62"],
              ],
            },
          ],
          see: ["unique-ids/8", "url-shortener/4"],
        },
        {
          title: "Bytes and bits",
          blocks: [
            { p: "KB, MB, GB, TB, PB: each is a thousand times the last. Thousand, million and billion follow the same steps." },
            {
              pairs: [
                ["A million × 1 KB", "1 GB"],
                ["A billion × 1 KB", "1 TB"],
                ["A million × 1 MB", "1 TB"],
                ["100 MB/s", "0.8 Gbit/s"],
              ],
            },
            { warn: "Small b is bits, capital B is bytes. Networks are sold in bits: multiply by eight." },
          ],
          see: ["estimation/7"],
        },
      ],
    },
    {
      kind: "table",
      title: "Rules of thumb",
      table: {
        head: ["Rule", "Figure", "Because"],
        rows: [
          { cells: ["How busy to run a server", "about 60% at peak", "waiting explodes near full, and one may fail"], see: "latency/3" },
          { cells: ["Peak against average", "2–5×, up to 100× for a sale", "people do things at the same hour"], see: "estimation/4" },
          { cells: ["Two sites sharing the load", "under 50% each", "one must carry both"], see: "failover/10" },
          { cells: ["Light in glass fibre", "1 ms per 100 km, there and back", "200,000 km a second, and real cables take detours"], see: "cdn/2" },
          { cells: ["Timeout", "2–3× the slowest 1%", "shorter throws good answers away"], see: "retries/2" },
          { cells: ["Extra calls from retries", "at most 10%", "more than that knocks a weak service over"], see: "retries/6" },
          { cells: ["Cache hits from 90% to 95%", "half the database reads", "only the misses count"], see: "caching/8" },
          { cells: ["Waiting for 20 parts, each slow 1% of the time", "18% slow", "one slow part is enough"], see: "latency/6" },
          { cells: ["Points per server on a hash ring", "100 to 200", "shares stay within about 10%"], see: "consistent-hashing/9" },
          { cells: ["Rows an index should return", "a few percent at most", "beyond that, reading the table is quicker"], see: "indexes/9" },
        ],
      },
    },
  ],
};
