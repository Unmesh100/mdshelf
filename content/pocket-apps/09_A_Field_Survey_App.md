# 09. A Field Survey App

Rangers walk through forests and record the trees they see: species, size, health, a photo and a position. There is no signal for hours at a time. At the end of the week a scientist needs clean data on a map.

This chapter designs the whole app, drawing on most of the book: the device as the place where work happens (Chapter 4, Working Without a Signal), photos shrunk and sent in the background (Chapters 5 and 6), requests that are safe to repeat (Chapter 3) and careful releases (Chapter 8). Those chapters explain the tools. This one is about the choices that remain when you know them all, because in a complete app every choice leans on another: what you do about thieves decides what you can do about duplicates, and a spare phone in a glove compartment turns out to touch the merge rule, the battery and the name that each phone goes by.

## How to read this chapter

The order is the order of the work. First come the people, their day and the numbers. Then the form, the data and the merge rule. The longest stretch takes the hard problems one at a time: lost phones, positions under trees, photos, a few minutes of signal, the question "Is it all in?", duplicates and thieves. After that the design meets the world: battery, gloves, managed phones, tests, the change from paper, three neighbouring surveys that need different answers, and four weeks that went badly.

| Reading | What to read |
| --- | --- |
| First | From "Find out what matters" to "The design at a glance", then the six sections that begin with "Deep dive" |
| Second | Everything else, with a compiler open. The Swift runs on the command line. A short loop around the functions gives the numbers quoted here; the last digits change with the seed |
| The night before an interview | The requirements, Figure 2, "Common mistakes", "In the interview" and the summary |

The forestry service, its people and its bad weeks are invented. So are the business figures, the battery rates and the model forests; the tables made by code show what follows from those assumptions, not what a real forest would give. Statements about iOS, Android, their managed modes and the named policies were looked up in the documentation in December 2026.

## A day behind a ranger

Before the first meeting, two people from the team put on boots and followed Ana, who has done this survey on paper for six years. They were not allowed to suggest anything. They wrote down times.

| What they saw | What it means |
| --- | --- |
| She walks up to a tree, looks for ten seconds, and already knows the species | The species is decided before the clipboard comes out. The form should start there |
| Tape round the trunk with both hands, the pencil between her teeth | Nothing can be typed while measuring, but a phone in a chest pocket could be doing something |
| She reads the tape aloud to herself, twice | Numbers get lost between the tape and the paper |
| At tree 31 she writes "?" and moves on | She does not know, and the paper lets her say so |
| It rains. She turns her back to it and writes under her hood | The phone will be wet, held close, and read at an angle |
| At noon she meets Ben. They compare where they have been, and find they both did the stream | Duplicates begin with two people and an unclear border |
| In the vehicle she counts the lines on the last sheet and says the number aloud | She has her own way of knowing that nothing is missing |
| On Friday someone else types it all in, 14 minutes a sheet | Half the errors in last year's data were made here |

Three of these changed the design more than any answer in the meeting that followed. The "?" became a permitted answer to every question. The tape gave the app half a minute in which the phone is idle and the ranger is standing at the tree, which is the best moment there is to find a position. And the count in the vehicle became a feature: the number she says aloud is the only record of the day's work that no software has touched, so the app shows its own number beside it.

The most useful question of the day came at the end. "What do you do when the pencil breaks?" She had three pencils. A person who carries three pencils will also want to know what happens when the phone breaks, and she will not accept "that hardly ever happens".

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

One question is missing from the dialogue, and most candidates never ask it: *what decision is the data for?* Here the answer is a felling plan for the next two years. A felling plan needs to know that a stand is mostly beech of a certain size. It does not need every tree's height to the centimetre, and it can stand a few wrong species, provided they are wrong at random. It cannot stand errors that all lean the same way. That sentence will decide an argument about buttons later in the chapter.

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
| Durability | A typed field survives a crash, the app being removed or a flat battery; a lost phone costs less than a day | Losing a day of work is the disaster |
| Speed in use | Under 45 seconds of app time per tree, measuring aside | 200 trees in an eight-hour day leaves 2.4 minutes per tree, walking included |
| Offline | Four days: 800 records and 1,600 photos | The longest trip |
| Battery | 30% left after a ten-hour day without charging | The phone is also the ranger's safety line |
| Storage | Under 2 GB for a whole trip | The phone holds maps and other work apps too |
| Freshness | Records on the server within an hour of any signal; photos within a day of Wi-Fi | The scientist plans next week from this week's data |
| Privacy | Positions encrypted on the phone; rare species blurred in public maps | Rare trees attract thieves |

The first row deserves a second look. Saving to the phone's own storage protects against everything except the loss of the phone, and a phone that goes into a river takes four days with it, not one. So durability here has two halves, and the second cannot be met by the app alone.

It also helps to know what a second is worth. With 40 of the 60 rangers in the field on a working day and 250 working days, the service records 10,000 ranger-days a year, or two million trees. One second saved on each tree is two million seconds, 556 hours, about 69 working days of eight hours. The same sum turned round is the best defence against a growing form. "Could we also ask whether there is moss?" sounds free. At four seconds a tree it costs 2,222 hours a year, more than one ranger does. People who ask for a question should be shown its price first.

## Size it up

**Records.** A record with its field stamps is about 1 KB as JSON. A four-day trip of 800 records is 0.8 MB. Even over a weak mobile signal of 100 kbit/s that is 6.4 megabits, about 64 seconds. Records can go whenever any signal appears.

**Photos.** That is 400 photos a day. At 3 MB each it comes to 1.2 GB a day and nearly 5 GB in four days. The text is tiny by comparison. So photos and records need separate treatment: records first, because they are small and precious, and photos afterwards on Wi-Fi.

Shrinking photos to about 500 KB, roughly 2,000 pixels on the long side, brings four days down to 800 MB. Ask the scientist if that is good enough to identify a leaf. Here they agree, if one photo of each tree is a close-up of leaves or bark.

**Maps.** A trip covers a block of forest perhaps 15 km square. Map tiles at zoom level 16 are about 611 m wide at the equator and narrower towards the poles: at 57° north, about 333 m. Dividing gives 45 tiles a side, and the true number is a little higher, because a block hardly ever begins exactly where a tile does.

```swift
/// Map tiles needed at one zoom level to cover a square of `kilometres` a side
/// around a point. Tiles are cut from one map of the whole world, 2^zoom of
/// them across, so a square nearly always starts and ends inside a tile.
func tilesFor(latitude: Double, longitude: Double, kilometres: Double, zoom: Int) -> Int {
    let across = pow(2, Double(zoom)), half = kilometres * 500 / 111_320
    let widen = cos(latitude * .pi / 180)
    func column(_ degrees: Double) -> Int { Int((degrees + 180) / 360 * across) }
    func row(_ degrees: Double) -> Int { Int((1 - asinh(tan(degrees * .pi / 180)) / .pi) / 2 * across) }
    let columns = column(longitude + half / widen) - column(longitude - half / widen) + 1
    let rows = row(latitude - half) - row(latitude + half) + 1
    return columns * rows
}
```

| Zoom level | 10 | 11 | 12 | 13 | 14 | 15 | 16 | All |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Tiles for the block | 4 | 9 | 16 | 49 | 156 | 576 | 2,116 | 2,926 |

At level 16 it is 46 × 46, and the coarser levels add about a third. At an illustrative 40 KB a tile, 2,926 tiles are 117 MB. (The formula is the usual one for web maps. It is meant for forests, not for the poles or the date line, where it breaks down.) At the equator the same block needs only 676 tiles at level 16. A map budget copied from a team in another country can be wrong by a factor of three.

Where the tiles come from matters as much as how many there are. The public tile server of OpenStreetMap forbids exactly this use: its policy does not allow bulk downloading or saving areas for later. The forestry service has maps of its own and makes its own packages. A service without them needs a supplier whose terms allow offline copies, and that is a contract, so start early.

**The trip in total** is 800 MB of photos, 117 MB of maps and a megabyte of records: under 1 GB, inside the 2 GB budget with room for a bad day.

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
6. In the evening, and whenever two rangers meet, records that are not home yet are copied to a second device.
7. The server merges each record with any copy it holds. Each night the duplicate finder compares new trees with their neighbours, for the scientists' review tool.

### One decision forces the next

The list reads as if each step could be chosen by itself. It cannot. Figure 2 shows some of the pulls between them, and the rest of the chapter can be read as a walk along its arrows.

