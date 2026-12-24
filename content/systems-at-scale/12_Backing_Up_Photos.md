# 12. Backing Up Photos

A family's photos cannot be replaced. This service has one promise to keep above all others: once the app says "backed up", the photo is safe. Speed and features come after that.

That promise shapes the whole design. Most services can lose an hour of data in a bad week and apologise. A photo service that loses a child's first steps has failed at the only thing it was for. So this chapter spends more time on what "safe" means, and on the ways photos get lost in practice, than on making uploads fast.

## Questions to ask first

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| What is backed up? | Photos and short videos from the phone's camera roll, automatically | A background agent on the phone; uploads nobody watches |
| Are originals kept exactly? | Yes, byte for byte, never recompressed | Storage cost is the size of the originals; a fingerprint can prove nothing changed |
| If a photo is deleted on the phone, is it deleted from the backup? | No. Deleting from the backup is a separate, deliberate act | Losing a phone, or freeing space on it, never touches the backup |
| How do people look at their photos? | A scrolling timeline on phone and web, newest first; full size on demand | Small copies for browsing; the originals are rarely read |
| How long are photos kept? | Until the owner deletes them, for decades | Old photos dominate the bill; cheaper storage for them |
| Is there a quota? | 15 GB free, paid plans above that | Every upload must be counted against an account |

The third row is the one to say out loud in an interview. A backup that copies deletions is a mirror, and a mirror cannot save anyone from a mistake.

## Requirements

People turn backup on once and forget it. New photos upload in the background, resuming after any interruption, and the same photo is never stored twice for one person. They browse a timeline on any device, download originals, delete into a bin that keeps photos for 30 days, restore a new phone, and export everything.

The non-functional requirements, with numbers:

- **Durability.** Once confirmed, a photo survives the loss of any disk, machine or building, and any single software mistake. The goal is that, across the whole service, a confirmed photo is lost less than once a year.
- **Honest confirmation.** "Backed up" is shown only after the bytes are stored and checked, and the record of them is saved.
- **Gentle on the phone.** Videos upload on Wi-Fi only by default, and nothing uploads on low battery unless the phone is charging.
- **A quick timeline.** A page of thumbnails appears in under 300 ms at the 95th percentile.
- **Cost.** Storage per terabyte falls as photos age, because the bill grows every month for ever.

## Size it up

Take 10 million people who each add 5 photos a day at 3 MB. That is 150 TB a day, or nearly 55 PB a year. Descriptions of the photos, at 1 KB each, come to only 50 GB a day. These people and sizes are illustrative, not taken from a real service.

| Quantity | Working | Result |
| --- | --- | --- |
| Photos a day | 10 million × 5 | 50 million, about 580 a second; perhaps 1,700 a second in the evening peak |
| Upload bandwidth | 150 TB ÷ 86,400 s | 1.7 GB/s, about 14 Gbit/s on average and 40 at peak |
| Pieces uploaded | 3 MB in 1 MiB pieces is 3 pieces | 150 million piece uploads a day |
| Browsing copies | 20 KB thumbnail + 200 KB screen-sized copy | 11 TB a day, 7% of the originals |
| Records | 50 million rows a day | 18 billion rows and 18 TB a year |
| Timeline browsing | 2 million people a day each scroll past 300 thumbnails on the web or a new phone | 600 million thumbnail requests a day, about 7,000 a second |

These are two very different problems, so give them two different homes: files in object storage, and details in a database. Chapter 3, Choosing Where Data Lives, explains why. Even the database part is large: 18 billion rows a year, plus their indexes, soon outgrows one machine, so the photo table is split by user id from the start, as Chapter 6, Splitting and Copying, describes. No query ever needs two users' photos at once, which makes the user id a natural key to split by.

## The API

| Call | What it does |
| --- | --- |
| `POST /uploads` | Start an upload: the file's fingerprint, size and piece fingerprints. Answers "already have it" with the photo id, or an upload id, the missing pieces and a short-lived signed link for each |
| `PUT <signed link>` | Send one piece straight to object storage |
| `GET /uploads/{id}` | Which pieces are still missing, with fresh links: used to resume |
| `POST /uploads/{id}/complete` | Check, join and record the photo; returns the photo id. Only now is it backed up |
| `POST /photos/known` | Given up to 500 fingerprints, return those this account already has |
| `GET /photos?after=CURSOR&limit=60` | One page of the timeline, newest first, with signed links to thumbnails |
| `GET /photos/{id}/original` | A redirect to a signed link for the original |
| `DELETE /photos/{id}` and `POST /photos/{id}/restore` | Move a photo into the bin, or back out of it |
| `POST /exports` | Start a job that packages everything for download |

