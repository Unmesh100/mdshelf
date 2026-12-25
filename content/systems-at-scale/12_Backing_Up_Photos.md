# 12. Backing Up Photos

A family's photos cannot be replaced. This service has one promise to keep above all others: once the app says "backed up", the photo is safe. Speed and features come after that.

That promise shapes the whole design. Most services can lose an hour of data in a bad week and apologise. A photo service that loses a child's first steps has failed at the only thing it was for. So this chapter spends more time on what "safe" means, and on the ways photos get lost in practice, than on making uploads fast.

It is the last of the book's four complete designs. Chapters 1 to 8 explained the tools, and they are used here without being explained again.

## How to read this chapter

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| The shape | Questions, promises, sizes, the API, the tables, the drawing | Say what the system must do and where its bytes and its facts live |
| Getting it in | From "Uploading over a bad connection" to "The file you were given" | Choose a piece size by arithmetic, order the steps of a save, and find a race by machine |
| Keeping up | Cutting by content; every device up to date | Store shared pieces once, and tell a tablet what changed without sending everything |
| Keeping it safe | From "What safe means" to "When the record and the file disagree" | Work out how likely a loss is, and defend against the losses that arithmetic leaves out |
| Using it | Looking, sorting by time, getting it all back | Serve a timeline and rehearse a restore |
| Money and trust | Paying for it, privacy, three designs turned down | Forecast a bill that never stops growing, and say who can see what |
| Running it and practice | Failures, incidents, monitoring, moving, growth, a mock interview, exercises | Operate the design, defend it, and use it on another problem |

On a first reading take the first stretch, "What backed up means", "What safe means" and "Deleting, slowly". They hold the core of the design. The search for races and the arithmetic of repair repay a second reading with a pencil. The night before an interview, read "Size it up", the mock interview and the questions, and do exercises 1, 2, 5 and 9.

The service, its people, its prices and every incident here are invented, and the figures are illustrative. Output shown from code is real: it comes from running the listings printed in the chapter, or small variations that the text describes. Facts about real products come from their makers' documentation, read in December 2026, and those change.

## Questions to ask first

The prompt was one sentence: "People lose their phones, and their photos with them. Stop that." The product manager had half an hour, and four of her answers did most of the work.

*What do people do when the app says "backed up"?* "They press the button that frees up space. About a third of them, in the first week. That's why they pay us." So the message is a licence to destroy the only other copy. Nothing else in the design matters as much as when that message is sent.

*If somebody deletes a photo on the phone, does it go from the backup?* "No. Never. They clean up the phone because we told them it was safe to." A backup that copies deletions is a mirror, and a mirror cannot save anyone from a mistake.

*How often does anybody want it all back?* "When a phone dies. Once in three years, maybe. And then they want it that evening, and they're upset." A path that is used once in three years is a path that breaks unnoticed. It will need rehearsing.

*What is the worst thing that could happen?* I expected "losing photos". She said: "Losing one is terrible. Showing somebody a stranger's photos would finish us."

The rest took five minutes:

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| What is backed up? | Photos and short videos from the phone's camera roll, automatically | An agent on the phone; uploads that nobody watches |
| Are originals kept exactly? | Yes, byte for byte, never recompressed | Storage cost is the size of the originals; a fingerprint can prove that nothing changed |
| How do people look at their photos? | A scrolling timeline on phone and web, newest first; full size on demand | Small copies for browsing; the originals are rarely read |
| How long are photos kept? | Until the owner deletes them, for decades | Old photos dominate the bill, so they need cheaper storage |
| Is there a quota? | 15 GB free, paid plans above that | Every upload is counted against an account |
| How many devices? | Usually two: a phone, and a tablet or a browser | Changes made on one must reach the other |

Editing, printing, face recognition and public sharing are out of scope. Family albums are in, and appear under privacy, which is where their difficulties are.

## What has to be true

People turn backup on once and forget it. New photos upload in the background, resuming after any interruption, and the same photo is never stored twice for one person. People browse a timeline on any device, download originals, delete into a bin that keeps photos for 30 days, restore a new phone, and export everything.

| Quality | Target |
| --- | --- |
| Durability | Across the whole service, fewer than one confirmed photo a year is lost to hardware, and no single software mistake can make a loss permanent within a day |
| Honest confirmation | "Backed up" is shown only after the bytes are stored and checked, and the record of them is saved |
| Isolation | No request, link or bug in one account's session shows another account's photos |
| Gentle on the phone | Videos wait for Wi-Fi by default; nothing uploads on a low battery unless the phone is charging |
| Freshness | A photo taken on Wi-Fi is backed up within an hour, for 95% of photos |
| A quick timeline | A page of thumbnails in under 300 ms at the 95th percentile |
| Cost | Storage per terabyte falls as photos age, because the bill grows every month for ever |

The first row has two halves on purpose. The first half is about disks and can be calculated. The second is about people, and it is the one that decides most of this design: whatever a mistaken release, a tired engineer or a wrong command does, somebody must have at least a day to notice before anything is gone for good.

This system gives up freshness first. If something must bend, photos upload tomorrow instead of today, and the app says so. It does not guess, and it does not say "backed up" early to look good.

## Size it up

Take 10 million people who each add 5 photos a day at 3 MB. That is 150 TB a day, or nearly 55 PB a year. Descriptions of the photos, at 1 KB each, come to only 50 GB a day.

| Quantity | Working | Result |
| --- | --- | --- |
| Photos a day | 10 million × 5 | 50 million, about 580 a second; perhaps 1,700 a second in the evening peak |
| Upload bandwidth | 150 TB ÷ 86,400 s | 1.7 GB/s, about 14 Gbit/s on average and 40 at peak |
| Pieces uploaded | 3 MB in 1 MiB pieces is 3 pieces | 150 million piece uploads a day |
| Browsing copies | 20 KB thumbnail + 200 KB screen-sized copy | 11 TB a day, 7% of the originals |
| Records | 50 million rows a day | 18 billion rows and 18 TB a year |
| Timeline browsing | 2 million people a day each scroll past 300 thumbnails on the web or a new phone | 600 million thumbnail requests a day, about 7,000 a second |

These are two very different problems, so give them two different homes: files in object storage, and details in a database, as Chapter 3, Choosing Where Data Lives, explains. Even the database part is large. Eighteen billion rows a year, plus their indexes, soon outgrow one machine, so the photo table is split by user id from the start, in the way Chapter 6, Splitting and Copying, describes. No query ever needs two users' photos at once, which makes the user id a natural key to split by.

Two things are missing from that table, and both are larger than they look.

Videos, first. If one item in fifty is a video, and an average video is 60 MB, then videos add $1.2$ MB to the average item and 40% to every storage figure. The tables in this chapter count photos only. Add the 40% when you order anything.

### The first night

The other missing thing is that people do not arrive empty-handed. Say 2,000 people join on an ordinary day, each with 8,000 photos on the phone, 24 GB. That is 48 TB a day of old photos, a third as much again as the everyday stream. The day after a holiday on which phones are given as presents, 40,000 join:

$$40{,}000 \times 24 \text{ GB} = 960 \text{ TB}$$

which is more than six ordinary days, and it arrives from people who have just installed the app and are watching it. Suppose the machines that check and join uploads can take 6 GB/s, a little more than the everyday peak. That is 518 TB a day, of which the ordinary stream uses 150. The imports have 368 TB a day to themselves and need 2.6 days, if nobody's new photos are to wait. The thumbnail makers face the same bulge in another currency: 320 million old photos, against 50 million on a usual day.

So an import is treated as a second kind of work with its own limits. The server hands out permission to import in portions, answers "come back in 40 minutes" when the day's share is used up, and puts imported photos on a separate, slower thumbnail queue. The new photo somebody takes this afternoon never stands behind a stranger's 2019.

The phone has a queue of its own, and the same rule applies inside it. Follow Nell, who will turn up throughout the chapter. She has 40,000 photos from ten years, 120 GB, far more than the average, and an uplink of 10 Mbit/s. Sending it all takes 26.7 hours of a fully used line. Her phone imports while it is on the charger and on Wi-Fi, about 8 hours a night, so she needs three nights and part of a fourth:

$$\frac{120 \text{ GB}}{8 \text{ h} \times 4.5 \text{ GB/h}} \approx 3.3 \text{ nights}$$

If the agent works from oldest to newest, the photo she takes on the first morning waits until the fourth night, and if the phone falls into the lake on Wednesday, what has been saved is 2016. Working from newest to oldest, the last three years are safe after the first night. It costs nothing. The app also tells her the truth: "11,300 of 40,000 photos are backed up. The rest should take three more nights." A percentage without a date leaves people guessing, and a phone that says "backup on" while 28,700 photos exist nowhere else has misled its owner.

## The API

| Call | What it does |
| --- | --- |
| `POST /uploads` | Start an upload: the file's fingerprint, its size and the fingerprints of its pieces |
| `PUT <signed link>` | Send one piece straight to storage |
| `GET /uploads/{id}` | Which pieces are still missing, with fresh links: used to resume |
| `POST /uploads/{id}/complete` | Check, join and record the photo; returns the photo id. Only now is it backed up |
| `POST /photos/known` | Given up to 500 fingerprints, say which of them this account has, and in what state |
| `GET /photos?after=CURSOR&limit=60` | One page of the timeline, newest first, with signed links to thumbnails |
| `GET /changes?after=NUMBER` | Everything that changed in the account since the number the device last saw |
| `GET /photos/{id}/original` | A redirect to a signed link for the original, or "being fetched, about 5 hours" |
| `DELETE /photos/{id}` and `POST /photos/{id}/restore` | Move a photo into the bin, or back out of it |
| `POST /exports` | Start a job that packages everything for download |

The files never pass through the API servers. Every byte goes between the phone and storage directly, using *signed links*: addresses that carry a signature granting one action on one object until an expiry time. The API servers handle only small requests, so a few dozen of them serve the whole service.

Here is a whole upload of a 3.3 MB photo, shortened:

```text
POST /uploads
{"fingerprint": "9f2c...e1", "size": 3300000, "piece_size": 1048576,
 "pieces": ["41d0...", "b7aa...", "07c3...", "e95f..."],
 "taken": {"camera_says": "2026:08:14 18:02:11", "offset": "+01:00"}}

201 Created
{"upload": 77, "expires": "2026-08-21T17:10:00Z",
 "send": [{"piece": 0, "put": "https://store.example/pieces/77/0?until=...&sig=..."}, ...]}

POST /uploads/77/complete
200 OK
{"photo": 5120, "state": "kept", "change": 40013}
```

The first request can have other happy endings. If the account already has the photo, the answer is `200` with `{"photo": 5120, "state": "kept"}` and nothing is sent. If the photo is in the bin, the state is `binned` and there is a date on which it goes. Why the phone must be told the difference is the subject of "A photo saved while it is being purged".

| Answer | When | What the phone does |
| --- | --- | --- |
| `409`, with the missing pieces | `complete` was called too early | Sends them and calls again |
| `410` | The upload expired after 7 days | Starts a new one |
| `422` | The joined file does not match its fingerprint | Reads the file again and starts over; after three failures, reports itself |
| `429` with `Retry-After` | An import beyond today's share | Waits, and still sends new photos |
| `507` | The account is full | Stops, and tells the person the same day |
| `500`, or no answer | Anything else | Retries `complete`, which is safe to repeat |

The fifth row deserves a decision and not a default. When an account is full, new photos stop being backed up, and a person who does not notice will find out on the worst day. So the app says it on the timeline and by email, at 80%, at 95% and when it happens, and nothing already stored is ever deleted because a plan has lapsed: the account becomes read-only. A backup that deletes photos over an expired card has misunderstood its job.

Two details save trouble later. The phone sends `piece_size` with the plan, so the size can be changed in a new version without breaking old ones. And every answer that changes something carries the account's change number, which the devices use to stay up to date.

## The data model

Object storage holds originals under `originals/{user}/{fingerprint}-{upload}` and browsing copies under `thumbs/{user}/{photo}/{size}`. The database holds a row per photo. These are the tables, with a stand-in for object storage used by the code in this chapter:

```python
import sqlite3

PHOTOS = """
create table if not exists photos (
    photo_id    integer primary key,
    user_id     integer not null,
    fingerprint text    not null,
    size        integer not null,
    taken_at    text    not null,          -- ISO 8601 in UTC, so text order is time order
    object_key  text    not null,
    state       text    not null default 'kept' check (state in ('kept', 'binned', 'purging')),
    binned_at   integer,                   -- seconds since 1970; empty unless it is in the bin
    changed     integer not null default 0, -- the account's change number when this row last changed
    unique (user_id, fingerprint)
);
create index if not exists timeline on photos (user_id, taken_at, photo_id);
create index if not exists changes on photos (user_id, changed);
create index if not exists bin_by_age on photos (binned_at) where state = 'binned';
"""

ACCOUNTS = """
create table if not exists accounts (
    user_id     integer primary key,
    bytes_used  integer not null default 0 check (bytes_used >= 0),
    bytes_limit integer not null default 15000000000,
    last_change integer not null default 0,   -- the newest change number handed out
    forgotten   integer not null default 0    -- notes about purged photos are kept only above this number
);
create table if not exists gone (             -- a purged photo has no row, but devices must still hear of it
    user_id  integer not null,
    changed  integer not null,
    photo_id integer not null,
    primary key (user_id, changed)
);
"""


class MemoryStorage:
    """A stand-in for object storage: names to bytes, with the time each was written."""

    def __init__(self):
        self.objects = {}

    def put(self, key, data, now=0):
        self.objects[key] = (data, now)

    def get(self, key):
        return self.objects[key][0]

    def delete(self, key):
        self.objects.pop(key, None)            # deleting what is not there is not an error
```

`unique (user_id, fingerprint)` makes the database itself refuse a second copy of the same photo in one account. Every other index is there for one question:

| Question | Asked by | Served by |
| --- | --- | --- |
| This person's photos, newest first, from a point on | Every scroll of the timeline | `timeline`, read backwards |
| Do I have these 500 fingerprints? | A phone deciding what to upload | The index behind `unique` |
| What changed in this account after number 40,013? | Every device, when it wakes | `changes` |
| Which photos have been in the bin for 30 days? | The purger, once a day on each part of the table | `bin_by_age` |

The last index has a condition. Perhaps one photo in a hundred is in the bin, so an index of the binned rows alone is a hundredth of the size, and it costs nothing at all to keep up while photos are only being added.

Four smaller tables are not shown. `uploads` records each upload in progress, with its pieces and an expiry. `albums`, `album_photos` and `album_members` hold family albums, and are split by album, not by person. The row also carries the picture's width and height, for a reason that appears with the timeline.

What is absent is as deliberate. There is no `path`, no folder and no file name in the key of anything. People rename, move and re-sort, and every feature that lets them do so is a change to a row. The files never move.

## The high-level design

![The phone asks the API and sends pieces straight to storage; joiners check and join them, write the original and the row; a queue feeds thumbnail makers; originals are packed into a second region; background jobs check, cool, purge and reconcile](12-architecture.svg)
<p align="center">Figure 1: Bytes go straight to storage; the API handles only small requests and records</p>

The path of one photo, following Figure 1:

1. The phone's agent notices a new photo, asks whether the account already has it, and if not uploads it in pieces straight to storage.
2. A *joiner* reads the pieces, checks them, writes the original, and then the photo's row is saved. Only then does the API answer "backed up".
3. A message on a queue tells the thumbnail makers. They read the original and write the small copies, which a content delivery network caches near the people looking at them.
4. The original is copied to a second region, 400 km away.
5. Background jobs run all day: a checker reads files back, a lifecycle rule moves old originals to cheaper storage, a purger deletes photos whose time in the bin is over, and a reconciler compares the table with the store.

The jobs in the last step never touch each other's work, and only one of them is able to delete an original. That sounds like tidiness, and it is the most important line in the drawing.

## Uploading over a bad connection

A phone on a train may never manage to send 3 MB in one go. Cut each file into pieces and let the phone resume.

```python
import hashlib

PIECE = 1024 * 1024

def split_file(data, piece=PIECE):
    parts = [data[i:i + piece] for i in range(0, len(data), piece)] or [b""]
    return {
        "fingerprint": hashlib.sha256(data).hexdigest(),
        "pieces": [hashlib.sha256(part).hexdigest() for part in parts],
    }

def still_missing(plan, stored):
    return [i for i, digest in enumerate(plan["pieces"]) if digest not in stored]
```

A *fingerprint* here is a SHA-256 digest: 32 bytes computed from the file such that any change to the file, even one bit, gives a completely different digest, and nobody knows how to construct two files with the same one. `split_file` makes the plan the phone sends when it starts: the whole file's fingerprint and one per piece. An empty file still gets one empty piece, so every plan has at least one. `still_missing` takes the set of piece fingerprints that storage already holds and lists the pieces still to send. It asks about fingerprints and not positions, so a piece that has arrived counts wherever it occurs in the file.

The choice of digest matters more here than in most uses, because two different files with one fingerprint would mean that one of them is never stored. For SHA-1 such a pair was published in 2017. For SHA-256 none is known, and chance will not produce one: with 180 billion photos, ten years of this service, the probability that any two share a fingerprint is about $10^{-55}$.

The server's side of the same upload:

