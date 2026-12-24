# 09. A Field Survey App

Rangers walk through forests and record the trees they see: species, size, health, a photo and a position. There is no signal for hours at a time. At the end of the week a scientist needs clean data on a map.

This chapter designs the whole app, drawing on most of the book: the device as the place where work happens (Chapter 4, Working Without a Signal), photos shrunk and sent in the background (Chapters 5 and 6), requests that are safe to repeat (Chapter 3) and careful releases (Chapter 8).

## Find out what matters

**Interviewer:** Design an app for recording trees.
**Candidate:** Who uses it, and on what phones?
**Interviewer:** About 60 rangers. The forestry service buys the phones and manages them.
**Candidate:** How long can a ranger be without a connection?
**Interviewer:** Up to four days.
**Candidate:** Can two rangers record the same tree?
**Interviewer:** Yes, by accident. The scientist wants to find those.
**Candidate:** How many records and photos are there per day?
**Interviewer:** About 200 trees, with two photos each.
**Candidate:** What happens to the data afterwards?
**Interviewer:** Scientists check it in a web tool, correct species, and publish a map every month.
**Candidate:** Is any of it sensitive?
**Interviewer:** Some of the trees are rare and worth stealing. Their positions must not leak.
**Candidate:** Can the rangers charge their phones?
**Interviewer:** From the vehicle in the evening, usually. Not always.
**Candidate:** What would be a disaster?
**Interviewer:** Losing a day of work.

"Losing a day of work" is the requirement to design around. Every other answer also changes something:

| Answer | What it changes |
| --- | --- |
| Managed phones, bought by the service | You choose the models, control when updates install and can test on exactly those phones |
| Duplicates happen | Identities cannot be "the tree at this spot"; finding duplicates is a later, human step |
| Scientists correct records | A record can change in two places at once, so merging must be designed |
| Rare trees | Positions are sensitive data, on the phone and in anything exported |
| Charging is not certain | The app must leave battery for the phone's other job: calling for help |

## Requirements

The functional requirements are short:

- Record a tree: species from a list, trunk girth, health, notes, a position with its accuracy, and two photos.
- Edit a record during the trip; scientists may correct it afterwards.
- Work for four days with no connection, maps included.
- Send everything home when a connection appears, and say plainly whether it is all in.
- Point out possible duplicates to the scientist.

Out of scope for this design: the scientist's web tool beyond the API it uses, route planning and identifying species from photos.

The non-functional requirements carry the numbers:

| Quality | Target | Why |
| --- | --- | --- |
| Durability | A typed field survives a crash, the app being removed or a flat battery | Losing a day of work is the disaster |
| Speed in use | Under 45 seconds of app time per tree, measuring aside | 200 trees in an eight-hour day leaves 2.4 minutes per tree, walking included |
| Offline | Four days: 800 records and 1,600 photos | The longest trip |
| Battery | 30% left after a ten-hour day without charging | The phone is also the ranger's safety line |
| Storage | Under 2 GB for a whole trip | The phone holds maps and other work apps too |
| Freshness | Records on the server within an hour of any signal; photos within a day of Wi-Fi | The scientist plans next week from this week's data |
| Privacy | Positions encrypted on the phone; rare species blurred in public maps | Rare trees attract thieves |

## Size it up

**Records.** A record with its field stamps is about 1 KB as JSON. A four-day trip of 800 records is 0.8 MB. Even over a weak mobile signal of 100 kbit/s that is 6.4 megabits, about 64 seconds. Records can go whenever any signal appears.

**Photos.** That is 400 photos a day. At 3 MB each it comes to 1.2 GB a day and nearly 5 GB in four days. The text is tiny by comparison. So photos and records need separate treatment: records first, because they are small and precious, and photos afterwards on Wi-Fi.

Shrinking photos to about 500 KB, roughly 2,000 pixels on the long side, brings four days down to 800 MB. Ask the scientist if that is good enough to identify a leaf. Here they agree, if one photo of each tree is a close-up of leaves or bark.

**Maps.** A trip covers a block of forest perhaps 15 km square. Map tiles at zoom level 16 are about 611 m wide at the equator and narrower towards the poles: at 57° north, about 333 m. The block needs 45 × 45 = 2,025 tiles at that level, and the coarser levels add about a third, so roughly 2,700 tiles. At an illustrative 40 KB per tile that is about 110 MB.

**The trip in total** is 800 MB of photos, 110 MB of maps and a megabyte of records: under 1 GB, inside the 2 GB budget with room for a bad day.

