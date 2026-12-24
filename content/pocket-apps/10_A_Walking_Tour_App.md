# 10. A Walking Tour App

You put in your headphones, start walking, and stories about the city play as you pass each place. It should work abroad, without a data plan, with the phone in your pocket.

This last design brings the book together from a different side than Chapter 9. There, the hard part was getting data home. Here, almost nothing goes home: the hard parts are knowing where the person is without draining the battery, starting the right story at the right moment, and behaving well alongside calls, navigation and headphones.

## Narrow it down

**Interviewer:** Design an audio tour app.
**Candidate:** Who makes the tours?
**Interviewer:** A small publisher with writers in 30 cities. About 400 tours, most in three or four languages.
**Candidate:** Does the audio start by itself, or does the person press play?
**Interviewer:** By itself, when they come near a stop.
**Candidate:** Must people follow a fixed route?
**Interviewer:** There is a suggested route, but they can wander.
**Candidate:** Must it work with no connection?
**Interviewer:** Yes, once a tour is downloaded.
**Candidate:** How long is a tour?
**Interviewer:** About two hours and 20 stops.
**Candidate:** Are tours paid for?
**Interviewer:** Most cost a few euros.
**Candidate:** How many people use it?
**Interviewer:** On a summer weekend, about 20,000 walks start each day.
**Candidate:** What do the writers want to learn?
**Interviewer:** Which stops work and which do not.

The awkward requirement is starting by itself. It means location for two hours with the screen off, and a battery that still has to call a taxi afterwards.

| Answer | What it changes |
| --- | --- |
| Starts by itself | Location in the background for two hours; triggering must be calm and correct |
| People wander | Stops are triggered by place, not by order |
| Offline once downloaded | One package holds everything, downloaded on Wi-Fi beforehand |
| Abroad, no data plan | Nothing during a walk may need the network, not even analytics |
| 400 tours in several languages | Packages are built per language, and a writer's fix must reach phones cheaply |
| 20,000 walks a day | Downloads come from a content delivery network, not the app's servers |
| Writers want feedback | Count events per stop on the phone, and send them later |

## Requirements

Functional:

- Browse, buy and download a tour in one language.
- During a walk, start each stop's story by itself on arrival; let the person pause, skip, replay and play any stop by hand.
- Show the route, the stops and the person's position on an offline map.
- Carry on correctly after a call, a navigation prompt, headphones being pulled out, or the app being closed by the system.
- Tell writers how each stop performs, without tracking anyone.

Non-functional, with illustrative targets:

| Quality | Target | Why |
| --- | --- | --- |
| Battery | A two-hour walk uses under 15% | The phone must still call a taxi, take photos and find the hotel |
| Triggering | A story starts within 5 s of arriving; never the wrong stop; never twice by itself | One wrong start and people stop trusting it |
| Offline | No network needed from the start of a walk to its end | Many people abroad have no data |
| Download | Under two minutes on ordinary hotel Wi-Fi | People download the evening before, or at breakfast |
| Storage | Under 100 MB per tour, removable | Holiday phones are full of photos |
| Privacy | The path someone walked never leaves the phone | It reveals where they slept and ate |

## Size it up

**The package.** A tour is one download: a small file that describes the stops, 20 audio clips, some photos and map tiles for the area. At a speaking quality of 64 kilobits per second, an hour of audio is about 29 MB: 64,000 bits × 3,600 seconds is 230 megabits, or 28.8 MB. With an hour of stories and a quarter of an hour of directions between stops, the audio is about 36 MB. Three photos per stop at 150 KB add 9 MB.

The map covers perhaps 3 km by 2 km of old town. A map tile at zoom level 18 is 153 m wide at the equator, about 102 m at 48° north, so the area needs about 30 × 20 = 600 tiles at that level, and coarser levels add a third: some 800 tiles. At an illustrative 25 KB each that is 20 MB. So the whole package might be 60 to 80 MB.

**Download time.** 70 MB on hotel Wi-Fi of 10 Mbit/s takes 70 × 8 / 10 = 56 seconds. On roaming data it might cost a few euros, or be impossible, so the app suggests downloading on Wi-Fi and says how big the tour is.