```python
class Upload:
    """The server's side of one resumable upload: which pieces have arrived, and whether they add up."""

    def __init__(self, plan, size, piece=PIECE):
        if len(plan["pieces"]) != max(1, -(-size // piece)):
            raise ValueError("the plan does not fit the size")
        self.plan, self.size = plan, size
        self.stored = {}                 # digest -> bytes; in production, pieces in object storage
        self.state = "open"

    def put(self, index, data):
        """Keep one piece. False if it arrived damaged: the phone just sends it again."""
        if self.state != "open":
            raise ValueError(f"upload is {self.state}")
        digest = hashlib.sha256(data).hexdigest()
        if digest != self.plan["pieces"][index]:
            return False
        self.stored[digest] = data
        return True

    def missing(self):
        return still_missing(self.plan, self.stored)

    def finish(self):
        """Join the pieces and check the whole file against its fingerprint."""
        if self.missing():
            raise ValueError(f"pieces {self.missing()} have not arrived")
        data = b"".join(self.stored[digest] for digest in self.plan["pieces"])
        if len(data) != self.size or hashlib.sha256(data).hexdigest() != self.plan["fingerprint"]:
            self.state = "failed"
            raise ValueError("the joined file does not match its fingerprint")
        self.state = "joined"
        return data
```

The constructor checks that the plan has the right number of pieces for the size: `-(-size // piece)` is division rounded up. `put` refuses a piece whose bytes do not match the fingerprint the plan promised, which catches damage in transit, and stores pieces by fingerprint, so a repeat costs nothing. `finish` joins the pieces in plan order and checks the length and the whole-file fingerprint. That last check catches a phone whose plan describes a different file from the pieces it sent, say because the photo was edited halfway through.

Trace the 3.3 MB photo on a train. The plan has four pieces: three of 1 MiB and one of about 154 KB. Pieces 0 and 1 arrive. Piece 2 is cut off in a tunnel. Piece 3 arrives. Ten minutes later the phone asks `GET /uploads/77`, learns that only piece 2 is missing, sends it, and calls `complete`. The phone sent at most 4.35 MB in all.

A session that never finishes must not leave pieces behind. Each upload expires after 7 days, and a rule in the store deletes pieces older than that, so abandoned uploads clean themselves up.

### How big is a piece?

Small pieces lose little when the line breaks, and cost more requests. The best size can be worked out. Say the line breaks at random, after $R$ bytes on average, and each request costs a round trip in which the line could have carried $o$ bytes. An attempt at a piece of $s$ bytes gets through with probability $e^{-x}$, where $x = (s + o)/R$, so on average it takes $e^{x}$ attempts, of which $e^{x} - 1$ end in a break. Breaks come once every $R$ bytes. So the bytes that had to pass before the piece was through are

$$R\,(e^{(s + o)/R} - 1)$$

```python
import math


def line_bytes(size, piece, run, request):
    """Expected bytes of line time to send a file in pieces, if the line breaks after `run` bytes on average.
    A broken piece starts again. `request` is what one round trip costs, in bytes the line could have carried."""
    def one(length):
        return run * math.expm1((length + request) / run)

    whole, rest = divmod(size, piece)
    return whole * one(piece) + (one(rest) if rest or not size else 0)
```

Try three lines. A train, with a break every 2 MB; an ordinary mobile connection, with one every 10 MB; and Wi-Fi at home, with one every 500 MB. A round trip costs 62.5 KB on the first two (100 ms at 5 Mbit/s) and 100 KB at home (40 ms at 20 Mbit/s). These are illustrative, as they must be: your own app can measure all three numbers.

| Megabytes of line time | 256 KiB pieces | 512 KiB | 1 MiB | 8 MiB | One piece |
| --- | --- | --- | --- | --- | --- |
| 3 MB photo, train | 4.1 | 3.9 | 4.2 | as one piece | 7.2 |
| 3 MB photo, mobile | 3.8 | 3.5 | 3.4 | as one piece | 3.6 |
| 3 MB photo, Wi-Fi | 4.2 | 3.6 | 3.3 | as one piece | 3.1 |
| 60 MB video, train | 81 | 78 | 85 | 946 | 22 million million |
| 60 MB video, mobile | 76 | 69 | 67 | 94 | 4,050 |
| 60 MB video, Wi-Fi | 83 | 72 | 66 | 61 | 64 |

![Three U-shaped curves of line time against piece size for a 60 MB video. The train curve is lowest at 512 KiB, mobile at 1 MiB and Wi-Fi at 8 MiB; to the right of its lowest point the train curve climbs off the chart](12-piece-size.svg)
<p align="center">Figure 2: Line time for a 60 MB video, as a multiple of its size. Too small costs round trips, too large costs repeats</p>

The bottoms of the curves in Figure 2 follow a short rule. When $s$ is well below $R$, the waste per useful byte is about $o/s + s/(2R)$: round trips on the left, repeats on the right. It is least at

$$s = \sqrt{2\,o\,R}$$

which gives 500 KB on the train, 1.1 MB on the mobile line and 10 MB at home. So 1 MiB for photos and 8 MiB for videos on Wi-Fi are sound defaults. More useful than the defaults is the shape: the left side of each curve is gentle and the right side is a cliff. When in doubt, go smaller. Better, let the phone choose: halve the size after a piece fails twice, and double it after twenty successes in a row.

The table also shows that a single photo barely needs pieces at home. One request of 3 MB costs 3.1. That will matter when the bill arrives, because stores charge for requests.

### A link that can do one thing

The phone writes to storage without an account there. The API gives it an address with a signature:

```python
import hmac


def sign_link(secret, method, key, until):
    """Proof that the API allows one action on one object until one moment."""
    return hmac.new(secret, f"{method}\n{key}\n{until}".encode(), hashlib.sha256).hexdigest()


def link_allows(secret, method, key, until, signature, now):
    """What storage checks, without asking anybody."""
    return now < until and hmac.compare_digest(signature, sign_link(secret, method, key, until))
```

Storage holds the same secret and repeats the calculation. Change `PUT` to `GET`, piece 2 to piece 3, or the time to tomorrow, and the signature no longer fits. No database is asked, which is why this works at any rate. It also means that a link cannot be taken back: whoever has it can use it until it expires. The lifetime is therefore the design decision. Links for sending pieces last an hour, and the phone asks for fresh ones when it resumes. `compare_digest` takes the same time wherever the first difference lies, so that nobody can guess a signature byte by byte with a stopwatch.

The products that offer this have rules of their own. In Amazon S3 such a link lasts at most seven days, and one made with temporary credentials dies with those credentials, whatever it says on it.

### The store's small print

Object stores have their own way of uploading in parts and joining them, and it would be pleasant to leave the joining to them. Read the small print first. S3 wants every part except the last to be at least 5 MiB, which rules out 1 MiB pieces. Google Cloud Storage joins up to 32 objects in one call. Azure's block blobs take up to 50,000 blocks and have no such lower limit.

There is a second catch. We want the store to confirm the SHA-256 of the *whole* file. S3 will check a whole-file checksum for a multipart upload only with the CRC family, whose pieces can be combined by arithmetic. With SHA-256 it stores a digest of the parts' digests, which is a different number and cannot be compared with the phone's. For an object sent in one request it does check the SHA-256 directly, and refuses the bytes if it differs.

Hence the joiners in Figure 1. For a photo in pieces, a joiner reads them, checks the whole, and writes the original once. That moves 1.7 GB/s in and out on average, which a dozen modest machines next to the store manage easily. For a photo sent as one piece, there is nothing to join and the store has already done the check. For a large video, the pieces are 8 MiB, the store joins them, and a joiner reads the result once to confirm the fingerprint before anybody is told that it is safe.

## What "backed up" means

The phone may free space by deleting its own copy once it hears "backed up", so the word must be true when it is said. That fixes an order of events, shown in Figure 3.

![An upload between phone, API and object storage, with one lost piece resent, then the original written, the row written and only then the confirmation](12-upload-sequence.svg)
<p align="center">Figure 3: The commit point: bytes first, then the record, then the word "backed up"</p>

```python
class Backup:
    """Joins object storage and the photo table in an order that never loses a photo."""

    def __init__(self, db, storage):
        self.db, self.storage = db, storage
        db.executescript(PHOTOS)

    def already_have(self, user_id, fingerprints):
        """Which of these fingerprints does the account hold? A new phone asks in batches."""
        marks = ",".join("?" * len(fingerprints))
        rows = self.db.execute(
            f"select fingerprint from photos where user_id = ? and fingerprint in ({marks})",
            (user_id, *fingerprints))
        return {fingerprint for (fingerprint,) in rows}

    def complete(self, user_id, upload, taken_at, now=0):
        """Commit a finished upload and return the photo's id. Only then may the phone say "backed up"."""
        data = upload.finish()
        fingerprint = upload.plan["fingerprint"]
        key = f"originals/{user_id}/{fingerprint}"
        self.storage.put(key, data, now)                   # 1. the bytes, durably
        with self.db:                                      # 2. then the row that points at them
            self.db.execute(
                "insert into photos (user_id, fingerprint, size, taken_at, object_key)"
                " values (?, ?, ?, ?, ?) on conflict (user_id, fingerprint) do nothing",
                (user_id, fingerprint, len(data), taken_at, key))
        (photo_id,) = self.db.execute(
            "select photo_id from photos where user_id = ? and fingerprint = ?",
            (user_id, fingerprint)).fetchone()
        return photo_id
```

`complete` does three things in a fixed order. It joins and checks the upload. It writes the original to storage, and object storage confirms a write only once the bytes are on several disks. Then it inserts the row, doing nothing if the account already has this fingerprint, and reads back the photo's id, which is the same id however many times `complete` runs. If storage fails, the call raises before any row exists.

Consider each way of getting the order wrong:

| Order | A crash between the two steps leaves | Harm |
| --- | --- | --- |
| Bytes, then row, then "backed up" | A file with no row: an *orphan* | Some wasted storage, swept up later |
| Row, then bytes | A row pointing at nothing | The timeline shows a photo that cannot be opened |
| "Backed up" before both | The phone frees space; the photo exists nowhere | Lost for ever: the one failure the service exists to prevent |

The first order fails safe. And a retry is harmless, because the key and the row are both determined by the user and the fingerprint: a phone that never heard the answer simply calls `complete` again and gets the same id. Stopping the program after each step in turn, as Chapter 9, Selling the Last Seat, does with a sale, finds nothing worse than an orphan.

That is a real result, and it is not enough. It covers one actor who crashes. The next section adds a second actor, and this class turns out to have two holes.

### When may the phone let go?

"Backed up" answers one question: may this photo be shown with a tick? Deleting the phone's copy asks a harder one, because it cannot be undone. The two need not have the same answer.

At the moment of the tick, the original is on several disks in one region. The copy in the second region arrives some minutes later. Nobody has read the file back yet. A bug in the joiner that was released this morning, if there is one, has not been noticed. All of these improve with a little time, and time is cheap here, because hardly anybody runs out of space within a day of taking a photo.

| Stage | What is true | What the app does |
| --- | --- | --- |
| Sending | The phone's copy is the only one | A small arrow |
| Backed up | Checked, stored in one region, recorded | A tick |
| Settled | A day old; copied to the second region; read back once and compared with its fingerprint | Counted under "free up space" |

So "free up 41 GB" offers only settled photos, and the server is asked again about each of them at that moment: is it still kept, not binned, and has the reader confirmed it? Reading each photo back once costs 50 million reads a day, some £20 if a thousand reads cost £0.0004. It closes the gap between "storage said that it wrote" and "the file can be read". It is the best money in the budget.

## A photo saved while it is being purged

A binned photo stays for 30 days and is then *purged*: the file is deleted, then the row. Meanwhile people restore photos from the bin, and phones upload. What happens when these meet?

Look first at a case that needs no bad luck at all. Nell bins a photo in the backup. Her old phone, which still has it, is reset, and asks `already_have` about everything it holds. The row exists, so the answer is yes. The phone shows a tick. She frees up space. Two weeks later the purger does its duty, and the photo exists nowhere. No two things happened at once, and every component did what it was told. The fault is in the question. "Do you have it?" has three answers, and one of them is "yes, until the 3rd of September".

Next, the uploads. Someone who wants a binned photo back may well send it again from another device. `Backup.complete` writes the bytes, meets the existing row, does nothing on conflict, and returns the photo's id. The phone says "backed up" about a photo in the bin.

Both are easy to mend once seen. How many more are there? With three actors and half a dozen steps, thinking hard is not a method. Chapter 4, Caching With Care, tried every *order* of steps. A stronger way is to describe the situation as a small state and explore every state that can be reached.

```python
from collections import deque, namedtuple


def shortest_harm(start, moves, harmed):
    """Search every state the moves can reach, nearest first.
    Returns (the shortest story that ends in harm, or None; how many states were found)."""
    waiting, seen = deque([(start, ())]), {start}
    while waiting:
        state, story = waiting.popleft()
        if harmed(state):
            return story, len(seen)
        for move in moves:
            after = move(state)                # None if this move is not possible now
            if after is not None and after not in seen:
                seen.add(after)
                waiting.append((after, story + (move.__name__,)))
    return None, len(seen)


Photo = namedtuple("Photo", "row files purger phone told")     # row: None, or (state, the file it points at)


def photo_moves(revive, claim, fresh):
    """What the purger, a person and a phone may do to one photo whose 30 days in the bin are over."""
    name = "new" if fresh else "old"           # the name the phone's upload is stored under

    def purger_picks(p):
        if p.purger == "idle" and p.row and p.row[0] == "binned":
            return p._replace(purger="picked", row=("purging", p.row[1]) if claim else p.row)

    def purger_deletes_file(p):
        if p.purger == "picked":
            return p._replace(purger="file gone", files=p.files - {"old"})

    def purger_deletes_row(p):
        if p.purger == "file gone":
            mine = p.row is not None and (p.row[0] == "purging" or not claim)
            return p._replace(purger="done", row=None if mine else p.row)

    def person_restores(p):
        if p.row and p.row[0] == "binned":
            return p._replace(row=("kept", p.row[1]), told=True)

    def phone_sends_bytes(p):
        if p.phone == "idle":
            return p._replace(phone="sent", files=p.files | {name})

    def phone_saves_row(p):
        if p.phone == "sent":
            write = p.row is None or (revive and p.row[0] != "kept")
            return p._replace(phone="done", row=("kept", name) if write else p.row, told=True)

    return [purger_picks, purger_deletes_file, purger_deletes_row, person_restores, phone_sends_bytes, phone_saves_row]


def broken_promise(p):
    """Somebody was told that the photo is safe, and it is not there, or is on its way out."""
    return p.told and (p.row is None or p.row[0] != "kept" or p.row[1] not in p.files)
```

A state holds the row, the set of files, how far the purger and the phone have got, and whether anybody has been told that the photo is safe. Each move returns the next state, or `None` when it cannot happen. The search is breadth-first, so the first bad state it meets has the shortest possible story. Start from a photo whose time is up, `Photo(("binned", "old"), frozenset({"old"}), "idle", "idle", False)`, and repair the design one step at a time:

| Design | The shortest story that breaks the promise |
| --- | --- |
| As in `Backup` | The phone sends the bytes. The phone saves the row, and nothing changes. "Backed up", in the bin |
| Saving turns a binned row back into a kept one | The purger picks the photo. It deletes the file. A person taps "restore": the row is kept, the file is gone |
| And the purger first marks the row `purging`, which nobody can restore | The purger marks the row. The phone sends the bytes, under the same name. The purger deletes the file. The phone saves the row |
| And every upload is stored under a name never used before | None: 15 states, no harm in any |

The third story deserves a picture.

![Two lanes, phone and purger, and the file between them. The purger marks the row; the phone writes the bytes under the same name; the purger deletes that name; the phone saves the row and is told backed up, but there is no file](12-purge-race.svg)
<p align="center">Figure 4: Both sides follow the rules, and the photo is lost. The purger deletes a name, and the name now belongs to somebody else</p>

It passes every test of either side alone. Each step in Figure 4 is right by its own lights: bytes before row, claim before delete. What goes wrong is that a *name* stands for two different things at two moments. Chapter 3 gave the rule in passing, never write a name twice, and here is what it is worth. The purger decided to delete the old bytes, so it must only be able to delete the old bytes. The upload's number goes into the object's name, and the purger deletes the name it read when it made its claim.

Is a model worth trusting? It is as good as its moves. It says nothing about steps I forgot, such as a second purger, and adding one takes four lines. What it gives you is the sentence "there is no such story with these six moves", which no amount of staring provides.

### The class, repaired