**Getting it home.** One ranger's 800 MB over depot Wi-Fi at 20 Mbit/s takes 800 × 8 / 20 = 320 seconds, about five minutes. But when ten rangers return to the same depot on Friday, 8 GB through a 50 Mbit/s line takes 1,280 seconds, over 20 minutes. So uploads must run in the background while people unpack, and should start whenever Wi-Fi appears during the week.

**The server** sees little load: with 40 rangers in the field, 8,000 records and 8 GB of photos a day, about 2 TB a year. That is a storage bill, not a scaling problem.

**Battery.** The rates below are illustrative; measure your own phones. They show where the power goes in a ten-hour day.

| Use | How long | Illustrative rate | Share of battery |
| --- | --- | --- | --- |
| Screen, bright for sunlight | 200 trees × 45 s = 2.5 h | 10% per hour | 25% |
| Satellite positioning, only while a record is open | 200 × 25 s ≈ 1.4 h | 4% per hour | 6% |
| Camera | 400 photos × 5 s ≈ 0.55 h | 15% per hour | 8% |
| Shrinking and fingerprinting photos | A few minutes in all | | 1% |
| Idle, mostly searching for a signal | 7.5 h | 1.5% per hour | 11% |
| **Total** | | | **51%** |

That leaves about half, above the 30% target. Now leave positioning on all day, as a naive app does: ten hours at 4% is 40% instead of 6%, and the ranger ends the day with 15%. Positioning is the one large cost the app controls.

## The design at a glance

Figure 1 shows the parts. The phone holds everything the ranger needs; the server receives, merges, checks and serves the scientists.

![The ranger's phone holds screens, a local database with records, outbox, photo list, species list and map areas, a location collector and photo files. A record sender, a photo uploader, list updates and peer exchange connect it to the service, which has lists and map packages, a records API, a duplicate finder for the scientists' review and an upload service](09-architecture.svg)
<p align="center">Figure 1: The phone works alone for days; the senders catch up when they can</p>

Follow one tree through it:

1. The ranger taps *New tree*. The app creates a record with a random unique identity, a UUID, and switches on satellite positioning.
2. Each field is saved to the local database the moment it changes, with an outbox entry, in one transaction.
3. Each photo is shrunk, fingerprinted and saved as a file, with a row in the photo list.
4. When the position is good enough, it is stored with its accuracy and positioning switches off.
5. Whenever any signal appears, the record sender works through the outbox. Whenever Wi-Fi appears, the photo uploader hands files to the system's background transfer service.
6. The server merges each record with any copy it holds. Each night the duplicate finder compares new trees with their neighbours, for the scientists' review tool.

## API and data model

The API is small, and every request is safe to repeat.

| Request | What it does | Why it is safe to repeat |
| --- | --- | --- |
| `PUT /records/{id}` | Sends a record's fields with their stamps; the answer is the merged record | The identity is in the path and merging the same fields twice changes nothing |
| `PUT /photos/{name}` | Uploads one shrunk photo, resumable in pieces | Same name, same bytes; the server checks the fingerprint |
| `POST /manifest` | The phone lists what it holds; the server says what it has | Read-only |
| `GET /species?since=41` | Changes to the species list since version 41 | Read-only |
| `GET /areas/{id}/package` | The list of map files for an area, with sizes and fingerprints | Read-only |

`PUT` with an identity made on the phone does the job of Chapter 3's idempotency key. There is no "create" request whose lost answer could leave the phone unsure whether the tree exists; sending a record again can only bring the server up to date.

A record on the wire looks like this:

```json
{
  "id": "7f3c2a9e-51d4-4c8e-9f1a-2b6d0e4a8c17",
  "species_list": 41,
  "fields": {
    "species":  {"value": "FAGSYL", "clock": 1, "device": "ranger-17"},
    "trunk":    {"value": "212",    "clock": 2, "device": "ranger-17"},
    "health":   {"value": "good",   "clock": 3, "device": "ranger-17"},
    "position": {"value": "57.0412,-3.8127,12", "clock": 4, "device": "ranger-17"}
  },
  "observed": {"satellite_time": "2026-05-12T09:41:07Z", "phone_time": "2026-05-12T09:41:09Z"}
}
```

Two details matter. The species is a stable code from a versioned list, not a name, for reasons the first exercise explores. And latitude, longitude and accuracy travel as *one* field. If they were three, a merge could take the latitude from one reading and the longitude from another, producing a position that nobody measured. Values that are only meaningful together must change together.