**The server.** 20,000 downloads of 70 MB is 1.4 TB a day. If a sixth of them happen in the busiest hour, that is 233 GB in an hour, about 520 Mbit/s. A content delivery network serves that without effort; the app's own servers should never see those bytes.

**Updates.** A writer re-records one three-minute story: 180 seconds at 8 KB per second is 1.4 MB. If the phone fetched the whole tour again, every owner would download 70 MB for a 1.4 MB change. The package design below avoids that.

**Battery.** The rates are illustrative; measure your own phones.

| Use | Precise positions all the time | Precise only near stops |
| --- | --- | --- |
| Satellite positioning, 5% per hour | 2 h: 10% | About 40 min: 3.3% |
| Rough positions from Wi-Fi and phone masts | | 1% |
| Audio playback, 1.5% per hour of stories | 1.5% | 1.5% |
| Screen glances, 12 minutes at 10% per hour | 2% | 2% |
| The phone's idle baseline, 1% per hour | 2% | 2% |
| **Total** | **15.5%** | **About 10%** |

Positioning is the largest cost the app controls, and the difference between the columns is the difference between missing the target and meeting it with room to spare for an older battery.

## The design at a glance

![On the phone, a downloader fills the package store from the delivery network and the tours API. Inside the tour engine, positions from the location service pass through a jump filter to the guide, which starts stories in the narrator. A watch plan sets how precise the location service is. The narrator writes to a walk log, and a count sender sends counts to the service's count collector, which feeds the writers' tools](10-architecture.svg)
<p align="center">Figure 1: Only the downloader and the count sender ever use the network</p>

Figure 1 shows the parts. Before the walk, the downloader fetches a tour's *manifest*, the list of its files, from the tours API, and the files themselves from the delivery network, into the package store. During the walk, the engine runs a loop:

1. The location service delivers a position, at the precision the watch plan asked for.
2. The jump filter drops positions that would mean moving impossibly fast.
3. The guide works out whether the person has arrived at a stop, and if so returns the story to start.
4. The narrator plays it, and handles calls, prompts, headphones and the person's own pauses.
5. The watch plan looks at the distance to the nearest unplayed stop and tells the location service how precise to be.

The narrator also records what happened at each stop in a walk log. A count sender sends those counts whenever a connection appears, perhaps days later at home.

## API and the package

| Request | What it does |
| --- | --- |
| `GET /tours?city=…&lang=…` | The catalogue, with sizes and prices |
| `GET /tours/{id}/manifest?lang=en` | The current manifest; checks the purchase for paid tours |
| `GET /files/{fingerprint}` | One file, from the delivery network; never changes, so it can be cached for ever |
| `GET /notices?city=…` | Closures and changes in the next few days, a few KB |
| `POST /counts` | Counts per stop from finished walks, in a batch |

A manifest looks like this:

```json
{
  "tour": "river-quarter",
  "version": 7,
  "format": 2,
  "language": "en",
  "assets": [
    {"path": "stops.json",           "bytes": 18400,   "sha256": "4be1"},
    {"path": "audio/01-bridge.m4a",  "bytes": 1520000, "sha256": "9c07"},
    {"path": "audio/02-market.m4a",  "bytes": 1710000, "sha256": "e3a2"},
    {"path": "photos/02-market.jpg", "bytes": 160000,  "sha256": "71fd"},
    {"path": "tiles/16/34120/22385.pbf", "bytes": 24000, "sha256": "0d5c"}
  ]
}
```

Real fingerprints are 64 hexadecimal characters; they are shortened here. The `stops.json` file holds each stop's name, position, entry and exit distances, opening hours and the city's time zone.

On the phone, files live in one store in the support folder, each named by its fingerprint. A small table records which tour versions are installed and which is current, and a walk's state is saved as it goes: the stops played, the story playing and its position. Nothing of the tour lives in the cache folder, which the system may empty the night before a walk.

## Deep dive: the tour as a package

Give the package a version. Download a new one *beside* the old one, check it and then switch. Never change a tour that someone is walking through.