```python
DAY = 86_400


class Library(Backup):
    """Backup with a bin. Deleting is claimed before it is done, and every change to a photo gets a number."""

    BIN_DAYS = 30

    def __init__(self, db, storage):
        super().__init__(db, storage)
        db.executescript(ACCOUNTS)

    def _next_change(self, user_id):
        """The account's next change number. The account's row stays locked until the transaction ends."""
        return self.db.execute(
            "insert into accounts (user_id, last_change) values (?, 1) on conflict (user_id)"
            " do update set last_change = last_change + 1 returning last_change", (user_id,)).fetchone()[0]

    def standing(self, user_id, fingerprints):
        """{fingerprint: 'kept' or 'binned'}. A photo on its way out counts as not there."""
        marks = ",".join("?" * len(fingerprints))
        return dict(self.db.execute(
            f"select fingerprint, state from photos where user_id = ? and state != 'purging'"
            f" and fingerprint in ({marks})", (user_id, *fingerprints)))

    def complete(self, user_id, upload, taken_at, now=0, upload_id=0):
        data, fingerprint = upload.finish(), upload.plan["fingerprint"]
        key = f"originals/{user_id}/{fingerprint}-{upload_id}"         # a name that nothing else will ever have
        self.storage.put(key, data, now)
        with self.db:
            change = self._next_change(user_id)
            before = self.db.execute("select 1 from photos where user_id = ? and fingerprint = ?",
                                     (user_id, fingerprint)).fetchone()
            self.db.execute(
                "insert into photos (user_id, fingerprint, size, taken_at, object_key, changed) values (?, ?, ?, ?, ?, ?)"
                " on conflict (user_id, fingerprint) do update set state = 'kept', binned_at = null,"
                " object_key = excluded.object_key, changed = excluded.changed where state != 'kept'",
                (user_id, fingerprint, len(data), taken_at, key, change))
            if before is None:
                self.db.execute("update accounts set bytes_used = bytes_used + ? where user_id = ?", (len(data), user_id))
        return self.db.execute("select photo_id from photos where user_id = ? and fingerprint = ?",
                               (user_id, fingerprint)).fetchone()[0]

    def _move(self, photo_id, old, new, now):
        """Change a photo's state if it is still `old`. False if somebody else got there first."""
        with self.db:
            row = self.db.execute("select user_id from photos where photo_id = ?", (photo_id,)).fetchone()
            if row is None:
                return False
            change = self._next_change(row[0])
            return self.db.execute(
                "update photos set state = ?, binned_at = ?, changed = ? where photo_id = ? and state = ?",
                (new, now, change, photo_id, old)).rowcount == 1

    def bin(self, photo_id, now):
        return self._move(photo_id, "kept", "binned", now)

    def restore(self, photo_id):
        return self._move(photo_id, "binned", "kept", None)

    def due(self, now):
        """Photos whose time in the bin is over, longest first."""
        return [photo_id for (photo_id,) in self.db.execute(
            "select photo_id from photos where state = 'binned' and binned_at <= ? order by binned_at, photo_id",
            (now - self.BIN_DAYS * DAY,))]

    def claim(self, photo_id, now):
        """The purger's first step. Returns the one object it may delete, or None if the photo was rescued."""
        if not self._move(photo_id, "binned", "purging", now):
            return None
        return self.db.execute("select object_key from photos where photo_id = ?", (photo_id,)).fetchone()[0]

    def purge(self, photo_id, key):
        """The second step: the file, then the row, unless an upload has given the row a new file meanwhile."""
        self.storage.delete(key)
        with self.db:
            row = self.db.execute("delete from photos where photo_id = ? and state = 'purging' and object_key = ?"
                                  " returning user_id, size", (photo_id, key)).fetchone()
            if row:
                change = self._next_change(row[0])
                self.db.execute("insert into gone (user_id, changed, photo_id) values (?, ?, ?)", (row[0], change, photo_id))
                self.db.execute("update accounts set bytes_used = bytes_used - ? where user_id = ?", (row[1], row[0]))
```

The whole defence is in the `where` clauses. A state changes only if it is still what the caller believes, so of a purger and a person who act on the same photo in the same second, exactly one succeeds. Each move is one short transaction, and nothing is locked while files are deleted.

A purger that dies between `claim` and `purge` leaves a row in state `purging`, and it begins each run by finishing those. Deleting a file twice does no harm. Uploading does leave orphans now, when a photo is sent twice under two numbers, and the nightly reconciliation collects them. That is the right way round: waste is cheap, and a file with two owners is not.

`standing` replaces `already_have` for phones. A phone that hears `binned` does not send the photo again, shows it under "in the bin until 3 September", and does not offer to free its space. One late visitor remains: a phone that repeats `complete` for an *old* upload, whose name the purger is about to delete. It cannot happen, because an upload expires after 7 days and the bin lasts 30. Write that dependence down beside both numbers, or someone will change one of them.

To check the class and not only the model, the tests of this chapter run several thousand random mixtures of uploads, bins, restores, claims and purges against it, interrupting the purger between its steps, and compare the outcome after every step with a plain dictionary that says what each person has been told.

## Have you got these forty thousand?

The fingerprint does two jobs. It proves that the file arrived intact, and it stops the same photo being stored twice for one person.

Duplicates are common. People reinstall the app, sign in on a new phone holding photos copied from the old one, or receive the same picture twice in chats. When Nell switches backup on, the agent hashes each of her 40,000 photos and asks `POST /photos/known` in batches of 500: 80 requests, after which it uploads only what the account lacks. Hashing 120 GB is mostly reading; at a few hundred megabytes a second on a modern phone (an illustrative rate) that is several minutes, so the agent does it gradually, while charging, and remembers each result beside the photo's size and modification time.

> Checking for duplicates across *all* accounts would save more space, but it can reveal whether somebody else already has a certain file. Keep the check within one account.

The leak works like this. If uploading a file that someone else has stored finishes instantly, anyone can test whether a particular file exists anywhere in the service, by uploading it and timing the answer. A leaked document, a photo from a private event: the timing gives it away. Harnik, Pinkas and Shulman-Peleg described this in 2010 for the cloud storage of the day. The saving is real for widely shared files, but personal photos are mostly unique, so the gain is small and the risk is not.

### The phone as auditor

Once a photo has its tick, does anybody check again? The service checks itself, in ways described later. The party with the most to lose is the phone, and while it still holds its copy it can do something the service cannot: compare the account with an independent original, and mend what is missing by sending it again.

Doing that once a week with batches of fingerprints would cost Nell's phone 1.28 MB each time to learn, nearly always, that nothing is wrong. For 10 million people with an average of a few thousand photos it is terabytes a week of saying "yes". A summary is enough to notice a difference:

```python
def digests(fingerprints, buckets=256):
    """One 64-bit number per bucket: the sum of parts of the fingerprints in it. The order does not matter."""
    sums = [0] * buckets
    for fingerprint in fingerprints:
        i = int(fingerprint[:4], 16) % buckets                         # the first digits choose the bucket
        sums[i] = (sums[i] + int(fingerprint[16:32], 16)) % 2 ** 64    # other digits are added up
    return sums


def buckets_that_differ(mine, theirs):
    return [i for i, (a, b) in enumerate(zip(mine, theirs)) if a != b]
```

Both sides compute 256 sums, 2 KB in all. Where the sums agree, so do the sets, but for a chance in $2^{64}$. Where they differ, the phone asks about that bucket's fingerprints only.

![A grid of 256 squares, 16 by 16, of which three are dark. Beside it: 2 KB of sums finds the three buckets, and the 481 fingerprints in them find the three photos](12-buckets.svg)
<p align="center">Figure 5: Three photos of 40,000 are missing from the account. The sums find three buckets, and only those are compared</p>

| Photos missing from the account | Buckets that differ | Fingerprints then sent | Bytes in all |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 2 KB |
| 3 | 3 | 481 | 17 KB |
| 30 | 27 | 4,244 | 138 KB |
| 300 | 175 | 27,318 | 876 KB |
| 3,000 | 256 | 40,000 | 1.28 MB |

The table comes from one run with 40,000 invented fingerprints. A sum has a pleasant property that a hash of the sorted list would not have: when a photo is added, the server adds one number to one bucket, and when it is purged, subtracts it, so the account's 256 sums can be kept beside the account and never recomputed. The price is that sums can be forged by somebody who chooses the numbers. Here that somebody is the phone's owner, who would be deceiving only herself. Chapter 3 describes the tree of digests that does this job for larger copies.

What if the phone finds a difference that uploading does not mend? Then the account has lost a row that it once confirmed. The phone reports it, and at the service that report wakes a person, because it should be impossible.

## The file you were given

A fingerprint proves that you stored what you were given. It says nothing about whether you were given the right thing, and phones have several ways of handing over something else.

**A smaller copy.** A phone can keep full-size photos in its maker's own cloud and only reduced versions on the device. Apple calls this optimised storage. An app that asks for "the picture" may be handed the reduced one, quickly, and a request for the original may first need a download, which fails without a network. There are separate calls for a picture to show and for the original file. The agent must use the second, and must treat "the original is not here at the moment" as a state of its own: neither backed up nor failed, to be tried again on Wi-Fi.

**A copy with something removed.** Since Android 10, an app that has not been given permission to see where photos were taken receives them with the location taken out. The bytes differ from the original's, and so does the fingerprint. The app says "backed up", and years later Nell restores her photos and finds that none of them knows where it was taken. So a backup app must ask for that permission and explain why, and when it is refused, it must record on the row that the copy is not exact. The rules for the photo picker in newer versions are different again. Read them for the version you ship to.

**One file out of several.** A photo with a second of movement is a still picture and a short video. A camera set to raw plus JPEG writes two files. An edited photo is an original and a list of adjustments. If the agent takes the first file of each, the restore looks complete until somebody presses to see the moving picture. The unit of backup is the *photo as the person sees it*: a row with one or more parts, each with its own fingerprint, confirmed only when all its parts are. The tables above show one file per row to keep the listings short; a real schema has a `parts` table under `photos`, with the kind of each part.

The three have something in common: the service cannot detect any of them. Every checksum matches. What helps is a comparison by the agent at the moment of reading, "does the system say this photo is 4032 by 3024, and does the file I hold say the same?", and a graph of average size per photo and phone model, which one of the incidents below would have been glad of.

## Cutting where the content says

Fixed pieces have a weakness. If a few bytes are inserted near the start of a file, as happens when a video editor rewrites the header, every later piece shifts and changes its fingerprint, so the whole file is uploaded and stored again. *Content-defined pieces* avoid this. Rather than cutting every so many bytes, cut wherever the bytes just before the cut have a particular pattern. An insertion moves only the cuts near it, and the pieces after it are recognised. The idea goes back to a network file system of 2001, LBFS, by Muthitacharoen, Chen and Mazières.

```python
GEAR = [int.from_bytes(hashlib.sha256(bytes([b])).digest()[:8], "big") for b in range(256)]


def cut_points(data, average=8192, smallest=2048, largest=65536):
    """Where to cut `data` so that each cut depends only on the bytes just before it.

    `average` must be a power of two. Returns the end offset of every piece.
    """
    mask, cuts, start, h = average - 1, [], 0, 0
    for i, byte in enumerate(data):
        h = ((h << 1) + GEAR[byte]) & 0xFFFF_FFFF_FFFF_FFFF
        size = i + 1 - start
        if (size >= smallest and h & mask == 0) or size >= largest:
            cuts.append(i + 1)
            start = i + 1
    if start < len(data) or not cuts:
        cuts.append(len(data))
    return cuts


def even_cuts(data, piece=8192):
    """The ordinary way: a cut every `piece` bytes."""
    return [*range(piece, len(data), piece), len(data)]


class PieceStore:
    """Files kept as lists of pieces. A piece that occurs in several files is stored once."""

    def __init__(self, cut=cut_points):
        self.cut, self.pieces, self.files = cut, {}, {}        # digest -> bytes; name -> digests in order

    def save(self, name, data):
        """Store a file and return how many bytes were new."""
        recipe, start, new = [], 0, 0
        for end in self.cut(data):
            piece = data[start:end]
            digest = hashlib.sha256(piece).hexdigest()
            if digest not in self.pieces:
                self.pieces[digest] = piece
                new += len(piece)
            recipe.append(digest)
            start = end
        self.files[name] = recipe
        return new

    def load(self, name):
        return b"".join(self.pieces[digest] for digest in self.files[name])

    def forget(self, name):
        del self.files[name]                                   # the pieces stay until the next sweep

    def sweep(self):
        """Remove pieces that no file uses. Returns the bytes freed."""
        used = {digest for recipe in self.files.values() for digest in recipe}
        return sum(len(self.pieces.pop(digest)) for digest in self.pieces.keys() - used)
```

`GEAR` gives each byte value a fixed random-looking 64-bit number. The rolling value `h` shifts left one bit per byte and adds the next byte's number, so older bytes move up and out. A cut falls where the low 13 bits of `h` are all zero, which happens about once every 8,192 bytes, subject to a smallest and a largest piece size so that odd data cannot produce tiny or endless pieces. A byte that has been shifted 13 times no longer reaches the low 13 bits, so each cut depends on the 13 bytes before it and nothing else. That is a rather narrow view. FastCDC, published in 2016, spreads the bits it tests over higher positions, so that more bytes have a say. The principle is the same.

Take a random megabyte, store it, then store a changed version. How many bytes are new?

| The second version | Its size | Whole file | Even pieces of 8 KB | Cut by content |
| --- | --- | --- | --- | --- |
| 40 bytes added at the front | 1,000,040 | 1,000,040 | 1,000,040 | 17,784 |
| The first tenth trimmed off | 900,000 | 900,000 | 900,000 | 16,727 |
| A tenth replaced in the middle | 1,000,000 | 1,000,000 | 114,688 | 116,286 |
| Encoded again from start to end | 900,000 | 900,000 | 900,000 | 900,000 |

![Two rows of bars before and after 40 bytes are added at the front. With even pieces every later piece is marked new. With pieces cut by content only the first is new and the rest line up with the originals](12-cuts.svg)
<p align="center">Figure 6: The first 200 KB of a file, before and after 40 bytes are added in front. Dark pieces are new</p>

The first two rows show the gain and the third shows that nothing is lost when bytes are replaced in place. The last row decides our case. Cropping a photo or changing its light encodes the whole picture again, and so does nearly everything people do to videos on a phone. The two files then have no piece in common, however alike they look. So the service keeps whole originals, and content-defined pieces stay in the drawer for the day it backs up documents or raw video projects.

There is a cost on the other side too. A store of 8 KB pieces for a year of originals would hold 6.7 million million pieces. At 40 bytes for each entry in its index, the index alone is 270 TB, and reading one photo becomes hundreds of small reads. Systems that work this way choose larger pieces, or bundle neighbouring pieces together.

And look at `sweep`. A piece may be removed only when no file needs it, and a file that is being saved at this moment has perhaps just decided that a piece is "already there". It is the purge race again, with a million owners instead of one. Counting the owners of each piece sounds simpler than sweeping, but every count is a write, a lost decrement keeps a piece for ever, and a doubled one deletes data that somebody needs. Sweeping recomputes the answer from the recipes and forgets its mistakes each time. Most systems sweep, and spare anything younger than the longest possible upload.

## Every device up to date

Nell takes a photo on her phone, bins a blurred one in the browser, and picks up the tablet, which has been asleep since Sunday. It holds a list of 40,000 photos. Sending the list again would be about 5 MB; what has changed is a handful of rows.

This is what the change numbers are for. Every change to a photo writes the account's next number on its row, in the same transaction. A device remembers the highest number it has seen and asks for everything above it.

```python
def changes_since(db, user_id, after, limit=500):
    """What changed after number `after`, oldest change first: (photo_id, state, taken_at, change number).
    None if the device has been away too long, or knows a number from the future, and must start again."""
    newest, forgotten = db.execute("select last_change, forgotten from accounts where user_id = ?",
                                   (user_id,)).fetchone() or (0, 0)
    if not forgotten <= after <= newest:
        return None
    return db.execute(
        "select photo_id, state, taken_at, changed from photos where user_id = ? and changed > ?"
        " union all select photo_id, 'gone', null, changed from gone where user_id = ? and changed > ?"
        " order by changed limit ?", (user_id, after, user_id, after, limit)).fetchall()


def drop_old_notes(db, user_id, up_to):
    """Forget which photos were purged up to this change number. Devices further behind will start again."""
    with db:
        db.execute("delete from gone where user_id = ? and changed <= ?", (user_id, up_to))
        db.execute("update accounts set forgotten = max(forgotten, min(?, last_change)) where user_id = ?", (up_to, user_id))


class Device:
    """A tablet's copy of one account's list."""

    def __init__(self, db, user_id):
        self.db, self.user_id = db, user_id
        self.photos, self.seen = {}, None

    def start_again(self):
        """Fetch the whole list. The number is read *before* the list, so nothing can fall between the two."""
        row = self.db.execute("select last_change from accounts where user_id = ?", (self.user_id,)).fetchone()
        self.seen = row[0] if row else 0
        self.photos = dict(self.db.execute(
            "select photo_id, state from photos where user_id = ? and state != 'purging'", (self.user_id,)))

    def sync(self, limit=500):
        if self.seen is None:
            self.start_again()
        while (page := changes_since(self.db, self.user_id, self.seen, limit)) != []:
            if page is None:
                self.start_again()
                continue
            for photo_id, state, _, number in page:
                if state in ("purging", "gone"):
                    self.photos.pop(photo_id, None)
                else:
                    self.photos[photo_id] = state
                self.seen = number
```

A photo carries only its *latest* number. If Nell bins a photo, restores it and bins it again, the row has moved to the end of the queue three times, and the tablet hears about it once, in its final state. The list of changes cannot grow longer than the list of photos, and apart from the notes about purged ones, described below, there is no log to trim.

![A line of change numbers from 40010 to 40016. The phone has seen up to 40016 and the tablet up to 40011; photo 5120 was kept at 40013 and binned at 40015, and the tablet receives only the later one](12-sync.svg)
<p align="center">Figure 7: Each photo sits at the number of its latest change. The tablet asks for everything above 40,011 and hears about photo 5120 once</p>

Four details carry the weight.