On the phone, one database holds:

| Table | What it holds | Notes |
| --- | --- | --- |
| records | Identity, fields with stamps, status (draft, complete, needs attention) | Saved on every change |
| outbox | Records changed since the server last confirmed them | Written in the same transaction as the record, as in Chapter 4 |
| photos | Name, record, first or second, size, fingerprint, time taken, time confirmed | The image itself is a file |
| species | Code, names, list version, retired, replaced by | Updated between trips |
| areas | Map packages on the phone, with their versions and a checked flag | Checked the evening before a trip |

Photos are files in the support folder, never the cache folder, which the system may empty. Identities are created on the phone as random UUIDs, so a tree has its final identity from the first moment, and the server never needs to rename it.

## Deep dive: a record that cannot be lost

Records are saved field by field while the ranger types, not when they press *Done*. A glove sends the app to the background, the phone dies at 2%, or the system removes the app to free memory for the camera: in each case the record is there as a draft when the app opens again.

Saving is the easy half. The hard half is that a record can exist in several copies: on the ranger's phone, on another ranger's phone as a backup, and on the server, where a scientist may correct it. The copies must be merged without losing anyone's work, in any order, any number of times.

The rule is: merge field by field, and for each field keep the newer edit. But what is "newer"? The phone's clock is a poor answer: phones in the field can be wrong by days, and a phone set a day ahead would win every argument. Instead, each edit carries a *stamp* made of a counter and a device name.

### Swift
```swift
import Foundation

/// Which edit of a field is newer. `clock` is one more than the largest clock
/// the editing copy had seen, so an edit made after seeing another one always
/// beats it. `device` breaks ties, so every copy picks the same winner.
struct Stamp: Comparable, Hashable {
    let clock: Int
    let device: String

    static func < (a: Stamp, b: Stamp) -> Bool {
        (a.clock, a.device) < (b.clock, b.device)
    }
}

struct FieldValue: Equatable {
    let value: String
    let stamp: Stamp
}

/// One tree, as a set of fields that are merged one by one.
struct SurveyRecord: Equatable {
    let id: String                              // a UUID made on the phone
    private(set) var fields: [String: FieldValue] = [:]

    init(id: String) { self.id = id }

    var highestClock: Int { fields.values.map(\.stamp.clock).max() ?? 0 }

    subscript(field: String) -> String? { fields[field]?.value }

    /// An edit on this device. Saved at once, field by field.
    mutating func set(_ field: String, to value: String, device: String) {
        fields[field] = FieldValue(value: value, stamp: Stamp(clock: highestClock + 1, device: device))
    }

    /// Field by field, the larger stamp wins. The result is the same whatever
    /// the order of merging, and merging a copy twice changes nothing.
    func merged(with other: SurveyRecord) -> SurveyRecord {
        precondition(id == other.id, "only copies of the same tree can be merged")
        var result = self
        for (name, theirs) in other.fields {
            if let ours = result.fields[name], ours.stamp >= theirs.stamp { continue }
            result.fields[name] = theirs
        }
        return result
    }
}
```

The counter is a *logical clock*: it counts edits, not seconds. A new edit takes a clock one higher than anything in the record, so an edit made by someone who could see the old value always beats it. That is the case that matters: a scientist correcting a species was looking at the ranger's value, and must win. When neither edit saw the other, the device name decides; the choice is arbitrary, but every copy makes the same one.

Trace a beech recorded by Ana:

| Step | Species | Notes |
| --- | --- | --- |
| Ana records species, girth and health | beech (1, ana) | |
| Ana meets Ben; his phone takes a copy | beech (1, ana) | |
| Ben finds a signal and uploads the copy | beech (1, ana) | |
| A scientist corrects the species on the server | hornbeam (4, review) | |
| Ana, still offline, adds a note | beech (1, ana) on her phone | ivy on north side (4, ana) |
| Ana's phone uploads; the server merges | hornbeam (4, review) | ivy on north side (4, ana) |

Both people's work survives, because they changed different fields. Had they changed the same one, the larger stamp would win, and the server keeps every version it receives so the review tool can show the losing value.

Three properties make the merge safe, and the tests check all three on hundreds of random histories. It is *commutative*: merging A into B gives the same as B into A. It is *associative*: the grouping of three merges does not matter. And it is *idempotent*: merging the same copy twice changes nothing. So copies can travel by any route, arrive in any order or twice, and still agree.

