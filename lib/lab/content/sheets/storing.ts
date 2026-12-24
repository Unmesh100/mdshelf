import type { Sheet } from "../../types";

export const storingSheet: Sheet = {
  id: "storing",
  module: "storing",
  title: "Storing",
  about: "Stores, indexes, copies, shards, locks, files and ids.",
  summary: "Which kind of store answers which question, how to find a row, how to keep copies in step, and how to stop two people changing the same thing.",
  icon: "db",
  sections: [
    {
      kind: "table",
      title: "Choosing a database",
      note: "Write the questions down first. Start with one relational database, and add a store only for a question you can name. Decide which one holds the truth.",
      table: {
        head: ["What you ask", "Family", "The price"],
        rows: [
          { cells: ["Things that belong together, money, questions nobody planned", "Relational", "one machine takes the writes, until you shard"], see: "choosing-a-database/3" },
          { cells: ["One value by its key, very often", "Key-value", "no other way to look things up"], see: "choosing-a-database/4" },
          { cells: ["Nested things, each with its own fields", "Document, or a JSON column", "your code must cope with every shape ever saved"], see: "choosing-a-database/5" },
          { cells: ["Endless writes, read by group and time", "Wide-column", "each table serves one question"], see: "choosing-a-database/6" },
          { cells: ["Words, misspelled, best match first", "Search engine", "a copy, about a second behind"], see: "choosing-a-database/7" },
          { cells: ["Connections, an unknown number of steps out", "Graph", "one more system, rarely needed for one or two steps"], see: "choosing-a-database/8" },
          { cells: ["Files", "Object store", "no search inside, no partial edits"], see: "object-storage/2" },
        ],
      },
    },
    {
      kind: "cards",
      title: "Indexes",
      lesson: "indexes",
      cards: [
        {
          title: "Design it from the query",
          wide: true,
          blocks: [
            { p: "`WHERE airport = ? AND status = ? ORDER BY scanned_at` wants an index on `airport, status, scanned_at`." },
            {
              list: [
                { text: "Columns compared with `=` first, then the range or the sort", see: "indexes/7" },
                { text: "It helps from the leftmost column onwards; `status` alone gets little from it", see: "indexes/7" },
                { text: "Add the columns the query returns, and it never opens the table (covering)", see: "indexes/8" },
                { text: "Ignored when too many rows match, often a few percent, or when the column is inside a function", see: "indexes/9" },
              ],
            },
            { tip: "`EXPLAIN` shows the path the database chose. Look before you guess." },
          ],
          see: ["indexes/6"],
        },
        {
          title: "60 million rows",
          blocks: [
            {
              pairs: [
                ["No index", "1,000,000 pages, 4 s"],
                ["B-tree, one row", "4 pages, 0.4 ms"],
                ["50 rows in order", "53 pages, 5 ms"],
                ["Same, covering", "3 pages, 0.3 ms"],
              ],
            },
            { warn: "Each insert also updates every index on the table. Dropping four of eight raised inserts from 3,000 to 4,500 a second." },
          ],
          see: ["indexes/10"],
        },
      ],
    },
    {
      kind: "cards",
      title: "How databases write",
      lesson: "storage-engines",
      cards: [
        {
          title: "Two honest designs",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "B-tree", "LSM tree"],
                rows: [
                  { cells: ["A write", "overwrites the page in its place", "goes to memory, later out as a new sorted file"], see: "storage-engines/6" },
                  { cells: ["Written per byte", "about 42", "about 12, most of it merging"], see: "storage-engines/9" },
                  { cells: ["A read", "one short walk", "one to three files, thanks to Bloom filters"], see: "storage-engines/8" },
                  { cells: ["Suits", "reads, ranges, steady load", "many small writes to scattered rows"], see: "storage-engines/10" },
                  { cells: ["Watch", "small disk operations", "compaction falling behind"], see: "storage-engines/10" },
                  { cells: ["Found in", "PostgreSQL, InnoDB", "Cassandra, RocksDB"], see: "storage-engines/10" },
                ],
              },
            },
            { p: "The ratios come from 200-byte rows and 8 kB pages. Yours will differ." },
          ],
          see: ["storage-engines/10"],
        },
        {
          title: "What “saved” means",
          blocks: [
            { steps: ["Change the page in memory", "Append the change to the write-ahead log", "Wait until that is on disk", "Answer “saved”", "Write the data itself later"] },
            { p: "After a crash, replay the log from the last checkpoint. One flush can carry hundreds of users’ changes." },
            { warn: "Turning step 3 off is quick, and loses the last moment in a crash." },
          ],
          see: ["storage-engines/2"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Replication",
      lesson: "replication",
      cards: [
        {
          title: "Does a save wait for a copy?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "Asynchronous", "Synchronous"],
                rows: [
                  { cells: ["A save takes", "4 ms", "6 ms nearby, 80 or so across an ocean"], see: "replication/9" },
                  { cells: ["The primary dies", "the last moment of saves is lost", "nothing confirmed is lost"], see: "replication/8" },
                  { cells: ["No replica answers", "saving goes on", "saving stops: let any one of two or more confirm"], see: "replication/9" },
                ],
              },
            },
            { p: "To replace a dead primary: shut the old one out, promote the replica with the highest log number, repoint the others and the app." },
          ],
          see: ["replication/7"],
        },
        {
          title: "Living with lag",
          blocks: [
            {
              list: [
                { text: "After a save, read from the primary for about ten seconds", see: "replication/5" },
                { text: "Keep each reader on one replica", see: "replication/5" },
                { text: "Replicas add reading, never writing", see: "replication/10" },
                { text: "A bad `DELETE` is copied too, so keep backups and practise restoring", see: "replication/10" },
              ],
            },
          ],
          see: ["replication/4"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Sharding",
      lesson: "sharding",
      cards: [
        {
          title: "Choosing the key",
          wide: true,
          blocks: [
            { p: "Many values, evenly used, named in most queries. Hash it into far more buckets than machines, say 256, and let a table place the buckets." },
            {
              table: {
                head: ["Problem", "Way out"],
                rows: [
                  { cells: ["Split by range, and the newest shard gets all the work", "split by hash; you lose “from 100 to 200” in one read"], see: "sharding/5" },
                  { cells: ["One key is hot", "add 0–7 to that key only; reading it takes eight lookups"], see: "sharding/7" },
                  { cells: ["A query doesn’t name the key", "keep a second copy, sharded its way, about a second behind"], see: "sharding/9" },
                  { cells: ["Out of room", "move buckets one at a time; the hash never changes"], see: "sharding/10" },
                ],
              },
            },
          ],
          see: ["sharding/3"],
        },
        {
          title: "Before you start",
          blocks: [
            { steps: ["Index and cache", "Archive old rows", "Move one busy table out", "Buy the bigger machine", "Then shard"] },
            { warn: "Gone afterwards: joins across shards, one check for “name taken”, simple transactions, one backup." },
            { p: "Set the alarm on the busiest shard. The average hides it." },
          ],
          see: ["sharding/11"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Consistent hashing",
      lesson: "consistent-hashing",
      cards: [
        {
          title: "The ring in four lines",
          wide: true,
          blocks: [
            {
              steps: [
                "Hash keys and servers onto the same circle",
                "A key belongs to the next server clockwise",
                "Each server stands there 100–200 times (virtual nodes), so shares stay within about 10%",
                "Copies go to the next servers along, skipping any that already have one",
              ],
            },
            {
              table: {
                head: ["From 3 to 4 servers", "Keys that move"],
                rows: [
                  { cells: ["`hash % N`", "about 75%"], see: "consistent-hashing/2" },
                  { cells: ["Ring", "about 1 in N, here a quarter"], see: "consistent-hashing/5" },
                ],
              },
            },
          ],
          see: ["consistent-hashing/4"],
        },
        {
          title: "What it leaves to you",
          blocks: [
            {
              list: [
                { text: "One very popular key still lives in one place: copy it into the app servers", see: "consistent-hashing/11" },
                { text: "Every client must see the same members", see: "consistent-hashing/11" },
                { text: "Without virtual nodes, one neighbour inherits a dead server’s whole load", see: "consistent-hashing/6" },
                { text: "The alternative: fixed slots, for example 16,384, and a table that says who has which", see: "consistent-hashing/11" },
              ],
            },
          ],
          see: ["consistent-hashing/11"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Quorums",
      lesson: "quorums",
      cards: [
        {
          title: "Three copies, three settings",
          wide: true,
          blocks: [
            { p: "`W + R > N` means that every read meets the latest save." },
            {
              table: {
                head: ["N = 3", "Save", "Load", "What you get"],
                rows: [
                  { cells: ["W 2, R 2", "7 ms", "7 ms", "overlap, and one copy may be missing"], see: "quorums/3" },
                  { cells: ["W 3, R 1", "30 ms", "4 ms", "overlap, but one missing copy stops saving"], see: "quorums/2" },
                  { cells: ["W 1, R 3", "4 ms", "30 ms", "overlap, but one missing copy stops loading"], see: "quorums/5" },
                  { cells: ["W 1, R 1", "4 ms", "4 ms", "old answers now and then: fine for view counts"], see: "quorums/5" },
                ],
              },
            },
          ],
          see: ["quorums/5"],
        },
        {
          title: "When copies disagree",
          blocks: [
            {
              list: [
                { text: "Higher version wins, and the reader repairs the old copy", see: "quorums/4" },
                { text: "Last write wins drops one of two edits, silently", see: "quorums/8" },
                { text: "Vector clocks reveal the conflict; the app merges", see: "quorums/9" },
                { text: "Cable cut: refuse and stay right, or accept and merge later", see: "quorums/6" },
              ],
            },
            { warn: "Overlap doesn’t give one agreed order. Locks and unique names need consensus." },
          ],
          see: ["quorums/10", "consensus/3"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Transactions",
      lesson: "transactions",
      cards: [
        {
          title: "Two people, one row",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Way", "In SQL", "Use it when"],
                rows: [
                  { cells: ["One statement", "`SET left = left - 1 … AND left > 0`", "you count something down"], see: "transactions/10" },
                  { cells: ["Optimistic", "`… WHERE version = 7`; zero rows: again", "clashes are rare, or a form stays open"], see: "transactions/8" },
                  { cells: ["Pessimistic", "`SELECT … FOR UPDATE`", "many want the same row"], see: "transactions/5" },
                  { cells: ["Constraint", "`CHECK`, `UNIQUE`", "always, as the last line of defence"], see: "transactions/10" },
                ],
              },
            },
          ],
          see: ["transactions/9"],
        },
        {
          title: "Good habits",
          blocks: [
            {
              list: [
                { text: "Atomic is about all or nothing. It doesn’t keep two transactions apart.", see: "transactions/3" },
                { text: "Lock in one fixed order, and rerun what the database cancels", see: "transactions/7" },
                { text: "Never hold a lock while someone pays: hold with an expiry, pay, confirm", see: "transactions/11" },
              ],
            },
            { warn: "Read committed, a common default, still loses updates. Level names mean different things in different databases." },
          ],
          see: ["transactions/4"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Files and object storage",
      lesson: "object-storage",
      cards: [
        {
          title: "An upload that skips your servers",
          wide: true,
          blocks: [
            {
              steps: [
                "The phone asks. The app checks who it is and writes a row: **pending**.",
                "The app signs a link: one key, one type, a maximum size, ten minutes.",
                "The phone sends the bytes straight to the store. Big files go in parts of about 8 MB.",
                "The store reports the file, and the row becomes **ready**.",
                "A nightly sweep removes what stayed pending for a day, and parts nobody finished.",
              ],
            },
          ],
          see: ["object-storage/5"],
        },
        {
          title: "Keeping them",
          blocks: [
            {
              pairs: [
                ["3 copies", "3× the disk, survives losing 2"],
                ["4 + 2 pieces", "1.5× the disk, survives losing 2"],
                ["Standard", "2.3¢ per GB a month"],
                ["Infrequent", "1.25¢, reading costs extra"],
                ["Archive", "0.4¢, may take hours"],
              ],
            },
            { p: "Private bucket, five-minute read links. Versioning protects against your own mistakes. Prices vary by provider." },
          ],
          see: ["object-storage/8"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Unique IDs",
      lesson: "unique-ids",
      cards: [
        {
          title: "Which kind?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Kind", "Bits", "In time order", "Needs"],
                rows: [
                  { cells: ["Auto-increment", "64", "yes", "a single database"], see: "unique-ids/1" },
                  { cells: ["Blocks from one counter", "64", "roughly", "a counter you ask now and then"], see: "unique-ids/4" },
                  { cells: ["Random UUID", "128", "no, and it scatters inserts", "nothing"], see: "unique-ids/5" },
                  { cells: ["UUIDv7", "128", "yes, to the millisecond", "a clock"], see: "unique-ids/11" },
                  { cells: ["Snowflake", "64", "yes, almost", "machine numbers nobody shares"], see: "unique-ids/7" },
                ],
              },
            },
            { p: "Snowflake: 41 bits of milliseconds (69 years), 10 of machine (1,024), 12 of counter (4,096 per millisecond)." },
          ],
          see: ["unique-ids/8"],
        },
        {
          title: "Careful with",
          blocks: [
            {
              list: [
                { text: "Browsers: send 64-bit ids as text, numbers are exact only to 53 bits", see: "unique-ids/8" },
                { text: "Copied machines: lend the numbers out as leases", see: "unique-ids/9" },
                { text: "Clocks that step back: wait, and refuse if it is seconds", see: "unique-ids/10" },
                { text: "Secrets: ordered ids show age and volume, and no id replaces a check", see: "unique-ids/11" },
              ],
            },
          ],
          see: ["unique-ids/10"],
        },
      ],
    },
  ],
};