Chapter 3 showed how a reader that remembers "the last number I saw" skips changes when two writers commit in the opposite order from the one in which they took their numbers. It cannot happen here, because the number comes from the account's own row, which stays locked until the transaction ends. Two changes to one account take turns. With a single counter for the whole service, that lock would be a disaster. With one per person it is never noticed, since one person does not make two hundred changes a second.

Purged photos have no row to carry a number, so they leave a note in `gone`. Notes are kept for 90 days. A tablet that comes out of a drawer after a year is told to start again, which is honest and costs 5 MB.

Starting again reads the number first and the list second. A change made between the two will be heard twice, once in the list and once as a change, and hearing twice is harmless because each row states a fact and not an instruction. In the other order, a change made in between would be missing from the list and below the number, and that tablet would be wrong until its next holiday in the drawer.

Last, a device that holds a number *higher* than the server's newest is told to start again too. That looks impossible. It happens after a database has been restored from a backup, and one of the incidents below begins that way.

What the tablet must never do is treat its list as an instruction to delete files. Changes flow from the account to the *list*. The phone's camera roll belongs to the person. Edits to captions and albums made on two devices at once are a separate question, and Chapter 11, A Shared Shopping List, answers it.

## What "safe" means

Start with hardware. A *durable* store keeps data despite failing disks, and there are two ways to arrange it. Keep three full copies on three machines in different buildings. Or use *erasure coding*: split each object into, say, 10 data fragments, compute 4 extra parity fragments from them, and store all 14 on different machines; any 10 of the 14 rebuild the object. Copies cost 3 times the data; 10+4 costs 1.4 times.

"Any 10 of the 14" sounds like a trick, and it is worth seeing how it is done. With one spare fragment it is easy: store the exclusive-or of all the others, and any single missing one is the exclusive-or of what is left. For more spares, think of a graph. Two points fix a straight line, three fix a parabola, and in general $k$ points fix one curve of degree $k - 1$. Take the data bytes as the heights of such a curve at positions 0 to $k - 1$, and store its heights at a few further positions as well. Whichever fragments survive, if there are $k$ of them they fix the same curve, and the missing heights can be read off it.

Ordinary numbers would grow and need rounding. So the arithmetic is done in a system of exactly 256 numbers, in which adding is exclusive-or and every division comes out even. The code is short enough to read:

```python
def field():
    """Powers of 2 and their logarithms among 256 numbers, where adding is exclusive-or."""
    powers, logs, x = [], [0] * 256, 1
    for n in range(255):
        powers.append(x)
        logs[x] = n
        x <<= 1
        if x > 255:
            x ^= 0x11D                         # fold back into one byte
    return powers, logs


POWERS, LOGS = field()


def times(a, b):
    return 0 if a == 0 or b == 0 else POWERS[(LOGS[a] + LOGS[b]) % 255]


def over(a, b):
    return 0 if a == 0 else POWERS[(LOGS[a] - LOGS[b]) % 255]


def fragment(known, wanted):
    """The fragment at position `wanted`, from the known ones: {position: bytes}. Lagrange's formula, byte by byte."""
    out = bytearray(len(next(iter(known.values()))))
    for i, data in known.items():
        share = 1                              # how much fragment i counts towards the wanted one
        for j in known:
            if j != i:
                share = times(share, over(wanted ^ j, i ^ j))
        for at, byte in enumerate(data):
            out[at] ^= times(share, byte)
    return bytes(out)


def spread(data, needed, spare):
    """Cut `data` into `needed` fragments and add `spare` more. At most 256 in all."""
    size = max(1, -(-len(data) // needed))
    padded = data.ljust(size * needed, b"\0")
    parts = {i: padded[i * size:(i + 1) * size] for i in range(needed)}
    return parts | {x: fragment(parts, x) for x in range(needed, needed + spare)}


def gather(parts, needed, length):
    """The original `length` bytes, from any `needed` fragments."""
    if len(parts) < needed:
        raise ValueError(f"{len(parts)} fragments are left and {needed} are needed")
    some = dict(list(parts.items())[:needed])
    return b"".join(some[i] if i in some else fragment(some, i) for i in range(needed))[:length]
```

Spread the 34 bytes `Nell and the lighthouse, 14 August` as 4+2:

```text
0  "Nell and "    4e 65 6c 6c 20 61 6e 64 20
1  "the light"    74 68 65 20 6c 69 67 68 74
2  "house, 14"    68 6f 75 73 65 2c 20 31 34
3  " August.."    20 41 75 67 75 73 74 00 00
4  parity         f1 b7 c6 e0 3d ca 4f e4 11
5  parity         fa 70 f9 61 a4 2d 95 66 18
```

Lose fragments 1 and 2, and `gather` returns the sentence from 0, 3, 4 and 5. There are 1,001 ways to lose 4 fragments of 14, and the tests try them all. Lose a fifth and there is nothing to be done: nine points allow many curves.

![Fourteen boxes, ten data and four parity, each on its own disk. Four are crossed out, two data and two parity; arrows from the remaining ten lead to the rebuilt fragments](12-fragments.svg)
<p align="center">Figure 8: 10+4 erasure coding. Any four of the fourteen may go. Rebuilding even one reads ten</p>

This is Reed-Solomon coding, and it is no laboratory curiosity. Facebook described a store for its older photos in 2014 that uses 10+4, and Backblaze has published that its files were cut into 17 parts with 3 to spare, with other splits for larger disks.

### How likely is a loss?

Suppose, for illustration, that each disk fails with chance 2% a year, failures are independent, and a lost fragment is rebuilt within a day. (Backblaze, which publishes its figures, reported 1.36% for its disks in 2025.) Then the chance that one fragment fails within a given day is $p = 0.02 / 365 \approx 5.5 \times 10^{-5}$. An object is lost if more fragments fail in the same day than the scheme can spare:

$$P(\text{loss}) = \sum_{k=m+1}^{n} \binom{n}{k} p^k (1-p)^{n-k}$$

where $n$ fragments are stored and any $m$ may be lost.

```python
from math import comb


def loss_chance(fragments, can_lose, p):
    """Chance that more than `can_lose` of `fragments` stored parts fail before repair, each with chance p."""
    return sum(comb(fragments, k) * p ** k * (1 - p) ** (fragments - k)
               for k in range(can_lose + 1, fragments + 1))


def lost_per_year(objects, parts, can_lose, fails_per_year, days):
    """Objects lost in a year if a failed part stays failed for `days`.
    One part of an object goes first; the object is lost if `can_lose` of the others follow while it is out."""
    first = objects * parts * fails_per_year
    return first * loss_chance(parts - 1, can_lose - 1, fails_per_year * days / 365)
```

| Scheme | Storage used | Loss chance per day | Photos lost a year, of 18 billion, by the day | By `lost_per_year` |
| --- | --- | --- | --- | --- |
| 3 copies | 3× | $1.6 \times 10^{-13}$ | 1.1 | 3.2 |
| 6+3 erasure coding | 1.5× | $1.1 \times 10^{-15}$ | 1 in 130 years | 1 in 34 years |
| 10+4 erasure coding | 1.4× | $9.9 \times 10^{-19}$ | 1 in 150,000 years | 1 in 31,000 years |

Why two columns? The first treats each day as a box, and counts failures that fall into the same box. Two disks that fail at 23:00 and at 01:00 are in different boxes, although the first has not been repaired when the second goes. The second column starts the clock at the first failure. It comes out larger by the number of parts that must fail, three for copies and five for 10+4. Usually such a factor does not matter in an estimate. Here it does: the target is fewer than one photo a year, and three copies, which appeared to be on the edge, miss it.

Erasure coding wins on both counts, at the price of reading from 10 machines to serve one object and more work to rebuild. A bought object store does all this for you. Amazon says that S3 is designed for eleven nines of durability a year, which for 18 billion photos means an expected 0.18 lost in the first year, and 1.8 a year once there are ten times as many. That is a design goal and not a guarantee, but it is about as good as our target and somebody else's work.

The more important lesson is in the word *independent*. Real losses come from failures that arrive together: a bad batch of disks, a fire, a power cut to a whole building, and above all software. No row of the table includes them.

### How long may a repair take?

The table assumed a day. Change that and the numbers move further than any choice of scheme:

| Photos lost a year | Repaired in 6 hours | In 1 day | In 7 days |
| --- | --- | --- | --- |
| 3 copies | 0.2 | 3.2 | 159 |
| 6+3 | 0.0005 | 0.03 | 10 |
| 10+4 | $1.3 \times 10^{-7}$ | $3.2 \times 10^{-5}$ | 0.08 |

With three copies, taking twice as long loses four times as much; with 10+4, sixteen times. So what does a quick repair need? A year of originals at 10+4 fills 77 PB, or 3,850 disks of 20 TB. At 2% a year one dies every five days. Rebuilding it reads ten times its contents, 200 TB, which over one day is 2.3 GB/s: more than all the uploads of the service. Three copies would read only 20 TB. That is the hidden price of the thrifty scheme, and the reason why the fragments of one dead disk are rebuilt by hundreds of machines at once. Chapter 6 works out what that scattering costs when many machines fail together.

If you run your own store, the length of the repair queue is therefore a measure of safety, and it deserves an alarm. If you rent one, it is what you are paying for.

### Damage that nobody notices

A dead disk announces itself. A disk that returns wrong bytes, or cannot read one block it wrote two years ago, says nothing until somebody asks for that block. Until then the photo has one spare fewer than everyone believes.

Suppose a fragment goes bad unnoticed once in a thousand years (invented, and generous). `lost_per_year` answers this question too, because an unnoticed fault is a failure whose repair time is the time until the next check:

![Three lines on logarithmic axes: photos lost a year against days between checks. Three copies climb from 0.4 at 30 days to 5,400 at ten years; 6+3 and 10+4 start lower and climb more steeply, 10+4 from almost nothing to 1,700 at ten years. A dashed line marks the target of one a year](12-silent.svg)
<p align="center">Figure 9: Silent damage at one fault per fragment in a thousand years. Without checks, even 10+4 fails</p>

| Every fragment is read back | 3 copies | 10+4 |
| --- | --- | --- |
| Every 30 days | 0.4 | $8 \times 10^{-6}$ |
| Every 90 days | 3.3 | $7 \times 10^{-4}$ |
| Once a year | 54 | 0.2 |
| Once in ten years | 5,400 | 1,700 |

The last row is what "we have never lost anything, as far as we know" may mean. The most careful scheme, unread for ten years, loses 1,700 photos a year. Reading everything back, called *scrubbing*, is therefore part of storing it. For one year's photos every 90 days it takes 7 GB/s, all day, every day.

A store you rent scrubs its own disks. It cannot check that it was given the right bytes, or that your row points at the right object, so our checker reads originals too, through the front door, and compares each with the fingerprint on its row. Every photo is read once on its first day. After that, a sample must do. How much does a sample prove?

```python
def bad_rate_below(clean_reads, doubt=0.05):
    """If this many random reads were all good, the true bad rate is below this, unless we were unlucky (`doubt`)."""
    return 1 - doubt ** (1 / clean_reads)
```

A million clean reads show that fewer than 3 in a million are bad, with 95% confidence. In general it is about three divided by the number of reads. That is good at finding a broken release, which spoils one photo in a hundred. It can never confirm eleven nines, which would take hundreds of billions of clean reads. Nobody measures such figures. They are calculated, from assumptions, and the honest thing is to test the assumptions: does repair finish in a day, does scrubbing get round in 90?

## What each copy is for

Several copies protect you from broken disks. They do not protect you from a bug that deletes files, because it deletes every copy. Each defence answers some threats and is useless against others, so put them side by side:

| Threat | Spare fragments | Old versions, 14 days | Bin, 30 days | Second region, separate account |
| --- | --- | --- | --- | --- |
| A disk or a machine dies | Yes | | | Yes |
| A building burns | Yes, if spread over buildings | | | Yes |
| A whole region is lost | | | | Yes |
| The owner deletes by mistake | | | Yes | |
| A release bins the wrong photos | | | Yes, if noticed | |
| A script deletes objects | | Yes, if noticed in 14 days | | Yes |
| Somebody steals an administrator's login | | Perhaps not: they can delete versions too | | Yes |
| The encryption key is destroyed | | | | Only if its key is a different one |

Read down the columns and no defence answers every threat, not even the last. Read along the rows and one lesson stands out: against a person or a program with real authority, only the copy that this authority cannot reach is of any use. So the second region is owned by a separate account, with other people holding its passwords, and nothing in the first region is allowed to delete there. It accepts new objects. It also accepts a daily list of purged photos, waits another 14 days, looks at the list with its own suspicion, and only then acts on it.

If you build this on a rented store, look up what its replication copies, because the word promises less than people assume, and sometimes that is good. S3, for example, does not copy the deletion of a particular version to the other side. With its current form of rule it does not copy ordinary deletions either, unless you ask for it, and it never copies what a lifecycle rule did. It also copies only what is written after you switch it on. The years that were there before need a job of their own. Beyond that, S3 can lock an object until a date, in a mode that not even the account's owner can lift. A lock is the strongest thing on offer against theft and anger. It is also a promise you cannot take back when somebody rightly asks you to erase their photos, so lock for weeks and not for years.

### Making the second copy, in bundles

The copy to the second region is a job, and a job can fall behind or miss something. A message on a queue for each photo is the obvious trigger. Messages get lost through bugs, though, and nobody notices a photo that was *not* copied. So the job keeps a list that it cannot lose: a row in a small table, written in the same transaction as the photo's own row, which goes away only when the second region has confirmed the bytes. This is the outbox of Chapter 3. The age of its oldest row is one of the most important numbers in the whole service, since it says how much would be lost with the first region.

Archive storage charges for every write and adds overhead to every object, which "Paying for it" works out. The copier therefore takes the next hundred originals as they come, whoever they belong to, and writes them as one object with a table of contents. At 580 photos a second a hundred are together in no time:

```python
import json


def pack(files):
    """One object out of many: the files one after another, then a table of contents, then its length in 8 bytes."""
    contents, start = {}, 0
    for name, data in files.items():
        contents[name] = [start, len(data), hashlib.sha256(data).hexdigest()]
        start += len(data)
    table = json.dumps(contents).encode()
    return b"".join(files.values()) + table + len(table).to_bytes(8, "big")


def contents_of(bundle):
    size = int.from_bytes(bundle[-8:], "big")
    return json.loads(bundle[len(bundle) - 8 - size:-8])


def take(bundle, name):
    """One file out of a bundle, checked. Once the bundle is out of the archive, this is a ranged read."""
    start, length, digest = contents_of(bundle)[name]
    data = bundle[start:start + length]
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"{name} is damaged in the bundle")
    return data
```

The table of contents travels *inside* the object. A bundle found on its own in ten years, with no database anywhere, still says what it holds and can prove it. The database has the same facts, for speed.

Would it not be neater to give each account its own bundles? A person who adds five photos a day needs three weeks to fill one, and for three weeks those photos would either wait in the first region or lie somewhere expensive. So accounts are mixed, and that has two costs. The first is reading. An archive usually fetches whole objects, so rebuilding one account of 8,000 photos from the second region touches up to 8,000 bundles, 2.4 TB, about £38 at the prices used later. For a rehearsal that is acceptable, and after the loss of the first region everything has to be fetched anyway. The second cost is deleting, since one photo cannot be cut out of a bundle. The answer to that is a key of its own for each photo, in "Who can see the photos".

## Deleting, slowly

The bin is the first waiting room. Before anything is really gone it passes through a second, shown in Figure 10.

![States of a backed-up photo: kept, binned for 30 days, waiting to purge, then gone; restore returns a binned photo to kept; a purge held for a person stays waiting](12-photo-states.svg)
<p align="center">Figure 10: A deleted photo passes through two waiting rooms before it is really gone</p>

The purger is the second waiting room, and it is deliberately suspicious:

```python
def plan_purge(due, usual, daily_limit, surge=3, floor=1000):
    """Choose today's permanent deletions from photos whose time in the bin is over.

    due: ids oldest first. usual: a typical day's count over recent weeks.
    Deletes at most `daily_limit`, and nothing at all if today looks unlike a usual day.
    """
    if len(due) > max(floor, surge * usual):
        return [], f"held: {len(due)} due against a usual {usual}; a person must look"
    return due[:daily_limit], None
```

Suppose that on a usual day 1.5 million photos finish their 30 days in the bin. A day with 4 million due is still deleted, up to the daily limit, with the rest waiting for tomorrow. A day with 20 million due is not deleted at all. Something unusual happened 30 days ago, perhaps an app release that binned photos people meant to keep, and a person must look before anything becomes permanent. The `floor` stops tiny services from tripping the alarm when "usual" is 3 and a busy day brings 12.

A total can hide a disaster that happens to a few. If a bug empties the accounts of 40 people, 320,000 photos more are due, and three times 1.5 million is not in sight. So the same function runs again for each account, with that account's own usual figure, and an account that is about to lose more than half of its photos is held until its owner has answered an email.

Two more defences complete the set. The purger is the only process whose credentials can delete originals at all, and it deletes only names taken from rows that it has claimed, so a bug elsewhere cannot delete anything. And storage keeps *versions*: an overwritten or deleted object stays recoverable for a further 14 days, below anything the application does.

## Gone, and when

Everything so far makes deletion hard. Now take the other side. Somebody deletes a photo because they want it to stop existing, and they have a right to that. Under the General Data Protection Regulation a person can have personal data erased "without undue delay", and must hear what was done within a month. When is a photo really gone? Add up the waiting rooms.