| Way to merge | What goes wrong | Verdict |
| --- | --- | --- |
| Whole record, latest wins | Ana's note erases the scientist's correction | Loses work |
| Field by field, phone's clock wins | A phone set a day ahead wins every edit for a day | Fragile |
| Field by field, logical clock wins | Concurrent edits to one field are settled arbitrarily | Chosen; conflicts are rare and visible |

### Protecting a day of work

Phones break and fall into rivers. Offer a second copy: when two rangers meet, their phones can exchange unsent records directly, over a short-range link that needs no network. Because identities are unique and records are merged field by field, it does no harm if both phones later upload the same ones. A day's records take seconds to swap; photos are too large, which is one reason for the upload order in the photo deep dive. The exchange is encrypted with a key that only the service's phones hold.

## Deep dive: a position under trees

Turn on precise location when a new record is opened, wait for a good reading and turn it off. Save the accuracy with the position. Under dense trees it may be 30 metres, and the scientist needs to know that.

Each reading comes with an *accuracy*: a radius in metres within which the true position probably lies. Open ground often gives 5 metres; under a wet beech canopy 20 to 40 metres is common, and the first readings are usually the worst.

The wait can hide behind work the ranger does anyway: measuring a trunk with a tape takes half a minute. So positioning starts when the form opens:

### Swift
```swift
/// One reading from the location service.
struct Reading: Equatable {
    let latitude: Double
    let longitude: Double
    let accuracy: Double   // metres; smaller is better
    let seconds: Double    // since the record was opened
}

enum FixOutcome: Equatable {
    case waiting
    case good(Reading)        // as good as we hoped: stop the location service
    case bestEffort(Reading)  // out of patience: keep the best, with its accuracy
    case placeByHand          // nothing usable: ask the ranger to drop a pin
}

/// Collects readings while the ranger fills in the form, and decides when to
/// stop. A timer also calls `decide`, because under thick cover readings may
/// stop arriving altogether.
struct FixCollector {
    var target = 10.0        // metres: good enough to stop at once
    var patience = 30.0      // seconds before settling for the best so far
    var worstUsable = 50.0   // metres: anything worse is not worth keeping
    private(set) var best: Reading?

    mutating func add(_ reading: Reading) -> FixOutcome {
        if reading.accuracy > 0, reading.accuracy.isFinite,
           best.map({ reading.accuracy < $0.accuracy }) ?? true {
            best = reading
        }
        return decide(at: reading.seconds)
    }

    func decide(at seconds: Double) -> FixOutcome {
        if let best, best.accuracy <= target { return .good(best) }
        guard seconds >= patience else { return .waiting }
        guard let best, best.accuracy <= worstUsable else { return .placeByHand }
        return .bestEffort(best)
    }
}
```

Here are the readings for one oak under thick cover:

| Seconds | Accuracy | Best so far | Outcome |
| --- | --- | --- | --- |
| 0 | 65 m | 65 m | waiting |
| 4 | 38 m | 38 m | waiting |
| 9 | 21 m | 21 m | waiting |
| 15 | 24 m | 21 m | waiting |
| 22 | 16 m | 16 m | waiting |
| 31 | 18 m | 16 m | best effort: the reading from 22 s, 16 m |

The collector never reached 10 metres, so at 30 seconds it settles for the best reading it saw, which is not the latest. Readings with zero, negative or missing accuracy are ignored. If nothing arrives at all, as in a deep gully, the timer's call to `decide(at: 30)` returns `placeByHand`, and the ranger drops a pin on the offline map. A pin is saved with an accuracy the ranger chooses, such as 20 metres, and marked as placed by hand, never with an accuracy of zero.

| Way to get a position | Strength | Weakness |
| --- | --- | --- |
| First reading | Instant | The first readings are the worst |
| Best within a time limit | Good, and the wait hides behind measuring | Up to 30 s of positioning per tree |
| Average while standing still | Can beat any single reading in open ground | Errors under trees drift together, so averaging helps less than it seems |
| Pin on a map | Works with no satellites | Only as good as the map and the ranger |

Each fix also brings the satellites' own time, which is very accurate. The record stores it beside the phone's time; if the two differ by more than a few minutes, the phone's clock is wrong.

## Deep dive: photos from camera to server

Photos are 99% of the bytes and the slowest part to get home. Figure 2 shows the journey of each one.

![A photo is taken at full size in a temporary folder, then shrunk and fingerprinted, then waits in the photo list. When Wi-Fi is seen it uploads; if cut off or if the fingerprints differ it goes back to waiting. When the fingerprints match it is confirmed, and a week later it may be deleted, or sooner if space runs out](09-photo-journey.svg)
<p align="center">Figure 2: A photo is deleted only after the server proves it has the same bytes</p>

