import type { Interview } from "../../types";

const code = `import csv
import gzip
import os
import shutil
import tempfile
from datetime import datetime
from decimal import Decimal

INBOX = "/srv/tills/inbox"
DONE = "/srv/tills/done"


def unpack(path):
    fd, plain = tempfile.mkstemp(suffix=".csv")
    with os.fdopen(fd, "wb") as out, gzip.open(path, "rb") as packed:
        shutil.copyfileobj(packed, out)
    return plain


def daily_totals(plain):
    with open(plain, newline="") as handle:
        rows = list(csv.DictReader(handle))
    totals = {}
    for row in rows:
        day = datetime.fromtimestamp(int(row["epoch_seconds"])).date().isoformat()
        totals[day] = totals.get(day, 0) + Decimal(row["amount"])
    return rows[0]["shop"], totals


def process(path, db):
    shop, totals = daily_totals(unpack(path))
    for day, amount in totals.items():
        db.execute("INSERT INTO daily_sales (shop, day, amount) VALUES (%s, %s, %s)",
                   (shop, day, amount))
    db.commit()
    shutil.move(path, DONE)


def run(db):
    for name in sorted(os.listdir(INBOX)):
        if name.endswith(".csv.gz"):
            try:
                process(os.path.join(INBOX, name), db)
            except Exception:
                pass
`;

export const interview: Interview = {
  id: "till-totals-review",
  title: "Code review: a nightly worker for till exports",
  kind: "review",
  level: "Junior",
  minutes: 25,
  summary: "Review a short Python worker that adds up shop sales from uploaded files. Look for leaks, lost errors, double counting and the wrong clock.",
  brief: `A teammate has written a worker that picks up the sales files that shop tills upload each night, adds up each day's takings and stores them for the head office. It is short and reads cleanly.

You have twenty-five minutes. Comment on the lines that are wrong and say how serious each problem is. You are scored on the real issues your comments land on, weighted by how serious they are, and you lose a point for each line you flag that is actually fine.

For each comment, describe what actually goes wrong and when: on which night, for which file, or after how long.`,
  chapters: ["systems-at-scale/05-work-that-can-wait", "systems-at-scale/07-when-things-fail"],
  review: {
    file: "workers/till_totals.py",
    lang: "python",
    description: `**Worker that loads nightly till totals**

Each shop's till uploads its sales after closing as \`<shop>-<date>.csv.gz\` into the inbox, with the columns \`shop\`, \`epoch_seconds\` and \`amount\`. This worker runs from cron every ten minutes, adds up each day's sales, stores one row per shop per day in \`daily_sales\`, then moves the file to \`done/\`. \`db\` is a psycopg connection.

Context: the server runs in UTC. The shops are in the UK, and two of them stay open until 2 a.m. If a till does not hear back after an upload, it uploads the same file again. A till that has been offline sends everything it has not sent in one file, which once covered a year, about a million sales. The worker's container has 256 MB of memory.`,
    code,
    issues: [
      {
        id: "temp-files-left",
        lines: [14],
        severity: "medium",
        title: "Temporary files are never deleted",
        explain: "Every file is unpacked into a new temporary file, and nothing removes it, not after success and not after a failure. The disk fills a little every night, and once it is full every unpack fails, which line 45 then hides. Delete the file in a finally block, or skip the copy: gzip.open(path, \"rt\", newline=\"\") can be read by the csv module directly.",
      },
      {
        id: "whole-file-in-memory",
        lines: [22],
        severity: "medium",
        title: "The whole export is read into memory",
        explain: "list() turns every row into a dictionary before anything is added up. A day's file is small, but the year-long file of a million sales takes nearly 500 MB as dictionaries, about twice the container's 256 MB, so the worker is killed on that file every ten minutes. The totals need one row at a time: loop over the reader directly, and note the shop as you go.",
      },
      {
        id: "server-time-zone",
        lines: [25],
        severity: "medium",
        title: "Sales are put on days by the server's clock",
        explain: "fromtimestamp without a time zone uses the machine's own, which is UTC. From late March to late October the UK is an hour ahead, so every sale between midnight and 1 a.m. is counted on the previous day, and the two late shops' totals never match their tills. Pass the shops' zone: datetime.fromtimestamp(ts, tz=ZoneInfo(\"Europe/London\")).",
      },
      {
        id: "empty-export",
        lines: [27],
        severity: "medium",
        title: "A file with no sales stops the worker on that file for good",
        explain: "A till that sold nothing, say on Christmas Day, uploads a file with only a header. rows[0] then raises IndexError, the error is swallowed, and the file stays in the inbox to fail again every ten minutes. Decide what an empty file means (most likely nothing to store) and handle it before reading the first row.",
      },
      {
        id: "double-count",
        lines: [35, 36],
        severity: "high",
        title: "Totals can be saved twice, and nothing notices",
        explain: "The totals are committed before the file is moved, so if the worker stops between these two lines the next run inserts them again. The description gives a sure way to get there: a till that uploads the same file twice. The second copy is counted, then shutil.move refuses because done/ already has that name, so the file stays and is counted again every ten minutes. Overlapping cron runs can also take the same file. Record each file's name, or a hash of its contents, in a table with a unique key, in the same transaction as the totals, and skip files already recorded.",
      },
      {
        id: "errors-swallowed",
        lines: [44, 45],
        severity: "high",
        title: "Every error is silently ignored",
        explain: "except Exception: pass treats a malformed row, a full disk and a database that is down alike: nobody is told, and the failing file is retried every ten minutes for ever. Worse, after a database error the psycopg connection is left inside a failed transaction, so every later file in the run fails too, also silently. Log the error with the file name, roll back, and after a few failures move the file to a failed/ folder for a person to look at.",
      },
    ],
    herrings: [
      { lines: [15], explain: "The descriptor from mkstemp is wrapped by os.fdopen first in the with statement, so it is closed when the block ends, even if gzip.open or the copy fails. What leaks on line 14 is the file on disk, not this descriptor." },
      { lines: [21], explain: "newline=\"\" is what the csv module asks for when it reads a file: it lets quoted fields that contain line breaks be read correctly. It is right, not a slip." },
      { lines: [33], explain: "The %s markers are the database driver's placeholders, not Python's string formatting. The values travel separately from the SQL, so there is no injection here." },
    ],
  },
};