![A time axis in days. In the bin from 0 to 30; purged on day 31; old versions until day 45; the second region until day 45; database backups that still contain the row until day 66](12-gone.svg)
<p align="center">Figure 11: From "delete" to nothing left. The database's own backups are the last to forget</p>

The file is gone after 45 days. The *row*, with the time and place of the photo, survives in the database's backups for 35 days after it was deleted, until day 66. Every protection in the previous section appears in Figure 11 as a delay. That is no accident: a recoverable deletion is one that has not happened yet. The design question is how long each delay should be and whether you can explain it, and the answer belongs in the privacy notice in a sentence that a person can read: "Photos you delete stay in the bin for 30 days. After that it can take up to 36 days until every copy is gone."

People who cannot wait get a button in the bin, "delete now", with the consequence spelled out. It skips the 30 days and nothing else. For the rest there is a faster tool. If every photo is encrypted with its own key, as in "Who can see the photos", then destroying the key makes every copy unreadable at once, in versions and in the second region alike. Facebook's store of 2014 deleted photos in this way, by forgetting their keys. But be careful with the claim. The key lives in a database too, and that database has backups. Erasure by key is only as fast as the backups of the *keys* are short-lived. So the wrapped keys have a small database of their own, whose backups are kept for 7 days and not 35, and the arithmetic of Figure 11 is done again for them.

Copies in caches are easier. Links expire within an hour. Thumbnails at the edge have names that nobody can guess, and are purged when the photo is binned, not when it is destroyed, because a person who bins a photo expects it to vanish from view now.

## When the record and the file disagree

The database says a photo exists, but the file is missing; or a file exists that no row mentions. A nightly job finds both by walking the two listings side by side. Object storage lists keys in sorted order, and the database can produce its keys sorted too, so the job needs no memory beyond the current pair:

```python
def reconcile(table_keys, stored, now, grace=86_400):
    """Walk two sorted listings side by side, the way a nightly check does for one prefix at a time.

    table_keys: the object keys the photo table points at, sorted.
    stored: (key, written_at) pairs listed from object storage, sorted by key.
    Returns rows whose file is missing, and files no row has claimed for longer than `grace` seconds.
    """
    missing, orphans = [], []
    rows, files = iter(table_keys), iter(stored)
    row, file = next(rows, None), next(files, None)
    while row is not None or file is not None:
        if file is None or (row is not None and row < file[0]):
            missing.append(row)
            row = next(rows, None)
        elif row is None or file[0] < row:
            if now - file[1] > grace:
                orphans.append(file[0])
            file = next(files, None)
        else:
            row, file = next(rows, None), next(files, None)
    return missing, orphans
```

At each step the smaller key is the one without a partner. A row key smaller than the current file key has no file: missing. A file key smaller than the current row key has no row: an orphan, unless it was written in the last day, since an upload may be between its two steps. Equal keys match, and both listings move on. Run per user prefix, the job spreads across many workers. A missing file is an incident: the job restores it from the object's versions or the second region, and a person finds out why.

The two listings are not taken at the same instant, and a photo purged between them looks like a missing file. List the table first, then the store, and look again at every difference before believing it. "Sorted" hides a trap as well. The store sorts names by their bytes, while a database may sort text by the rules of a language, in which `a` comes before `B`. Lower-case hexadecimal names avoid the question; otherwise ask the database for byte order.

What about orphans? They are only waste, so deleting them seems harmless, and most designs let the job do it. Keep that thought until the first incident.

### If the whole table is lost

The files are the treasure, but 18 billion objects named `originals/40211/9f2c...` are not a photo album. Without the table nobody can find anything. So each original is stored with a small description beside it: owner, time taken, kind of part. Then the table can be rebuilt from the store alone. At 1,000 names in a page of a listing, a year of photos takes 18 million listing requests, which 200 workers finish within hours. Captions and albums, which live only in the table, are written every night as one file per account under `accounts/{user}/`.

Nobody expects to need this. It is there because a backup whose index is the only map to it has one copy of the map.

## Making it pleasant to look at

People scroll through hundreds of photos at a time, and nobody wants to download 3 MB for each one. After an upload, a queue creates a few smaller sizes. Serve those from a delivery network close to the user. If a small version is lost, it can be made again, so it needs less protection than the original.

| Copy | Size | Made | Used for |
| --- | --- | --- | --- |
| Thumbnail, 256 pixels | about 20 KB | On upload | The timeline grid |
| Screen copy, 1,600 pixels | about 200 KB | On upload | Tapping a photo to view it |
| Original | about 3 MB | Uploaded | Download, printing, zooming in |

The thumbnail makers read from a queue, as in Chapter 5, Work That Can Wait, so an evening rush of uploads only makes the queue longer for a few minutes. They are also the one part of the system that *opens* files from strangers, and picture decoders have a long history of security holes. So they run in a sandbox that can reach the store and nothing else, with limits on time and memory, and with permission to write small copies only. A picture that crashes the decoder three times gets a grey tile and a tick: it is backed up, even if it cannot be drawn.

The timeline is a list that grows at the top while someone scrolls it, which rules out page numbers. With "page 5 is rows 241 to 300", a photo uploaded while the person scrolls shifts every row down by one, and the person sees a photo twice. Reading page 500 also makes the database count through nearly 30,000 rows to find where page 500 starts. A *cursor* avoids both: each page ends with the time and id of its last photo, and the next page asks for photos before that point.

```python
def timeline(db, user_id, after=None, limit=60):
    """One page of a person's photos, newest first, and the cursor for the next page (None at the end)."""
    sql = "select taken_at, photo_id from photos where user_id = ? and state = 'kept'"
    args = [user_id]
    if after is not None:
        sql += " and (taken_at, photo_id) < (?, ?)"
        args += after
    rows = db.execute(sql + " order by taken_at desc, photo_id desc limit ?", (*args, limit)).fetchall()
    return [photo_id for _, photo_id in rows], (rows[-1] if len(rows) == limit else None)


def months(db, user_id):
    """[(month, photos kept)], newest first: the marks beside the scroll bar."""
    return db.execute("select substr(taken_at, 1, 7), count(*) from photos where user_id = ? and state = 'kept'"
                      " group by 1 order by 1 desc", (user_id,)).fetchall()


def end_of_month(month):
    """The cursor from which `timeline` starts at the last photo of 'YYYY-MM'."""
    year, number = int(month[:4]), int(month[5:7])
    return (f"{year + number // 12}-{number % 12 + 1:02}", 0)
```

The comparison `(taken_at, photo_id) < (?, ?)` compares pairs, so two photos taken in the same second are still ordered by id and never skipped or repeated. SQLite reports the plan as `SEARCH photos USING INDEX timeline (user_id=? AND taken_at<?)`: a walk backwards along the index from the cursor, reading little more than the 60 rows it returns, whether the person is on page 1 or page 500.

Nobody scrolls through 40,000 photos to find a summer. They drag the handle at the side, and it must show dates before anything has loaded. That is what `months` is for. For Nell it goes through her 40,000 rows, some tens of milliseconds if they are in memory, once per session, and it needs no table of counts that could drift from the truth. Dragging to August 2019 calls `end_of_month("2019-08")`, which gives `("2019-09", 0)`. That is not a time, but as text it sorts after every moment of August and before every moment of September, and so it is a perfectly good cursor.

The grid must not jump about while pictures arrive, so the page carries each photo's width and height, and the app draws the boxes first. Where do the 300 milliseconds go?

| Step | Milliseconds |
| --- | --- |
| Request to the API and back, over a mobile network | 60 |
| Checking the session, one index walk, signing 60 links | 15 |
| First thumbnail request to the nearest edge and back | 25 |
| 24 visible thumbnails of 20 KB at 20 Mbit/s | 190 |
| Together | 290 |

There is no room for a second round trip, and hardly any for bigger thumbnails: at 30 KB each the page would miss its target by 90 ms. The estimate also shows what does *not* matter. Halving the database's share would save 7 ms.

Signed links and caches get in each other's way. A link that changes every hour is a new address every hour, and an edge that uses whole addresses as keys never hits. The edge should check the signature before serving, and leave it out of the key under which it keeps the picture: in the terms of Chapter 4, the signature decides who may have the answer and does not change the answer. Simpler still, give the session one signed cookie that covers `thumbs/{user}/`, and keep signed links for originals.

## When was it taken?

The timeline sorts by the time a photo was taken, and that is less certain than it sounds. Cameras write the time as their owner sees it on the clock, `2026:08:14 18:02:11`, without saying *which* clock. The field for the difference from UTC was added to the Exif standard only in 2016, and plenty of files lack it. Photos sent through chat programs often have no time at all. And a camera whose battery has been flat believes that it is the first day of its calendar.

```python
from datetime import datetime, timedelta, timezone


def capture_time(written, uploaded, offset=None, home="+00:00"):
    """(UTC time as text, how we know). `written` is the camera's own 'YYYY:MM:DD HH:MM:SS' or None, `offset` is
    its difference from UTC if it says so, `home` the owner's usual one, `uploaded` an ISO time with a zone."""
    arrived = datetime.fromisoformat(uploaded).astimezone(timezone.utc)
    zone, source = (offset, "camera") if offset else (home, "guess")
    try:
        taken = datetime.strptime((written or "") + zone, "%Y:%m:%d %H:%M:%S%z").astimezone(timezone.utc)
        if taken.year < 1990 or taken > arrived + timedelta(days=1):
            raise ValueError("no camera wrote this")
    except ValueError:
        taken, source = arrived, "upload"
    return taken.strftime("%Y-%m-%dT%H:%M:%SZ"), source
```

The photo of 14 August with the offset `+01:00` becomes `2026-08-14T17:02:11Z`, from the camera. Without an offset the owner's home zone is assumed and the answer is marked as a guess. A date of `0000:00:00` or of 2099 falls back to the moment of upload. The limit at the top matters more than it seems to: a photo "from 2099" would sit above everything Nell ever takes, for ever, on every device.

The source is stored with the time, because a guess can be improved. If Nell was in Japan that week, the photos from her phone say `+09:00`, and those from her old camera, which knows no zones, are nine hours off and land among the wrong dinners. When somebody selects the camera's photos and says "these were taken in Japan", every row marked as a guess can be moved. One that came from the camera with its offset is left alone. Original files are never touched. The time in the *row* changes and the bytes do not, or their fingerprint would no longer match.

Sort by UTC, but show the time on the wall where it was taken: "18:02", even when Nell looks at it in Osaka. For that the row keeps the offset too.

## Getting it all back

A backup is a promise about a day that has not come yet. Here is that day. The phone is in the lake, Nell has a new one, and it is evening. Her line at home brings down 50 Mbit/s. What should happen first?

![Bars on a logarithmic time axis: the list arrives in one second, the newest 3,000 thumbnails in ten seconds, all 40,000 thumbnails in about two minutes, the screen copies in 21 minutes and the originals in more than five hours](12-restore.svg)
<p align="center">Figure 12: Nell's evening. Everything can be seen after two minutes, and almost nobody needs the last bar tonight</p>

| What | Bytes | At 50 Mbit/s |
| --- | --- | --- |
| The list | 5 MB | 1 second |
| Thumbnails of the newest 3,000 | 60 MB | 10 seconds |
| All thumbnails | 800 MB | 2 minutes |
| Screen copies | 8 GB | 21 minutes |
| Originals | 120 GB | 5.3 hours |

The order in Figure 12 is the design. After ten seconds she has seen that her daughter's photos exist, and she can breathe out. The app says so in words: "All 40,000 photos are safe. 3,000 are on this phone so far." An app that shows an empty grid and a progress bar tells the same story and lets her fear the worst for five hours.

The last row carries a surprise. Nine-tenths of her originals are more than a year old and lie in the archive class, where a file must be fetched back before it can be read. In S3's cheapest class that takes up to 12 hours, or 48 at the lowest price. So "give me everything" is not a download but a job. It asks for the archived files in bulk, reports when they will be ready, and lets the phone fetch them while it is charging, over several nights. Before starting, ask whether she wants them on the phone at all. Most people mean "I want to see my photos", and those are there.

Every original that comes back is hashed on the phone and compared with its row. It costs nothing, and it is the only check that covers the entire journey, from the first camera roll to the last.

### A thousand Nells

Now a phone maker ships a bad update on a Tuesday, and 100,000 people with an average library of 24 GB start again on the same evening. If each wanted all originals, that would be 2.4 PB, which takes 53 hours at 100 Gbit/s and costs £72,000 to send at £30 a terabyte. Thumbnails first turn it into 16 TB for the first hour. The rest is shaped by the limits from "The first night", run backwards: people with nothing on their phone go before people who are topping up.

### Rehearsing it

The path is used once in three years per person, so on most days nobody would notice if it were broken. Three rehearsals keep it alive, and each finds different faults.

A robot account, on a real phone in a rack, is wiped and restored every night, and its files are compared byte by byte with a list kept elsewhere. That finds a broken release by morning.

Once a month one member of the team restores their own phone from the service, at home, on their own line, and writes down what was confusing. This has no substitute. In the invented history of this service it was how the team learned that the restored photos all appeared to have been taken "today" in one maker's gallery, because the app had set the file's date and not the photo's.

Once a quarter the second region is treated as if it were the only one: an account is rebuilt from its copies, its key and its description files, using nothing from the first region. The first attempt took nine days, seven of which went on finding out who could approve access to the keys.

### Leaving

People who want to go must be able to take everything, and in Europe they have a right to their data in a structured, commonly used format. The export is the same job as a full restore, with a different ending: archives of 10 GB, folders by year and month, the original files unchanged, and one plain file that lists each photo's name, time, caption, albums and fingerprint. The fingerprints let the person check the copy without trusting you. A service that is easy to leave is also easier to join, and an export that works is one more proof that the restore does.

## Paying for it

Most photos are looked at in their first month and hardly ever again. Move older originals to a cheaper, slower class of storage and keep the small versions at hand. The gallery stays quick, and only a full-size download takes longer.

| Class, with illustrative prices | A TB for a month | Reading a TB | 1,000 writes | Catch |
| --- | --- | --- | --- | --- |
| Hot | £20 | nothing | £0.004 | The most expensive to keep |
| Cool | £10 | £8 | £0.01 | At least 30 days; small files billed as 128 KB |
| Archive | £2 | £16 | £0.04 | Hours to fetch; at least 180 days; 40 KB added to every file |

The prices are invented, and the shape of the catches is not: S3's classes for rarely read data have a shortest stay, a smallest billed size of 128 KB or an overhead of 40 KB per object, and a fee for reading. New originals arrive at about 4,560 TB a month (150 TB a day), and hardly any of them ever leaves. The bill each month depends on where the older months live:

```python
def monthly_bills(new_tb, months, prices, cool_after=None, archive_after=None):
    """The storage bill for each month when `new_tb` terabytes of originals arrive every month.

    prices: per terabyte-month for "hot", "cool" and "archive". Data moves to a cheaper
    class once it is `cool_after` or `archive_after` months old; None means never.
    """
    def tier(age):
        if archive_after is not None and age >= archive_after:
            return "archive"
        if cool_after is not None and age >= cool_after:
            return "cool"
        return "hot"
    return [sum(new_tb * prices[tier(age)] for age in range(month)) for month in range(1, months + 1)]
```

In month $m$ there are $m$ months of photos, aged 0 to $m-1$, and each pays the price of the class its age puts it in. With the prices above:

| Policy | Bill in month 12 | Bill in month 24 | Bill in month 60 |
| --- | --- | --- | --- |
| Everything hot | £1,094,400 | £2,188,800 | £5,472,000 |
| Cool after 1 month | £592,800 | £1,140,000 | £2,781,600 |
| Cool after 1 month, archive after 12 | £592,800 | £702,240 | £1,030,560 |

![Monthly storage bills over two years for three policies: everything hot grows fastest, cooling after a month roughly halves it, and archiving after a year flattens it further](12-bills.svg)
<p align="center">Figure 13: The bill grows every month; moving old originals down the classes bends the curve</p>

The bill never stops growing, because photos are never thrown away, but the slope is what you control. Archiving has a cost the table hides: a person who taps "download original" on a photo from 2019 waits hours. The app should say so plainly, and offer the screen copy at once.

### What may go down, and what may not

Is it worth moving the small copies too? The catches decide, and they work per file and not per terabyte.

```python
CLASSES = {      # pounds: a TB for a month, reading a TB, 1,000 writes; the smallest size billed; bytes added to each file
    "hot": (20, 0, 0.004, 0, 0),
    "cool": (10, 8, 0.01, 128_000, 0),
    "archive": (2, 16, 0.04, 0, 40_000),
}


def million_files(size, kind, reads=0):
    """(pounds a year to keep a million files of `size` bytes, each read `reads` times; pounds once to put them there)"""
    month, reading, writing, smallest, added = CLASSES[kind]
    kept = max(size, smallest) + added                                 # bytes billed per file; a million files make TB
    return 12 * kept / 1e6 * month + reads * size / 1e6 * reading, 1000 * writing
```

| A million files for a year, unread | Hot | Cool | Archive |
| --- | --- | --- | --- |
| Thumbnails, 20 KB | £4.80 | £15.36 | £1.44 |
| Screen copies, 200 KB | £48 | £24 | £5.76 |
| Originals, 3 MB | £720 | £360 | £73 |
| Once, to move them there | £4 | £10 | £40 |