The photo is shrunk straight after it is taken, decoding at the reduced size as Chapter 5 describes. The full-size file stays in the temporary folder only until the shrunk copy is saved. The shrunk file's *fingerprint*, a SHA-256 hash of its bytes, is stored with it; the system's cryptography library computes it, and the code below receives it as text.

The phone sends photos through the system's background transfer service, in pieces, on Wi-Fi unless the ranger allows otherwise. Transfers continue after the app closes and resume after a dropped connection, as Chapter 6 explains. Three decisions remain the app's: what to send next, when a photo is safely home and when it may be deleted.

### Swift
```swift
enum Network { case none, cellular, wifi }

struct PhotoFile: Equatable {
    let name: String
    let record: String
    let order: Int              // 0 for a tree's first photo, 1 for its second
    let bytes: Int
    let fingerprint: String     // SHA-256 of the shrunk file, in hex
    let takenAt: Date
    var confirmedAt: Date?      // when the server reported the same fingerprint
}

/// The photos on the phone, what to send next and what may be deleted.
struct PhotoQueue {
    private(set) var photos: [PhotoFile] = []
    private(set) var mismatches = 0
    var cellularAllowed = false
    var keepFor: TimeInterval = 7 * 24 * 3600

    mutating func add(_ photo: PhotoFile) { photos.append(photo) }

    /// Every tree's first photo goes before any tree's second, oldest first,
    /// so a phone lost halfway through still leaves one photo of each tree.
    func nextUpload(on network: Network) -> PhotoFile? {
        guard network == .wifi || (network == .cellular && cellularAllowed) else { return nil }
        return photos
            .filter { $0.confirmedAt == nil }
            .min { ($0.order, $0.takenAt, $0.name) < ($1.order, $1.takenAt, $1.name) }
    }

    /// The server says what it stored. Only a matching fingerprint counts;
    /// a mismatch means a damaged upload, so the photo is sent again.
    @discardableResult
    mutating func serverStored(_ name: String, fingerprint: String, at time: Date) -> Bool {
        guard let i = photos.firstIndex(where: { $0.name == name }) else { return false }
        guard photos[i].fingerprint == fingerprint else {
            mismatches += 1
            return false
        }
        if photos[i].confirmedAt == nil { photos[i].confirmedAt = time }
        return true
    }

    /// Confirmed photos older than `keepFor`, plus, if space is short, more
    /// confirmed photos, the longest confirmed first, until `needBytes` are
    /// freed. A photo the server has not confirmed is never on the list.
    func deletable(now: Date, needBytes: Int = 0) -> [String] {
        let confirmed = photos
            .compactMap { p in p.confirmedAt.map { (photo: p, at: $0) } }
            .sorted { ($0.at, $0.photo.name) < ($1.at, $1.photo.name) }
        var chosen: [String] = []
        var freed = 0
        for (photo, at) in confirmed {
            if now.timeIntervalSince(at) >= keepFor || freed < needBytes {
                chosen.append(photo.name)
                freed += photo.bytes
            }
        }
        return chosen
    }

    mutating func remove(_ names: [String]) {
        let gone = Set(names)
        photos.removeAll { gone.contains($0.name) && $0.confirmedAt != nil }
    }
}
```

**The order** is the interesting choice. Suppose 400 photos of 200 trees are waiting and the Wi-Fi drops after 200 uploads. Sent in the order they were taken, 100 trees have both photos and 100 have none. Sent with every first photo ahead of every second photo, all 200 trees have one. The scientist can work with one photo per tree; a tree with none must be visited again.

**Confirmation** comes from the server, not from the transfer finishing, because a transfer can report success while the stored file is damaged. The server reports the fingerprint of what it stored, and only a match confirms the photo. A mismatch sends the photo back to the queue and is counted, because a rising count points at a faulty network device somewhere.

**Deletion** happens only when the server has confirmed the fingerprint *and* a week has passed. The week guards against server problems discovered late, such as storage restored from an older backup. If space runs short, `deletable` frees confirmed photos early, the longest confirmed first. Unconfirmed photos are never on the list, and `remove` refuses them even if asked: the rule lives in the one place that deletes.

| Alternative | Why not |
| --- | --- |
| Upload the 3 MB originals | Six times the storage and upload time, for detail the scientist does not need |
| Put the photo inside the record request | Base64 adds a third to the size, and the photo would hold up the small, precious records |
| Delete as soon as the upload finishes | A finished transfer is not proof of a good copy |