Naming files by fingerprint makes this cheap. Files that did not change between versions are already on the phone and are reused. Files shared between tours, such as the map tiles of a city that has ten tours, are stored once.

### Swift
```swift
import Foundation

/// The small file that describes one version of a tour in one language.
struct TourManifest: Decodable, Equatable {
    struct Asset: Decodable, Equatable {
        let path: String       // where the tour looks for it, such as "audio/04.m4a"
        let bytes: Int
        let sha256: String     // the file's fingerprint, and its name on the phone
    }
    let tour: String
    let version: Int
    let format: Int            // the package layout; an old app may not know a new one
    let assets: [Asset]
}

struct DownloadPlan: Equatable {
    var fetch: [TourManifest.Asset] = []
    var reuse: [TourManifest.Asset] = []
    var bytesToFetch: Int { fetch.reduce(0) { $0 + $1.bytes } }
}

/// Files are kept under their fingerprints, so a file that did not change
/// between versions, or that two tours share, is fetched and stored once.
func downloadPlan(_ manifest: TourManifest, have: Set<String>) -> DownloadPlan {
    var plan = DownloadPlan()
    var seen: Set<String> = []
    for asset in manifest.assets where seen.insert(asset.sha256).inserted {
        if have.contains(asset.sha256) { plan.reuse.append(asset) } else { plan.fetch.append(asset) }
    }
    return plan
}

/// Which version of a tour the phone uses. A new version is downloaded beside
/// the old one and checked; it takes over only when nobody is walking.
struct TourShelf {
    let readableFormat: Int
    private(set) var current: Int?
    private(set) var waiting: Int?
    private(set) var walking = false

    init(readableFormat: Int) { self.readableFormat = readableFormat }

    /// `stored` maps fingerprints to the sizes of files that were downloaded and
    /// whose fingerprints were checked. Returns false if the version is refused.
    @discardableResult
    mutating func offer(_ manifest: TourManifest, stored: [String: Int]) -> Bool {
        let complete = manifest.assets.allSatisfy { stored[$0.sha256] == $0.bytes }
        guard complete, manifest.format <= readableFormat,
              manifest.version > max(current ?? 0, waiting ?? 0) else { return false }
        waiting = manifest.version
        if !walking { takeWaiting() }
        return true
    }

    /// Returns the version to walk with, or nil if none is installed.
    mutating func startWalk() -> Int? {
        takeWaiting()
        walking = current != nil
        return current
    }

    mutating func endWalk() {
        walking = false
        takeWaiting()
    }

    private mutating func takeWaiting() {
        guard let next = waiting else { return }
        current = next
        waiting = nil
    }
}
```

Figure 2 follows an update. Version 8 rewrites the stop list and one story, and adds a photo. Three of its six files are already on the phone, so the plan fetches 1.86 MB of the 3.56 MB that make up these files. For a real tour the saving is larger: a re-recorded story costs each owner 1.4 MB instead of 70 MB.

![A table of six files in versions 7 and 8 of a tour. The stop list, the market story and a new photo have new fingerprints and are fetched; the bridge story, a photo and a map tile are unchanged and reused. Below, four steps: download beside version 7, check every fingerprint, switch when no walk is on, and tidy up files no version uses](10-package-versions.svg)
<p align="center">Figure 2: Only changed files travel, and the switch waits for the walk to end</p>

`TourShelf` holds the rules for switching. A version is accepted only if every file is present at the right size; the real app also recomputes each file's fingerprint, which is what `stored` records. A half-downloaded version is never used. A version whose `format` this app cannot read is refused, so an old app keeps its working tour rather than loading one it would misread; the server keeps building packages in the old format for as long as old apps are in use, as Chapter 3 advised. If a new version arrives during a walk, it waits, and takes over when the walk ends or the next one starts. If two arrive, the newer wins.

After a switch, the app deletes files that no installed version names. The downloads themselves go through the system's background transfer service on Wi-Fi, so a large tour keeps downloading after the person puts the phone away.