Thumbnails would cost three times as much in the "cheaper" class, since each 20 KB is billed as 128. Screen copies save £24 a year for a move that costs £10, so they go cool after three months, when they are rarely opened. For originals the archive pays back its £40 within two months.

The last row has a larger lesson in it. Stores charge for *requests*, and a photo service makes a great many. Copying each day's 50 million originals into the archive class of the second region would cost £2,000 a day in writes alone, £60,800 a month, more than half as much as storing them there. In bundles of a hundred, 300 MB each, the writes fall to £608. The same thought applied to the front door: on Wi-Fi a photo goes up in one request and not in three pieces that are joined and written again. If four photos in five travel that way, 120 million writes a day disappear, about £14,600 a month.

What happens to a bundle whose photos have been deleted one after another? Their keys are gone, so their bytes are noise that costs £2 a terabyte. Once half of a bundle is dead it is rewritten with what remains, and not before its shortest stay is over.

### How many machines

Storage dominates, but somebody has to order the rest. Each line below is a rate, divided by what one core or one machine can do. The abilities are assumptions, to be replaced by a measurement on the first day that you have something to measure.

| Work | Rate at the evening peak | One core does | Cores, with room to spare |
| --- | --- | --- | --- |
| API: start, complete, changes, timeline pages | 6,000 requests a second | 300 a second | 40 |
| Joiners: read, hash twice, write | 6 GB/s, the limit set for imports | 150 MB/s | 80 |
| Thumbnails: decode, shrink twice, encode | 1,700 photos a second | 4 a second | 400 |
| Reading each new photo back once | 1.7 GB/s, spread evenly | 150 MB/s | 20 |
| Copier, reconciler, purger, exports | | | 60 |

Look at the thumbnails. At 4 a second each, 1,700 a second would need 425 cores, and the imports of an ordinary day another 46. The plan has 400, on purpose. For three hours in the evening the queue grows by about 100 photos a second, which makes 1.1 million by the end, and after the peak it is empty within a quarter of an hour. The imports wait in their queue until then and have the night. Nobody is told that a photo is safe because of its thumbnail, so nobody is misled by a grey tile. The joiners are the opposite case. Behind them people wait for a tick, so they are sized for the peak and beyond.

For the database, speed is not the question. A peak of 1,700 photos a second with two or three small transactions each is some 5,000 a second, which three or four machines could carry. Size decides. A year of rows is 18 TB, about 27 TB with indexes. If a part is damaged, it must be back within two hours, and a restore that reads 300 MB/s moves 2.2 TB in that time. So no part may grow beyond about 2 TB, which means 16 parts at the end of the first year and 32 at the end of the second. Chapter 6 describes how rows move to new machines while the service runs. The number of machines follows from a promise about a bad day, and on a good day most of them are bored.

### The whole bill

![Horizontal bars for month 12: originals 593 thousand pounds, people 112, second region 110, requests 73, screen copies 46, database 30, delivery 18, thumbnails 15, computing 9](12-bill-parts.svg)
<p align="center">Figure 14: About a million pounds in month 12, at this chapter's prices. More than half is one line</p>

| Month 12 | Working | £ a month |
| --- | --- | --- |
| Originals, first region | Cool after a month | 592,800 |
| Team | 14 people at £8,000 | 112,000 |
| Originals, second region, in bundles | 12 × 4,560 TB × £2, and writes | 110,048 |
| Requests | A day: 150 million pieces, 50 million originals and 150 million small copies written, 100 million files moved to cool | 72,960 |
| Screen copies | 10 TB a day, cool after three months | 45,600 |
| Database | 16 parts × 3 machines × £620 | 29,760 |
| Delivery | 20 TB a day at £30 | 18,240 |
| Thumbnails, both regions, hot | 1 TB a day | 14,592 |
| Joining, thumbnails, API | 600 cores at £15 | 9,000 |
| Together | | 1,005,000 |

That is ten pence a month for each of the 10 million people. (Requests are counted before the saving above, and videos and imports are left out.) If one person in twenty pays, each of them carries nineteen others, and £2 a month just about covers it.

Two consequences are worth taking to a planning meeting. The income comes late. At 15 MB a day a free account of 15 GB is full after a thousand days, so for almost three years nobody who joins today has a reason to pay. And the cost is a promise. If growth stops tomorrow, the £592,800 does not go away; nor does it if the company does. Anyone who offers storage "for ever" at a price per month is promising that disks go on getting cheaper, and somebody should write down what happens if they do not.

What about the database? It holds a thirtieth of a percent of the bytes and costs 3% of the bill, and it would be the wrong place to save. As for the team, looking after what already exists takes most of its time: repairs, restores, upgrades, and people who write in about a photo they cannot find.

## Who can see the photos

"Showing somebody a stranger's photos would finish us." What stands between that sentence and an ordinary bug?

**One place where permission is decided.** A link is signed only after the API has checked that the photo's row belongs to the person asking, or to an album they are in. Everything after that trusts the signature. So the check lives in one function, that function takes the photo's row and the session and nothing else, and no other code holds the signing secret. The build has a test which signs in as two people and asks, for every call in the API, for the other one's ids. Chapter 4 tells what happens to a site without it.

```python
ALBUMS = """
create table if not exists album_photos  (album_id integer, photo_id integer, primary key (album_id, photo_id));
create table if not exists album_members (album_id integer, user_id integer, primary key (album_id, user_id));
create index if not exists albums_of_photo on album_photos (photo_id);
"""


def may_see(db, person, photo_id):
    """The one place that decides. The owner sees kept and binned photos; album members see kept ones."""
    return db.execute(
        "select 1 from photos p where p.photo_id = ? and (p.user_id = ? and p.state != 'purging'"
        " or p.state = 'kept' and exists (select 1 from album_photos a join album_members m using (album_id)"
        " where a.photo_id = p.photo_id and m.user_id = ?))", (photo_id, person, person)).fetchone() is not None
```

It answers "no" for a photo that does not exist, so a caller cannot learn from the reply whether id 5121 is somebody's. Albums are split by album and photos by owner, so in production the two halves of this question are asked in two places. It is still one function.

**Names that nobody can guess.** Object names contain a fingerprint and an upload number, and thumbnails a random part. A name is no protection by itself, since names end up in logs, but it turns a mistake in the permission check into a leak that needs luck as well.

**Encryption at rest,** which deserves a closer look, because it is often bought as a tick in a box. If the store encrypts everything with one key and decrypts for anybody who can read, it protects against stolen disks and nothing else. Give each photo its own key, and wrap the keys in layers.