## Deep dive: "Is it all in?"

One screen answers the question every ranger has on Friday: "Is it all in?" It shows records sent, photos sent and anything that needs attention.

The tempting way to build it is to count what the phone believes it has sent. That belief can be wrong both ways. An answer can be lost after the server saved a record, as Chapter 3 showed. Worse, the server can be restored from a backup that predates Tuesday's uploads, so the phone believes Tuesday is in when it is not. So the phone asks. It sends a *manifest*, listing each record's identity with its highest clock and each photo's name with its fingerprint, and the server answers with what it actually holds. For a full trip that is 2,400 entries of about 60 bytes, some 150 KB.

### Swift
```swift
/// What the phone holds: each record's highest clock and each photo's fingerprint.
struct Manifest {
    var records: [String: Int] = [:]
    var photos: [String: String] = [:]
}

/// The server's answer to a manifest, plus records it refused and why.
struct Receipt {
    var records: [String: Int] = [:]
    var photos: [String: String] = [:]
    var refused: [String: String] = [:]
}

struct AllIn: Equatable {
    var recordsIn = 0, recordsWaiting = 0
    var photosIn = 0, photosWaiting = 0
    var attention: [String] = []

    var isEverythingIn: Bool { recordsWaiting == 0 && photosWaiting == 0 && attention.isEmpty }
}

/// The Friday question, answered by comparing two lists rather than trusting
/// the phone's memory of what it sent.
func allIn(phone: Manifest, server: Receipt) -> AllIn {
    var summary = AllIn()
    for (id, clock) in phone.records.sorted(by: { $0.key < $1.key }) {
        if let reason = server.refused[id] {
            summary.attention.append("record \(id) refused: \(reason)")
        } else if let theirs = server.records[id], theirs >= clock {
            summary.recordsIn += 1
        } else {
            summary.recordsWaiting += 1
        }
    }
    for (name, fingerprint) in phone.photos.sorted(by: { $0.key < $1.key }) {
        guard let stored = server.photos[name] else {
            summary.photosWaiting += 1
            continue
        }
        if stored == fingerprint {
            summary.photosIn += 1
        } else {
            summary.photosWaiting += 1
            summary.attention.append("photo \(name) arrived damaged; sending again")
        }
    }
    return summary
}
```

A record is in when the server's copy has a clock at least as high as the phone's; a lower clock means the latest edits are still on their way. A photo is in when the fingerprints match. A record the server refused, for example because a girth of 4,120 cm failed a sanity check, is listed by name, and tapping it opens the record. Sorting makes the list come out in the same order every time, which people notice and tests rely on.

On screen this becomes three lines: "Records: 798 of 800 in, 2 waiting. Photos: 1,590 of 1,600 in, 10 waiting for Wi-Fi. 1 needs attention." A large tick appears only when `isEverythingIn` is true. Rangers trust such a screen only if it is never wrong.

## Deep dive: possible duplicates

The server compares each new tree with those nearby. The same species, a similar size and a distance smaller than the two accuracies combined make it a *possible* duplicate. The app does not decide. It shows the scientist both photos side by side.

### Swift
```swift
struct Tree {
    let species: String
    let trunk: Double       // centimetres around
    let latitude: Double
    let longitude: Double
    let accuracy: Double    // metres
}

/// Metres between two points. Accurate enough for short distances.
func metres(_ a: Tree, _ b: Tree) -> Double {
    let perDegree = 111_320.0
    let north = (a.latitude - b.latitude) * perDegree
    let middle = (a.latitude + b.latitude) / 2 * .pi / 180
    let east = (a.longitude - b.longitude) * perDegree * cos(middle)
    return (north * north + east * east).squareRoot()
}

func mayBeSameTree(_ a: Tree, _ b: Tree) -> Bool {
    a.species == b.species
        && abs(a.trunk - b.trunk) <= 0.1 * max(a.trunk, b.trunk)
        && metres(a, b) <= a.accuracy + b.accuracy
}
```

`metres` treats a small patch of the Earth as flat. A degree of latitude is about 111,320 metres everywhere; a degree of longitude shrinks with the cosine of the latitude. Over a few kilometres this is within half a per cent of the exact distance, which the tests check against the haversine formula.