| Way to update a tour | Download for one changed story | Weakness |
| --- | --- | --- |
| Replace the whole package | 70 MB | Wasteful, and needs twice the space during the swap |
| Replace changed files by path, in place | 1.4 MB | An interrupted update mixes old and new files under the same names |
| Files named by fingerprint, new version beside the old | 1.4 MB | Needs a tidy-up step; chosen |
| No package: stream each story | Nothing up front | Fails abroad, offline and in patchy old towns |

## Deep dive: when to play

The simple rule is "play when closer than 30 metres". It fails in practice. Positions jump around between tall buildings, so the app would start, stop and start again. Three additions make it calm:

- Enter a stop at 30 metres, and leave it only beyond 50.
- Ignore readings that are too inaccurate.
- Do not interrupt a story that is playing, and do not repeat one by itself.

### Swift
```swift
struct Stop {
    let name: String
    let enter: Double  // metres
    let leave: Double  // metres, larger than enter
}

struct Guide {
    private(set) var inside: String?
    private(set) var played: Set<String> = []

    /// Returns the name of a story to start now, if any.
    mutating func update(distances: [(stop: Stop, metres: Double)], accuracy: Double, isPlaying: Bool) -> String? {
        guard accuracy <= 40 else { return nil }
        if let current = inside,
           let here = distances.first(where: { $0.stop.name == current }),
           here.metres > here.stop.leave {
            inside = nil
        }
        if inside == nil {
            inside = distances
                .filter { $0.metres <= $0.stop.enter }
                .min { $0.metres < $1.metres }?.stop.name
        }
        guard let name = inside, !isPlaying, !played.contains(name) else { return nil }
        played.insert(name)
        return name
    }
}
```

Using a larger distance for leaving than for entering is called hysteresis. Thermostats use the same idea to avoid switching on and off all day.

Figure 3 traces eight readings near a bridge, and the table gives the guide's view of each.

![Two rings around a stop at 30 and 50 metres, with eight numbered readings. Reading 3 at 28 metres starts the story; readings 4 to 6 stay within 50 metres; reading 5 is too inaccurate and ignored; reading 7 at 58 metres leaves; reading 8 at 33 metres plays nothing](10-hysteresis.svg)
<p align="center">Figure 3: Enter at 30 metres, leave beyond 50, and never replay by itself</p>

| Reading | Distance | Accuracy | Playing? | Guide's view | Starts |
| --- | --- | --- | --- | --- | --- |
| 1 | 80 m | 12 m | no | outside | |
| 2 | 41 m | 12 m | no | outside: 41 is beyond 30 | |
| 3 | 28 m | 12 m | no | enters the bridge | the bridge story |
| 4 | 36 m | 18 m | yes | still inside: 36 is within 50 | |
| 5 | 24 m | 55 m | yes | ignored: too inaccurate | |
| 6 | 47 m | 15 m | yes | still inside | |
| 7 | 58 m | 12 m | no | leaves: 58 is beyond 50 | |
| 8 | 33 m | 12 m | no | outside: 33 is beyond 30 | |

With a single 30-metre line, reading 4 would already count as leaving, seconds after arriving, and without the accuracy check reading 5 would count as arriving again. With the two rings and the check, the person enters once and leaves once. Even if reading 8 had been at 25 metres, the bridge would not replay, because it is in `played`.

Writers set the two distances per stop, because places differ. A wide square may need 60 and 90 metres; a doorway in a narrow lane 20 and 35. The gap between them should be wider than the typical jitter, and the entry distance larger than typical accuracy, or people will walk past without hearing anything.

| Way to decide "arrived" | Strength | Weakness |
| --- | --- | --- |
| One distance | Simple | Starts and stops at the edge |
| Enter and leave distances | Calm, cheap, easy to tune per stop | Stops close together interfere, as the first exercise shows |
| Several readings in a row inside | Ignores single bad readings | Adds seconds at every stop |
| The system's areas alone | Nearly free | Often tens of seconds late; needs the "always" permission |
| Snap positions to the route line | Smooth while on the route | Wrong as soon as people wander, which they may |

### Positions that leap