![Ten boxes joined by arrows. A lost phone may cost less than a day leads to an evening copy on a spare phone. That leads to two phones holding one ranger's records, which needs a name for each installation, and to copies that others carry, which must be sealed because of the rare trees. The rare trees also limit which known trees a phone may show, which limits asking about duplicates at the tree. The Friday tick gates app updates](09-chain.svg)
<p align="center">Figure 2: Choices that look separate and are not</p>

Take the upper chain. Losing less than a day needs a copy somewhere else each evening. The cheapest somewhere else is the spare phone that every vehicle carries anyway. When the ranger's phone breaks, that spare takes over, so for a while two phones have written on behalf of one ranger. The merge rule tells edits apart by the name of the device that made them. Hence the spare needs a name of its own, and if nobody thinks of that, the design loses edits in a way that no single part of it can be blamed for. One of the four bad weeks near the end is that story.

The lower chain is about thieves. Copies carried by other people hold rare positions, so they must be sealed. And the best way to avoid duplicates is to show the ranger the trees already known nearby, which would put those positions on sixty phones.

## The form is a measuring instrument

A paper form collects whatever people write. A form in an app shapes what they write, and every choice in it leaves a mark in the data.

| Field | How it is answered | The decision behind it |
| --- | --- | --- |
| Species | One of 40 codes, or a vaguer one: "an oak" | Somebody forced to choose between two oaks will choose, and the guess looks like knowledge |
| Girth | Centimetres round the trunk, 1.3 m above the ground | The height is printed on the field itself. A girth measured at the hip is a different number |
| Health | Good, damaged, dying | Three words that two rangers would use alike. A scale from 1 to 10 gives more digits and less agreement |
| Position | Collected by the phone, or a pin | Never typed |
| Photos | The whole tree, then leaf or bark | The second is the evidence for the species |
| Notes | Free text | Whatever the form forgot. Read them every month: a note that keeps coming back is a missing question |

Every question also accepts "cannot tell". Without it, people leave a field empty, and an empty field has three meanings: not asked yet, forgotten, and looked at without success. A scientist treats the three differently, so the app has to keep them apart.

Then there are the checks. A girth of 4,120 cm is a slip of the thumb: 412.0 without its point. A girth of 690 cm is probably a slip as well, and now and then it is the finest oak in the county. A form that refuses both throws away its best data, and a form that accepts both is not checking. So a number has two ranges.

```swift
enum AnswerKind {
    case choice([String])
    case measure(possible: ClosedRange<Double>, usual: ClosedRange<Double>)
    case words
}

struct Question {
    let field: String
    let kind: AnswerKind
    var required = true
}

enum Finding: Equatable {
    case missing(String)        // no answer yet: the record stays a draft
    case impossible(String)     // cannot be right: ask again
    case unusual(String)        // could be right: ask once, then believe it
}

/// Checks a record against the form. It never changes the record and never
/// stops it from being saved.
func findings(_ record: SurveyRecord, form: [Question]) -> [Finding] {
    form.compactMap { question in
        let name = question.field
        guard let value = record[name], !value.isEmpty else { return question.required ? .missing(name) : nil }
        if value == "cannot tell" { return nil }        // an honest answer to any question
        switch question.kind {
        case .words:
            return nil
        case .choice(let allowed):
            return allowed.contains(value) ? nil : .impossible(name)
        case .measure(let possible, let usual):
            guard let number = Double(value), possible.contains(number) else { return .impossible(name) }
            return usual.contains(number) ? nil : .unusual(name)
        }
    }
}
```

Take a beech with a girth of 690, no health entered yet, and the species given as "bech" by an old import.

| Field | Value | Finding | What the ranger sees |
| --- | --- | --- | --- |
| Species | bech | impossible | The picker opens again |
| Girth | 690 | unusual | "690 cm. Is that right?" and, after one tap on *Yes*, never again |
| Health | (empty) | missing | A small mark. The record is a draft |
| Notes | (empty) | none | Nothing: notes are not required |

Two rules hold this together. The checks never stand between the ranger and the save: an impossible girth is stored like any other value, because the ranger may be running from a wasp, and a wrong number with a mark on it is worth more than a lost one. And the server repeats the checks with its own, newer list, so a record that satisfied the phone can still be refused. The "Is that right?" answer is stored in the record as well. Otherwise the scientist asks the same question on Monday that the ranger answered on Tuesday.

The status of a record is not stored at all. It is worked out: a *missing* or *impossible* finding makes it a draft, a refusal by the server puts it under "needs attention", and anything else is complete. A stored status is a second copy of the same fact. Sooner or later an import, a merge or a new version of the form changes the fields and forgets the status, and then the list says "complete" about a tree with no species.

## Ten buttons for forty species

The species comes first, 200 times a day, from a list of 40. Ten large buttons fit on a screen that is used with gloves. A species on one of the ten costs one tap. A species that is not there costs a search, about eight seconds with cold hands (illustrative). Which ten should they be?

```swift
/// Repeatable random numbers for the experiments in this chapter. The same
/// seed always grows the same forest.
struct Luck: RandomNumberGenerator {
    private var state: UInt64

    init(_ seed: Int) { state = UInt64(bitPattern: Int64(seed)) &* 0x9E37_79B9_7F4A_7C15 | 1 }

    mutating func next() -> UInt64 {
        state ^= state >> 12
        state ^= state << 25
        state ^= state >> 27
        return state &* 0x2545_F491_4F6C_DD1D
    }

    /// At least 0 and less than 1.
    mutating func fraction() -> Double { Double(next() >> 11) / 9_007_199_254_740_992 }

    /// One draw from the bell curve with mean 0 and spread 1.
    mutating func bell() -> Double {
        (-2 * log(1 - fraction())).squareRoot() * cos(2 * .pi * fraction())
    }
}
```

```swift
enum PageRule: CaseIterable { case alphabet, often, latest, fading }

/// The species to offer on the first page, best guess first. `history` is what
/// this ranger has recorded so far, oldest first.
func firstPage(_ history: [String], all: [String], rule: PageRule, size: Int = 10) -> [String] {
    var score: [String: Double] = [:]
    for (i, species) in history.enumerated() {
        switch rule {
        case .alphabet: break
        case .often:    score[species, default: 0] += 1
        case .latest:   score[species] = Double(i + 1)
        case .fading:   score[species, default: 0] += pow(0.95, Double(history.count - 1 - i))
        }
    }
    return Array(all.sorted { (score[$0] ?? 0, $1) > (score[$1] ?? 0, $0) }.prefix(size))
}

/// The species met on a walk. A stand of trees has four common species and a
/// tenth of strangers, and after 40 trees or so the ranger enters another stand.
func walk(_ trees: Int, all: [String], luck: inout Luck) -> [String] {
    func anySpecies() -> String {                       // some are far commoner than others
        let u = luck.fraction()
        return all[Int(Double(all.count) * u * u)]
    }
    var stand = (0..<4).map { _ in anySpecies() }
    return (0..<trees).map { _ in
        if luck.fraction() < 1.0 / 40 { stand = (0..<4).map { _ in anySpecies() } }
        let u = luck.fraction()
        if u < 0.1 { return anySpecies() }
        return stand[u < 0.55 ? 0 : u < 0.75 ? 1 : u < 0.9 ? 2 : 3]
    }
}

/// How often the right species was on the first page, and how often it was the
/// first button, over one walk.
func buttonsThatHelp(_ species: [String], all: [String], rule: PageRule) -> (onPage: Double, first: Double) {
    var onPage = 0, first = 0
    for i in species.indices {
        let page = firstPage(Array(species[..<i]), all: all, rule: rule)
        if page.contains(species[i]) { onPage += 1 }
        if page.first == species[i] { first += 1 }
    }
    let n = Double(max(1, species.count))
    return (Double(onPage) / n, Double(first) / n)
}
```

The model walk goes through stands of trees: in each, four species make up nine tenths, and after 40 trees or so the ranger enters another stand. The four rules are the alphabet, the ranger's most frequent species, the most recently used, and *fading* counts, in which each new tree makes all the older ones count 5% less.

| Rule for the page | Right species on the page of ten | Right species is the first button | Time lost to searching, per day |
| --- | --- | --- | --- |
| Alphabet | 28.4% | 3.7% | 19 min |
| Most often so far | 76.1% | 20.3% | 6.4 min |
| Latest used first | 88.2% | 30.2% | 3.1 min |
| Fading counts | 88.1% | 35.4% | 3.2 min |

![Four curves of the share of trees whose species is on the first page, against the number of buttons from 1 to 16. Latest used and fading counts rise steeply to about 85 per cent at six buttons and flatten. Most often rises more slowly, and the alphabet climbs in a nearly straight line](09-first-page.svg)
<p align="center">Figure 3: The forest changes under the ranger, so a rule that forgets beats one that remembers everything</p>

(Averages over 20 walks of 400 trees.) "Most often" sounds like the natural choice and is the weakest of the three that learn, because it remembers last week's forest. The curves in Figure 3 say something about the layout too: from six buttons on, the good rules gain little. Eight bigger buttons may serve a gloved hand better than ten.

There is one more consideration, and it argues against both winners. Buttons that move are slow. A ranger's thumb learns that beech is top left. If the order changes after every tree, she has to read the page each time. So the app works the page out with fading counts, but only when a new stand seems to have begun: when a species that is not on the page has been searched for twice. Until then the buttons stay where they are.

### The price of a default

It is tempting to go one step further and fill in the last species automatically. The walk has the numbers for it. A tree is the same species as the one before it 30.3% of the time, so on 61 of the 200 trees the ranger saves a tap, about a minute and a half a day.

On the other 139 trees she has to notice that the field is already filled, and wrongly. Suppose she misses that once in 50 times, when it rains and the next tree is close. That makes 2.8 wrong trees a day, or 111 a day for 40 rangers, and they are not wrong at random. Every one of them is an extra tree of whatever species was common just there. This is the leaning error that a felling plan cannot stand, bought for 91 seconds.

So the last species is the first button, in a fixed place above the ten others, and never the value. An empty field asks to be filled. A filled one asks only to be believed.

## One tree, from tap to tap

The requirement allows 45 seconds of app time for a tree. Getting a position takes 25 seconds on average and up to 30, and it would eat most of that if anybody had to wait for it. Nobody does, because of the order of the steps.

![A timeline of 75 seconds for one tree, with three lanes. In the first lane the ranger taps New tree and the species, measures with the tape while the phone hangs in its pouch, types the girth and the health, and takes two photos. In the second lane positioning runs from the first tap until second 26, entirely behind the measuring. In the third lane small marks show a save after every field](09-one-tree.svg)
<p align="center">Figure 4: The position is found while both hands are on the tape</p>

*New tree* is the first tap because it starts the position. The species comes second because she already knows it. Then the phone goes back into its pouch while she measures, with the positioning running and the screen off. The photos come last, since a wet lens or a steep bank can delay them, and by then everything small has been saved.

The camera is the riskiest moment. On Android, asking the system's own camera app for a picture sends your app to the background just when memory is shortest, and the documentation says plainly that with something as demanding as a camera it is almost certain that your process will be destroyed at some point. The survey app has its own camera screen, which avoids the switch, saves two confirming taps a photo, and keeps the picture out of the shared gallery. The identity of the open tree is still written down before the camera starts, because the same thing can happen for other reasons, and a photo that comes back to an app with no memory of its tree is worthless.

Interruptions follow from the same thinking.

| What happens at second 40 | What the app does |
| --- | --- |
| A call comes in | Everything typed is stored. Afterwards the same tree is open at the same field |
| The ranger walks on and taps *New tree* with one still open | The first stays a draft, without a question, and shows in the list as "beech, no photos". A dialogue here would be answered without being read |
| The phone is locked and put away for an hour | Positioning has stopped at its limit of 30 seconds. The form opens again as it was |
| She realises that she began a record by mistake | She marks it *withdrawn*, with a reason. Nothing is deleted |

The last row is a decision about data. A record that vanishes leaves nothing to compare on other copies: the server would send it back, or keep it for ever, or need special messages about deleted things. "Withdrawn" is an ordinary field with a value and a stamp. It merges like the others, and the count of trees still adds up.

There are four screens in all: the list of today's trees with the count at the top, the form, the map with today's trees on it, and "Is it all in?". The settings screen that somebody drew in the first week was removed when nobody could name a setting that a ranger should change in a wood.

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
| records | Identity, number of the day, fields with stamps | Saved on every change; the status is worked out |
| outbox | Records changed since the server last confirmed them | Written in the same transaction as the record, as in Chapter 4 |
| photos | Name, record, first or second, size, fingerprint, time taken, time confirmed | The image itself is a file |
| copies | Sealed records carried for other people | Emptied only by the server's word |
| species | Code, names, list version, retired, replaced by | Updated between trips |
| areas | Map packages on the phone, with their versions and a checked flag | Checked the evening before a trip |

Photos are files in the support folder, never the cache folder, which the system may empty. Identities are created on the phone as random UUIDs, so a tree has its final identity from the first moment, and the server never needs to rename it.

The server's side has one table that the phone lacks, and it is the most important one.

| Server table | Columns | The question it answers |
| --- | --- | --- |
| record_fields | record, field, value, clock, device; one row for each field | What do we believe now? |
| field_history | the same, one row for each version ever received, with the time it arrived | Who said what, and what was overruled? |
| photos | name, record, fingerprint, size, place in storage | Is this photo here, and is it whole? |
| trips | trip, ranger, devices, start, expected return | Whose phone have we not heard from? |

`field_history` has a unique key on record, field, clock and device, so a record that arrives twice adds nothing. It grows by about five rows a tree, ten million a year, which is a small table for a server. It gives the review tool its "was: beech, Ana, 12 May", it lets a scientist's own mistake be taken back, and it will turn out to be the only thing that can answer the Friday question correctly.

### When the answer is no

| Status | Reason in the body | What the phone does |
| --- | --- | --- |
| 422 | `girth_out_of_range`, with the field's name | Lists the tree under "needs attention"; opens it at that field |
| 422 | `unknown_species_code` | Keeps the record and says nothing to the ranger, who did nothing wrong. The report goes to the service |
| 409 | `same_stamp_different_value` | Stops sending this record and reports both devices |
| 403 | `not_your_trip` | Keeps the record and tells the ranger to ring the office |
| 413 | `photo_too_large` | Shrinks the photo again and sends it under a new name |
| 401 | (none) | Asks for a new session in the background. Recording goes on |

The third column is where most such tables end too early. "Show an error" is not a decision. For each refusal somebody has to decide who can put it right: the ranger, the phone, or the office. Only the first row needs the ranger, and even that one can wait for the evening.

## Deep dive: a record that cannot be lost

Records are saved field by field while the ranger types, not when they press *Done*. A glove sends the app to the background, the phone dies at 2%, or the system removes the app to free memory for the camera: in each case the record is there as a draft when the app opens again.

Saving is the easy half. The hard half is that a record can exist in several copies: on the ranger's phone, on another device as a backup, and on the server, where a scientist may correct it. The copies must be merged without losing anyone's work, in any order, any number of times.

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

The reason is short enough to give in full. For one field, merging picks the larger of two stamps, and "the larger of" has all three properties for anything that can be put in order, whether numbers or names. A record is a handful of fields treated separately, so it inherits them. The argument has one hidden premise: *equal stamps mean equal values*. If two different values ever carry the same clock and the same device, neither is larger, each copy keeps its own, and nothing that happens afterwards brings them together. Every installation of the app must therefore have a name that no other installation has ever had. Remember this premise when the spare phone comes out of the glove compartment.

| Way to merge | What goes wrong | Verdict |
| --- | --- | --- |
| Whole record, latest wins | Ana's note erases the scientist's correction | Loses work |
| Field by field, phone's clock wins | A phone set a day ahead wins every edit for a day | Fragile |
| Field by field, logical clock wins | Concurrent edits to one field are settled arbitrarily | Chosen; conflicts are rare and visible |

### Merged, and still wrong

Merging by fields has a price that the table does not show. Ana marks a tree as dying and notes "bark falling off in plates, not healthy". On the same day the scientist, looking at the leaf photo, corrects the species from beech to plane. Planes shed their bark in plates every year, in perfect health. Both edits survive, the merge is flawless, and the record now says something that neither person believes.

No rule for single fields can see this. What the server can do is notice when the *grounds* for a value have changed. Health was judged for a beech, and the record is no longer a beech. So after each merge the server runs a few checks across fields: a species changed after the health was judged, a girth far outside what the new species reaches, a position moved after the photos were taken. Each puts the record on the scientist's list with a sentence such as "health was judged when this was a beech". About five such pairs are worth checking here. A longer list would mostly teach people to click it away.

## Deep dive: what goes down with a phone

Phones break and fall into rivers. The service loses about one for every 400 ranger-days, 25 a year (illustrative). Saving every field at once does nothing for the ranger whose phone is at the bottom of a lake. What she loses is everything that existed only there, so the question is how long a record stays in one place.

Three things can take a copy out of her pocket: a moment of signal, a meeting with a colleague, and an evening routine. The model gives the first two a random rhythm, one signal in eight hours of walking and one meeting in twelve on average, and drops the phone at a random moment of a four-day trip.

### Swift
```swift
/// What gets a ranger's records out of the ranger's pocket. Nil: never.
struct Habits {
    var hoursBetweenSignals: Double?
    var hoursBetweenMeetings: Double?
    var copyInTheEvening = false
}

/// Four days of ten hours, twenty trees an hour, and a phone that is lost at a
/// random moment. Returns how many trees exist nowhere else.
func treesLost(_ habits: Habits, luck: inout Luck) -> Double {
    let lostAt = 40 * luck.fraction()
    var safeUntil = 0.0
    for gap in [habits.hoursBetweenSignals, habits.hoursBetweenMeetings].compactMap({ $0 }) {
        var next = -gap * log(1 - luck.fraction())
        while next < lostAt {
            safeUntil = max(safeUntil, next)
            next -= gap * log(1 - luck.fraction())
        }
    }
    if habits.copyInTheEvening { safeUntil = max(safeUntil, (lostAt / 10).rounded(.down) * 10) }
    return (lostAt - safeUntil) * 20
}
```

| What takes copies out of the pocket | Trees lost with a phone, on average | Lost phones that cost more than a day (200 trees) | Worst case |
| --- | --- | --- | --- |
| Nothing until the depot | 400 | 75% | 800 |
| Any signal | 129 | 22% | 799 |
| Any signal, and any meeting | 85 | 9.5% | 785 |
| Only a copy each evening | 100 | 0 | 200 |
| All three | 56 | 0 | 200 |

![Trees at risk over a trip of four days, for one phone. Without copies the line climbs steadily to 800. With signals and meetings it falls to zero at eight irregular moments, but once climbs to 230 between them. With an evening copy as well, it never passes 200](09-at-risk.svg)
<p align="center">Figure 5: What exists only in the ranger's pocket, on one simulated trip</p>

Compare the third row with the fourth. Signals and meetings have the better average, and the evening copy is the one that meets the requirement. "Losing a day of work" is a statement about the worst case, and chance encounters give no worst case at all: one ranger in ten who loses a phone has simply been unlucky with the weather and the hills. A requirement in the form "never more than" needs something that happens every time. The averages can then be improved by things that happen sometimes.

The averages can be worked out by hand as well. If copies leave at random with $m$ hours between them, and the phone is lost at a random moment of a trip of $T$ hours, the hours at risk are $m - \frac{m^2}{T}(1 - e^{-T/m})$ on average. For $m = 8$ and $T = 40$ that is 6.4 hours, or 128 trees, against 129 from the simulation. With two sources the rates add, one in 4.8 hours, and the formula gives 84.

### The spare phone in the glove compartment

Every vehicle carries a spare phone, because a team that is two hours from the depot needs one. It lies there switched off, and on nearly every day of its life it does nothing. Now it gets a job. When a ranger plugs in to charge in the evening, her phone and the spare find each other and copy whatever the spare does not have: 200 records, 200 KB, and 400 photos, 200 MB, which take 40 seconds over a direct link of 40 Mbit/s.

This is a good trade for reasons that have nothing to do with software. The phone is already paid for. The moment is one that the ranger cannot forget, since she wants to charge. It covers photos, which signals and meetings cannot. And the copy lies where the next working phone is needed.

Two details decide whether it works in practice. Some evenings the vehicle is out of reach, so the app shows how old the second copy is: "Last copy: Tuesday 18:40. 137 trees are only on this phone". And both platforms have libraries for talking to a phone nearby without any network, but not from inside a pocket. On iOS, Apple's Multipeer Connectivity framework stops advertising and closes its sessions when the app goes to the background; Google's Nearby Connections library works offline and encrypts what it sends. The ranger opens the "Evening" screen, puts the phone down beside the other one, and sees a count run down to zero.

### Letters that the postman cannot open

A meeting on a path is worth using too, even if it guarantees nothing. But Ana's records contain the places of rare trees, and now they would be in Ben's pocket, then on the phone of whoever Ben meets. If one phone can be stolen, giving every phone everybody's records multiplies what the thief gets.

So what Ana gives Ben is sealed. Her phone locks each record with the *public* key of the service, and only the server holds the private key that opens it. Ben's phone knows whose record it is, how new it is and how many bytes it has, and nothing else. The method is standard and is called hybrid public-key encryption (HPKE, RFC 9180). Apple's CryptoKit has included it since iOS 17, and Google's Tink library offers it on Android. With the usual choice of algorithms it adds 48 bytes to a record.

![Four places where Ana's beech exists. Her own phone reads and edits it. The spare phone in the vehicle holds a full copy that opens only after Ana signs in there. Ben's phone carries a sealed copy that he cannot read. The server opens sealed copies and merges them](09-copies.svg)
<p align="center">Figure 6: Four copies of one tree, and what each holder can do with it</p>

A phone that carries sealed letters still has to know which ones to ask for, which are out of date, and when it may throw them away.

```swift
/// Another ranger's record, locked so that only the server can open it.
struct SealedCopy: Equatable {
    let record: String
    let clock: Int          // the author's highest clock, readable by anybody
    let bytes: Int
}

/// Copies that a phone carries for other people.
struct CopyBag {
    private(set) var copies: [String: SealedCopy] = [:]

    var manifest: Manifest { Manifest(records: copies.mapValues(\.clock)) }

    /// What to ask for when another phone shows its manifest: records this bag
    /// does not have, or has in an older state.
    func wanted(from offer: Manifest) -> [String] {
        offer.records.filter { $0.value > copies[$0.key]?.clock ?? -1 }.keys.sorted()
    }

    /// Older copies never replace newer ones, whatever the order of meetings.
    mutating func keep(_ copy: SealedCopy) {
        if copy.clock > copies[copy.record]?.clock ?? -1 { copies[copy.record] = copy }
    }

    /// Only the server's own word empties the bag, not having sent something.
    mutating func serverHas(_ receipt: Receipt) {
        copies = copies.filter { id, copy in (receipt.records[id] ?? -1) < copy.clock }
    }
}
```

Follow a meeting. Ana's phone shows that it holds record 7f3c at clock 4 and record 91b0 at clock 3. Ben's bag has 7f3c at clock 3, from the morning, and has never seen 91b0. He asks for both, and `keep` replaces the older letter. An hour later he meets Carla, who still has 7f3c at clock 3 and offers it. Ben's bag already holds something newer, so it asks for nothing, and even if she sent it anyway, `keep` would ignore it. In the evening Ben has a signal, sends everything, and loses the answer. The bag stays full. That is right, since a letter that was *sent* is not yet a letter that was *delivered*, and the next receipt from the server will clear it.

The receipt says 7f3c at clock 4 or above. Had it said 3, because the server only knew Monday's version from somebody else, the letter would stay in the bag.

The size is no obstacle. Ten rangers' records for four days are 8 MB. A useful side effect is that Ana does not need a signal of her own. If any one of the people she met reaches the top of a ridge, her week is home.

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

### The reading from last night

`FixCollector` has a hole, and it is wide enough for a whole morning's trees. It believes that every reading it receives was made after the form was opened.

Location services like to answer quickly, and the quickest answer is an old one. Apple's older guide to the location service warns that the manager sometimes returns cached events, and recommends checking the timestamp of each. On Android, `getLastLocation()` is documented as fast and possibly out of date. So consider what happens at 7:50, when the first tree of the day is opened and the last thing the phone knew was the yard of the hut, at 21:00 the evening before, under open sky.

![A timeline from 21:00 to 7:50 the next morning. A good reading of 6 metres is made in the hut's yard at 21:00. At 7:50, two kilometres away, the form is opened, and the first thing the location service delivers is that old reading. The collector accepts it at once as good, because 6 is below 10](09-last-night.svg)
<p align="center">Figure 7: The most accurate reading of the morning describes the place of the evening before</p>

An accuracy of 6 metres is better than the target of 10, and the collector answers `good` within a second. The number is honest. It describes how well the phone knew where it was *then*.

A second hole is close by. Some rangers open the form while walking up to the tree. A reading made on the way may have a better accuracy than any made under the crown, and it is accurate about a point 15 metres down the path. What the collector needs is not the best reading, but the best reading *of this tree*.

```swift
extension FixCollector {
    /// Accepts only readings that can say where the *tree* is: made after the
    /// form was opened (`seconds` of 0 or more), and not while walking.
    mutating func addIfHere(_ reading: Reading, speed: Double?) -> FixOutcome {
        guard reading.seconds >= 0, (speed ?? 0) < 0.7 else { return decide(at: max(0, reading.seconds)) }
        return add(reading)
    }
}
```

`seconds` counts from the opening of the form, so a reading made earlier has a negative number and is turned away. It should be worked out from a clock that nobody sets; on Android each location carries its time on the running clock for this purpose. The speed comes with the reading where the platform knows it. A walker does about 1.4 metres a second, a person going round a trunk with a tape less than half of that, so the line at 0.7 separates them. If the ranger never stands still for 30 seconds, the outcome is `placeByHand` or a poor reading, and both are truer than a good reading of the wrong place.

### Does standing still help?

The table says that averaging helps less than it seems. The claim can be tested. In open ground, with errors that jump about from one second to the next, the mean of 30 readings is far better than one. Under trees, much of the error comes from signals that arrive by way of wet trunks and leaves, and as long as nobody moves, the same reflections give the same error.

The model lets the error drift: `memory` says for how many seconds it stays more or less the same.

```swift
/// Stands in many places for `seconds`, with one reading a second, and returns
/// the average error in metres of a single reading and of the mean of them all.
/// Errors change slowly: after `memory` seconds about a third is still the same.
func standingStill(seconds: Int, memory: Double, spread: Double, places: Int,
                   luck: inout Luck) -> (single: Double, mean: Double) {
    let keep = memory > 0 ? exp(-1 / memory) : 0
    let fresh = (1 - keep * keep).squareRoot()
    var single = 0.0, mean = 0.0
    for _ in 0..<places {
        var x = luck.bell() * spread, y = luck.bell() * spread
        single += hypot(x, y)
        var sumX = x, sumY = y
        for _ in 1..<max(2, seconds) {
            x = keep * x + fresh * luck.bell() * spread
            y = keep * y + fresh * luck.bell() * spread
            sumX += x
            sumY += y
        }
        mean += hypot(sumX, sumY) / Double(max(2, seconds))
    }
    return (single / Double(places), mean / Double(places))
}
```

| Errors stay alike for | One reading | Mean of 30 readings, 30 seconds |
| --- | --- | --- |
| Less than a second | 12.6 m | 2.3 m |
| 10 seconds | 12.6 m | 8.5 m |
| 30 seconds | 12.6 m | 10.8 m |
| 2 minutes | 12.6 m | 12.1 m |
| 10 minutes | 12.6 m | 12.5 m |

![Average error against seconds of standing still, from 1 to 300, for errors that stay alike for less than a second, 10 seconds, 30 seconds and 2 minutes. The first curve falls at once to about 2 metres. The others fall slowly, and the last has hardly moved after a minute](09-standing.svg)
<p align="center">Figure 8: Thirty readings are worth thirty only if they disagree for different reasons</p>

The first row is what a statistics book promises, a factor of $\sqrt{30}$. If errors under a crown stay alike for half a minute, which is a guess worth testing in your own wood, the 30 seconds buy 1.8 metres and not 10. To halve the error she would have to stand there for several minutes, 200 times a day. The right conclusion is not "average anyway, it does no harm". It is that patience has a limit, that a good reading comes from a gap in the leaves and not from arithmetic, and that a scientist who really needs one tree to the metre should send somebody with a better instrument.

The test costs nothing: put a phone on a stump whose position is known, record a reading a second for ten minutes, and look at how long the error takes to change its mind.

### What the number promises

"Accuracy 12 metres" sounds like a limit. Android's documentation says what it is: there is a 68% chance that the true position lies within that radius. Nearly one reading in three is further off than it says, and that is when everything works as described. Apple's documentation calls its number a radius of uncertainty and does not say how sure it is.

This has a consequence for the duplicate check that comes later, which asks whether two circles touch. How often do the circles of *one* tree, recorded twice, fail to touch?

```swift
/// The chance that two readings of ONE tree lie no further apart than the sum
/// of their accuracies, if each accuracy is a circle that holds the true place
/// 68 times in 100 and the errors follow the bell curve.
func chanceTheyTouch(_ a: Double, _ b: Double) -> Double {
    guard a > 0 || b > 0 else { return 1 }
    return 1 - pow(0.32, (a + b) * (a + b) / (a * a + b * b))
}
```

For two equal accuracies the answer is neat: they touch with a chance of $1 - 0.32^2$, or 90%. For 12 and 9 metres it is 89%. For a good reading of 5 metres and a poor one of 30, only 78%, because the poor one's error has to fit almost by itself. So the rule "the circles touch" misses one real duplicate in ten before anybody misreads a tape, and more if phones are optimistic. Keep the number in mind.

### Which clock comes with a position

Each fix also carries a time. On Android, positions from the satellite provider are guaranteed to be stamped by the clock of the satellites, which is very good, and positions from other sources need not be. Apple's documentation says only that the timestamp is the moment at which the location was determined, so do not assume a second, independent clock there; use the running clock and a contact with the server, as Chapter 4 does. Where the satellites' time is available, the record stores it beside the phone's; if the two differ by more than a few minutes, the phone's clock is wrong.

## Deep dive: photos from camera to server

Photos are 99% of the bytes and the slowest part to get home. Figure 9 shows the journey of each one.

![A photo is taken at full size in a temporary folder, then shrunk and fingerprinted, then waits in the photo list. When Wi-Fi is seen it uploads; if cut off or if the fingerprints differ it goes back to waiting. When the fingerprints match it is confirmed, and a week later it may be deleted, or sooner if space runs out](09-photo-journey.svg)
<p align="center">Figure 9: A photo is deleted only after the server proves it has the same bytes</p>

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

The copy on the spare phone changes one line of this. A photo that is in the vehicle box is not "home", so it keeps its place in the queue, but a phone that is running out of space may now prefer to delete a photo that is in two other places over one that is in one. The order becomes: confirmed by the server first, and after that nothing. The box can be lost with the vehicle, and a rule with two kinds of "safe" is a rule that somebody will read wrongly at the worst moment. The spare phone's copies make the ranger safer. They do not make the phone emptier.

### The photo that knows too much

Photo files can carry the place where they were taken inside them. For most apps that is a privacy leak to be cleaned up. For this one it is a second copy of the most sensitive field, in a place that no access rule covers: a scientist mails a photo of a fine wild service tree to a colleague, and the position goes along.

So the app never writes it. Its own camera screen produces files without a position; on both platforms the app has to add one on purpose. The position lives in the record and nowhere else. The server checks each arriving photo and refuses to store one that contains a place, since next year somebody may swap the camera code for a library that is more helpful.

## Four minutes on a ridge

On Wednesday at noon Ana walks over a ridge and her phone has a signal, for as long as it takes to cross: perhaps four minutes, perhaps forty seconds. At 100 kbit/s, 12,500 bytes a second, four minutes carry 3 MB. Her phone holds 200 records of the day at 1 KB each, and 400 photos. What should go first?

Records first, as we said. They take 16 seconds. The remaining 224 seconds would carry five photos and a half, and five photos out of 400 help nobody.

But something else could go. Along with the 500 KB photo, the app can make a small version, 320 pixels across and about 25 KB. It is useless as evidence of a leaf's edge, and good enough for the scientist to see that a "beech" is an oak. Then she can ask about it the same day, while Ana is still a kilometre away and not three weeks later. The server's answer to a record already travels back; a question can travel with it: "Tree 88: could you photograph the leaf again?"

To choose between things of different size, give each a worth. The figures come from the scientist, who was asked "how many photos would you give for a record?" until the answers settled down: a record is worth 10, a small picture 2, a first photo 4, a second photo 1.

```swift
struct Parcel: Equatable {
    let name: String
    let bytes: Int
    let worth: Double
}

/// Most worth for each byte first. Cross-multiplied, so no size is divided by.
func sendingOrder(_ parcels: [Parcel]) -> [Parcel] {
    parcels.sorted {
        let a = $0.worth * Double($1.bytes), b = $1.worth * Double($0.bytes)
        return a != b ? a > b : $0.name < $1.name
    }
}

/// What has arrived when the signal goes after `bytes`. Half a parcel is no parcel.
func arrived(_ order: [Parcel], bytes: Int) -> [Parcel] {
    var left = bytes
    return Array(order.prefix { parcel in
        left -= parcel.bytes
        return left >= 0
    })
}
```

| Signal lasts | Tree by tree, in the order taken | Records, then first photos | Most worth per byte |
| --- | --- | --- | --- |
| 10 s | 1 record | 125 records | 125 records |
| 1 min | 1 record, 1 photo | 200 records, 1 photo | 200 records, 22 small pictures |
| 4 min | 3 records, 5 photos | 200 records, 5 photos | 200 records, 112 small pictures |
| 20 min | 15 records, 29 photos | 200 records, 29 photos | 200 records, 200 small pictures, 19 photos |

![Three strips for a signal of four minutes. Tree by tree, the time is filled by five large photos and three records. With records first, a thin slice of 200 records is followed by five photos. By worth per byte, the same slice is followed by 112 narrow small pictures](09-ridge.svg)
<p align="center">Figure 10: Four minutes of weak signal, spent in three ways</p>

The rule is to send whatever has the most worth *for each byte*. What makes it attractive here is a property that a cleverer plan would not have. Nobody knows how long the signal will last. A plan made for four minutes may be a poor one if the signal goes after one. Sorting by worth per byte is good at every moment at once: when the signal goes, nothing that could have been sent in the same bytes would have been worth more, except for the one parcel that was cut off.

That can be shown by swapping. Take any order in which a parcel with less worth per byte stands directly before one with more. Exchange the two. Everything before them and after them arrives when it did before, and in between the better use of the bytes now comes first, so at each moment the total is at least as high, if bytes of a parcel are counted as they arrive. Keep swapping until no such pair is left, and the result is the sorted order. The rounding, that half a parcel is worth nothing, costs at most one parcel's worth at the end.

For the same reason parcels should be small. A 500 KB photo needs 40 seconds of this signal in one stretch. It travels in pieces, as Chapter 5 showed, and pieces that have arrived are not sent again.

The worths live in a small table that comes with the species list, since they are the scientist's opinion and not the programmer's. In the first week of a survey a small picture may be worth more than anything, because that is when rangers learn which oaks are which.

## Deep dive: "Is it all in?"

One screen answers the question every ranger has on Friday: "Is it all in?" It shows records sent, photos sent and anything that needs attention.

The tempting way to build it is to count what the phone believes it has sent. That belief can be wrong both ways. An answer can be lost after the server saved a record, as Chapter 3 showed. Worse, the server can be restored from a backup that predates Tuesday's uploads, so the phone believes Tuesday is in when it is not. So the phone asks. It sends a *manifest*, listing each record's identity with a clock and each photo's name with its fingerprint, and the server answers with what it actually holds. For a full trip that is 2,400 entries of about 60 bytes, some 150 KB.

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

A record is in when the server's clock for it is at least as high as the phone's; a lower one means the latest edits are still on their way. A photo is in when the fingerprints match. A record the server refused, for example because a girth of 4,120 cm failed a sanity check, is listed by name, and tapping it opens the record. Sorting makes the list come out in the same order every time, which people notice and tests rely on.

On screen this becomes three lines: "Records: 798 of 800 in, 2 waiting. Photos: 1,590 of 1,600 in, 10 waiting for Wi-Fi. 1 needs attention." A large tick appears only when `isEverythingIn` is true. Rangers trust such a screen only if it is never wrong.

### A tick that is wrong by one edit

For two months the screen was built with the obvious clock: the highest in the record. "The phone's copy goes up to 4, the server's copy goes up to 4, so the server has everything." Look again at Ana's beech, at the moment before her last upload.

![Two copies of one record side by side. On Ana's phone the species is beech with clock 1 and the notes are ivy with clock 4 from ranger-17. On the server the species is hornbeam with clock 4 from review and there are no notes. The highest clock is 4 on both sides, so the comparison says that everything is in, while the note exists only on the phone](09-tick.svg)
<p align="center">Figure 11: Both copies have reached clock 4, by different roads</p>

Her phone has a note with clock 4. The server has a correction with clock 4. The two numbers are equal, the tick appears, and the note is not there. Two people who edit the same record without seeing each other use the same clocks, and a single number cannot tell whose edits it counts.

Clocks from *one* device do not have this weakness. A device never uses a clock twice in one record, and it always sends the whole record. So if the server has ever received clock 4 from ranger-17, it has also received everything that ranger-17 wrote before. The comparison must be made author by author: what is the highest clock of *my* edits, and what is the highest clock you have ever had from me?

```swift
extension SurveyRecord {
    /// The highest clock among the fields that `device` wrote. Zero: none.
    func highestClock(of device: String) -> Int {
        fields.values.filter { $0.stamp.device == device }.map(\.stamp.clock).max() ?? 0
    }
}
```

`allIn` does not change by a letter. What changes is what goes into the two lists: the phone fills its manifest with `highestClock(of:)` its own name, and the server answers from `field_history`, which remembers Ana's clock 4 even after somebody has overruled that very edit. An answer taken from the current fields would fail in the other direction: once all her fields have been corrected by others, her edits would seem to be missing for ever.

How often would the old screen have been wrong? The next listing lets four days pass at random for one phone, one scientist and one server. New trees are recorded, notes are added, the signal comes and goes, the scientist corrects species, and once in the trip the server's disk fails and last night's backup takes its place. On Friday it compares the tick with the truth, which only a simulation can know.

### Swift
```swift
enum FridayRule: CaseIterable {
    case whatThePhoneRemembers      // it ticks off what it has sent
    case highestClock               // it asks, with each record's highest clock
    case ownClock                   // it asks, with the highest clock of its own edits
}

/// Four days with one phone, one scientist and one server, moved on at random.
/// Returns whether the screen shows the tick, and how many records on the
/// server lack something that this phone holds.
func friday(_ rule: FridayRule, luck: inout Luck) -> (tick: Bool, missing: Int) {
    let me = "ranger-17"
    var ids: [String] = [], phone: [String: SurveyRecord] = [:], server: [String: SurveyRecord] = [:]
    var seen: [String: Int] = [:], sent: [String: Int] = [:]        // the server's history; the phone's memory
    var backup = (server, seen)
    var restored = false

    func send() {
        for id in ids {
            let record = phone[id]!
            if sent[id] == record.highestClock(of: me) { continue }
            if luck.fraction() < 0.05 { return }                    // the signal goes
            server[id] = server[id]?.merged(with: record) ?? record
            seen[id] = max(seen[id] ?? 0, record.highestClock(of: me))
            sent[id] = record.highestClock(of: me)
        }
    }
    func missing() -> Int {
        phone.values.filter { mine in
            guard let theirs = server[mine.id] else { return true }
            return theirs.merged(with: mine) != theirs
        }.count
    }

    for step in 0..<200 {
        switch Int(luck.fraction() * 20) {
        case 0..<10:                                                // a new tree
            var tree = SurveyRecord(id: "tree-\(step)")
            for (field, value) in [("species", "beech"), ("trunk", "212"), ("health", "good")] {
                tree.set(field, to: value, device: me)
            }
            phone[tree.id] = tree
            ids.append(tree.id)
        case 10..<13:                                               // a note on an earlier one
            if let id = ids.randomElement(using: &luck) {
                phone[id]!.set("notes", to: "seen again at step \(step)", device: me)
            }
        case 13..<15: send()
        case 15..<18:                                               // the scientist corrects a species
            if let id = ids.filter({ server[$0] != nil }).randomElement(using: &luck) {
                server[id]!.set("species", to: "hornbeam", device: "review")
            }
        case 18: backup = (server, seen)
        default:                                                    // once, the server's disk fails
            if !restored && step > 100 { (server, seen) = backup; restored = true }
        }
    }
    send()                                                          // Friday, at the depot

    var manifest = Manifest(), receipt = Receipt()
    for (id, record) in phone {
        switch rule {
        case .whatThePhoneRemembers:
            (manifest.records[id], receipt.records[id]) = (record.highestClock(of: me), sent[id])
        case .highestClock:
            (manifest.records[id], receipt.records[id]) = (record.highestClock, server[id]?.highestClock)
        case .ownClock:
            (manifest.records[id], receipt.records[id]) = (record.highestClock(of: me), seen[id])
        }
    }
    return (allIn(phone: manifest, server: receipt).isEverythingIn, missing())
}
```

| What Friday's screen relies on | Trips in 3,000 that show the tick | Ticks that are false |
| --- | --- | --- |
| The phone's memory of what it sent | 2,023 | 1,258 |
| Asking, with the highest clock | 777 | 12 |
| Asking, with the clock of its own edits | 765 | 0 |

The first row is a disaster that everybody notices in the first month. The second is the dangerous one. Twelve false ticks in 777 would hardly be found by trying the app, by a pilot with six rangers, or by a test written by hand, because whoever writes the test has the same picture in mind as whoever wrote the code. With 2,500 trips a year the model promises about ten lost notes each year, each of them reported as "the app loses things", none of them reproducible.

The third row is exact in both directions: everything really was on the server after 765 of the 3,000 trips, and those are the trips that show the tick. (A trip that ends without one is not a failure here. The phone would now send what is missing, a step the model leaves out.)

Our first version of this simulation had a fault of its own. It counted what was missing by comparing the server's copy of a record with the merged one, and where the server had no copy at all, it compared nothing with nothing and found them equal. The first row showed 1,061 false ticks and not 1,258, and nobody would have doubted it. What gave the fault away was another count: on 525 trips "nothing was missing" and there was no tick, and with the right clocks that cannot happen. The truth in a test is also a program.

When a phone holds edits by other authors that did not come from the server, as the spare phone does after taking over, the manifest gets one entry for each record *and author*. The principle stays the same.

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

The distance test is the clever part, and Figure 12 shows why. Each position is the centre of a circle whose radius is its accuracy. If the circles touch or overlap, one tree in both places is possible. Ana recorded a beech with an accuracy of 12 metres, and Ben recorded one 17 metres away with an accuracy of 9 metres. Since 17 ≤ 12 + 9 = 21, and the girths of 212 and 205 cm differ by less than 10% of 212, the pair is flagged. Had Ben's tree been 23 metres away, it would not be.

![Left: two circles of radius 12 m and 9 m whose centres are 17 m apart overlap, so the trees may be the same. Right: a grid of square cells; a tree is compared only with trees in its own cell and the eight around it](09-duplicate-check.svg)
<p align="center">Figure 12: Overlapping circles make a possible duplicate; a grid keeps the search local</p>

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

The grid uses one cosine for the whole area, while `metres` uses each pair's own, so the cells are made 5% wider than strictly needed, plus a metre. The tests compare the result with checking every pair, on thousands of random trees at several latitudes and on a lattice of trees just inside the limit, and the two agree.

With accuracies up to 35 metres, cells are about 75 metres across. Two million trees in 1,500 square kilometres is about 7.5 trees per cell, so each new tree is compared with roughly 70 neighbours instead of two million. A real server would use its database's spatial index, which rests on the same idea.

### A question that somebody has to answer

The machine is now fast enough. The scientist is not. Each flagged pair is a question to a person: two photos side by side, twenty seconds (illustrative). How many questions does the rule ask, and how many of them are worth asking?

A real forest cannot tell, because nobody knows its true duplicates. A model can. Four rangers survey a square kilometre each, 5,200 trees in all, 13 to the hectare. Fifty trees close to a border are recorded a second time from the other side. The phones claim accuracies between 5 and 30 metres, and the true errors are 1.4 times larger than claimed. Two measurements of one trunk differ by 3% or so, beech and hornbeam are confused now and then, and so are the two oaks.

```swift
/// A record together with the trip that brought it home.
struct Sighting {
    let tree: Tree
    let trip: Int
}

/// Two kilometres by two, surveyed by four rangers with a square kilometre
/// each, in a forest where the truth is known. The last `twice` records are
/// trees near a border that the ranger on the other side recorded as well.
func knownForest(trees: Int, twice: Int, luck: inout Luck) -> (records: [Sighting], same: [(Int, Int)]) {
    let kinds = ["beech", "hornbeam", "common oak", "sessile oak", "birch", "ash", "alder", "lime"]
    let degree = 111_320.0, shrink = cos(57 * Double.pi / 180)
    func visit(_ x: Double, _ y: Double, _ girth: Double, _ kind: String, _ trip: Int) -> Sighting {
        let claimed = 5 + 25 * luck.fraction()                      // what the phone says
        let spread = claimed * 1.4 / (-2 * log(0.32)).squareRoot()  // the truth is 1.4 times worse
        var name = kind
        let slip = luck.fraction()
        if slip < 0.08, let pair = Matcher().oftenConfused.first(where: { $0.contains(kind) }) {
            name = pair.first { $0 != kind }!
        } else if slip > 0.98 {
            name = kinds[Int(luck.fraction() * 8)]
        }
        return Sighting(tree: Tree(species: name, trunk: girth * exp(0.03 * luck.bell()),
                                   latitude: 57 + (y + spread * luck.bell()) / degree,
                                   longitude: -3.8 + (x + spread * luck.bell()) / (degree * shrink),
                                   accuracy: claimed), trip: trip)
    }
    var truth: [(x: Double, y: Double, girth: Double, kind: String)] = [], records: [Sighting] = []
    let main = (0..<100).map { _ in Int(luck.fraction() * 8) }      // each 200 m square has a main species
    func trip(_ x: Double, _ y: Double) -> Int { (x < 1000 ? 0 : 1) + (y < 1000 ? 0 : 2) }
    for _ in 0..<trees {
        let x = 2000 * luck.fraction(), y = 2000 * luck.fraction()
        let own = main[Int(x / 200) * 10 + Int(y / 200)]
        let kind = kinds[luck.fraction() < 0.5 ? own : Int(luck.fraction() * 8)]
        truth.append((x, y, 150 * exp(0.5 * luck.bell()), kind))
        records.append(visit(x, y, truth.last!.girth, kind, trip(x, y)))
    }
    let border = truth.indices.filter { min(abs(truth[$0].x - 1000), abs(truth[$0].y - 1000)) < 40 }
    var same: [(Int, Int)] = []
    for i in border.shuffled(using: &luck).prefix(twice) {
        let t = truth[i], sideways = abs(t.x - 1000) < abs(t.y - 1000)
        let other = sideways ? trip(2000 - t.x, t.y) : trip(t.x, 2000 - t.y)
        same.append((i, records.count))
        records.append(visit(t.x, t.y, t.girth, t.kind, other))
    }
    return (records, same)
}
```

| What is shown to the scientist, 5,250 records | Pairs shown | Real duplicates among them, of 50 |
| --- | --- | --- |
| `mayBeSameTree`, as published above | 479 | 28.7 |
| The same, but never two records from one trip | 41 | 28.7 |

(Averages of 20 forests.) Of 479 questions, 450 are a waste of her time. Scaled up to the 8,000 trees of a working day it is about 730 pairs a night, four hours of looking.

The second line costs one condition and removes nine tenths of the work, without losing a single duplicate. Two records from the same trip of the same ranger are two trees, because she was there. She knew which ones she had done. A program that looks at species, girth and distance for weeks can miss this, since it is not a property of the trees at all but of how the records came to be. When you search for evidence, look at who, when and why before you improve the arithmetic about what.

What remains is the other column. Of 50 duplicates, 21 are never shown. We know some of the reasons. One pair in ten fails the circle test even if the accuracies are honest, and here they are not. The species test is all or nothing. The girth may differ by 9.9% and count as much as an exact match. Each test says yes or no to something that is really a matter of degree.

```swift
/// Weighs the evidence that two records describe one tree.
struct Matcher {
    var perHectare = 13.0           // recorded trees in this part of the forest
    var tape = 0.04                 // how far two measurings of one trunk differ
    var floor = 10.0                // metres: no phone is believed below this
    var oftenConfused: Set<Set<String>> = [["beech", "hornbeam"], ["sessile oak", "common oak"]]

    /// Above zero speaks for one tree and below zero for two. Each whole step
    /// makes "one tree" ten times as likely as before, against "two trees".
    func evidence(_ a: Tree, _ b: Tree) -> Double {
        // Place: how much likelier is this distance for one tree than for a stranger?
        let ra = max(a.accuracy, floor), rb = max(b.accuracy, floor)
        let variance = (ra * ra + rb * rb) / (-2 * log(0.32))
        let distance = metres(a, b)
        let strangers = 2 * .pi * variance * perHectare / 10_000
        var sum = -distance * distance / (2 * variance) - log(strangers)

        // Girth: one tree gives nearly equal numbers, two trees seldom do.
        guard a.trunk > 0, b.trunk > 0 else { return sum / log(10) }
        let gap = log(a.trunk / b.trunk), one = tape * 2.0.squareRoot(), two = 0.7
        sum += (gap * gap) / 2 * (1 / (two * two) - 1 / (one * one)) + log(two / one)

        // Species: shares that the review tool can count from past decisions.
        if a.species == b.species { sum += log(0.90 / 0.20) }
        else if oftenConfused.contains([a.species, b.species]) { sum += log(0.08 / 0.05) }
        else { sum += log(0.02 / 0.75) }
        return sum / log(10)
    }

    /// The most convincing pairs, at most `limit` of them. Two records from one
    /// trip are two trees: the ranger was there. The grid is asked for everything
    /// nearby, so species and girth are made equal for the search.
    func bestPairs(_ records: [Sighting], limit: Int) -> [(Int, Int)] {
        let anyone = records.map {
            Tree(species: "", trunk: 1, latitude: $0.tree.latitude, longitude: $0.tree.longitude,
                 accuracy: 1.5 * max($0.tree.accuracy, floor))
        }
        return possibleDuplicates(anyone)
            .filter { records[$0.0].trip != records[$0.1].trip }
            .map { (pair: $0, evidence: evidence(records[$0.0].tree, records[$0.1].tree)) }
            .sorted { ($0.evidence, $1.pair.0, $1.pair.1) > ($1.evidence, $0.pair.0, $0.pair.1) }
            .prefix(limit).map(\.pair)
    }
}
```

`evidence` asks three times how much likelier the observation is if there is one tree than if there are two, and multiplies the answers, which is done by adding their logarithms. Two records 5 metres apart are what one tree would give; in a dense stand, strangers would too, so the density enters. Two girths of 212 and 205 fit one trunk well and two random trunks seldom. A beech and a hornbeam count against one tree a little, a beech and an alder a lot. Under the smallest accuracy of 10 metres no phone is believed, for reasons that exercise 4 and the reference wood will supply. The shares of 0.90, 0.20 and so on are a first guess and are replaced after a month by counting the scientist's own decisions.

![Real duplicates found against pairs shown. The ranked list climbs steeply: 18 found in the first 20 pairs, 31 in 40, 42 in 75, then flattens towards 46. A point at 41 pairs and 29 found marks the simple rule without pairs from one trip. An arrow at the right edge says that the simple rule with them needs 479 pairs for the same 29](09-questions.svg)
<p align="center">Figure 13: A ranked list can be read until it stops being worth it</p>

| Pairs shown, best first | 10 | 20 | 40 | 50 | 75 | 100 | 150 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Real duplicates among them | 8.8 | 17.6 | 31.1 | 35.5 | 42.5 | 44.9 | 46.0 |

For the same 40 questions the ranked list finds 31 instead of 29, a small gain. The large one is that it can go on. The rule has nothing more to say after 41 pairs, while the list offers another 35, of which 11 are real. She can stop when the questions become silly, and the point where that happens differs between a plantation and a mixed wood. A share of duplicates stays out of reach: 3.6 of the 50 lie so far apart on paper that they are not even candidates.

### Ask at the tree

The cheapest duplicate is the one that never happens. The scientist needs twenty seconds and a good photo to answer a question that the ranger, standing at the tree, answers with a glance. So when the position is found, the phone runs `evidence` against the trees it already knows and says: "Ben recorded a beech here in April, 205 cm. Is it this one?" with his photo in small. One tap on *Yes* and nothing further needs to be measured.

For that the phone must carry the trees of the area: about 13 to the hectare, 225 km² of block, nearly 300,000 records. Without photos and with only species, girth, position and date, at 25 bytes each, they are 7 MB, less than a tenth of the map. Small pictures only of the trees in the next day's part of the block add some megabytes more.

It is a good plan, and it walks straight into the next section, because a list of all known trees with their positions is exactly what a thief would like to find on a stolen phone. The list therefore leaves the rare ones out. If a ranger records a tree of a rare species, the question "Is it this one?" is asked later, by the server, over the ridge's next signal or on Friday. That costs a few rare trees measured twice. In exchange, no phone holds more rare positions than its own ranger has found.

One older method deserves its place in the plan: a dab of forester's chalk on the side of the trunk facing the path. It needs no battery, and Ben can read it from ten metres away.

## Monday, at the scientist's desk

The app ends where somebody uses the data, and three decisions at that end reach back into the wood.

**Joining two records.** She looks at a pair and says: one tree. What happens to the two identities? Deleting one would be simplest, and it would come back with the next phone that still holds it. Copying fields across would mix two people's measurements into a record that nobody made. So the later record gets one more field, `same_as`, with the identity of the earlier. It carries a stamp like every other field, travels by any route, and is taken back by writing it again, empty. Whoever counts trees leaves out records with a `same_as`. Whoever wants to know how well girths are measured has just been given two measurements of one trunk. The answer *Yes* at the tree does the same thing: a new, short record that points to the old one.

**Asking without giving the answer away.** For the leaves, the review tool shows her the photo and the ranger's species together, and she nods. People do, when a plausible answer is already there. For the weekly sample, which exists to find out how often the species is wrong, the tool shows the photo alone and asks her for the species first. That takes a few seconds more for each record. It is done for 50 records and not for 8,000, since for the daily work agreeing quickly is the point. The sample exists because of the last of the bad weeks at the end of the chapter, which no other check had noticed.

**Closing the month.** The map for May is made on the first of June. On the ninth, a phone turns up that had slipped behind a seat, with 140 trees from May. If the map is a live view of the database, last month's published figures change by themselves, and two people who quote the same map will quote different numbers. So a map is made from a copy with a date, "as known on 1 June, 06:00". Late trees count in the next edition, where a line says how many of them there were. The server can produce such a copy for any past moment, because `field_history` keeps the time at which each version arrived.

There is a road back as well. Corrections go down to the phone that recorded the tree, with the next receipt, and on Friday the ranger can open a page called "What we learned": "Three of your 41 hornbeams were beeches. Look at the edge of the leaf", with her own photo beside a clear one. The page has no score, and nobody else sees it. In the first season it did more for the species than any change to the form, because it was the first time in six years that anybody had told Ana what became of her sheets.

## Where the rare trees leak

A wild service tree of furniture size, or a rare one that collectors dig up as a sapling, is worth a night's work to somebody with a van. The positions are encrypted on the phone and on the server. That is the part everybody thinks of. Positions also leave through doors that nobody drew on the plan.

| Way out | What leaks | What was decided |
| --- | --- | --- |
| The monthly public map | Rare trees, moved by a random step for safety | See below: this is worse than it looks |
| Photo files | The place stored inside the file | Never written, and refused by the server |
| Requests for map tiles | A supplier's log shows where each phone looked, tile by tile | Maps come as whole packages for a block, never tile by tile |
| Crash reports and logs | "Could not save record at 57.0412" | Positions are a type of their own, which prints as "(place)" in any text |
| Support | A ranger mails a screenshot of the map | The support button sends counts and identities. The office can look up the rest |
| Exports by scientists | A spreadsheet on a laptop | Exports blur rare species unless a second person agrees, and each exact export is written down |
| The list of known trees on phones | Everything at once | Rare species are left out |

### Twelve maps are not one map

The public map must not show where a rare tree stands. The first version moved each rare tree by a random step of up to a kilometre, anew for each monthly edition, so that "nobody can work back to the true place". For one map that holds. But the map appears every month, and an old map does not disappear.

Someone who keeps the maps knows more each time. If the step is never longer than a kilometre, the tree must be within a kilometre of *every* point ever published for it.

```swift
/// Where a tree is shown to the public: the middle of a fixed square of `side`
/// metres. It is worked out from the place alone, so it never changes.
func publicPlace(_ tree: Tree, side: Double) -> (latitude: Double, longitude: Double) {
    let perDegree = 111_320.0
    let latitude = ((tree.latitude * perDegree / side).rounded(.down) + 0.5) * side / perDegree
    let across = perDegree * cos(latitude * .pi / 180)
    let longitude = ((tree.longitude * across / side).rounded(.down) + 0.5) * side / across
    return (latitude, longitude)
}

/// A map that moves a tree by a fresh random step, up to `radius` metres, for
/// every edition. Returns the hectares in which the tree can still be, for
/// somebody who has kept them all.
func hectaresLeft(editions: Int, radius: Double, luck: inout Luck) -> Double {
    let shown = (0..<editions).map { _ -> (x: Double, y: Double) in
        let angle = 2 * .pi * luck.fraction(), away = radius * luck.fraction().squareRoot()
        return (away * cos(angle), away * sin(angle))       // the tree stands at (0, 0)
    }
    let step = radius / 100
    var inside = 0
    for i in -200...200 {
        for j in -200...200 {
            let x = Double(i) * step, y = Double(j) * step
            if shown.allSatisfy({ hypot($0.x - x, $0.y - y) <= radius }) { inside += 1 }
        }
    }
    return Double(inside) * step * step / 10_000
}
```

| Editions kept | 1 | 3 | 6 | 12 | 24 | 60 |
| --- | --- | --- | --- | --- | --- | --- |
| Hectares where the tree can still be | 314 | 81 | 28 | 8 | 2.3 | 0.4 |

![Left: twelve circles of one kilometre around twelve published points, overlapping in a small shaded patch that contains the tree. Right: a square of one kilometre with the published point in its middle; the tree is somewhere in the square, and all twelve editions show the same point](09-twelve-maps.svg)
<p align="center">Figure 14: Randomness protects once. Each new edition gives a little of it away</p>

(Averages over 300 trees. The overlap of circles can also be worked out exactly, and then the row reads 314, 83, 29, 9, 2.4 and 0.4, so the simulation came close.) After a year the thief has 8 hectares to search, which is an afternoon. After five years it is less than half a hectare. The random step was meant as protection, and each repetition removed some of it.

`publicPlace` does the dull thing instead. It cuts the map into fixed squares and shows the middle of the square. The answer is worked out from the place alone, so it is the same in every edition, and sixty maps say no more than one: somewhere in these 100 hectares. All trees in a square share one point, which also shows honestly that the point is not a place. The guide to sensitive species data published by the Global Biodiversity Information Facility comes to the same advice from the scientists' side. It strongly recommends against randomising, because it produces false data, and gives steps for generalising: 0.01 of a degree, about a kilometre, for middling sensitivity, 0.1 of a degree, about ten, for high, and for the most extreme cases no coordinates at all.

Two leaks remain even so. If only rare species are blurred, the blurred points announce which species are worth stealing, so here every tree on the public map is shown by its square. And a square that is all lake except for one small wood tells more than its size suggests. Somebody who knows the forest looks through the list of squares with rare trees once a year. A formula cannot do that part.

### The rangers have positions too

Two hundred positions a day with times also describe a person: where she was, how fast she walked, how long lunch took. Nobody asked for that, and sooner or later somebody will. The team agreed on it with the rangers' representative before the pilot. The app records no path between trees. Times are stored to the second, because they are needed to repair clocks, and shown to the day. Reports are by team and never by person. And the app is not a safety system: when the head office asked whether the last position could be used to find a missing ranger, the answer was that a ranger without a signal sends nothing, so the feature would work on every day except the one that mattered. The radio and the agreed return time stay.

## Enough battery to call for help

The budget says that a ten-hour day costs 51% and leaves 49%. That is for a phone that was charged overnight. The interviewer said: usually, not always.

```swift
/// What is left of the battery, in per cent, after `hours` more in the wood
/// and `trees` more on the list. The rates are those of the table above.
func atDusk(level: Double, hours: Double, trees: Int, screenOn: Double = 45, screenRate: Double = 10,
            fix: Double = 25, camera: Double = 10) -> Double {
    let perTree = (screenOn * screenRate + fix * 4 + camera * 15) / 3600
    let idle = max(0, hours - Double(trees) * screenOn / 3600) * 1.5
    return level - Double(trees) * perTree - idle - Double(trees) / 200
}
```

| Start of the day | What the app does | Left at dusk |
| --- | --- | --- |
| 100% | Everything as in the table | 49% |
| 100% | Positioning on all day | 14% |
| 49% (no charge last night) | Everything as usual | −2%: empty before the end of the day |
| 49% | Fix stopped after 12 s, screen dimmer, 30 s of screen per tree, one photo | 17% |

The last row uses every saving there is, and each of them hurts. Positions get worse, the screen is hard to read in the sun, half the photos are missing. Together they bring the phone to 17%, still under the target of 30%.

So the honest finding is that software cannot rescue the second day. An afternoon with this function saved a month of clever power management, because it showed that the answer weighs 200 grams and costs less than a pair of boots: each ranger carries a battery pack that holds one full charge. What is left for the app is to say in time that it will be needed. At noon and at three o'clock it works out `atDusk` from the level, the hours until sunset and the trees done so far, and if the result is under 30%, it says once: "At this rate, about 12% at dusk. Plug in the pack at lunch."

Below 15% the app itself becomes modest. It stops shrinking photos, sends nothing except records, and dims its map. It goes on recording, because a ranger who cannot record will use the paper in her pocket, and that is a choice for her to make and not for the phone.

Look also at the last line of the original table: 11% goes on searching for a signal in a wood that has none. Switching the radio off would save most of it, and rangers know the trick. It would also mean that nobody can be reached and that a phone on a ridge stays silent. The service decided to leave it on, and to say why during training.

## In the hand

Rangers wear gloves, and the sun is bright. Use large buttons, strong contrast and the last species as the first button. Fewer taps per tree saves more time than any clever syncing. Girth uses a large number pad, health is three big buttons, and the species picker starts with the ten species that fit this wood. Each tap saved is saved 200 times a day.

The pilot turned up more, and most of it could not have been thought of indoors.

| Seen in the wood | Changed in the app |
| --- | --- |
| Rain on the glass types by itself: a girth of 2,122,211 | A number is accepted only on *Next*, never by leaving the field. Two touches at once are ignored on the number pad |
| Left-handed rangers cover the species names with their hand | The page mirrors with one setting, asked on the first day |
| Health was green, amber and red. Two of 60 rangers could not tell damaged from good | The words are on the buttons, with different shapes beside them. The colours stayed as decoration |
| With reading glasses in the rucksack, "57.0412" is a grey line | The system's text size is respected up to the largest. The coordinates left the screen; "12 m" and a circle on the map replaced them |
| A buzz from the phone while it is in the pouch is the only feedback that reaches a ranger holding a tape | One short buzz means the position is good, two long ones mean it could not be found. The meanings never change |
| Reading the tape aloud | A microphone button on the girth field. It hears digits only and shows them large, and the ranger confirms |

The last idea nearly failed. Speech recognition has to work without a connection, and in a wood it has to cope with wind. With only digits allowed, and the number shown back before it counts, it was good enough for the rangers who wanted it and ignored by the rest. The number pad is still there. Nothing in this app can be done in only one way, because on any given day some ranger has a bandaged thumb, a cold, or a phone with a cracked corner.

Times are measured with the whole tree, from the first tap to the last, including mistakes. A form that takes 38 seconds and is wrong once in twenty trees is slower than one that takes 41.

## Phones that the service owns

"The forestry service buys the phones" is the most useful sentence in the requirements, and it is easy to waste.

**One model, or two at most.** Tests, spare parts, chargers and habits all multiply with the number of models. The service tried four candidates for a week each in a real wood. The things that decided it are on no data sheet: whether the screen can be read at noon, whether wet gloves work, how long the position takes to reach 10 metres under a crown, and whether the battery survives a frosty morning. It also asked how many years of security updates the maker promises, since the phones are to last five years. Which platform the winner runs on matters less than having one. (The listings here are in Swift because the whole book is. No rule in them depends on it.)

**Who decides when something is installed.** Both platforms let an organisation that manages its phones hold back updates of the system. On Android, a freeze period blocks all system updates, security patches included, for up to 90 days, and two such periods must be at least 60 days apart. On supervised Apple devices, updates can be deferred by 1 to 90 days. Neither can be frozen for ever, which is as it should be. Trips last four days, and a season of trips has gaps.

Updates of the app itself are the more likely accident, because of when they come. In its default mode, Google's managed store updates an app when the phone is on Wi-Fi, charging, not in use, and the app is not in the foreground. That describes one situation in a ranger's life precisely: the night before a trip, in the depot. The phone would leave with software that nobody has opened yet. An app can be set to postpone updates for up to 90 days after it falls behind, and since iOS 26 an Apple device can be told for each app never to update by itself.

So the service turned the rule round. The app is updated on Friday, *after* the tick. The tick says that nothing of value is only on this phone, which is the one moment when a migration, a faulty version or a full reset would cost nothing. The weekend is there to notice trouble. Whoever built the Friday screen had only wanted to reassure the rangers. It has become the switch that everything risky waits for.

**What the phone may forget.** Sign-ins expire, and four days is long. A phone whose session has run out on Wednesday must not ask for a password in a wood where no server can check it. Opening the app needs only the phone's own lock. The session with the server is a separate thing, needed for sending and for nothing else, and if it has expired, the work waits in the outbox until the next signal can renew it.

## When things go wrong

Maps of the area are downloaded before the trip. The app checks for them on the evening before and warns if they are missing, checking every file against the package's fingerprints, because an interrupted download can leave a package that looks present and is half empty.

| Failure | How you notice | What the design does |
| --- | --- | --- |
| Phone falls in a river | It stops syncing; its manifest never arrives | At most a day is lost: the spare phone holds everything up to last night, and met phones and signals often more |
| Battery dies mid-record | Draft found on the next start | Every field was already saved; the form reopens where it stopped |
| Storage runs low | Free space checked at the depot and before each photo | Warn at the depot below 2 GB; free confirmed photos early; never refuse a record |
| Phone's clock is wrong | Satellite time and phone time disagree | Merging never uses the clock; times are corrected on the server |
| Server refuses a record | Listed under "needs attention" | The ranger fixes it; the outbox moves on to other records |
| An upload arrives damaged | Fingerprint mismatch | The photo is sent again |
| A map is missing | The evening check | A warning in time to fix it at the depot; recording still works without a map |
| The species list changes | A new list version at the depot | Records keep the code and list version they were made with |
| The app is updated mid-trip | Should not happen | Managed phones hold updates while a trip is in progress |

The last row is a gift of managed phones: the database migration described in Chapter 8 never runs in a forest with nobody to help.

### The evening before

A pilot goes through a list before the engine starts, and a phone that will be alone for four days deserves the same. On Sunday at six, while there is Wi-Fi and somebody in the office, the app looks at itself and says either "Ready for four days" or what is missing.

| Check | Ready when | If not |
| --- | --- | --- |
| Maps of the block | Every file matches its fingerprint | Load them again, and name the block |
| Free space | 2 GB or more after confirmed photos are cleared | Say what fills it |
| Last trip | "Is it all in?" shows the tick | Send now. Two trips on one phone are twice the loss |
| Sign-in | Valid for seven more days | Renew it silently |
| Species list | The newest version | Fetch it. It is 4 KB |
| App version | The one approved for this week | Say so, and leave it. The office decides |
| Satellites | A position within a minute at the window | Suggest a restart |
| The spare phone | Seen this evening, charged above 80% | "Charge the spare" |
| The battery pack | Cannot be seen by the app | A line to tick by hand |

The order is by how long the cure takes, so that whoever reads only the first line starts with the maps. The result goes to the office as well. On Monday morning the coordinator sees 38 phones ready, one without maps and one that has not answered, and can telephone two people before they leave and not after.

The list came from asking a dull question about each part of the design: what does this silently rely on? Each answer that begins with "well, obviously there will be" became a row.

## Release and testing

Because the service owns the phones, releases are staged by team: one team uses a new version for a week before the rest. Unit tests check the merge laws on random histories, the position collector on traced readings, the photo order, the deletion rule and the Friday summary. Three further tests matter for this app:

- **A simulated trip.** With the network off for four simulated days, create 800 records and 1,600 photos, stop the app at random moments, then turn the network on and require `isEverythingIn` to become true.
- **Real old databases.** Databases kept from real trips on each earlier version must migrate and sync on the new one.
- **The forest itself.** A ranger records 50 trees in gloves, in rain and in bright sun, timed with a stopwatch.

Once released, watch time per tree, battery left at dusk, the share of positions worse than 30 metres, the time from a photo being taken to it being confirmed, and fingerprint mismatches.

### What a simulated trip has to know

The function `friday` shows the shape such a test needs. It has three sides, the phone, the server and the scientist, and a fourth that no real system has: the truth. A test that compares the phone with the server finds disagreements. It cannot find the case in which both agree and are wrong, and that is the case that hurts here, because the tick is precisely a statement that they agree.

The bug with the highest clock showed up in 12 trips out of 3,000. When a random test finds something so rare, make it common before you repair it. Raise the share of corrections by the scientist from three steps in twenty to ten, and shorten the trip, until the failure appears in every tenth run. Then mend the code, and leave both versions of the test in place: the realistic one to say how much it matters, the harsh one to notice within a second if it comes back.

A list of what the simulation does *not* contain belongs beside it. Ours has no photos, no second ranger and no change of phone. The third of the bad weeks at the end of the chapter lived in that gap.

### A wood where the answers are known

No simulation says how good a phone is under a wet beech. So the service made itself a reference wood behind the depot: 40 trees with small numbered tags, their positions measured once by a surveyor and their girths by two people with a good tape. It took two days, and it is used for everything.

Every new phone model walks through it three times, in summer and in winter, and every new ranger once. The result is a list of pairs, what the phone claimed and how far off it really was. If the claims are honest, 68 in 100 true errors are inside them.

```swift
/// By how much a phone's claimed accuracies must be multiplied before 68 in 100
/// of the true errors are inside them. One means that its claims are honest.
func stretch(claimed: [Double], actual: [Double]) -> Double {
    let ratios = zip(claimed, actual).filter { $0.0 > 0 }.map { $1 / $0 }.sorted()
    guard !ratios.isEmpty else { return 1 }
    return ratios[Int((0.68 * Double(ratios.count)).rounded(.up)) - 1]
}
```

A first walk with 120 readings gave a factor of 1.4: the phone's "10 metres" holds the tree only 44 times in 100, and to get what it promises you would have to read it as 14. (The factor is invented, and it is what the model forest assumed. The 44 follows from it: for errors on a bell curve the chance is $1 - 0.32^{1/1.4^2}$.) Three decisions rest on this one number: the floor of 10 metres in the matcher, how large the circle is drawn on the ranger's map, and what the scientist is told about small plots.

The girths tell another story. Rangers differ from the good tape by 1.2% when they are fresh and by 3% after 150 trees, in the direction of too much, since a tape that sags reads long. That is a systematic error, exactly the kind that the felling plan cannot stand, and no software mends it. A new training card shows a taut tape. The reference wood paid for itself with that card.

## From paper to phone

On the day the app is ready, 60 people have a method that works. It loses a sheet now and then, and takes 14 minutes of typing a sheet, but everybody knows its faults. The app has faults that nobody knows yet.

| Weeks | Who | What is recorded | What ends the stage |
| --- | --- | --- | --- |
| 1 and 2 | Two rangers and a developer | Both, for every tree | Not one tree on paper that is missing from the server |
| 3 to 6 | One team of six | The app for everything, paper for the first 20 trees of each day | The 20 agree, and the "Is it all in?" count matches the ranger's own on every day |
| 7 to 12 | Three teams | The app; paper stays in the vehicle | No team has used the paper for two weeks, except on purpose |
| 13 onwards | Everybody | The app; five blank sheets in each rucksack | They stay there |

Recording twice is hateful work, so it is asked of few people, for a short time, for a named purpose. In the second stage 20 trees are enough. A systematic fault, such as a species code that arrives as another one, shows in 20 trees. And a rare one would not show in 200 either.

The comparison found eleven differences. Eight were mistakes in typing the paper. Two were rangers who had written something on one side only. One was the app: a record that was withdrawn on the phone still counted on the server.

The five blank sheets are not a sign of weak trust. They are the answer to "what does she do when both phones fail?", and with them comes a page in the web tool where the office can enter a sheet by hand, with the same checks. Without that page, somebody would have written the trees straight into the database one evening, and the scientist would have found records with no stamps at all.

What people were told mattered more than the training. The rangers' first question was not how it works, but whether it could be used to see who is slow. The page about positions and times was handed out on that day.

After the change the numbers looked like this (illustrative): the time from a tree to a usable record fell from 16 days to one evening, wrong species went from 4.1% to 2.6%, and time per tree in the wood went *up* by six seconds. The last one was reported along with the others. The typing had moved from an office to a forest, and somebody pays for it there.

Whether that is a good exchange can be worked out. A sheet holds 25 trees, so a ranger's day was eight sheets and 112 minutes of typing, and 10,000 ranger-days made 18,700 hours of it a year. Six seconds on two million trees are 3,300 hours. The rangers lose one hour for every five and a half that the office gains. When that sum was shown to the rangers' representative, he asked for something in return, and that is where the battery packs, the second pair of gloves and the end of the 25-line sheet in the rain came from. A change that is good for the service as a whole and slightly worse for the people who do the work will be resisted, politely, for years. It is cheaper to notice it first.

### Watching a season

Four figures are on the wall of the office. Their thresholds come from the design and not from habit.

| Measure | Look into it when | Because |
| --- | --- | --- |
| Phones expected back and not heard from | One, by Friday 18:00 | It may be a lost phone, and it may be a lost ranger. Telephone first |
| Trees that exist in only one place | Any phone above 200 at breakfast | The evening copy did not happen |
| Share of positions placed by hand | A team above twice the average | A wet week, or a phone with a broken receiver |
| Records in which the species was corrected | One pair of species rises | Two leaves that need a picture in the list, or a new form that leans |

The first row compares the server with the trip plan, a list that does not come from the phones. Silence is never reported by whoever is silent.

## Case: names on the headstones

A parish wants to record its churchyard before frost takes more of the inscriptions: 1,400 headstones, eight volunteers, two weekends in spring, on four borrowed tablets. For each stone they want a photo and the text.

It looks like the same app with "stone" for "tree". Try the parts one at a time.

**Position.** Stones stand 1.2 metres apart in rows 2.5 metres apart, so there is one for every 3 square metres. A position with an honest accuracy of 5 metres describes a circle of 79 square metres, and 25 stones.

![A plan of a churchyard with regular rows of headstones, seen from above. A circle with a radius of 5 metres around one stone covers 25 stones. Pegs at the row ends carry letters, and the stone in question is labelled row F, number 9](09-churchyard.svg)
<p align="center">Figure 15: Satellites narrow it down to 25 graves; a peg and a count name the right one</p>

Satellites are useless here, and the churchyard has something better, its own order. Before the weekend, two people hammer pegs into the row ends and paint letters on them. A stone is "row F, number 9". A plan drawn on paper settles the irregular corner by the yew.

**Identity.** For trees, "the tree at this spot" could not be an identity, because the spot was vague and two rangers might not know of each other. Here the place is exact, everyone uses the same pegs, and F9 is a better identity than a random one: anybody can look at the photo, walk to the stone and check it.

**Duplicates.** In the forest they are waste. In the churchyard they are the method. Worn letters are misread by careful people, 1791 for 1797, so each stone is read twice, by two volunteers who do not see each other's text. Suppose a reader gets one stone in twelve wrong somewhere. Two independent readers both slip on about one in 144, and only some of those slip in the same way, so nearly every mistake shows up as a difference. Of 1,400 stones, some 220 come back with two versions, and a third person looks at the photo. One reading would have left 117 wrong stones, and nobody could say which.

**Merging.** There is none. Each reading belongs to one stone and one reader, and nobody edits another person's. If volunteers corrected the *same* field, the merge rule would have to choose and would hide the very disagreement that the parish wants to see.

**Photos** are the record and the text is commentary, the reverse of the forest. They stay at full size: 1,400 photos of 3 MB are 4.2 GB, which four tablets hold easily and the vestry's Wi-Fi moves in an evening. The app's one clever function is a message at nine in the morning, "rows A to D are best before eleven", because shallow letters can be read when the light falls along the face of the stone.

What was built is a list, a camera and a text field, in five days. The peg letters took an afternoon. The forest app would have cost months and given a worse result.

## Case: swifts, and nine hundred borrowed phones

A town wants to know where swifts nest. On one evening in June, 900 volunteers each watch one house from 20:30 to 21:15 and report how many birds flew in under the roof.

The phones belong to the volunteers. That one fact removes most of the forest design. No choice of model, no pilot by team, no held updates, no spare phone in a vehicle. Two or three of the phones will be eight years old. And nobody practises: each person uses the thing once, for 45 minutes, while looking at a roof.

The first decision is not to build an app. To ask 900 people to visit a store, install, grant permissions and sign in for a single number is to lose a third of them before the birds arrive. A web page opened from the invitation does the job. It has to survive one hour without a signal, which a page can do once it has been loaded, and it keeps the single unsent answer on the phone until it can go.

| Decision in the forest | Here |
| --- | --- |
| "Cannot tell" is allowed everywhere | More important still. "I watched the whole time and saw none" is the most valuable answer, and the one that people do not bother to send. The page asks for it in large letters |
| Two photos as evidence | None. A photo of a house with its address helps nobody and may bother the people who live there |
| Duplicates are to be found | Wanted: 60 houses get two watchers, who do not know of each other. The difference between them says how far to trust the other 780 |
| Positions are secret because of thieves | The position is chosen beforehand from a list of houses. The volunteer's own is never asked for |
| "Is it all in?" compares two lists | The organiser has a list of 840 houses, and at 21:30 sees which have not answered. A text message to those watchers brings in most of the rest |

The hard part is a question of statistics that arrives dressed as a question about interfaces. If people choose their own house, they choose houses with swifts, and the town will learn that swifts nest everywhere. So the houses are drawn at random and handed out, and a volunteer can swap a house only for another from the list. It costs some goodwill, and it is the difference between a number and an anecdote.

For next year somebody proposes a leaderboard. The answer is the same as for the pre-filled species: whatever makes a number pleasant to give changes the number.

## Case: bats in the dark

A surveyor stands in front of a barn from sunset until 90 minutes after it, and counts bats as they leave and return. He has done it with a hand counter in each fist. He wants the times as well, because the hour of leaving distinguishes species. (All figures illustrative: up to 300 bats, at the peak 25 a minute.)

Everything that was easy is hard. He cannot look at the screen, since his eyes need 20 minutes to get used to the dark and one second of white light spoils it. He cannot take his eyes off the hole under the eaves. Everything that was hard is easy: he stands still, so there is one position; there is one phone, one evening, no conflict and no hurry to send.

The obvious control is the volume buttons, which he can feel. Apple's review rules forbid it: an app that changes what the standard switches do is rejected. There is an official way to use the hardware buttons for taking pictures, and this is not a picture. An Android version could do it. The team wanted one behaviour on both and looked for something better.

The screen is black, and all of it is the button. The left half is "out" and the right half "in", divided by a strip of rough tape stuck to the glass. A tap gives a short buzz for out and a double one for in, so that he knows what was counted without looking. Holding two fingers down takes the last one back. A tap is stored as an event with the time on the running clock, never as "count is now 57". From events the count can be worked out, and so can everything else: the peak, the first bat, the minute in which he was distracted.

The risk that nobody had thought of is the phone being helpful. After a minute the screen would switch itself off, so the app keeps it on, which both platforms allow. A call would light up the barn, so before the count begins the app asks him to silence the phone, and does not begin while the brightness is above the lowest step.

At the end the screen shows one line in deep red: "214 out, 31 in, 19:52 to 21:24. Keep?" If he says that he lost count for a while around nine, he marks that stretch as *not watched*. It becomes the third value again. Zero bats between 21:00 and 21:04, and nobody looking between 21:00 and 21:04, are not the same evening.

Compare the four surveys, and see what the constraint was in each.

| Survey | What is scarce | What the design is built around |
| --- | --- | --- |
| Trees | A second copy, for days | Records that can travel by any route |
| Headstones | Certainty about letters | Two readings that never merge |
| Swifts | Willingness of strangers | No installation, and a list of who has not answered |
| Bats | The surveyor's eyes | A button without a picture |

None of them is "an app for recording things".

## Four bad weeks

The incidents are invented. Each is told as the people involved met it, with what they believed at the time.

### Sixty beeches at the hut

In the third week of the season a scientist opened the map and found a small wood in the car park of the upper hut: 61 trees, nearly all on the same spot, each with an accuracy between 5 and 7 metres.

Her first thought was that somebody was playing. The second, from the team, was a broken phone. But the trees came from nine phones. Someone sorted them by time and saw that each was the first or second tree of a morning.

The change that did it was two weeks old and had been praised. To save battery, the collector had been altered to stop as soon as a reading was good enough, where it used to wait at least five seconds. The five seconds had been put in by somebody who could not remember why. The reason was the reading from last night: with the wait, a fresh reading usually arrived in time and replaced it. Without it, the yard of the hut won at once.

| Believed | True |
| --- | --- |
| Low numbers mean good positions | They were good positions of the wrong moment |
| The wait was wasteful | It was hiding a hole that nobody had written down |
| It cannot happen in testing | It cannot happen on a desk, where the phone is still where it was last night |

The trees were not lost. Each had a neighbour recorded ten minutes later, and photos. They were marked "position unknown, near tree 3 of that morning", and two rangers found 58 of the 61 in half a day. The collector now refuses anything from before the form was opened. The server got a check as well: two records of a trip with the same coordinates to the last digit are impossible for a person who walks, and it does not matter how it happened.

### The empty phone that was all in

On a Friday in June a ranger opened the last screen and read: "Records: 0 of 0 in. Photos: 0 of 0 in." Below it stood the large green tick. He had recorded 412 trees. He read it as "everything has been sent", gave the phone back, and went home for the weekend.

On Thursday night the phone's battery had run flat, and it was charged in the vehicle. It restarted by itself, and the system woke the app to continue an upload. Nobody had unlocked the phone since the restart, so its files could not be read yet. The library that opened the database took this for damage. It renamed the old file, made a new, empty one, and reported success.

Look at the summary function with that in mind. No record is waiting, no photo is waiting, nothing needs attention. `allIn` returns "everything is in" for a phone that holds nothing, and by its own definition it is right. It compares two lists, and neither knows that a third existed.

Ana had supplied the answer on the first day: the number she said aloud in the vehicle. Each phone now numbers its trees as they are begun, and keeps the last number in a small file of its own, outside the database, copied to the spare phone in the evening.

```swift
/// Each phone numbers its trees 1, 2, 3 as they are begun, and keeps the last
/// number given in a small file of its own, outside the database.
func missingNumbers(stored: [Int], lastGiven: Int) -> [Int] {
    guard lastGiven > 0 else { return [] }
    return Set(1...lastGiven).subtracting(stored).sorted()
}
```

The screen shows the number first: "412 trees begun on this trip. 412 in." If the database holds fewer than were begun, there is no tick, whatever the server says. With nothing begun there is no tick either, just the words "No trees on this trip". An empty list and a finished list are different things and must not look alike.

The trees came back, by luck. The library had renamed the old file and not deleted it, and the phone had not yet been wiped. The app no longer lets anything create a database except the first start after installation. If the file cannot be opened, the app says that it cannot be opened. The sentence in Chapter 4 about locked phones had been read by everybody on the team, and none of them had written the library.

### Two phones called ranger-17

This one took five weeks to be noticed and an afternoon to understand. The review tool had grown a counter for records on which phone and server disagreed even after a successful sync. It stood at 23 and never moved. All 23 came from Ana.

![A timeline of two phones. On Tuesday evening the vehicle's spare receives the record at clock 3. On Wednesday Ana's own phone writes notes with clock 4 as ranger-17, sends them from a ridge, and falls into the stream. The spare takes over with Tuesday's copy and the same name, and writes different notes with clock 4 as ranger-17. On the server the two stamps are equal and the values are not](09-two-phones.svg)
<p align="center">Figure 16: Two edits with one stamp. The merge rule has no way to prefer either, so each copy keeps its own</p>

On the Wednesday of the first week her phone had fallen into a stream, and the spare had taken over, exactly as planned. It opened the copy from Tuesday evening and carried on. It even took over the name, because somebody had thought it tidier if Ana stayed "ranger-17".

That morning, before the stream, her own phone had added "bark peeling on the south side" to a tree from Monday, with stamp (4, ranger-17), and a ridge had given it a signal. In the afternoon she passed the same tree. The spare knew nothing of the morning. She wrote "old woodpecker hole, 4 m up", and the next clock in Tuesday's copy was, again, 4. Equal stamps, different values. The server kept the bark. The phone kept the woodpecker. Each merged the other's copy again and again and found nothing newer in it, and the Friday screen compared clock 4 with clock 4 and showed the tick.

The merge laws had been proved, tested on hundreds of histories and explained in a talk. All of that was right, and it rested on "equal stamps mean equal values", which was true of the code and false of the glove compartment.

```swift
/// Fields on which two copies carry the same stamp and different values. That
/// can never happen while every installation has a name of its own.
func impossibleTwins(_ a: SurveyRecord, _ b: SurveyRecord) -> [String] {
    a.fields.compactMap { name, mine in
        guard let theirs = b.fields[name] else { return nil }
        return mine.stamp == theirs.stamp && mine.value != theirs.value ? name : nil
    }.sorted()
}
```

A device name now belongs to an installation of the app and is never handed on: "ranger-17", and then "ranger-17-b". Who the ranger is stands in another field. The server runs `impossibleTwins` on every record that arrives and answers 409 if it finds something, because a broken premise should make a noise on the day it breaks. For the 23 records both notes were joined into one by hand. Nobody had lost much. It was the kind of loss that would have been worse in another field.

### The wood that filled with beech

Version 2.1 filled in the last species automatically. The idea came from a ranger, the team measured it, and the time per tree fell by half a second, from 41.0 to 40.5. That is 278 hours a year, more than any release had saved before, and it went on a slide.

Six weeks later the scientist asked whether anything had changed in June. The share of beech was up a little in nearly every block. Nothing on the map was obviously wrong. She took 500 records at random, compared the species with the leaf photo, and found five that were plainly something else, and in all five the wrong species was that of the tree before. One in a hundred does not sound like much. (The sum in "The price of a default", which had guessed one slip in 50, comes to 1.4 in a hundred. Nobody had done it beforehand.) In six weeks 40 rangers had recorded 240,000 trees, so about 2,400 of them were wrong, nearly all in the same direction.

Why did no alarm go off? None of the figures on the office wall had moved the wrong way. The share of corrected species had even gone *down*, because scientists look at records that seem odd, and a beech among beeches does not. The error had hidden from its own check.

The default was removed that week. The species of the last tree became the first button. The half second came back, and nobody in the forest noticed. It is the price of an answer that somebody has actually given. Two things stayed. A record now stores *how* each value came about, tapped, spoken, measured or filled in, so that the next question of this kind can be answered from the data. And 50 records a week, drawn at random and not because they look odd, are checked against their photos. It takes the scientist a quarter of an hour. It has become the fifth figure on the office wall, and it is the only one that can notice an error which looks like the truth.

## Two designs turned down

**A synced database from a cloud provider.** This was the strongest rival, and the team built it for two weeks before deciding. Such a product stores data on the phone, sends it when it can, and would have replaced the outbox, the sender and half the server. It was turned down for three reasons that could each be shown in a test. Two offline edits of one record were settled by the time of arrival, for whole documents in one product and for single fields in the other, with no trace of the loser. Neither could hand unsent records to another phone in a wood. And neither could answer "what exactly do you hold for this phone?", so the Friday screen would have had to rely on the phone's own opinion. If the rangers came home every evening and nobody corrected records, all three reasons would fall away, and the bought design would be right.

**A list of events instead of records.** Here the phone never stores "the girth is 212". It stores "Ana set the girth to 212", and the record is whatever results from playing all events in order. Nothing is ever overwritten, history comes for free, and merging two lists is only a union. It nearly won. Against it stood the work of making it pleasant: every screen needs the current state, so the state is stored as well, and then there are two things to keep in step on the phone. Old events must be understood by every later version for ever. The stamps on single fields give the same guarantee about merging for less, since a record with stamps is what remains of the events when each field keeps only its last one. The history was moved to the place that needs it, the server's `field_history`. For the bats the choice went the other way: there, the events *are* the data.

A third proposal, a web page that works offline, was dropped after an hour. A page could have held the records. But the evening copy to a phone without a network, uploads that continue for twenty minutes after the ranger has left, and control over when a new version arrives are all things that a page in a browser cannot promise today.

## When the survey grows

**A second form.** In the autumn the forestry service asks for damage by deer, then for benches, then for nest boxes. The record was a set of named fields from the first day, and `findings` takes the form as data, so a new form is a file that arrives with the species list. Photos, positions, stamps, copies and the Friday screen do not know what a tree is. What does not come free is the ten-button page, the matcher and the checks across fields. Those know trees, and a bench needs its own thoughts or none. Resist the editor in which any office can build any form. The service would have thirty forms by spring, all of them long, and nobody would remember the price of a second.

**Six hundred rangers.** Ten times the people are 80,000 records and 80 GB of photos a day. The merge is untouched, since each record stands by itself. The nightly search still fits in a night, because the work for each new tree depends on how densely trees are recorded and not on how many there are. The first thing to break is the scientist: at the 75 pairs for 5,250 records of the table above, 1,100 pairs a night are six hours of looking. Asking at the tree stops being a nicety. The second is the depot on Friday, where 100 rangers and 80 GB meet a line of 50 Mbit/s for three and a half hours, and a small computer in the depot that takes the photos over the local Wi-Fi and forwards them overnight costs less than a faster line.

**Other people's phones.** Universities ask whether students may use the app. This looks like the smallest step and is the largest. The answers in the table after the first interview fall one by one: no control over models, no held updates, no spare in a vehicle, no training in how to hold a tape. Records from strangers need a different standing, "reported" and not "surveyed", with a ranger to confirm them. The rare list must not be in that version at all. It is another product that shares a server, and the honest estimate is closer to starting again than to "just opening it up".

**Two years later, the same trees.** The felling plan is renewed, and somebody wants to measure 2026's trees again. Now the known tree is the starting point and the phone has to lead the ranger to it, in a wood where positions are off by 15 metres. The leaf photo that was taken as evidence becomes the way to recognise the trunk. The girth must be compared with the old one *after* it has been measured and not before, or rangers will measure what they expect. None of this was asked for in the first year. The identities, the stored accuracies and the photos make it possible, and they were kept for other reasons.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| One copy of a day's work, however well saved | A river takes four days | A second device every evening, by routine |
| Counting on chance meetings and signals | A good average and a terrible worst case | Something that happens every time |
| Giving the spare phone the old phone's name | Equal stamps with different values, and copies that never agree | A name for each installation |
| Believing the first good reading | Trees in the car park | Only readings from after the form was opened, and not while walking |
| Treating accuracy as a limit | One duplicate in ten missed before anything goes wrong | It holds 68 times in 100, and only if the phone is honest |
| Filling in the last species | Errors that all lean one way, invisible to checks | Offer it as the first button |
| Comparing the highest clocks | A tick over a missing note | Compare the clock of your own edits |
| A tick for an empty phone | 412 trees "all in" | Show the count of trees begun, kept apart from the database |
| Showing every near pair to the scientist | Four hours of questions a night | Never two from one trip; best first; ask at the tree |
| A fresh random step for each public map | A year of maps draws a circle round the tree | A fixed square |
| Letting the store update when the phone is idle | A new version on the night before a trip | Update after the tick |

## In the interview

Start with the questions, and say why "losing a day of work" outranks everything. Draw the phone as a complete system that happens to sync. Then take the hard parts one by one: records, positions, photos and the Friday screen.

**"Why not use a cloud database that syncs by itself?"** It can be the right choice, and would save months. Check first what it does when two copies change the same field, whether it handles large files in the background, and how it behaves after four days offline with 800 changes. If its rule is "whole record, latest wins", the scientist's corrections will be lost.

**"A ranger starts a trip with 3 GB free. What happens?"** A trip needs under 1 GB, so nothing. With 600 MB free, the app warns at the depot and frees confirmed photos from earlier trips; if space still runs low mid-trip, it shrinks new photos further. It never refuses a record.

**"How would you add species suggestions from photos?"** On the phone, with a small model shipped in the app, so it works offline. Show the top three suggestions as buttons in the species picker, never fill the field automatically, and record whether the ranger took the suggestion, which tells you how good the model is.

With 45 minutes, spend about eight on questions and requirements, four on sizes, eight on the picture and the data, and the rest on two hard parts that you choose yourself. Choose parts that touch each other. "A second copy each evening" followed by "and therefore a name for each installation" shows more than five separate topics.

### A mock interview: the footbridges

The comments in italics say what the interviewer is weighing.

**Interviewer:** A county looks after 1,900 footbridges. Twelve engineers inspect them. Design their app.

**Candidate:** What happens with an inspection afterwards? Who decides something because of it?

**Interviewer:** The county decides which bridges to repair next year, and now and then to close one at once.

**Candidate:** So there are two products: a yearly plan, and an alarm. How often is each bridge visited?

**Interviewer:** Every two years. More often if it is in poor condition.

**Candidate:** That is 950 a year or a little more, about 80 for each engineer. I will not design for load. How long does an inspection take, and what is recorded?

**Interviewer:** An hour or two. Thirty parts of the bridge get a grade from 1 to 5, with photos of anything bad.

*A good beginning. The first question found the closing of a bridge, which the task did not mention, and the sizes are done in two sentences because they do not matter. Candidates often spend ten minutes calculating storage for a system that fits on a memory card.*

**Candidate:** Signal under a bridge is poor, so everything is kept on the phone first. Each inspection gets a random identity on the device. Positions come from the satellites with their accuracy, and the server looks for possible duplicates nearby…

**Interviewer:** Duplicates of what?

**Candidate:** Two engineers might inspect the same… no. Wait. The bridges are known. There is a list of 1,900, and each has a number and probably a plate. Nobody discovers a bridge.

**Interviewer:** So?

**Candidate:** So I was designing for things that are found, and these are things on a list. The identity of a bridge comes from the county. I do not need to search for duplicates, and the position has another purpose: it checks that the engineer is at the bridge that the form says. Within 100 metres is enough for that. Let me go back and draw it again with the list in the middle.

*The turning point. The candidate had started to recite the design for something found in the field. One question was enough to see it, and "let me draw it again" cost thirty seconds. Defending the duplicate search would have cost the interview.*

**Interviewer:** Go on.

**Candidate:** The phone downloads the bridges for the next two weeks, with the last two inspections of each and their photos. An engineer needs to see last time's crack beside today's. That is the heart of it: not a form, but a comparison. Thirty grades per inspection are nothing. Photos of the last visits may be 20 per bridge at half a megabyte, so 10 MB a bridge, 200 MB for twenty bridges.

**Interviewer:** Should the form show the old grade while he chooses the new one?

**Candidate:** It is tempting, because it saves time. But then he will confirm the old grade nearly every time. I would let him grade first and then show the old one, and if they differ by two or more, ask him to look again. The photo of the old crack I would show before, because he needs it to find the place.

*Excellent, and rare. The candidate treats the interface as something that changes the data, and separates the photo, which helps him look, from the grade, which tells him what to see.*

**Interviewer:** Can two people change the same inspection?

**Candidate:** The engineer writes it, and a senior engineer signs it off in the office. I would not merge here at all. When it is handed in, it is closed. If the senior disagrees, she writes a comment and sends it back. These documents may end up in court after an accident, so an inspection has one author, and a correction is a new version with its own name and date.

**Interviewer:** You said that there is an alarm.

**Candidate:** Yes. Grade 5 on certain parts means that the bridge may not be safe. That must not wait in an outbox. If there is no signal, the app has to say so in large letters and tell him what to do: put the barrier across, both ends, then walk until he has a signal, or telephone from the next house. The app can prepare the message. It cannot promise that it has been delivered until the control room has confirmed it.

**Interviewer:** What does the screen look like between sending and confirming?

**Candidate:** "Sent at 14:10. Nobody has confirmed yet. Ring this number." Not a tick. The tick comes with a name: "Confirmed by M. Okafor, 14:12."

*Correct on both points. The barrier is the real safety measure, and the app must not weaken it. Someone who writes "send a high-priority push" here has not thought about who is standing on the bridge.*

**Interviewer:** An engineer has done six bridges since Monday, and his phone falls into the river under the seventh.

**Candidate:** How much would be lost depends on when it last had a signal. He drives between bridges, so there is nearly always a road and a signal every hour. I would send the grades as soon as there is any network and the photos of parts graded 4 or 5 straight after them. So he would lose about one bridge, two hours of work, and could do it again. If this were four days in a forest, I would want a second device in the car. Here I would not.

*Judgement about size: the same risk, and a smaller answer, with the reason.*

**Interviewer:** Next year the grades change from five steps to four.

**Candidate:** Then I would like never to convert the old ones. An inspection keeps the scale that it was made with. For charts over the years there has to be a table that says what an old 3 corresponds to, and that table is an engineering opinion with an author, not a migration that I run one night.

**Interviewer:** What have you left out?

**Candidate:** Photos of people who cross the bridge while he takes pictures. The engineer working alone under a bridge, which deserves a check-in at an agreed time, and I would use what the county has for that. And I have not said how I know that all 950 were done. The list knows. Bridges without an inspection by their date are the first line on the coordinator's screen, and that line does not depend on any phone.

*Hire. The candidate lost four minutes to a design from memory and got them back by saying so. What stood out were three moments of asking what a piece of data does to a person: the hidden old grade, the unconfirmed alarm, the scale with an author.*

## Questions and answers

**Why not simply give every ranger a satellite messenger?** It would solve the wrong half. A messenger carries a few hundred bytes at a price for each message, enough for "all well" and for the number of trees begun today, and hopeless for records or photos. It would be a good addition for safety, and it should then belong to the safety system, which has its own rules about who watches it at night.

**Should the phone's copy of the database be encrypted, if the phone is already?** The system's encryption protects a phone that is locked. A thief who takes it from Ana's hand has it unlocked. So the app keeps the rare positions under a further key that the system releases after a fingerprint or the code, asked for once in the morning and again after an hour without use. Asking at each tree would lead to phones without a lock.

**What if two rangers really do edit the same field of one tree?** The larger stamp wins on every copy, and the other value stays in `field_history`, shown to the scientist. In this survey it happens a few times a month, nearly always after "Is it this one?", when both have measured the girth. For that field, two measurements are better than one, so the second is stored as a second measurement and not as a correction.

**How large do the clocks get?** One for each edit of a record, so between five and twenty. They count within one record. A clock for the whole phone would work as well and would grow into the thousands, with no benefit here.

**Does a logical clock tell you what happened first?** Only sometimes. If one edit was made in sight of another, its clock is higher. The reverse is false: clock 4 and clock 6 may have been written in either order, or at the same minute in two valleys. For a merge that does not matter. For the question "was this health judged before or after the storm?", use the recorded time.

**Why does the evening copy go to a phone and not to a memory card?** A card would have to be put in, taken out, dried and not lost, and it cannot say whether the copy is good. The spare phone answers with a manifest, so the app can show a count that was checked. It can also be used the next morning.

**Is it wrong to delete photos on the phone at all?** A phone that also holds maps, work apps and room for the system's own updates may have 10 GB to spare. A dozen trips fill that, and a ranger makes about 40 a year, so something has to go. The rule has two conditions, the server's fingerprint and a week. The second looks superstitious until the first restore from a backup.

**What if a scientist wants a third photo?** Ask what decision needs it. Then show the price: about ten seconds a tree with the walking round, 5,556 hours a year, and half as many bytes again. In this case the answer was a third photo for rare species only, which are one tree in 300.

**How does the app know the limits of the block, and does it warn at the border?** The block's outline is part of the map package. A tree outside it is recorded without a word, because the border on the map may be 20 metres off and the ranger can see the stream that marks it. The list shows a small "outside". Most duplicates start at borders, so the neighbours' trees near the border come first in the list that the phone carries.

**Could the phones agree among themselves who does which tree?** They could if they had a connection. Without one, any promise made to one phone is unknown to the others. Dividing the ground beforehand does the same job without any message, as the tickets for the tower did in Chapter 4. Chalk does the rest.

**What do you show while the position is still poor?** A ring that shrinks, and nothing that asks for attention. The ranger is measuring. If the form is finished before the position is, the app says "12 more seconds, stay by the tree". That happens on about one tree in ten, mostly for rangers who measure quickly.

**How do you test the evening copy?** With the interruptions it will meet: one phone taken away half-way, both switched off, the wrong spare from another vehicle, a spare that is full. After each, the count of trees that exist in only one place must be right. A copy that fails is a nuisance. A copy that fails and says 0 is the disaster from the first page.

**The service wants "real-time" progress of all teams on a wall. What do you say?** That the wall would show the network and not the teams. A team in a deep valley would look idle for four days. A list each morning, with "last heard from" beside every name, says what is known.

**Which part would you build first?** Record, save, send, and the screen that asks the server, with one field and one photo, and take it into the wood in the second week. The merge and the stamps go in at once, because they shape the stored data. The ten-button page, the matcher and the ridge rule can all come later without changing a single stored record.

## Try it

1. The list of species is updated in the middle of a trip. What happens to records that use an old name?
2. A phone's clock is wrong by a day. How would you notice, and which records are affected?
3. A depot's line uploads at 30 Mbit/s, and 12 rangers return at once with full four-day trips. How long until every photo is in, and what would you change?
4. Ana and Ben record the same oak 14 metres apart, with accuracies of 5 and 6 metres. Does `mayBeSameTree` flag it? Should it?
5. Ana's phone (ranger-17) holds a record with four fields, all written by Ana: species (1), trunk (2), health (3) and notes (5). The server holds species (4, review), trunk (2, ranger-17), health (3, ranger-17) and no notes. What is the merged record? What do the highest clock and `highestClock(of:)` say about whether everything is in? How can the fourth field have clock 5?
6. On short trips of two days, 20 hours in all, a signal appears every five hours on average. How many trees are lost with a phone, on average? How does it compare with an evening copy?
7. The collector is fresh. In this order it receives a reading made 600 seconds before the form was opened (4 m), one at 3 s while walking at 1.3 m/s (8 m), one at 8 s standing (14 m) and one at 12 s standing (9.5 m). What does `add` answer each time, and what does `addIfHere`?
8. Four parcels wait: A, 40 KB, worth 8; B, 10 KB, worth 3; C, 5 KB, worth 0.5; D, 100 KB, worth 12. In which order are they sent? What has arrived after 60 KB? Would you let C jump ahead of D because it still fits?
9. The manifest for a trip is 150 KB, which is 12 seconds of a weak signal. Make it smaller for the common case in which nearly everything is in.
10. The public map now shows, for each square, how many rare trees it contains, renewed monthly. What can somebody learn from two consecutive maps, and what would you change?
11. In list 41, code OAK was split into COMOAK and SESOAK. In list 43, SESOAK was renamed SESPET. What does `currentCodes` return for OAK, for SESPET and for ELM, which was never on a list? What happens if a careless edit makes COMOAK replaced by OAK?
12. Divers inspect 300 mooring chains in a harbour. A phone cannot go down with them, their hands are cold, and the pictures come from a separate underwater camera whose clock is wrong. Design the survey in ten lines.

### Answers

**1.** Nothing changes mid-trip; the new list arrives at the depot. Records keep the code and list version they were made with. A renamed species keeps its code, so only the displayed name changes. If a species was split in two, the old code is marked retired with both successors, and the review tool lists its records for a scientist to assign. The app never rewrites what the ranger chose. Exercise 11 has the code.

**2.** Where fixes carry satellite time, the two times on each record differ by more than a few minutes, and the server corrects the record's times by the difference. Elsewhere, the comparison comes from the phone's last contact with the server. Merging is unaffected, because it uses logical clocks. The records at risk are drafts with no position yet, which the server corrects using the offset measured later on the same phone.

**3.** 12 × 800 MB is 9.6 GB, or 76,800 megabits: 2,560 seconds at 30 Mbit/s, about 43 minutes. Records arrive in the first seconds, so the scientist is not waiting. To shorten Friday, upload photos whenever Wi-Fi is seen during the week, and let phones carry on in the background after the rangers have gone home.

**4.** No. They are 14 metres apart and the accuracies add up to 11. Should it? Probably. Reported accuracies under trees are often optimistic. A common fix is a floor, such as treating any accuracy below 10 metres as 10 when searching for duplicates. With that floor, 14 ≤ 20 and the pair is flagged for the scientist.

**5.** Merged: species from review, trunk and health from Ana, and her notes. The highest clock is 5 on the phone and 4 on the server, so this time even the crude comparison sees that something is missing. `highestClock(of: "ranger-17")` is 5 on the phone and 3 on the server, which says so for the right reason. A clock of 5 means that this copy had already used 4: Ana wrote the notes twice, and the second version replaced the first. It cannot mean that she had seen the scientist's correction, because then her own copy would hold species (4, review) and not (1).

**6.** With $m = 5$ and $T = 20$ the average is $5 - \frac{25}{20}(1 - e^{-4})$, 3.77 hours or 75 trees. An evening copy alone gives a mean of five hours, 100 trees. The signal has the better average, and the evening copy still has the better worst case: 200 trees and never more, against up to 400.

**7.** `add` answers `good` at once with the old reading, and the other three no longer matter. `addIfHere` turns the first away (made before) and the second (walking), and answers `waiting` both times. The third is accepted, 14 m, and since it is above 10 the answer is `waiting`. The fourth gives `good` with 9.5 m.

**8.** Worth per KB is 0.2, 0.3, 0.1 and 0.12, so B, A, D, C. After 60 KB, B and A have arrived and D has begun. Whether C should jump ahead depends on what you know. If the signal were certain to end at 60 KB, C would fit and D would not. But nobody knows, and the ten kilobytes of D that have arrived are not wasted if it is sent in pieces. So let D go on.

**9.** Send one number for each day first. If the server works out the same number from what it holds, that day is in and needs no list. Only for a day that differs does the phone send the entries.

```swift
/// One number for all the records of each day. Adding up makes it independent
/// of the order, and any change to one clock changes the sum.
func dayMarks(_ clocks: [String: Int], day: [String: Int]) -> [Int: UInt64] {
    var marks: [Int: UInt64] = [:]
    for (id, clock) in clocks {
        var hash: UInt64 = 14_695_981_039_346_656_037           // the FNV-1a hash
        for byte in "\(id):\(clock)".utf8 { hash = (hash ^ UInt64(byte)) &* 1_099_511_628_211 }
        marks[day[id] ?? 0, default: 0] &+= hash
    }
    return marks
}
```

Four days are then about a hundred bytes. The comparison asks for equality, where `allIn` asked for "at least", and this is allowed only because the clocks are those of the phone's own edits, which the server can never have in a higher state than the phone. With the highest clocks of all authors, every correction by the scientist would make a day look incomplete.

**10.** A square that goes from 0 to 1 in the May edition contains a rare tree that was recorded in April, and somebody who knows which team worked where in April, from the service's own newsletter perhaps, can narrow it down to a few hectares. The difference between two harmless maps is not harmless. Publish counts once a year, in steps such as "1 to 5", and let new finds wait until the ranger has been elsewhere for a season.

**11.** The function follows replacements until it reaches codes that are still in use.

```swift
struct SpeciesEntry {
    let name: String
    var replacedBy: [String] = []       // empty while the code is in use
}

/// The codes in use today for a code from any earlier list. One: show its
/// name. Several: a species was split, and a person must choose. None: the
/// code was never on a list.
func currentCodes(_ code: String, in list: [String: SpeciesEntry]) -> Set<String> {
    var found: Set<String> = [], open = [code], met: Set<String> = []
    while let next = open.popLast() {
        guard met.insert(next).inserted, let entry = list[next] else { continue }
        if entry.replacedBy.isEmpty { found.insert(next) } else { open += entry.replacedBy }
    }
    return found
}
```

OAK gives COMOAK and SESPET, two codes, so a person must choose, with the leaf photo beside the question. SESPET gives itself. ELM gives an empty set, which means that a record came from a list the server has never seen, and that is worth a report. If COMOAK is said to be replaced by OAK, the two point at each other. The set `met` ends the walk, and OAK yields SESPET alone. That is wrong, and quietly so, which is why the tool that edits the list must refuse such a circle in the first place.

**12.** The phone stays in the boat, and the app is for the person who writes, not for the one who dives. Each chain has a number on its buoy, so the identity is given and there are no duplicates to find. The boat's phone holds the day's list and last year's findings. Before a dive, the diver photographs the phone's screen, which shows the time to the second and the number of the chain: that ties the camera's wrong clock to the right one and marks where the chain's pictures begin. Below, she scratches three grades on a slate. Back on board she reads them out and the writer types, repeating each one aloud. A chain can be "not inspected, no visibility", which is not a grade. Pictures are matched in the evening by time, using the offset. There is a signal in the harbour, so records leave at once, and a phone overboard costs one dive. A chain that may part is reported by radio from the boat before anything is typed.

## Summary

Design a field survey app around its worst day. Decide what the data is for, and learn what a second and a leaning error cost before adding questions or defaults. "Cannot tell" and "none seen" are answers; an empty field is not.

Records are saved field by field from the first keystroke, with identities made on the phone so that every request is safe to repeat. Copies are merged field by field using logical clocks, so they can travel by any route and still agree, provided that no two installations ever share a name. Saving is not enough when the phone itself can be lost: a routine copy to the spare phone each evening bounds the loss at a day, while signals and sealed copies carried by colleagues lower the average.

Positions are collected behind work the ranger does anyway, from readings made at the tree and after the form was opened, and saved with an accuracy that holds 68 times in 100 at best. Photos are shrunk at once, sent first photo first over Wi-Fi, confirmed by fingerprint and deleted only on proof. A short signal is spent on whatever has the most worth per byte.

The Friday screen asks the server rather than trusting the phone's memory. It compares each author's own clocks, starts from the number of trees begun, and gates updates and resets. Possible duplicates are found with a grid, never within one trip, ranked by evidence and best of all asked about at the tree. Rare trees are shown by fixed squares, never by fresh random steps, and are left out of what other phones carry.

Buy the battery pack. Walk behind a ranger before you design, and through a wood with known answers before you believe a phone. Test with a truth that neither side holds. And when two decisions look independent, ask what the glove compartment has to do with it.