The distance test is the clever part, and Figure 3 shows why. Each position is the centre of a circle whose radius is its accuracy. If the circles touch or overlap, one tree in both places is possible. Ana recorded a beech with an accuracy of 12 metres, and Ben recorded one 17 metres away with an accuracy of 9 metres. Since 17 ≤ 12 + 9 = 21, and the girths of 212 and 205 cm differ by less than 10% of 212, the pair is flagged. Had Ben's tree been 23 metres away, it would not be.

![Left: two circles of radius 12 m and 9 m whose centres are 17 m apart overlap, so the trees may be the same. Right: a grid of square cells; a tree is compared only with trees in its own cell and the eight around it](09-duplicate-check.svg)
<p align="center">Figure 3: Overlapping circles make a possible duplicate; a grid keeps the search local</p>

The check fails in both directions. One ranger calls a tree a hornbeam and the other a beech, so one tree is not matched; comparing by genus for often-confused species helps. A row of similar trees planted together produces false matches, which the photos settle in seconds. That is why the result is a question for a person, not an automatic merge.

### Comparing only neighbours

The forest's database holds perhaps two million trees. Comparing each of 8,000 new trees with all of them is 16 billion comparisons a night, nearly all between trees kilometres apart. Two trees can match only if they are within twice the worst accuracy of each other. So divide the map into square cells at least that wide, and compare each tree only with trees in its own cell and the eight around it:

### Swift
```swift
struct GridCell: Hashable {
    let x: Int
    let y: Int
}

/// Every pair (i, j), i < j, for which `mayBeSameTree` holds, without
/// comparing every tree with every other. Two trees can only match if they
/// are within twice the worst accuracy of each other, so with cells at least
/// that wide, a match is always in the same cell or one of the eight around it.
func possibleDuplicates(_ trees: [Tree]) -> [(Int, Int)] {
    guard let worst = trees.map(\.accuracy).max() else { return [] }
    let perDegree = 111_320.0
    let latitudes = trees.map(\.latitude)
    let middle = (latitudes.min()! + latitudes.max()!) / 2
    let squeeze = cos(middle * .pi / 180)
    let side = 2 * max(worst, 0) * 1.05 + 1   // a margin for the flat-map shortcut
    func cell(_ t: Tree) -> GridCell {
        GridCell(x: Int((t.longitude * perDegree * squeeze / side).rounded(.down)),
                 y: Int((t.latitude * perDegree / side).rounded(.down)))
    }
    var buckets: [GridCell: [Int]] = [:]
    for (i, tree) in trees.enumerated() { buckets[cell(tree), default: []].append(i) }
    var pairs: [(Int, Int)] = []
    for (i, tree) in trees.enumerated() {
        let home = cell(tree)
        for dx in -1...1 {
            for dy in -1...1 {
                for j in buckets[GridCell(x: home.x + dx, y: home.y + dy)] ?? [] where j > i {
                    if mayBeSameTree(tree, trees[j]) { pairs.append((i, j)) }
                }
            }
        }
    }
    return pairs.sorted { ($0.0, $0.1) < ($1.0, $1.1) }
}
```

The grid uses one cosine for the whole area, while `metres` uses each pair's own, so the cells are made 5% wider than strictly needed, plus a metre. The tests compare the result with checking every pair, on thousands of random trees at several latitudes and on a lattice of trees exactly at the limit, and the two agree.

With accuracies up to 35 metres, cells are about 75 metres across. Two million trees in 1,500 square kilometres is about 7.5 trees per cell, so each new tree is compared with roughly 70 neighbours instead of two million. A real server would use its database's spatial index, which rests on the same idea.

## When things go wrong

Maps of the area are downloaded before the trip. The app checks for them on the evening before and warns if they are missing, checking every file against the package's fingerprints, because an interrupted download can leave a package that looks present and is half empty.

| Failure | How you notice | What the design does |
| --- | --- | --- |
| Phone falls in a river | It stops syncing; its manifest never arrives | Unsent records survive on phones it met; first photos were sent first |
| Battery dies mid-record | Draft found on the next start | Every field was already saved; the form reopens where it stopped |
| Storage runs low | Free space checked at the depot and before each photo | Warn at the depot below 2 GB; free confirmed photos early; never refuse a record |
| Phone's clock is wrong | Satellite time and phone time disagree | Merging never uses the clock; times are corrected on the server |
| Server refuses a record | Listed under "needs attention" | The ranger fixes it; the outbox moves on to other records |
| An upload arrives damaged | Fingerprint mismatch | The photo is sent again |
| A map is missing | The evening check | A warning in time to fix it at the depot; recording still works without a map |
| The species list changes | A new list version at the depot | Records keep the code and list version they were made with |
| The app is updated mid-trip | Should not happen | Managed phones hold updates while a trip is in progress |