The files never pass through the API servers. Every byte goes between the phone and object storage directly, using *signed links*: addresses that carry a signature granting one action on one object until an expiry time. The API servers handle only small requests, so a few dozen of them serve the whole service.

## Data model

Object storage holds originals under `originals/{user}/{fingerprint}` and browsing copies under `thumbs/{user}/{fingerprint}/{size}`. The database holds a row per photo. This is the photo table, with a stand-in for object storage used by the code in this chapter:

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
    state       text    not null default 'kept' check (state in ('kept', 'binned')),
    binned_at   text,
    unique (user_id, fingerprint)
);
create index if not exists timeline on photos (user_id, taken_at, photo_id);
"""


class MemoryStorage:
    """A stand-in for object storage: names to bytes, with the time each was written."""

    def __init__(self):
        self.objects = {}

    def put(self, key, data, now=0):
        self.objects[key] = (data, now)

    def get(self, key):
        return self.objects[key][0]
```

`unique (user_id, fingerprint)` makes the database itself refuse a second copy of the same photo in one account. The `timeline` index serves the commonest question, "this person's photos, newest first". The key of each original is built from the user and the fingerprint, so a retried upload writes to the same key rather than leaving a second copy. Two more tables complete the picture: `uploads`, recording each upload in progress with its piece fingerprints and expiry, and `quotas`, with bytes used per account.

## High-level design

![The phone sends pieces straight to object storage and small requests to the API, which records photos and queues work for thumbnail makers; a delivery network serves the small copies](12-architecture.svg)
<p align="center">Figure 1: Bytes go straight to storage; the API handles only small requests and records</p>

The path of one photo, following Figure 1:

1. The phone's backup agent notices a new photo, asks whether the account already has it, and if not uploads it in pieces straight to object storage (Deep dive 1).
2. The API checks and joins the pieces, writes the original, then the photo's row, and only then answers "backed up" (Deep dive 2).
3. The API puts a message on a queue. Thumbnail makers read the original and write the small copies, which a content delivery network caches near the people looking at them.
4. Background jobs run continuously: a checker reads files back, a lifecycle job moves old originals to cheaper storage, a purger permanently deletes photos whose time in the bin is over, and storage copies everything to a second region.

## Deep dive 1: Uploading over a bad connection

A phone on a train may never manage to send 3 MB in one go. Cut each file into pieces and let the phone resume.

1. The phone works out a fingerprint of the file and asks whether this account already has it.
2. If not, the server replies with short-lived links for uploading the pieces straight to storage. The files never pass through your servers.
3. The phone uploads the pieces in any order and repeats the ones that fail.
4. The phone says it has finished. The server checks the fingerprint, saves the details and only then confirms.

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

A *fingerprint* here is a SHA-256 digest: 32 bytes computed from the file such that any change to the file, even one bit, gives a completely different digest, and nobody knows how to construct two files with the same one. `split_file` makes the plan the phone sends when it starts: the whole file's fingerprint and one per piece. An empty file still gets one empty piece, so every plan has at least one. `still_missing` takes the set of piece fingerprints that storage already holds and lists the pieces still to send. Because it asks about fingerprints rather than positions, a piece that appears twice in a file is sent once.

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

The constructor checks that the plan has the right number of pieces for the size: `-(-size // piece)` is division rounded up. `put` refuses a piece whose bytes do not match the fingerprint the plan promised, which catches damage in transit, and stores pieces by fingerprint, so a repeat costs nothing. `finish` joins the pieces in plan order and checks the length and the whole-file fingerprint. That last check catches a phone whose plan describes a different file from the pieces it sent, say because the photo was edited halfway through. In production the `put` happens inside object storage: the phone sends each piece with its checksum, and the store refuses bytes that do not match.

Trace a 3.3 MB photo on a train. The plan has four pieces: three of 1 MiB and one of about 154 KB. Pieces 0 and 1 arrive. Piece 2 is cut off in a tunnel. Piece 3 arrives. Ten minutes later the phone asks `GET /uploads/{id}`, learns that only piece 2 is missing, sends it, and calls `complete`. The phone sent about 4.3 MB in all. Without pieces, the tunnel would have thrown away the 2 MB or more already sent, and on a line that drops every 2 MB, the upload would never finish at all.

| Piece size | Requests for a 3 MB photo | Work lost when a request fails | Suits |
| --- | --- | --- | --- |
| 256 KB | 12 | Up to 256 KB | Very poor networks; costs more requests |
| 1 MiB | 3 | Up to 1 MiB | Photos on phones: the choice here |
| 8 MiB | 1 | The whole photo | Videos on Wi-Fi, where a 500 MB file would otherwise need 500 requests |
| No pieces | 1 | The whole file | Small files on good networks |

The phone's side has rules of its own. The agent works through its queue newest first, because the newest photos exist nowhere else and are the ones people look at. It hands pieces to the operating system's background transfer service, which carries on while the app is suspended. And it checks conditions before each piece:

| Condition | Photos | Videos |
| --- | --- | --- |
| On Wi-Fi | Upload | Upload |
| On mobile data | Upload, unless the person has turned this off | Wait, unless the person has allowed it |
| Battery under 20% and not charging, or low-power mode | Wait | Wait |

A session that never finishes must not leave pieces behind. Each upload expires after 7 days, and storage's own lifecycle rules delete unjoined pieces after that, so abandoned uploads clean themselves up.

## Deep dive 2: What "backed up" means

The phone may free space by deleting its own copy once it hears "backed up", so the word must be true when it is said. That fixes an order of events, shown in Figure 2.

![An upload between phone, API and object storage, with one lost piece resent, then the original written, the row written and only then the confirmation](12-upload-sequence.svg)
<p align="center">Figure 2: The commit point: bytes first, then the record, then the word "backed up"</p>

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

`complete` does three things in a fixed order. It joins and checks the upload. It writes the original to storage, and object storage confirms a write only once the bytes are on several disks. Then it inserts the row, doing nothing if the account already has this fingerprint, and reads back the photo's id, which is the same id however many times `complete` runs. If storage fails, the call raises before any row exists. Why this order? Consider each way of getting it wrong:

| Order | A crash between the two steps leaves | Harm |
| --- | --- | --- |
| Bytes, then row, then "backed up" | A file with no row: an *orphan* | Some wasted storage, swept up later |
| Row, then bytes | A row pointing at nothing | The timeline shows a photo that cannot be opened |
| "Backed up" before both | The phone frees space; the photo exists nowhere | Lost for ever: the one failure the service exists to prevent |

The first order fails safe: the worst it leaves behind is an orphan. And a retry is harmless, because the key and the row are both determined by the user and the fingerprint. A phone that never heard the answer simply calls `complete` again and gets the same id.

Some apps go further and only offer to free space after a second check a day later, once a background job has read the original back and matched its fingerprint. That costs one read per photo and closes the gap between "storage said it wrote" and "the file reads back correctly".

## Deep dive 3: Duplicates and files that change

The fingerprint does two jobs. It proves that the file arrived intact, and it stops the same photo being stored twice for one person.

Duplicates are common. People reinstall the app, sign in on a new phone holding photos copied from the old one, or receive the same picture twice in chats. When backup is switched on for a phone with 40,000 photos, the agent hashes each one and asks `POST /photos/known` in batches of 500: 80 requests, after which it uploads only what the account lacks. `already_have` counts photos in the bin too, so a photo deleted from the backup is not quietly uploaded again by a phone that still holds it. Hashing 40,000 photos of 3 MB is 120 GB of reading; at a few hundred megabytes a second on a modern phone (an illustrative rate) that is several minutes, so the agent does it gradually, while charging.

> Checking for duplicates across *all* accounts would save more space, but it can reveal whether somebody else already has a certain file. Keep the check within one account.

The leak works like this. If uploading a file that someone else has stored finishes instantly, anyone can test whether a particular file exists anywhere in the service, by uploading it and timing the answer. A leaked document, a photo from a private event: the timing gives it away. The saving from cross-account deduplication is real for widely shared files, but personal photos are mostly unique, so the gain is small and the risk is not.

### When a file changes in the middle

Fixed-size pieces have a weakness. If a few bytes are inserted near the start of a file, as happens when a video editor rewrites the header, every later piece shifts and changes its fingerprint, so the whole file is uploaded again. *Content-defined pieces* avoid this. Rather than cutting every 1 MiB, cut wherever the bytes just before the cut have a particular pattern. An insertion moves only the cuts near it, and the pieces after it are recognised.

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
```

`GEAR` gives each byte value a fixed random-looking 64-bit number. The rolling value `h` shifts left one bit per byte and adds the next byte's number, so after 64 bytes the oldest byte has shifted out entirely: `h` depends only on the last 64 bytes. A cut falls where the low 13 bits of `h` are all zero, which happens about once every 8,192 bytes, subject to a smallest and a largest piece size so that odd data cannot produce tiny or endless pieces.

On a 400 KB test file this gives 36 pieces averaging about 11 KB, a little over the target because no piece may be shorter than 2 KB. Insert 100 bytes at a random place and, over twenty trials, only one or two pieces are new each time. With fixed 8 KB pieces, every piece from the insertion onwards is new: up to 49. For photos, which are rarely edited in place and are re-encoded entirely when they are, fixed pieces are simpler and good enough. Content-defined pieces earn their keep for videos and documents that change in place.

## Deep dive 4: What "safe" means

Start with hardware. A *durable* store keeps data despite failing disks, and there are two ways to arrange it. Keep three full copies on three machines in different buildings. Or use *erasure coding*: split each object into, say, 10 data fragments, compute 4 extra parity fragments from them, and store all 14 on different machines; any 10 of the 14 rebuild the object. Copies cost 3 times the data; 10+4 costs 1.4 times.

How likely is a loss? Suppose, for illustration, that each disk fails with chance 2% a year, failures are independent, and a lost fragment is rebuilt within a day. Then the chance that one fragment fails within a given day is $p = 0.02 / 365 \approx 5.5 \times 10^{-5}$. An object is lost if more fragments fail in the same day than the scheme can spare:

$$P(\text{loss}) = \sum_{k=m+1}^{n} \binom{n}{k} p^k (1-p)^{n-k}$$

where $n$ fragments are stored and any $m$ may be lost.

```python
from math import comb


def loss_chance(fragments, can_lose, p):
    """Chance that more than `can_lose` of `fragments` stored parts fail before repair, each with chance p."""
    return sum(comb(fragments, k) * p ** k * (1 - p) ** (fragments - k)
               for k in range(can_lose + 1, fragments + 1))
```

| Scheme | Storage used | Loss chance per day | Per year | Photos lost a year, of 18 billion |
| --- | --- | --- | --- | --- |
| 3 copies | 3× | $1.7 \times 10^{-13}$ | $6.0 \times 10^{-11}$ | about 1 |
| 6+3 erasure coding | 1.5× | $1.1 \times 10^{-15}$ | $4.1 \times 10^{-13}$ | about 1 in 130 years |
| 10+4 erasure coding | 1.4× | $9.9 \times 10^{-19}$ | $3.6 \times 10^{-16}$ | about 1 in 150,000 years |

Erasure coding wins on both counts, at the price of reading from 10 machines to serve one object and more work to rebuild. Object storage services do this for you. The more important lesson is in the assumption: independent failures. Real losses come from correlated ones, such as a bad batch of disks, a fire, a power cut to a whole building, and above all software.

Several copies protect you from broken disks. They do not protect you from a bug that deletes files, because it deletes every copy. For that you need other defences:

- Deleting a photo hides it for 30 days before the file is removed.
- The process that removes files is slow and has a daily limit, so a mistake is noticed early.
- A background task reads files back and checks their fingerprints.
- The storage keeps a second copy in another region.

![States of a backed-up photo: kept, binned for 30 days, waiting to purge, then gone; restore returns a binned photo to kept; a purge held for a person stays waiting](12-photo-states.svg)
<p align="center">Figure 3: A deleted photo passes through two waiting rooms before it is really gone</p>

The bin is the first waiting room. The purger is the second, and it is deliberately suspicious:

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

Two more defences complete the set. The purger is the only process whose credentials can delete originals at all, and it deletes only keys taken from rows in the purge state, so a bug elsewhere cannot delete anything. And object storage keeps *versions*: an overwritten or deleted object stays recoverable for a further 14 days at the storage level, below anything the application does.

### When the record and the file disagree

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

At each step the smaller key is the one without a partner. A row key smaller than the current file key has no file: missing. A file key smaller than the current row key has no row: an orphan, unless it was written in the last day, since an upload may be between its two steps. Equal keys match, and both listings move on. Run per user prefix, the job spreads across many workers. Orphans are deleted after a further check. A missing file is an incident: the job restores it from the object's versions or the second region, and a person finds out why.

## Deep dive 5: Making it pleasant to look at

People scroll through hundreds of photos at a time, and nobody wants to download 3 MB for each one. After an upload, a queue creates a few smaller sizes. Serve those from a delivery network close to the user. If a small version is lost, it can be made again, so it needs less protection than the original.

| Copy | Size | Made | Used for |
| --- | --- | --- | --- |
| Thumbnail, 256 pixels | about 20 KB | On upload | The timeline grid |
| Screen copy, 1,600 pixels | about 200 KB | On upload | Tapping a photo to view it |
| Original | about 3 MB | Uploaded | Download, printing, zooming in |

The thumbnail makers read from a queue, as in Chapter 5, Work That Can Wait, so an evening rush of uploads only makes the queue longer for a few minutes. The copies are stored in one region with fewer redundant copies, because a lost thumbnail is rebuilt from the original. Every link the app receives is signed and expires within an hour, so a link copied out of the app stops working; the delivery network checks the signature before serving from its cache. Chapter 4, Caching With Care, covers the caching itself.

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
```

The comparison `(taken_at, photo_id) < (?, ?)` compares pairs, so two photos taken in the same second are still ordered by id and never skipped or repeated. SQLite reports the plan as `SEARCH photos USING INDEX timeline (user_id=? AND taken_at<?)`: a walk backwards along the index from the cursor, reading little more than the 60 rows it returns, whether the person is on page 1 or page 500.

## Deep dive 6: Paying for it

Most photos are looked at in their first month and hardly ever again. Move older originals to a cheaper, slower class of storage and keep the small versions at hand. The gallery stays quick, and only a full-size download takes longer.

| Class | Illustrative price per TB a month | Reading a file | Catch |
| --- | --- | --- | --- |
| Hot | $20 | Immediate | The most expensive |
| Cool | $10 | Immediate | A fee per read; a minimum stay of 30 days |
| Archive | $2 | Hours: the file must be restored first | Higher fees per read; a minimum stay of months |

New originals arrive at about 4,560 TB a month (150 TB a day), and none of them ever leaves. The bill each month depends on where the older months live:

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

| Policy | Bill in month 12 | Bill in month 24 |
| --- | --- | --- |
| Everything hot | $1,094,400 | $2,188,800 |
| Cool after 1 month | $592,800 | $1,140,000 |
| Cool after 1 month, archive after 12 | $592,800 | $702,240 |

![Monthly storage bills over two years for three policies: everything hot grows fastest, cooling after a month roughly halves it, and archiving after a year flattens it further](12-bills.svg)
<p align="center">Figure 4: The bill grows every month; moving old originals down the classes bends the curve</p>

The bill never stops growing, because photos are never thrown away, but the slope is what you control. Archiving has a cost the table hides: a person who taps "download original" on a photo from 2019 waits hours. The app should say so plainly, offer the screen copy at once, and batch restores for exports. The small copies stay hot, at about 7% of the originals' size, so browsing never notices.

## When things go wrong

| Failure | How you notice | What happens |
| --- | --- | --- |
| The connection drops mid-upload | The phone's request fails | It asks which pieces are missing and sends only those |
| A piece arrives damaged | Its fingerprint does not match | Refused; the phone sends it again |
| The phone never hears the reply to `complete` | It retries | Same key, same row, same photo id |
| Storage write fails | `complete` raises | No row, no confirmation; the phone retries later |
| A crash after the bytes, before the row | Reconciliation finds an orphan | Deleted after the grace period; the phone's retry stores it properly |
| A row with no file | Reconciliation, or a failed read in the checker | Restored from versions or the second region; investigated |
| A bad release bins millions of photos | The purge 30 days later is far above usual | `plan_purge` holds it; photos restored from the bin |
| A region is lost | Storage health alarms | Reads and new uploads move to the second region |
| The thumbnail queue backs up | Queue age rises | Timeline shows placeholders; uploads are unaffected |

## From one family to millions

| Stage | Numbers | Design |
| --- | --- | --- |
| A small app | 10,000 people, 4.5 TB a month | One database; one bucket with replication on; thumbnails made by the API server after upload |
| Growing | 1 million people, 15 TB a day | Uploads by signed links; a thumbnail queue and workers; a delivery network; lifecycle rules to cool storage |
| Large | 10 million people, 150 TB a day | Photo table split by user id; erasure-coded storage in two regions; reconciliation, checking and purging as separate jobs with their own limits |

## Monitoring

| Measure | Why | Alarm when |
| --- | --- | --- |
| Backup lag: time from a photo being taken to being confirmed | The promise, as people feel it | p95 over a day on Wi-Fi |
| Uploads started but never completed | Broken clients or networks | A rise after an app release |
| Fingerprint mismatches at `complete` | Phones or storage corrupting data | Anything above the usual trickle |
| Checker failures: files that read back wrong | Silent damage | Any |
| Missing files and orphans from reconciliation | The record and the files disagree | Any missing file |
| Photos due for purge, against usual | A deletion bug | `plan_purge` holds |
| Thumbnail queue age | Browsing freshness | Over 10 minutes |

## What to say in an interview

Lead with the promise: "Once it says backed up, the photo must survive anything, including our own bugs." Then split bytes from records, make uploads resumable and send them straight to storage, define the commit order, and dedupe by fingerprint within an account only. Spend real time on the defences against software and human error, because copies alone do not stop a bug. Finish with browsing copies and storage classes, with the numbers.

## Questions an interviewer may ask you

**Someone wants to leave and take everything with them. How would you prepare 200 GB for download?**
As a background job, never inside a request. The job lists the account's photos, asks for archived originals to be restored in bulk, and packs them into archives of 10 GB each, written to a temporary bucket that deletes itself after 7 days. The person gets an email with 20 signed links. Downloads support resuming from a byte offset, because 200 GB on a 100 Mbit/s connection takes about four and a half hours.

**A person edits a photo on their phone. What is stored?**
A new file with a new fingerprint, kept as a new version of the same photo. The original stays, so "revert to original" works, and the timeline shows the newest version.

**How do videos change the design?**
They are a hundred times larger, so pieces become 8 MiB, uploads wait for Wi-Fi, and resuming matters more. Browsing needs a short preview and a streaming copy, made by a separate, slower queue, because transcoding a video takes minutes.

**How do shared albums work without copying photos?**
An album is a table of photo ids with a member list. Members see the same stored files; when the app asks for a link, the server checks album membership before signing it. Leaving an album removes access; no files move.

**Why not delete from the backup when the phone deletes?**
Because people delete photos from phones to free space, and phones are lost and wiped. A backup that mirrors deletions turns every phone mistake into a permanent loss.

## Exercises

1. The database says that a photo exists, but the file is missing. How could that happen, and how would you find out?
2. A 4.5 MB photo is uploaded in 1 MiB pieces, and the request for piece 2 fails. How many pieces are there, which are sent again, and how many bytes are sent in all?
3. A bad release bins 40 million photos in one day. Walk through what happens over the next 30 days, and on day 31, with `plan_purge`.
4. With the prices above, what is the bill in month 6 if everything stays hot, and if originals cool after one month?
5. Why are thumbnails stored with less protection than originals, and what would go wrong if originals were treated the same way?

### Answers

**1.** Writing the row before the bytes, against the order in Deep dive 2; a purge or a person deleting the file but not the row; an object damaged and removed by storage; or a read sent to a region the copy had not yet reached. Reconciliation lists rows with no file each night; the checker finds files that read back wrong; and failed reads of originals, as people open photos, are counted and alarmed on.

**2.** 4.5 MB is 4,500,000 bytes, which is 4.29 MiB, so five pieces: four of 1 MiB and one of about 306 KB. Only piece 2 is sent again, so the phone sends about 5.5 MB in all, counting the failed attempt in full.

**3.** The photos vanish from timelines at once, which people notice and report; the bin's restore brings them back, one by one or in bulk once the bug is found. If nobody notices, on day 31 the purger sees 40 million due against a usual 1.5 million, holds everything and raises an alarm. A person finds the bad release, restores the photos, and the purge resumes with only the genuine deletions.

**4.** In month 6 there are six months of photos. All hot: 6 × 4,560 × $20 = $547,200. Cool after one month: 4,560 × $20 + 5 × 4,560 × $10 = $319,200.

**5.** Thumbnails are derived data: if one is lost, it is rebuilt from the original in under a second. Originals are the only copy of something irreplaceable. Treating originals with thumbnail-level protection would make the cheapest part of the service decide the fate of the most precious.

## Summary

The service makes one promise, so build everything around keeping it. Store bytes in object storage and records in a database split by user. Upload in pieces straight to storage, so phones on bad networks resume rather than restart, and check every piece and the whole file by fingerprint. Confirm "backed up" only after the bytes and then the record are saved, an order whose worst failure is a harmless orphan. Deduplicate within an account, never across accounts. Multiple copies or erasure coding make disk failure negligible; the real threats are bugs and mistakes, so keep a bin, a slow and suspicious purger, versioned storage, a checker, reconciliation and a second region. Serve small copies from a delivery network with signed links and cursor pagination, and move ageing originals to cheaper classes, because the bill grows every month for ever.