The accuracy check catches readings that know they are poor. It does not catch the worse kind: a reading that claims 10 metres of accuracy but is 90 metres off, because the signal bounced off a glass building. The cure is physics. Nobody on foot moves at 30 metres per second.

### Swift
```swift
/// A position from the location service.
struct Fix: Equatable {
    let latitude: Double
    let longitude: Double
    let accuracy: Double   // metres
    let seconds: Double
}

/// Metres between two fixes, by the flat-map shortcut that is fine for a city.
func walkMetres(_ a: Fix, _ b: Fix) -> Double {
    let perDegree = 111_320.0
    let north = (a.latitude - b.latitude) * perDegree
    let middle = (a.latitude + b.latitude) / 2 * .pi / 180
    let east = (a.longitude - b.longitude) * perDegree * cos(middle)
    return (north * north + east * east).squareRoot()
}

/// Drops positions that would mean moving faster than anyone walks. If several
/// in a row are dropped, the last accepted position was probably the wrong
/// one, so the next is accepted whatever it says.
struct JumpFilter {
    var fastest = 3.0        // metres per second: a brisk walk, with room to spare
    var patience = 3         // drops in a row before starting again
    private(set) var last: Fix?
    private var dropped = 0

    mutating func accept(_ fix: Fix) -> Bool {
        if let last, dropped < patience {
            let reach = fastest * max(0, fix.seconds - last.seconds) + last.accuracy + fix.accuracy
            if walkMetres(last, fix) > reach {
                dropped += 1
                return false
            }
        }
        last = fix
        dropped = 0
        return true
    }
}
```

A new position is plausible if it lies within the distance a fast walker could cover since the last one, plus both accuracies. With a reading each second and 10 metres of accuracy, the allowance is 3 + 10 + 10 = 23 metres. A reading 90 metres to the east of a walker heading north is dropped, and the next normal reading is accepted.

The `patience` rule handles the opposite mistake. If the very first position was the wrong one, say 200 metres off, every true position after it looks like a leap, and a filter without patience would drop them all for ever. With it, three drops in a row mean the filter's reference is suspect, so the fourth reading is accepted and becomes the new reference. The tests cover both cases.

## Deep dive: saving the battery

A person walks at about 1.4 metres per second. If the nearest stop is 400 metres away, nothing can happen for several minutes. So use cheap, rough positions while far away and precise ones when a stop is near.

### Swift
```swift
enum Watch: Equatable {
    case areasOnly               // the system wakes the app near a stop; no positions
    case rough(every: Double)    // cheap positions from Wi-Fi and phone masts
    case precise                 // satellites, about once a second
}

/// How closely to follow the walker, from the distance to the nearest stop
/// that has not been played yet.
func watchPlan(nearest metres: Double?, enter: Double = 30) -> Watch {
    guard let metres else { return .areasOnly }       // nothing left to play
    let gap = metres - enter                          // distance before a story could start
    if gap <= 150 { return .precise }
    if gap > 1_000 { return .areasOnly }
    // A rough position may be 100 m out and nobody walks faster than 3 m/s, so
    // the walker cannot reach the precise zone for at least this long.
    return .rough(every: max(10, (gap - 150 - 100) / 3))
}
```

The reasoning is a worst case. A rough position may be 100 metres out, and a brisk walker covers 3 metres a second. With the nearest unplayed stop 600 metres away, the gap to its entry ring is 570 metres and the precise zone starts 150 metres before that ring. Subtract the 100 metres the reading might be wrong by, and at least 320 metres remain, which takes at least 107 seconds. So the next rough check is due in 107 seconds. At 300 metres the sum gives under 10 seconds, and the floor of 10 seconds applies, so the app does not ask the system for positions every second. Within 180 metres of a stop, positions are precise. Figure 4 follows the checks as a walker approaches the next stop.

![A bar from 600 metres down to the stop. Rough checks come at 600, 451, 371, 329 and 306 metres, then every 10 seconds, until precise positions take over at 180 metres; the story starts at 30 metres](10-watch-plan.svg)
<p align="center">Figure 4: Rough checks come closer together as the next stop nears</p>