The last row is a gift of managed phones: the database migration described in Chapter 8 never runs in a forest with nobody to help.

## In the hand

Rangers wear gloves, and the sun is bright. Use large buttons, strong contrast and the last species as the default. Fewer taps per tree saves more time than any clever syncing. Girth uses a large number pad, health is three big buttons, and the species picker starts with the ten species this ranger records most often. Each tap saved is saved 200 times a day.

## Release and testing

Because the service owns the phones, releases are staged by team: one team uses a new version for a week before the rest. Unit tests check the merge laws on random histories, the position collector on traced readings, the photo order, the deletion rule and the Friday summary. Three further tests matter for this app:

- **A simulated trip.** With the network off for four simulated days, create 800 records and 1,600 photos, stop the app at random moments, then turn the network on and require `isEverythingIn` to become true.
- **Real old databases.** Databases kept from real trips on each earlier version must migrate and sync on the new one.
- **The forest itself.** A ranger records 50 trees in gloves, in rain and in bright sun, timed with a stopwatch.

Once released, watch time per tree, battery left at the end of the day, the share of positions worse than 30 metres, the time from a photo being taken to it being confirmed, and fingerprint mismatches.

## In the interview

Start with the questions, and say why "losing a day of work" outranks everything. Draw the phone as a complete system that happens to sync. Then take the hard parts one by one: records, positions, photos and the Friday screen.

**"Why not use a cloud database that syncs by itself?"** It can be the right choice, and would save months. Check first what it does when two copies change the same field, whether it handles large files in the background, and how it behaves after four days offline with 800 changes. If its rule is "whole record, latest wins", the scientist's corrections will be lost.

**"A ranger starts a trip with 3 GB free. What happens?"** A trip needs under 1 GB, so nothing. With 600 MB free, the app warns at the depot and frees confirmed photos from earlier trips; if space still runs low mid-trip, it shrinks new photos further. It never refuses a record.

**"How would you add species suggestions from photos?"** On the phone, with a small model shipped in the app, so it works offline. Show the top three suggestions as buttons in the species picker, never fill the field automatically, and record whether the ranger took the suggestion, which tells you how good the model is.

## Try it

1. The list of species is updated in the middle of a trip. What happens to records that use an old name?
2. A phone's clock is wrong by a day. How would you notice, and which records are affected?
3. A depot's line uploads at 30 Mbit/s, and 12 rangers return at once with full four-day trips. How long until every photo is in, and what would you change?
4. Ana and Ben record the same oak 14 metres apart, with accuracies of 5 and 6 metres. Does `mayBeSameTree` flag it? Should it?

### Answers

**1.** Nothing changes mid-trip; the new list arrives at the depot. Records keep the code and list version they were made with. A renamed species keeps its code, so only the displayed name changes. If a species was split in two, the old code is marked retired with both successors, and the review tool lists its records for a scientist to assign. The app never rewrites what the ranger chose.

**2.** Every fix carries satellite time. If the phone's time differs by more than a few minutes, the server corrects the record's times by the difference. Merging is unaffected, because it uses logical clocks. The records at risk are drafts with no position yet, which the server corrects using the offset measured later on the same phone.

**3.** 12 × 800 MB is 9.6 GB, or 76,800 megabits: 2,560 seconds at 30 Mbit/s, about 43 minutes. Records arrive in the first seconds, so the scientist is not waiting. To shorten Friday, upload photos whenever Wi-Fi is seen during the week, and let phones carry on in the background after the rangers have gone home.

**4.** No. They are 14 metres apart and the accuracies add up to 11. Should it? Probably. Reported accuracies under trees are often optimistic. A common fix is a floor, such as treating any accuracy below 10 metres as 10 when searching for duplicates. With that floor, 14 ≤ 20 and the pair is flagged for the scientist.

## Summary

Design a field survey app around its worst day. Records are saved field by field from the first keystroke, with identities made on the phone so that every request is safe to repeat. Copies are merged field by field using logical clocks, so they can travel by any route, including from phone to phone, and still agree. Positions are collected behind work the ranger does anyway and saved with their accuracy. Photos are shrunk at once, sent first photo first over Wi-Fi, confirmed by fingerprint and deleted only on proof. The Friday screen asks the server rather than trusting the phone's memory. Possible duplicates are found with overlapping circles and a grid, then shown to a person.