![Three layers. A master key in a key service wraps ten million owner keys; each owner key wraps that person's photo keys; each photo key encrypts one file. Beside each layer stands what destroying or replacing it does](12-keys.svg)
<p align="center">Figure 15: Keys in layers. Replacing the master key rewrites ten million small records and not one photo</p>

The toy below has the right shape and the wrong cipher. Python's standard library contains none, so a stream is made from SHA-256. Never use it for anything real: use AES-GCM from a maintained library, and a key service for the master key.

```python
import secrets


def _stream(key, nonce, length):
    blocks = (hashlib.sha256(key + nonce + n.to_bytes(8, "big")).digest() for n in range(length // 32 + 1))
    return b"".join(blocks)[:length]


def seal(key, data):
    """Encrypt and sign. For study only."""
    nonce = secrets.token_bytes(16)
    hidden = bytes(a ^ b for a, b in zip(data, _stream(key, nonce, len(data))))
    return nonce + hmac.new(key, nonce + hidden, hashlib.sha256).digest() + hidden


def unseal(key, sealed):
    nonce, mark, hidden = sealed[:16], sealed[16:48], sealed[48:]
    if not hmac.compare_digest(mark, hmac.new(key, nonce + hidden, hashlib.sha256).digest()):
        raise ValueError("wrong key, or the data was changed")
    return bytes(a ^ b for a, b in zip(hidden, _stream(key, nonce, len(hidden))))


class KeyCabinet:
    """A master key wraps one key per owner, and that wraps one key per photo."""

    def __init__(self, master):
        self.master, self.owners = master, {}                  # owner -> wrapped key

    def _owner_key(self, owner):
        if owner not in self.owners:
            raise KeyError(f"no key for {owner}")
        return unseal(self.master, self.owners[owner])

    def join(self, owner):
        self.owners[owner] = seal(self.master, secrets.token_bytes(32))

    def lock(self, owner, photo):
        """(the photo's key, wrapped, for the key table; the encrypted photo, for the store)"""
        key = secrets.token_bytes(32)
        return seal(self._owner_key(owner), key), seal(key, photo)

    def open(self, owner, wrapped, sealed):
        return unseal(unseal(self._owner_key(owner), wrapped), sealed)

    def new_master(self, master):
        """Replace the master key: every owner's key is wrapped again, and no photo is touched."""
        self.owners = {owner: seal(master, unseal(self.master, key)) for owner, key in self.owners.items()}
        self.master = master

    def forget(self, owner):
        """Every photo of this owner becomes unreadable, in every copy that exists."""
        del self.owners[owner]
```

What does the layering buy? Somebody who copies the store has noise. Somebody who copies the database has wrapped keys. Reading a photo takes the store, the database and the key service together, and the key service keeps a log of every unwrapping that the first two cannot edit. Changing the master key, which good practice asks for every year or so, rewrites 10 million records of a hundred bytes, 1 GB, where re-encrypting the photos would mean 55 PB. And deleting a photo or an account can be done by forgetting 32 bytes.

It buys one danger too. Keys are now a single thing whose loss destroys everything, all copies at once, however many regions hold the photos. An incident below turns on exactly that.

Who does the sealing and unsealing? The phone. It receives the photo's key together with the upload number and sends sealed pieces, and the digests that the store checks are those of the sealed bytes. On the way back the API hands out the key along with the link. The thumbnail makers and the checker ask for keys like anybody else, and the log shows it. The earlier listings leave this out, to show one thing at a time. Thumbnails and screen copies are different, because the edge must serve them to browsers. They rely on the store's own encryption, and a purge deletes them directly, which is easy, since they lie in no bundle.

**Fingerprints are personal data.** A SHA-256 does not reveal a photo, but it answers the question "does this person have this file?" for anybody who has the file. Whoever obtains the table and a leaflet that was passed around a demonstration can find out who kept a copy. So what the row stores is not the plain digest but a keyed one, an HMAC under the owner's key, which the phone computes as well. Within the account it works just the same. Across accounts, equal files have different fingerprints, which also makes it impossible for a later colleague to switch on the cross-account duplicate check without noticing what it gives away.

### People, not packets

Most harm to privacy is done by somebody who is allowed in, or used to be.

*Sharing gives away the place.* A photo of a birthday carries the coordinates of the house. Copies served to an album leave out the location unless the owner turns it on for that album, and the original, which contains it, is offered to members only under the same switch.

*A couple separates.* One of them still has the old tablet, signed in. The account page lists every device with the time and town of its last visit, and one button signs out all others. Because links live for at most an hour, "removed from the album" means what it says within the hour. A copy that somebody has already saved is beyond reach, and the app says so instead of pretending.

*A thief has the password.* The first thing to protect is the bin. After a password reset or a sign-in from a new device, "delete now" and emptying the bin are switched off for 14 days, and every device gets a message when more than 200 photos are binned at once. Reading cannot be undone, but destroying can be delayed.

*Support staff.* Nobody at the company needs to see a photo to answer a letter about one. The support tool shows counts, dates, sizes and states. Opening an account's photos takes the owner's consent or a legal order, two people, and a key-service entry that the owner can see.

*The owner dies.* Families ask, and they ask on terrible days. Decide beforehand what proof you need and what you hand over, let people name an heir in the settings, and do not leave it to whoever is on support that morning.

## Three designs turned down

### Make it a mirror

The simplest product keeps a folder on the phone and a folder in the cloud the same. One idea instead of two, no "backup" and "library", no change numbers for a list beside a camera roll. Several well-known products work like this, with a bin for mistakes, and for people with several devices it is pleasant: a photo deleted here is gone there.

Then somebody frees space by deleting 9,000 photos. In a mirror that is a request to delete them everywhere, and the bin gives them 30 days to notice. The product manager's third of all users do this in the first week. A mirror can add a separate command, "remove from this phone only", and then it has two kinds of deletion, and people must understand the difference at the moment when they understand it least. We decided that the phone's camera roll and the backup are two things and look like two things. The cost is a question we hear every week: "I deleted it, why is it still there?" It is the better question to be asked.

### One store of pieces for everybody

If two people have the same file, keep it once. Suppose 3% of all bytes occur in more than one account: forwarded videos, pictures from the news. (The share is a guess; measure your own.) That is worth 3% of £592,800, about £17,800 a month, or two engineers.

Against it stands the leak described under "Have you got these forty thousand?". There is more. Deleting becomes a question about everybody: a piece may go only when its last owner has gone, so the purge race has as many actors as the file has owners, and a wrong count destroys a photo for all of them. Owner keys become impossible, since a shared file cannot be encrypted under one person's key, and with them goes fast erasure. And one bug that until now could harm one account reaches across thousands. Seventeen thousand pounds do not buy that risk back.

### Keys that only the phone has

Encrypt every photo on the phone with a key that never leaves the owner's devices. The service stores noise. No employee, thief or court order gets a picture from it. This is the strongest answer to "who can see the photos", and it deserves better than a shrug.

What would it change? The phone must make the thumbnails and screen copies, and upload 7% more. The web timeline needs the key in the browser. Searching by content, repairing a badly made thumbnail, and noticing that a new phone model writes broken files all become impossible on the server. Those are inconveniences. The real difficulty is the promise. Say one person in 200 loses, in any given year, every device and the paper with the recovery code. That is 50,000 people a year whose photos are safe, perfectly replicated, and unreadable for ever. The target was fewer than one photo.

So it is not the default. It is offered as a choice, to people who understand what they are choosing, and it cannot be switched on before a recovery method has been set up and *used once*. Apple treats its own version for its photo library in much the same way: it is off until you turn it on, and first you must set up a recovery contact or a recovery key, because Apple could not help you afterwards.

## When things go wrong

| Failure | How you notice | What happens |
| --- | --- | --- |
| The connection drops mid-upload | The phone's request fails | It asks which pieces are missing and sends only those |
| A piece arrives damaged | Its fingerprint does not match | Refused; the phone sends it again |
| The phone never hears the reply to `complete` | It retries | Same row, same photo id |
| Storage write fails | `complete` raises | No row, no confirmation; the phone retries later |
| A crash after the bytes, before the row | Reconciliation finds an orphan | Set aside, then deleted; the phone's retry stores it properly |
| A row with no file | Reconciliation, or a failed read in the checker | Restored from versions or the second region; investigated |
| A bad release bins millions of photos | The purge 30 days later is far above usual | `plan_purge` holds it; photos restored from the bin |
| The key service is unreachable | Unwrapping fails | Uploads wait; browsing goes on, since small copies do not need it; nothing is confirmed |
| The thumbnail queue backs up | Queue age rises | Timeline shows placeholders; uploads are unaffected |
| A region is lost | Storage health alarms | See below |

The last row needs more than a cell. Suppose the first region is dark at 19:00 on a Sunday. What does each person see?

The second region has every original more than a few minutes old, in archived bundles, and the thumbnails, ready to serve. It has a follower of the database. So the timeline works at once, with small pictures. Screen copies were never sent there, to save £45,600 a month, so tapping a photo shows the thumbnail enlarged and a sentence. New uploads are accepted, because phones are full of photos that exist nowhere else, and they get a tick that is honest: one region, as always. Originals take hours, as the archive does.

And the photos whose ticks were given in the last few minutes, before the copy went across? Their rows may be missing in the follower too. Those phones still hold them, since nothing younger than a day is ever offered for deletion. Within a day the phones' weekly comparison, brought forward for everybody, finds the gap and fills it. The rule about settled photos was made for bugs, and it turns out to pay for the loss of a region as well.

## Four incidents

These are invented, and assembled from things that commonly go wrong. In each, compare what people believed with what was true.

### The sweep after the restore

One of the sixteen parts of the photo table was damaged by a faulty disk controller on a Tuesday at 14:00. The nightly backup was good. The change log that should have covered the hours since had not been archived since 02:00, and nobody had noticed.

| Time | Event |
| --- | --- |
| Tue 15:40 | The part is running again, as it was at 02:00. Rows for 1.2 million photos are missing |
| Tue 16:00 | The team decides: the files are all in the store, and the phones will send what is missing |
| Wed 23:00 | The reconciler runs as every night. It finds 1.2 million files without a row and deletes them. The run on Tuesday night had spared them, since they were less than a day old |
| Thu 09:30 | Support has 60 letters: "Tuesday morning is gone" |
| Thu 11:00 | Somebody sees that storage *shrank* by 3.6 TB in the night |

*Believed:* the files are safe, so there is time. *True:* the files were safe for 33 hours. A phone that has been told "backed up" does not ask again, so nothing was sent. And the reconciler had been built to clean up after crashes, where a file without a row means an upload that was never confirmed. After a restore the same sight means the opposite: a confirmed photo whose row has been lost. The job could not tell the difference, and it had been given the right to delete.

![A time axis from Tuesday 02:00 to Friday 18:00. The table goes back to 02:00; confirmed photos have files but no rows; on Wednesday night the sweep deletes the files; versions keep them for 14 days; on Friday files and rows are back](12-sweep.svg)
<p align="center">Figure 16: A job that cleans up after crashes meets a table that has lost its memory</p>

*The way back.* The store kept old versions for 14 days, so 1.2 million deletions were undone by Thursday evening. The descriptions stored beside each file gave the owner and the time, and the rows were rebuilt from them on Friday. Nothing was lost. Two different defences had been needed, and one of them had been added to the design in a review where somebody asked whether it was worth the money.

*Changed afterwards.* The reconciler lost its right to delete. It moves orphans to a prefix of their own for 30 days, and its nightly number goes through `plan_purge`: 4,000 is usual, and 1.2 million would have been held. A restored database starts with every background job switched off, and the reconciler's first run only reports. The age of the archived log has an alarm.

There was a smaller bug behind the big one. The restored part handed out change numbers that had already been used on Tuesday. A tablet that knew number 912 of an account now at 900 was told to start again, as `changes_since` does. But an account that had made twenty changes since was at 920, and its tablet asked for "everything after 912" and never heard of the first twelve. So a device's cursor is now a pair: a number for the *history*, raised by hand after every restore, and the change number within it. A cursor from another history starts again.

### The small originals

Release 7.2 of the app tidied up the code that reads photos from the phone. The new code used the convenient call, the one that returns a picture to show. For photos whose originals were in the phone maker's cloud, that call returned what was on the device: 2,048 pixels wide, some 400 KB.

Everything was green. The phones hashed what they had been given, the store checked it, the reader compared it the next day. For 23 days, a million photos a day were backed up perfectly in the wrong size.

*What gave it away* was money. A colleague who prepared the monthly forecast asked why storage was growing 2% more slowly than photos were.

*Believed:* the fingerprint proves that we have the photo. *True:* it proves that we have the file we were handed.

Most of the originals still existed in the makers' clouds, and release 7.4 fetched them. For about 90,000 photos it was too late, because people had pressed "free up space" and then tidied up elsewhere. They were told, by name of photo and date, with an apology and without the word "some". That was hard to insist on, and it was right: a backup service that is vague about a loss has lost the rest as well.

*Changed afterwards.* The agent compares the file's own width and height with what the phone says the original has. "Settled" requires it. New releases go to 1% of phones for three days, and the distribution of file sizes per phone model is compared with the week before, automatically, before the other 99% get it.

### The key nobody was using

A security review listed all encryption keys by the date of their last use. One had not been touched for 104 days. It had no description. An engineer scheduled it for deletion, with a waiting time of 7 days, the shortest the key service allowed.

It was the key that wrapped the bundles of the second region written before May. In May the copier had moved to a new key, as planned. After that nobody read an old bundle, because the first region was fine.

On the sixth day a new job, three weeks old, which reads a hundred random photos from the second region every night, failed on 61 of them with "key pending deletion". The person on call cancelled the deletion with 20 hours to go.

*Believed:* unused means not needed. *True:* a backup's key is unused *because* it is a backup's. Seven months of originals in the second region stood one working day away from being noise, on disks in perfect health.

*Changed afterwards.* Keys carry a description of what they protect and the name of a person. The shortest waiting time is set to 30 days, by a policy the engineers cannot change alone. And every generation of every key is used once a night, on purpose, by the job that caught this. A thing that is never exercised cannot be told apart from a thing that is not needed.

### The rule without a prefix

Finished exports are deleted after 7 days by a lifecycle rule in the store. When the configuration was moved into templates, the rule's prefix, `exports/`, came from a variable whose name was misspelt in one place. The template tool put in nothing. In this store, as in S3, a rule with an empty prefix applies to every object in the bucket, and the originals lived in the same one.

At 01:00 the store began to expire everything older than a week. At 02:40 the alarm for "originals that cannot be read" went off. At 03:05 the rule was gone. By then 5.4 thousand million originals were marked as deleted.

`plan_purge` never saw any of it. The purger was slow and suspicious, and right beside it stood a far more powerful deleter with no suspicion at all.

Because the bucket kept versions, an expired object was hidden and not destroyed, and removing the mark brought it back. At 15,000 marks a second that took a little over four days. The versions would have been cleared after 14. Browsing never stopped, since the small copies were in another bucket, and customers noticed only that some downloads failed that week.

*Changed afterwards.* Originals moved to a bucket of their own, where no expiry rule may exist and the permission to add one belongs to two people together. Any change to a rule prints how many objects it would touch today, and a number above a million stops the deployment. The team also made a list, one page long, of everything that is able to delete an original. It had six entries. Everybody had believed it was one.

### What they share

In none of these did a disk fail. Twice something was deleted by a job that was doing what it had been written to do, once a check confirmed the wrong thing, and once a defence was about to vanish because it had never been needed. The remedies resemble each other too: a delay between the decision and the damage, a count that somebody compares with yesterday's, and regular use of whatever is only there for emergencies.

## Watching it

| Measure | Why | Alarm when |
| --- | --- | --- |
| Backup lag: time from a photo being taken on Wi-Fi to its tick | The promise, as people feel it | The 95th percentile passes 1 hour for a day; a person is woken at 6 |
| Uploads started but never completed, by app release | Broken clients or networks | Above 1.5 times the previous release after a day |
| Fingerprint mismatches at `complete` | Phones or storage corrupting data | Above the usual trickle for that phone model |
| Average size per photo, by phone model and release | The wrong file is being read | A change of more than 5% in a week |
| Photos that read back wrong | Silent damage | Any |
| Rows without files; files without rows | The record and the store disagree | Any missing file; orphans above three times the usual |
| Photos due for purge, against usual | A deletion bug | `plan_purge` holds |
| Bytes stored, against photos counted | Something is deleting, or nothing is | The two drift apart by 1% in a week |
| Photos not yet in the second region | A window in which one fire is enough | The oldest is more than 1 hour old |
| Oldest unarchived piece of the database's log | How much a restore would lose | More than 5 minutes |
| Thumbnail queue age | Browsing freshness | Over 10 minutes |

Several rows would have caught one of the incidents, and that is where they came from.

The first measure hides something. Backup lag is computed from photos that arrive. A phone that has stopped uploading altogether, because its permission was withdrawn in a system update or the app was put to sleep, sends no lag at all, and the graph looks better without it. So the server also counts accounts that used to send photos and have been silent for 14 days, compares that with last month, and the app is woken by a notification that says: "Your last backed-up photo is from 2 August. Open the app to continue." It is the commonest way in which a backup fails, and no part of the system is broken when it happens.

### The first fifteen minutes

It is 03:10 and the alarm says "photos that read back wrong: 3". The person who wakes up knows nothing yet. What should the page in front of them say?

*First, stop everything that deletes.* One switch holds the purger, the reconciler's clean-up, the lifecycle rules and the exports' tidying, and it is safe to press on a mere suspicion, because all of them can be a day late without anybody noticing. Almost any other first action, a restart, a rollback, a "quick repair", can destroy evidence or spread the damage. This one buys time and costs nothing.

*Then find what the three have in common.* The same joiner, the same hour, the same release, the same phone model, the same region of the store? The checker writes all of that beside each bad result, since at 03:10 nobody will want to assemble it. Three photos from three years ago on one shelf of the store are a disk. Three photos from yesterday, all through one release of the joiner, are the beginning of something.

*Then ask how many.* Read ten thousand photos that share the property. If one in a hundred is bad and the release has been out for nine hours, some 190,000 photos are affected. Most of them are still on phones, because nothing younger than a day may be freed. Withdraw "settled" for that group at once: another switch that is safe to press.

*Repair last,* in daylight, from old versions, from the second region or by asking phones to send again. A wrong repair at four in the morning is how three bad photos become three million.

The order matters more than the speed. Stop, compare, count, repair. Chapter 7, When Things Fail, treats nights like this in general; what is special here is only that the first step is so cheap.

### What wakes a person

What wakes a person at night? Photos that cannot be read, a missing file, a held purge, an unreachable key service, and lag. The rest waits for morning. A delay is built into every deletion in this design, and one of its benefits is that nobody has to be woken for one.

## Moving a service that already has photos

Suppose you inherit the simple version: one bucket, one region, names that are reused, a purger that deletes without claiming. It holds 55 PB and gains 150 TB a day. How do you get to the design above without a day on which photos are less safe than before?

| Step | What changes | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Turn on versions | Deleted and overwritten objects stay for 14 days | At once: deleted photos kept for 14 days are a thousandth of the store, and every later step is protected | Turn it off |
| 2. Fresh names | New uploads get the upload number in the name; old names stay as they are | A week without failed reads | Old code, which reads any name from the row |
| 3. The purger claims | State `purging`; the purger stops deleting by computed name | Deletions per day unchanged | Stop the purger. The bin only grows |
| 4. Second region, new photos | Copied from today on | The oldest uncopied photo stays under an hour for a month | Switch off the copy |
| 5. Second region, the past | 55 PB, newest first | Every name on one side is on the other, and a sample reads back | Pause it |
| 6. Prove it | An account is rebuilt from the second region alone | It works twice, by different people | None needed |
| 7. Say it | "Settled" begins to mean two regions | | |

The names in step 2 are the pleasant surprise. Since every read takes its object's name from the row, old and new names live side by side for ever, and nothing has to be renamed. That is the reward for never letting any code *compute* a name except at the moment of upload.

Step 5 is the long one. At 100 Gbit/s, 55 PB takes 51 days, and the everyday stream takes 14 of those 100. Go newest first, since new photos are the likeliest to exist nowhere else, and expect to pay for reading: if most of the old photos already lie in the cool class, £8 a terabyte comes to some £400,000. The step also reads every original back, most of them for the first time since they were written. Budget a week for what that turns up.

Step 7 looks like paperwork, and teams reverse it: the wording changes on the day the project is announced. Until step 6 has been done twice, the old promise is the true one.

## From one family to millions

| Stage | Numbers | Design |
| --- | --- | --- |
| A small app | 10,000 people, 4.5 TB a month | One database; one bucket with versions and a copy in a second account; thumbnails made by the API server after upload |
| Growing | 1 million people, 15 TB a day | Uploads by signed links; a thumbnail queue and workers; a delivery network; lifecycle rules to cool storage |
| Large | 10 million people, 150 TB a day | Photo table split by user id; bundles in a second region; reconciliation, checking and purging as separate jobs with their own limits |

What must be there from the first day, even for 10,000 people? The commit order, fingerprints, the bin, versions and one copy that the everyday login cannot delete. Together they are perhaps a week's work, and none of them can be added after the loss they would have prevented. Splitting, bundles, joiners and regional rehearsals can wait.

### Ten times larger

At 100 million people the design keeps its shape, and one decision comes up again: rent the store, or build it? In month 12 the first region's originals would cost £5.9 million a month. Suppose disks, machines, buildings and power come to £1.50 for a usable terabyte a month at 10+4, and a store of one's own needs 40 people more, at £8,000.

| | 10 million people, 55 PB | 100 million people, 550 PB |
| --- | --- | --- |
| Renting, originals in one region | £592,800 | £5,928,000 |
| Owning: equipment | £82,500 | £825,000 |
| Owning: people | £320,000 | £320,000 |
| Owning, in all | £402,500 | £1,145,000 |

On paper owning is already cheaper at the smaller size. I would still rent there. The £190,000 a month saved has to pay for a building project, for the years in which both stores run, and for being beginners at the one thing the service must never get wrong. At ten times the size the saving is £4.8 million a month, and the question answers itself. The numbers are invented; the way the cost of people stays flat while everything else multiplies is not.

### A hundred times

At a billion people it stops being one service. Laws and distances ask for photos to be kept near their owners, so each account gets a home region, chosen when it is opened and stored in a small directory that is copied everywhere. Everything in this chapter then runs once per region. Two new problems appear at the seams. People move, so there must be a job that carries an account from one home to another while its owner goes on taking photos: copy, follow the change numbers until they meet, switch the directory, wait 30 days, delete. And albums have members in several regions, so an album lives in its creator's region, and its pictures are fetched from there and kept at the edge.

## A mock interview

The interviewer changes the setting, as good ones do. The candidate has 45 minutes and a whiteboard. Comments on the conversation stand in quotes.

**Interviewer:** I look after a co-operative of 900 wedding photographers. They shoot on a Saturday, come home at midnight with full cards, and want to reuse the cards. Twice last year somebody lost a wedding. Design something so that it cannot happen again.

**Candidate:** What happened, the two times?

**Interviewer:** Once a laptop was stolen from a car on Sunday morning, with the only copy. Once somebody wiped a card on Monday believing that it had been copied. It had been, all but the last folder.

**Candidate:** So one loss was a missing second copy, and the other was a false belief that a copy was complete. I'd like to treat them separately. How big is a wedding?

> A strong opening. The question was not "how many users?" but "what went wrong?", and the two answers already point at two different parts of the design.

**Interviewer:** Three thousand raw files of about 50 MB. The line at home sends 20 Mbit/s, on a good day.

**Candidate:** Then a wedding is 150 GB, and at 20 Mbit/s it takes 16.7 hours. If they start at half past midnight, the last file arrives after five on Sunday afternoon. That's before Monday, but only just, and with a second photographer at the same wedding it's 33 hours and it does not fit. I'd say that now, because no server design can fix it. How many weddings are there?

**Interviewer:** About 35 per person and year. On the busiest Saturday some 700 in total.

**Candidate:** Per year 31,500 weddings and 4.7 petabytes. On the busiest weekend 105 terabytes, and if they come in over 36 hours, 0.8 GB a second. So it's a system with few users, big files and a violent weekly rhythm. Requests are nothing: about a hundred a second with 8 MiB pieces. I'll spend my time on the promise, on the line, and on "all but the last folder".

**Interviewer:** Go on.

**Candidate:** First the line. The photographer needs the bytes elsewhere before Monday, and I can't make 150 GB smaller without touching the originals. But a raw file normally contains a finished JPEG that the camera made for its own display. Say 2 MB each. For the whole wedding that's 6 GB, which is 40 minutes. So the agent sends all the previews first. At ten past one in the morning, a printable version of every picture is in another building. The raws follow until the afternoon.

**Interviewer:** A preview isn't the original.

**Candidate:** No, and the app must not pretend it is. I'd show two states per picture: "a good copy is safe" and "the original is safe". Only the second allows a card to be wiped. But think of the stolen laptop on Sunday morning at nine. With raws only, half the wedding is gone. With previews first, the couple gets an album of every picture. It turns a catastrophe into a disappointment.

> This is the best moment of the interview. The candidate noticed that value is not spread evenly over the bytes. The chapter's version of the same idea is newest first, and thumbnails before originals in a restore.

**Interviewer:** I like that. Now the second case, the last folder.

**Candidate:** There, every file that was copied was copied correctly. What was missing was the knowledge that something was missing. So the unit can't be the file. When a card goes into the reader, the agent first lists it: every name, size and, as it reads, fingerprint. That list is uploaded before any picture, as a *manifest* of the card. From then on the server knows what it does not have. The screen shows one line per card: "Card 3: 812 of 1,040 originals safe. Do not wipe." It turns green when the manifest is complete, and at no other time.

**Interviewer:** What if the agent crashes while listing?

**Candidate:** Then there's no manifest, and a card without one is shown as unknown, in red. The dangerous thing would be a partial list that looks complete. So the list goes up in one request with its own count and fingerprint, and it's either there or not.

**Interviewer:** They could still wipe a card that says "do not wipe".

**Candidate:** Yes. I could have the agent write-protect it logically, but the camera would ignore that. I think we have to accept it, and make it rare. One more thing would help: a phone notification on Sunday evening if any card from Saturday is not green. People wipe cards on Monday, so Sunday evening is when a warning is useful.

> Good judgement about what software can and cannot enforce. It would be stronger still with a number: how many cards are typically not green on a Sunday evening, and is somebody going to ring those photographers?

**Interviewer:** Draw me the server side.

**Candidate:** It's small. The agent asks an API for signed links and sends pieces of 8 MiB directly to an object store. When all the pieces of a file are there, the store joins them, a worker reads the result once and compares the whole fingerprint, and then a row is written: photographer, wedding, card, name, size, fingerprint, state. The order is bytes, check, row, green. One database is plenty: 94 million rows a year, a few dozen writes a second at the worst. With a follower for safety. I'd not split anything.

**Interviewer:** Why check it again, if every piece was checked?

**Candidate:** The pieces prove that each part arrived. The whole proves that they were joined in the right order and that none was swapped. It costs one read of the file, in the same data centre.

**Interviewer:** Is one store enough? You've said "safe" several times.

**Candidate:** For disks, yes. Against our own mistakes and a lost region, no. I'd copy every original to a second region under a different account that our software may add to but not delete from. "Green" means it's in the first region and checked. For wiping the card, hmm. I would ask you. Waiting for the second region costs perhaps another half hour.

**Interviewer:** They're wiping on Monday anyway.

**Candidate:** Then green waits for both. It costs nobody anything.

> Exactly the right way to settle it. The stricter promise was cheap *here*, because of a fact about people's habits. In the phone service, the tick comes earlier and the permission to delete comes later.

**Interviewer:** The co-operative keeps a wedding for one year after delivery. What does it cost?

**Candidate:** They edit for perhaps six weeks and need the raws quickly, so say two months in a cool class and ten in an archive. I'll assume £10 and £2 per terabyte and month. In a steady state we hold a year, 4,725 terabytes. A sixth of it cool is £7,875, and the rest in the archive is the same again, £7,875. The second region, all archive, is £9,450. Together £25,200 a month, £28 for each member. Request fees hardly matter with files this large.

**Interviewer:** A member says that's a lot for photos nobody looks at.

**Candidate:** They deliver maybe 600 of the 3,000. If we kept only the delivered raws after three months, storage falls by well over half. But that's deleting originals on a rule, and I'd like the photographer to press the button for each wedding, with the pictures in front of them. And there should be a bin behind it.

**Interviewer:** And when the year is over?

**Candidate:** A letter a month before, one a week before, then 30 days in the bin, then a purge that runs slowly. If on some day ten times the usual number of weddings is due, the purge stops and a person looks. The year should be counted from the date of delivery that the photographer entered. If they never entered one, nothing is deleted.

**Interviewer:** Last one. In June I get a call: forty pictures are missing from a wedding in May, the cards are long wiped. What do you do?

**Candidate:** I look at the manifests. Either the forty are on one, and then we have a row that says what happened to each, or they're not on any. That would mean a card was never put into the reader. The names on a card are numbered, so I can also look for a gap in the numbers between two cards. It won't bring them back. But today nobody could even answer the question.

**Interviewer:** What would you want to add with more time?

**Candidate:** A rehearsal. Every month, take one random wedding from the second region and open every raw in it. I've talked for forty minutes about storing and not once about getting anything back, and that is what they're paying for.

> The candidate would pass. Two things were missing. Nobody asked who may see the pictures, although couples, second photographers and assistants all will; a sentence would have shown that it was not forgotten. And the agent on the laptop was trusted without question: it reads the files from the card, and if it read them wrongly, every fingerprint after that would agree. Reading the card twice, once to copy and once to compare, is the answer.

## What to say in an interview

Lead with the promise: "Once it says backed up, the photo must survive anything, including our own bugs." Then split bytes from records, make uploads resumable and send them straight to storage, define the commit order, and find duplicates by fingerprint within one account only. Give the sizes: 50 million photos, 150 TB a day, and a bill that never shrinks.

Spend real time on the defences against software and human error, because copies alone do not stop a bug. Name the bin, the claim before the delete, object names used once, versions, and a second region that your own software cannot delete from. If the interviewer gives you room, draw the four steps of the purge race. Few candidates have it ready, and it shows that you think about two actors and not one.

Finish with the way back, which most people forget: what a new phone shows in the first ten seconds, and how you know that the restore works today.

If you have only ten minutes, say the promise, the order of the commit, and what each copy protects against. Leave out piece sizes, codes and classes unless you are asked.

## Questions an interviewer may ask you

**Someone wants to leave and take everything with them. How would you prepare 200 GB for download?**
As a background job, never inside a request. The job lists the account's photos, asks for archived originals to be restored in bulk, and packs them into archives of 10 GB each, written to a temporary bucket that deletes itself after 7 days. The person gets an email with 20 signed links. Downloads support resuming from a byte offset, because 200 GB on a 100 Mbit/s connection takes about four and a half hours.

**A person edits a photo on their phone. What is stored?**
A new file with a new fingerprint, kept as a new version of the same photo. The original stays, so "revert to original" works, and the timeline shows the newest version.

**How do videos change the design?**
They are twenty times larger on average, so pieces become 8 MiB, uploads wait for Wi-Fi, and resuming matters more. Browsing needs a short preview and a streaming copy, made by a separate, slower queue, because converting a video takes minutes. One video of an hour can also hold up a hundred photos in the phone's own queue, so photos go first.

**How do shared albums work without copying photos?**
An album is a table of photo ids with a member list. Members see the same stored files; when the app asks for a link, the server checks album membership before signing it. Leaving an album removes access; no files move. If the owner bins a photo, it disappears from the album, and members who want to keep it must save it to their own account beforehand, which is a real copy counted against their own space.

**Why not delete from the backup when the phone deletes?**
Because people delete photos from phones to free space, and phones are lost and wiped. A backup that mirrors deletions turns every phone mistake into a permanent loss.

**The same picture arrives twice with different bytes. Does your fingerprint help?**
No. A photo sent through a chat program is encoded again, so it has new bytes and a new digest. To find such pairs you compute a *perceptual* fingerprint from the picture itself, for example from the brightness of a tiny grey version, and look for near matches. It is a guess, and may take two shots of the same scene for one. Offer the pairs to the owner for tidying up, and never delete or skip an upload because of it.

**Why should the client compute the fingerprint? Couldn't the server do it?**
The server does it too, on arrival. The phone's own value is what gives the check its meaning: it was computed from the source, before the network, the pieces and the joiner. If only the server computed it, the value would faithfully describe whatever arrived, damaged or not.

**What if someone uploads a fingerprint they do not have the file for?**
Then `finish` fails, because the joined bytes do not match it. The dangerous variant is a service that finds duplicates across accounts and *skips the upload* when it knows the fingerprint: knowing 32 bytes would then be enough to receive somebody else's file. That is a second reason for staying within one account, where the worst result is a person being told about their own photo.

**Two devices restore and bin the same photo at the same moment. Who wins?**
Whoever commits last, among moves that were still allowed. Each is an update with the old state in its `where`, so they take turns, and each gets a change number. Both devices then hear the final state. No photo is lost either way, since the bin is a state and not a deletion.

**Your database is restored to how it was three hours ago. What now?**
Stop everything that deletes. Photos confirmed since then have files without rows, so rebuild the rows from the descriptions stored beside the files. Raise the history number, so that every device discards its cursor and fetches its list again. Ask phones to compare their fingerprints with the account today instead of next week. Only then let the reconciler and the purger start, the first one in a mode that merely reports.

**Is it safe to rely on eleven nines from the store?**
For disks, yes: at 18 billion photos it means a fraction of a photo a year. It says nothing about a wrong lifecycle rule, a stolen login or a deleted key, and in this chapter's incidents those come first. It is also a design goal, so look at what the contract promises if they miss it. Usually that is a refund of part of the bill.

**How would you add search, "photos of the lighthouse"?**
As something derived. A worker reads the screen copy, produces labels or a list of numbers, and writes them to an index split by account. If the index is lost it can be made again. Ask first whether people want their pictures analysed, let them say no, and do not let the search index become a place from which a deleted photo can still be found: it listens to the same change numbers as every device.

**What breaks first if the service grows five times overnight?**
The joiners and the thumbnail queue, and neither loses anything. Links can be handed out more slowly, so uploads wait on the phones, which are the largest and cheapest queue available. The timeline is served by the edge. What I would watch is the database's log archive and the copy to the second region, since falling behind there shrinks the safety margin without anybody seeing a slow page.

**Who tests that the backup works?**
A machine every night, a colleague every month, and the second region every quarter, as described under "Getting it all back". If the answer in your own company is "we have never needed it", you have found the next thing to do.

## Exercises

Do them with paper first. Where an answer has code, it uses the listings of this chapter.

1. The database says that a photo exists, but the file is missing. How could that happen, and how would you find out?
2. A 4.5 MB photo is uploaded in 1 MiB pieces, and the request for piece 2 fails. How many pieces are there, which are sent again, and how many bytes are sent in all?
3. A bad release bins 40 million photos in one day. Walk through what happens over the next 30 days, and on day 31, with `plan_purge`.
4. With the prices above, what is the bill in month 6 if everything stays hot, and if originals cool after one month?
5. Why are thumbnails stored with less protection than originals, and what would go wrong if originals were treated the same way?
6. The same photo is sent by Nell's phone as upload 77 and by her tablet as upload 78, at nearly the same time, through `Library.complete`. What is in the store, in the table and in the account afterwards?
7. A colleague suggests 4+2 coding for a smaller second store: "It can lose two disks, just like three copies, and takes half the space." Is it as safe? Estimate the losses for 18 billion objects with `lost_per_year`, a 2% failure rate and repair in a day.
8. You have three buildings. How do you place the 14 fragments of a 10+4 object so that the loss of one building loses nothing? What about 6+3?
9. A competitor keeps deleted photos in the bin for 60 days, old versions for 7 days, and database backups for 14 days. Its purger runs once a day. On which day is the file gone, and on which day the last trace of the row? What may its privacy notice say?
10. The section "The class, repaired" says that a phone which repeats `complete` for an old upload would be dangerous if uploads never expired. Write that as a move for `shortest_harm`, and let the search tell you the story.
11. A new joiner was released this morning. How many of today's photos must be read back, all clean, before you can say with 95% confidence that fewer than one in 10,000 is bad? What does that cost?
12. A research ship has a satellite line that carries 2 Mbit/s with a round trip of 600 ms and breaks, on average, after 4 MB. Choose a piece size for its 60 MB videos, and check it against two others.
13. `Library` records `bytes_used` and never looks at `bytes_limit`. Where should the limit be checked, and what should happen to a photo that is 1 MB too many?
14. Nell sells her old phone without wiping it. Go through the design and list what the buyer can see and do, for how long, and what stops it.
15. Your team must cut £100,000 a month from the bill in Figure 14. Name three candidates and the risk that each adds, and say which one you would refuse.

### Answers

**1.** Somebody may have written the row before the bytes, against the order in "What backed up means". A purge or a person may have deleted the file but not the row. The object may have been damaged, or a lifecycle rule may have expired it. Or nothing is missing, and the read went to a region that the copy had not reached. Reconciliation lists rows with no file each night, the checker finds files that read back wrong, and failed reads of originals are counted as people open photos. Whichever finds it, the file is fetched from old versions or the second region first, and explained second.

**2.** 4.5 MB is 4,500,000 bytes, which is 4.29 MiB, so five pieces: four of 1 MiB and one of about 306 KB. Counting from zero, piece 2 is the third. Only that one is sent again, so the phone sends about 5.5 MB in all, counting the failed attempt in full.

**3.** The photos vanish from timelines at once, which people notice and report; the bin's restore brings them back, one by one or in bulk once the bug is found. If nobody notices, on day 31 the purger sees 40 million due against a usual 1.5 million, holds everything and raises an alarm. A person finds the bad release, restores the photos, and the purge resumes with only the genuine deletions. How do you tell the two apart? The change that binned them carries the app's release number, if somebody thought of recording it. Add that column today.

**4.** In month 6 there are six months of photos. All hot: 6 × 4,560 × £20 = £547,200. Cool after one month: 4,560 × £20 + 5 × 4,560 × £10 = £319,200.

**5.** Thumbnails are derived data: if one is lost, it is rebuilt from the original in under a second. Originals are the only copy of something irreplaceable. Treating originals with thumbnail-level protection would make the cheapest part of the service decide the fate of the most precious.

One case turns this around. An original in the archive takes hours to fetch, so a lost thumbnail of an old photo is not remade in a second. That is why thumbnails are kept in both regions, although they could be computed.

**6.** Both uploads join and pass their check, and both write their bytes, under two names that end in `-77` and `-78`. The two transactions then take turns, because each begins by changing the account's row. The first inserts the photo. The second finds a kept row with the same fingerprint, and the `where state != 'kept'` leaves it alone. Both calls return the same photo id. So there is one row, pointing at the first name; `bytes_used` has gone up once; the change number has gone up twice, and one of the two numbers belongs to no row, which harms no reader. One file is an orphan, and the reconciler collects it after a day.

**7.** No, it is about twenty times worse. Three copies lose an object when 3 particular disks out of 3 fail together. A 4+2 object is lost when *any* 3 out of 6 do, and there are 20 such sets.

```python
three_copies = lost_per_year(18e9, 3, 2, 0.02, 1)
four_and_two = lost_per_year(18e9, 6, 2, 0.02, 1)
```

The first gives 3.2 objects a year and the second 65. The number of failures a scheme survives is only half of the story; the other half is how many disks each object is exposed to. To make up for it, 4+2 would have to be repaired in about 5 hours instead of 24. As the *second* store, behind a first one that is good, it may still be a sensible choice: both would have to lose the same photo.

**8.** With 10+4 it cannot be done. Fourteen fragments in three buildings put at least five into one of them, and five is one more than the object can lose. Four buildings work, with 4, 4, 3 and 3. With 6+3 each of three buildings gets three fragments, and any one building may burn. Afterwards, though, every object has exactly the six it needs and none to spare, so the next failed disk loses data unless the missing fragments have been rebuilt elsewhere. Three full copies, one in each building, are better on that day: two are left. This is why schemes are chosen together with the number of buildings and never from the storage factor alone.

**9.** The bin ends on day 60 and the daily purge comes at the latest on day 61. Old versions go 7 days later, so the file is gone on day 68. The row was deleted on day 61 as well, and the last database backup that contains it expires on day 75. An honest sentence: "Deleted photos stay in the bin for 60 days. After that it can take up to 15 days until every copy is gone." If there is a second region with its own waiting time, that must be added; if there is none, ask what happens when the first one is lost.

**10.** The old upload writes its bytes under the *old* name, and brings the row back if it is on its way out:

```python
def phone_repeats_old_upload(p):
    """An upload that was completed long ago is completed again: the same bytes under the same old name."""
    if p.phone == "idle":
        write = p.row is None or p.row[0] != "kept"
        return p._replace(phone="done", files=p.files | {"old"}, row=("kept", "old") if write else p.row, told=True)


time_is_up = Photo(("binned", "old"), frozenset({"old"}), "idle", "idle", False)
story, states = shortest_harm(time_is_up, [*photo_moves(True, True, True), phone_repeats_old_upload], broken_promise)
```

The story has three moves: `purger_picks`, `phone_repeats_old_upload`, `purger_deletes_file`. The purger marks the row; the phone writes the old name and brings the row back; the purger, which was told that name, deletes it. Two numbers in two different settings pages, 7 days and 30, are all that keeps this story from happening. A test that compares them costs one line.

**11.** By the rule of three, 3 ÷ 0.0001 is about 30,000. Exactly, `bad_rate_below(29_956)` is the first result under one in 10,000. Reading 30,000 photos of 3 MB moves 90 GB within the region, a few minutes' work and pennies. So do it before the release reaches everybody, and choose the 30,000 among photos that went through the *new* joiner. A random sample of all photos would contain hardly any of them, and would prove that yesterday's joiner was good.

**12.** One round trip could have carried 0.6 s × 250 KB/s = 150 KB. The rule gives $\sqrt{2 \times 0.15 \times 4} \approx 1.1$ MB. `line_bytes` agrees: a 60 MB video costs 80 MB of line time in pieces of 1 MiB, 84 at 512 KiB and 86 at 2 MiB. The bottom of the curve is flat, so 1 MiB is as good as anything finer. At 2 Mbit/s that is more than five minutes for each video. The better question is whether the ship needs its videos ashore before it is.

**13.** At `POST /uploads`, before any bytes have moved, using the size the phone announces, and counting uploads that are still open so that ten at once cannot slip through together. Never at `complete`. By then the bytes have arrived, and refusing them would throw away a photo that is already safe in order to defend a limit that exists for money. If the count is a little over by then, let it be over, and refuse the next. The transaction that updates `bytes_used` keeps the sum correct; the limit is a matter of manners.

**14.** The phone is signed in, so the buyer sees everything Nell sees, for as long as the session lives. The design has several answers. She can sign that device out from any other, and links it already holds die within an hour. A thief who bins everything finds "delete now" switched off if the session has just been moved to a new device; here it has *not*, since the phone is the same one, so that defence does not apply. What remains is the message to her other devices when more than 200 photos are binned at once, and the 30 days of the bin. Improve it: ask for the phone's own unlock before opening the app, and before anything is deleted for good. Also note what the buyer *cannot* do: nothing on that phone can touch old versions or the second region.

**15.** There is no single right list, but the risks can be named. Moving originals to the cool class at once instead of after a month saves £45,600 less some reading fees, and the risk is small. Moving originals to the archive after 6 months instead of 12 saves six months of data at £8 a terabyte, about £219,000 in month 12; the price is that more people wait hours for a full-size download, and that data deleted within 180 days of the move is paid for anyway. Uploading most photos in one piece saves some £14,600 with hardly any risk. The candidate to refuse is the second region, which at £110,048 would meet the target in one stroke. It is the only defence in the table under "What each copy is for" that helps against a lost region and a stolen login. Nobody would notice its absence, until the day on which it was the only thing that mattered.

## Summary

The service makes one promise, so build everything around keeping it. Store bytes in object storage and records in a database split by user. Upload in pieces straight to storage, so that phones on bad networks resume and do not restart, and check every piece and the whole file by fingerprint. A piece size comes from arithmetic: about the square root of twice the round trip's bytes times the run between breaks.

Confirm "backed up" only after the bytes and then the record are saved, an order whose worst failure is a harmless orphan. Let the phone delete its own copy later still, when the photo has settled: copied to a second region and read back. Claim a photo before purging it, and never use an object name twice; a search through every reachable state shows why both are needed.

Find duplicates within an account, never across accounts. Give every change a number from the account's own counter, and devices can ask for what they missed.

Multiple copies or erasure coding make disk failure negligible, provided that repairs are quick and everything is read back regularly. The real threats are bugs and mistakes. Against them stand a bin, a slow and suspicious purger, old versions, a reconciler that may not delete, and a second region that your own software cannot delete from. Each is also a delay in forgetting, so add the delays up and tell people the sum.

Serve small copies from a delivery network with a cursor, and send them first in a restore. Move ageing originals to cheaper classes, because the bill grows every month for ever, and count requests as well as bytes. Give every photo its own key, wrapped in layers, and guard the top one like the photos themselves. Then restore something, every night, from the copy you hope never to need.