The plan follows *unplayed* stops. Once the bridge story starts, the bridge no longer counts, and if the next stop is 250 metres away, the app drops back to rough positions while the person stands and listens. Across a two-hour tour of 20 stops, precise positions are needed for about two minutes per stop, some 40 minutes in all, which is where the battery table's right-hand column came from.

### Areas the system watches

Ask the system to wake the app when someone enters an area around each stop. Both major platforms can watch areas on the app's behalf at almost no cost, with limits: iOS watches at most 20 areas per app, and Android 100. The system also reports a crossing only once the person is clearly over the edge, often tens of seconds late. So areas around stops should be large, a couple of hundred metres, to wake the app in time to switch to precise positions; they are a wake-up call, not the trigger.

### Swift
```swift
/// Systems limit how many areas one app may watch: 20 on iOS, 100 on Android.
/// Watch the nearest stops that have not been played, and choose again
/// whenever the app wakes.
func areasToWatch(_ stops: [(name: String, metres: Double)], played: Set<String>, limit: Int) -> [String] {
    stops
        .filter { !played.contains($0.name) }
        .sorted { ($0.metres, $0.name) < ($1.metres, $1.name) }
        .prefix(max(0, limit))
        .map(\.name)
}
```

A 20-stop tour fits within iOS's limit, but a person with two tours of the same city does not, so the app watches the nearest unplayed stops and chooses again each time it wakes. Watching areas while the app is not running needs the strongest location permission, "always", on both platforms. Many people refuse it, so areas are a bonus: without them, the app stays in the rough mode, checking every few minutes.

### Showing it openly

The person has started this activity and expects it to continue, so show it openly on the lock screen, with pause and skip. The platforms support this: an app that started location updates in the foreground, with the background location capability, may continue while the screen is off, and the system shows an indicator. Stopping the tour stops everything, and the app also ends the walk by itself after 30 minutes with no movement and no story.

## Deep dive: sound with manners

Lower the volume or pause when navigation speaks, a call comes in or the headphones are pulled out. When a call ends, go back a few seconds before continuing. Support the buttons on headphones, because the phone is in a pocket.

One refinement matters for stories. Music can be made quieter under a navigation prompt, but speech under speech is unintelligible. An app can tell the system that it plays spoken words, and the system will then ask it to pause rather than lower its volume when another app speaks, and tell it when to carry on. The rules for what to do with each interruption belong in one place:

### Swift
```swift
enum Pause: Equatable {
    case spokenPrompt   // a navigation app is speaking
    case call
    case headphonesOut
    case byPerson

    /// A stronger reason takes over from a weaker one.
    var strength: Int {
        switch self {
        case .spokenPrompt: return 1
        case .call: return 2
        case .headphonesOut, .byPerson: return 3
        }
    }
}

/// The rules for one story at a time: when to stop, when to carry on by
/// itself and from where. The sound itself comes from the system's player.
struct Narrator {
    private(set) var story: String?
    private(set) var position = 0.0          // seconds into the story
    private(set) var paused: Pause?
    var stepBack: [Pause: Double] = [.spokenPrompt: 2, .call: 5, .headphonesOut: 3]

    var isPlaying: Bool { story != nil && paused == nil }
    /// A paused story still has the floor: the guide must not start another.
    var isBusy: Bool { story != nil }

    mutating func start(_ name: String) {
        story = name
        position = 0
        paused = nil
    }

    mutating func pause(_ reason: Pause, at seconds: Double) {
        guard story != nil else { return }
        if paused == nil { position = seconds }
        if reason.strength > (paused?.strength ?? 0) { paused = reason }
    }

    /// A call or a spoken prompt has ended. Returns true if the story carries
    /// on by itself; a pause by the person, or for pulled-out headphones, waits for them.
    mutating func ended(_ reason: Pause) -> Bool {
        guard paused == reason, reason == .call || reason == .spokenPrompt else { return false }
        resume()
        return true
    }

    /// The person pressed play, on the screen or on their headphones.
    mutating func play() {
        guard story != nil, paused != nil else { return }
        resume()
    }

    mutating func finished() {
        story = nil
        position = 0
        paused = nil
    }

    private mutating func resume() {
        if let reason = paused { position = max(0, position - (stepBack[reason] ?? 0)) }
        paused = nil
    }
}
```

