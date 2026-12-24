import type { Interview } from "../../types";

const code = `-- 0042_vehicle_class_and_sailing_load.sql
-- Adds a vehicle class to every booking and a view of how full each sailing is.

ALTER TABLE bookings
  ADD COLUMN vehicle_class text NOT NULL
  CHECK (vehicle_class IN ('foot', 'car', 'van', 'coach'));

UPDATE bookings
SET vehicle_class = CASE
      WHEN vehicle_length_cm IS NULL THEN 'foot'
      WHEN vehicle_length_cm <= 520 THEN 'car'
      WHEN vehicle_length_cm <= 800 THEN 'van'
      ELSE 'coach'
    END;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_sailing_fk
  FOREIGN KEY (sailing_id) REFERENCES sailings (id);

CREATE INDEX bookings_vehicle_class_idx ON bookings (vehicle_class);

CREATE VIEW sailing_load AS
SELECT s.id AS sailing_id,
       s.departs_at,
       s.deck_cm,
       count(b.id) AS bookings,
       COALESCE(sum(b.vehicle_length_cm), 0) AS deck_used_cm
FROM sailings s
LEFT JOIN bookings b ON b.sailing_id = s.id
WHERE b.status <> 'cancelled'
GROUP BY s.id, s.departs_at, s.deck_cm;

-- name: todays_sailings
SELECT id FROM sailings
WHERE departs_at::date = current_date
ORDER BY departs_at;

-- name: load_for_sailing
SELECT bookings, deck_used_cm, deck_cm
FROM sailing_load
WHERE sailing_id = :sailing_id;
`;

export const interview: Interview = {
  id: "ferry-load-review",
  title: "Code review: a migration for the ferry departure boards",
  kind: "review",
  level: "Senior",
  minutes: 30,
  summary: "Review a Postgres migration and two named queries for a ferry company's departure boards. Most of the problems only appear on a big, busy table.",
  brief: `A teammate at a ferry company has opened a pull request with a database migration and two named queries for the departure boards in the terminals. It ran cleanly on their machine.

You have thirty minutes. Comment on the lines that are wrong and say how serious each problem is. You are scored on the real issues your comments land on, weighted by how serious they are, and you lose a point for each line you flag that is actually fine.

Read the description carefully: the size of the table, how migrations are run and which time zone the server uses all matter.`,
  chapters: ["systems-at-scale/03-choosing-where-data-lives", "pocket-apps/08-shipping-without-regret"],
  review: {
    file: "db/0042_vehicle_class_and_sailing_load.sql",
    lang: "sql",
    description: `**Vehicle classes, and a load view for the departure boards**

Adds \`vehicle_class\` to every booking, worked out from the vehicle's length, and a \`sailing_load\` view that says how much of each sailing's car deck is booked. The departure boards call \`todays_sailings\`, then \`load_for_sailing\` once for each sailing on the screen, and show "car deck full" when \`deck_used_cm\` reaches \`deck_cm\`.

Tested with \`make migrate\` on a fresh local database.

Context: \`bookings\` has about 9 million rows and takes several hundred new bookings a minute at busy times. Its only indexes are the primary key and \`(member_id, created_at)\`. Each migration file runs inside one transaction. The database server runs in UTC; the ferries sail on UK time. There are twelve boards, each showing up to 40 sailings and refreshing every 20 seconds.`,
    code,
    issues: [
      {
        id: "not-null-no-default",
        lines: [5],
        severity: "high",
        title: "A NOT NULL column with no default, on a table that has rows",
        explain: "Postgres must give every existing booking a value for the new column, has none to give, and refuses with an error that the column contains null values. The test passed only because the local database had no bookings; in production the migration fails. The UPDATE below was meant to fill the column, but it runs after the rule. Add the column as nullable, fill it, and only then require it.",
      },
      {
        id: "backfill-under-lock",
        lines: [8],
        severity: "high",
        title: "One statement rewrites 9 million bookings while the table is locked",
        explain: "The ALTER TABLE on line 4 takes Postgres's strongest lock, and because the file runs as one transaction the lock is held to the end: through this update, the foreign key check and the index build. Nobody can book, or even read a booking, until all of it finishes, which on 9 million rows takes minutes. Add the column in a short migration of its own, fill it afterwards in batches of a few thousand rows, each committed on its own, then add the NOT NULL rule (on Postgres 12 or later, a validated CHECK constraint lets that step skip the full scan).",
      },
      {
        id: "blocking-ddl",
        lines: [17, 20],
        severity: "medium",
        title: "The foreign key and the index both block writes while they work",
        explain: "Adding a foreign key checks every existing booking while holding a lock that stops inserts and updates on both tables. CREATE INDEX without CONCURRENTLY blocks writes to bookings until the index is built. Add the key with NOT VALID, then run VALIDATE CONSTRAINT separately, which checks the old rows without blocking writes. Build indexes with CREATE INDEX CONCURRENTLY, which cannot run inside a transaction and so needs a migration of its own.",
      },
      {
        id: "missing-sailing-index",
        lines: [29],
        severity: "high",
        title: "The hot path has no index",
        explain: "The boards find bookings by sailing_id, and nothing indexes that column: Postgres does not create indexes for foreign keys on its own. Every load_for_sailing call therefore reads all 9 million bookings. The index this PR needs is on bookings (sailing_id), built concurrently. The one it adds, on vehicle_class, has only four values, so a lookup by class would still match a large share of the table; the planner will rarely use it, and nothing in the PR filters by class.",
      },
      {
        id: "left-join-undone",
        lines: [30],
        severity: "medium",
        title: "A WHERE condition that turns the LEFT JOIN back into an inner join",
        explain: "For a sailing with no bookings, the joined b.status is NULL, and NULL <> 'cancelled' is not true, so the row is dropped. Empty sailings, and sailings whose bookings are all cancelled, vanish from the board instead of showing an empty deck. Move the condition into the join: ON b.sailing_id = s.id AND b.status <> 'cancelled'.",
      },
      {
        id: "date-in-utc",
        lines: [35],
        severity: "medium",
        title: "Today is worked out in the server's time zone",
        explain: "departs_at::date and current_date both use the session's time zone, which is UTC. In summer a sailing at 00:30 UK time is 23:30 UTC the day before, so it is listed on the wrong day, and from midnight to 1 a.m. the boards show yesterday's sailings. The cast also stops any index on departs_at from being used. Compare with a range instead: departs_at >= $1 AND departs_at < $1 + interval '1 day', where $1 is the start of today in Europe/London.",
      },
      {
        id: "n-plus-one",
        lines: [41],
        severity: "medium",
        title: "One query per sailing, per board, every 20 seconds",
        explain: "The description says each board runs todays_sailings and then load_for_sailing for each sailing: up to 41 queries a refresh. Twelve boards every 20 seconds is 12 × 41 ÷ 20, about 25 queries a second, and until the index exists each load query reads the whole bookings table. Fetch the day in one query that returns every sailing's load at once, and let the boards share one cached result.",
      },
    ],
    herrings: [
      { lines: [10], explain: "Checking IS NULL first is right. NULL <= 520 is neither true nor false, so without this branch every foot passenger would fall through to ELSE 'coach'." },
      { lines: [26], explain: "count(b.id) rather than count(*) is deliberate. With a LEFT JOIN, a sailing with no bookings gets one row of NULLs, which count(*) would count as a booking and count(b.id) correctly counts as none." },
      { lines: [27], explain: "sum over no rows gives NULL, so COALESCE(..., 0) is needed to show an empty deck as 0. sum also skips the NULL lengths of foot passengers, which is what the deck figure needs." },
    ],
  },
};