| Reason | Carries on by itself? | Steps back | Why |
| --- | --- | --- | --- |
| A navigation prompt | Yes, when it ends | 2 s | A short break; a couple of seconds restores the sentence |
| A call | Yes, when it ends | 5 s | A longer break; the listener needs more context |
| Headphones pulled out | No | 3 s | Carrying on would play the story through the speaker, in public |
| The person paused | No | 0 s | They chose to stop; only they decide to go on |

The strengths settle overlapping interruptions. A prompt is speaking when a call arrives: the call takes over, and the prompt's end does not restart the story in the middle of the call. The person pauses to talk to a friend and a call comes and goes: the call's end does nothing, because the person's own pause is stronger. The position is recorded at the *first* pause, so the story steps back from where the listener actually stopped hearing it.

`isBusy` is what the guide receives as `isPlaying`. While a story is paused, the guide does not start another; if the person walks on to the next stop meanwhile, the guide remembers that they are inside it, and starts its story when the paused one finishes, provided they are still there. The walk's state, including the story and its position, is saved at every pause, so that if the system removes the app, the story can carry on from the same sentence.

## What do we learn?

Useful questions are which stops people skip, where they leave the route and whether they finish. These can be answered by counting events for each stop, saved on the phone and sent later. There is no need to keep the whole path someone walked, so do not collect it.

A finished walk becomes a few hundred bytes:

```json
{"tour": "river-quarter", "version": 8, "lang": "en", "day": "2026-07-18",
 "stops": {"bridge": {"auto": 1, "finished": 1},
           "market": {"auto": 1, "skipped_at": 40},
           "mill":   {"by_hand": 1, "finished": 1}},
 "missed": ["tannery"]}
```

It carries the day but no times, no positions and no account. It is sent when a connection appears, perhaps days later. On the server, a stop's numbers are shown to writers only when at least 20 walks contribute, so that no single person's walk can be picked out. A stop that is often skipped after 40 seconds is a story problem. A stop that is often played by hand is a trigger problem, usually its distances.

## If location is refused

The app is still useful. Show the list and the map, and let people press play at each stop. Explain once what automatic playing would add, and do not ask again and again. If only approximate location is granted, the map shows a rough circle and the guide never triggers, because a rough reading never passes its 40-metre accuracy check; the app says so plainly rather than silently failing.

## When things go wrong

| Failure | How it shows | What the design does |
| --- | --- | --- |
| Download cut short | Files missing or fingerprints wrong | The background transfer resumes; `TourShelf` refuses a partial version |
| Phone full | Free space checked before downloading | Ask for the size plus 20%; offer to remove finished tours |
| System removes the app mid-walk | The walk state is found on the next launch | "Carry on with your walk?", from the same story and sentence |
| Poor positions in narrow lanes | Many readings above 40 m of accuracy | Manual play is always one tap away; writers widen that stop's distances |
| Battery below 15% | The system reports it | Switch to rough positions and manual play, and say so |
| A museum on the route is closed | Opening hours and notices | See the second exercise |
| The phone's time zone is wrong | Hours read in the phone's zone | Read opening hours in the city's zone, from `stops.json` |

## Release and testing

The engine is pure logic fed by positions, which makes it unusually testable. Staff walk each tour once with a recorder, and the positions, with their accuracies and times, become test files. A test replays each recorded walk through the jump filter, the guide and the watch plan, and checks that every stop starts exactly once and near the right place, that nothing starts twice, and how many minutes were spent on precise positions. Adding artificial jitter and leaps to the recordings tests the bad days. The listings in this chapter are tested the same way, on traced walks.

Field tests cover what replay cannot: several phone models in a real old town, headphones of several kinds, a call in the middle of a story, and a navigation app speaking over it.

Releases are staged, as in Chapter 8, with any change to triggering behind a server switch. Compare two numbers between the old and new versions: stories started by hand per walk, and stories skipped within ten seconds. A rise in the first means the trigger misses; a rise in the second means it fires in the wrong place.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| Updating a tour in place | A walker hears version 8's story at version 7's stop | Download beside; switch between walks |
| One trigger distance | Stories start, stop and start again | Enter and leave distances |
| Trusting every reading | A reflection starts a story 90 metres early | An accuracy check and a jump filter |
| Precise positions for the whole tour | Half as much battery again | Precise only near unplayed stops |
| Lowering the volume under a spoken prompt | Two voices at once, neither understood | Declare spoken audio; pause and step back |
| Sending the walked path for analytics | A record of where someone slept and ate | Counts per stop, sent later |

## In the interview

Say early that the awkward requirement is starting by itself, and that it costs battery. Then size the package, design it for updates, and spend most of the time on triggering: hysteresis, accuracy, leaps and the battery plan. Interviewers often follow up on the edges.

**"Why not stream the audio instead of downloading it?"** Many people abroad have no data, old towns have patchy signal, and a radio that streams for two hours costs more battery than one that is idle. Streaming suits a short preview before buying.

**"How would you do a tour inside a museum, where satellites do not reach?"** The guide only needs distances to stops, so it does not care where they come from. Indoors, small Bluetooth beacons near each exhibit give distances, or the visitor types the number on a placard. The hysteresis, the narrator and the counts stay the same.

**"Two friends walk together with two phones. Should they hear the same thing?"** Usually each phone triggers on its own and they are a few seconds apart, which is acceptable. A "listen together" mode would make one phone lead and send "start this story at this second" to the other over a short-range link, so neither needs the network.

## Try it

1. Two stops are 25 metres apart. What does the code above do, and is it what you would want?
2. A museum on the route is closed today. How could the app know, if it is offline?
3. With the default `watchPlan`, the nearest unplayed stop is 900 metres away. When does the app check again, and how close could the walker be by then?
4. Someone pauses a story at the market, chats while walking 300 metres to the next stop, and presses play. What happens, and what should?

### Answers

**1.** With 30 and 50 metres, walking straight past both, the first story starts 30 metres before the first stop. The person stays "inside" the first stop until 50 metres beyond it, which is 25 metres *past* the second stop, and only then can the second story start. If they turn back at the second stop, it never plays. Neither is what you want. Better fixes: the writer merges the two stops into one story, or the guide lets a stop that has been played give way to an unplayed stop whose entry ring the person is in. That is a one-condition change, and the recorded walks would show whether it causes new false starts.

**2.** The package holds regular opening hours, read in the city's time zone, so the app can say "usually closed on Mondays" offline. One-off closures come from the notices request, a few KB fetched whenever there is any connection, for example on the hotel's Wi-Fi at breakfast, and shown with their age: "notices as of 08:10". If the phone has had no connection at all, the app cannot know, so stories should not assume the door is open: "if the museum is open, step inside".

**3.** The gap is 870 metres, so the check is due in (870 − 250) / 3, about 207 seconds. A walker at 3 m/s covers 620 metres in that time. If the rough reading was 100 metres optimistic, the walker could be 900 − 100 − 620 = 180 metres away: exactly the edge of the precise zone, which is what the formula was built to guarantee. At a normal 1.4 m/s they would still be over 600 metres away.

**4.** The narrator resumes the market story where it was paused. The guide, told the narrator is busy, has noted that the person is inside the next stop and starts its story when the market story ends, if they are still there. That is correct, but after 300 metres the market story is out of place. Better: when play is pressed more than 100 metres from the paused story's stop, offer a choice: "Carry on at the market, or start the next stop?"

## Summary

A walking tour is a package and a loop. The package holds everything a two-hour walk needs, with files named by fingerprint so that updates move only what changed; a new version is checked beside the old one and switched in only between walks. The loop takes positions, drops those that leap, decides arrival with two distances instead of one, and starts each story once. Precise positions are used only near unplayed stops, rough ones elsewhere, and the system's areas wake the app when allowed. The narrator pauses for prompts, calls and pulled-out headphones, carries on by itself only when that is polite, and steps back a few seconds when it does. What the writers learn comes from counts per stop, sent later, never from the path a person walked.
