# 10. A Walking Tour App

You put in your headphones, start walking, and stories about the city play as you pass each place. It should work abroad, without a data plan, with the phone in your pocket.

This last design brings the book together from a different side than Chapter 9. There, the hard part was getting data home. Here, almost nothing goes home. The hard parts are knowing where the person is without draining the battery, starting the right story at the right moment, and behaving well alongside calls, navigation and headphones.

It is also the design in which the screen matters least. For most of two hours nobody looks at it. The person hears a voice, feels the street, and holds a hand, a cane, a push-rim or an ice cream. An app that is used without being seen has fewer ways to explain itself, so its timing has to do what a caption or a button would do elsewhere. Much of this chapter is about timing: a voice that begins a few steps too early, a silence that lasts a little too long, a remark that should have waited for the end of a sentence.

## How to read this chapter

The chapter follows one tour, the River Quarter, from the people who walk it to the version that will replace it. The order is the order in which a team would meet the problems: who walks, what they see, what must be on the phone before they leave, where they are, what they hear, what it costs the battery, who has been forgotten, and how you find out whether any of it works.

| Reading | What to read |
| --- | --- |
| First | Up to "A walk that survives its app", then "The tour as a package", "When to play", "Positions that leap", "Saving the battery" and "Sound with manners". Together they are a complete design |
| Second | The rest, with a compiler open. The experiments, from "A hundred rehearsed walks" on, overturn two things that the first reading takes for granted |
| The night before an interview | "Size it up", the table of trigger rules, "Common mistakes", the mock interview and the summary |

The publisher, the city, the walkers, the incidents and all business figures are invented. Battery rates and sizes are illustrative, and are marked so where they first appear. Results of experiments come from running the listings, on positions that a random generator made up, so they show how the rules differ and not how well they would do in your town. What the chapter says about iOS and Android was looked up in the platforms' own documentation in December 2026, and the published guidance and studies that it mentions were looked up at the same time. Platforms move, so look again before you rely on a detail.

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

## Five parties on one street

Those questions were about the product. The next ones are about the people, and a team that skips them designs for itself: thirty years old, on its own, with new headphones and a full battery. Before any code was written, the publisher followed five parties along the River Quarter with a printed script. A writer walked ten metres behind them and read each story aloud at the moment she thought right.

**Nadia** walks alone, with the phone in an inside pocket and small wireless headphones. She never takes the phone out. In two hours she would have looked at it twice, both times because nothing had happened for a while and she wondered whether it was still working.

**Tomasz** uses a wheelchair. At the pharmacy he stopped and read ahead on the script: "Climb the sixty-four steps to the lookout." He turned round there and went back to his hotel. Nobody had asked him to climb anything until stop 14 of 20.

**Ines** is blind and walks with a cane. She was the only one who noticed that the writer read the story about the prison while they were crossing the tram lines. She needs her ears for the traffic. She wears bone-conducting headphones, which leave them free, and she wanted the voice to stop at once when she raised a hand, without looking for a button.

**The Okafors** are both 82, and he walks with a stick. Their pace was 0.7 metres per second, half that of the writer, who had to slow down and kept starting stories half a minute before they could see what the story was about. They would have liked to know where the benches were.

**The Lindqvists**, two adults and two children, shared one phone on its loudspeaker. The smaller child wanted every story again. They bought ice cream at the market and forgot the tour for forty minutes.

| Party | What the design takes from them |
| --- | --- |
| Nadia | Silence must be distinguishable from failure. There has to be a sound, not a screen, that says "I am here, nothing to tell yet" |
| Tomasz | What a route demands must be said before the start, and there must be another way round |
| Ines | No story starts on a crossing. Stopping the voice must take one press, made without looking |
| The Okafors | Distances that suit one pace are wrong for another. Rest is part of the route |
| The Lindqvists | A walk may pause for an hour and go on. Headphones are a habit, not a certainty |

A remark on numbers. The writer's pace of 1.4 metres a second is a common figure for adults, and it is tempting to call the Okafors the exception. In a large English health survey, people aged 65 and over walked at 0.9 metres a second on average if they were men and 0.8 if they were women, and more than three quarters of them were slower than 1.2, the speed that the authors found pedestrian crossings to be timed for. If older people buy walking tours, and they do, then 0.8 is a normal customer.

## Requirements

Functional:

- Browse, buy and download a tour in one language.
- During a walk, start each stop's story by itself on arrival; let the person pause, skip, replay and play any stop by hand.
- Show the route, the stops and the person's position on an offline map.
- Carry on correctly after a call, a navigation prompt, headphones being pulled out, or the app being closed by the system.
- Say before the start what the route demands, and offer a way without steps where there is one.
- Tell writers how each stop performs, without tracking anyone.

Non-functional, with illustrative targets:

| Quality | Target | Why |
| --- | --- | --- |
| Battery | A two-hour walk uses under 15% | The phone must still call a taxi, take photos and find the hotel |
| Triggering | A story starts within 5 s of arriving; never the wrong stop; never twice by itself | One wrong start and people stop trusting it |
| Offline | No network needed from the start of a walk to its end | Many people abroad have no data |
| Download | Under two minutes on ordinary hotel Wi-Fi | People download the evening before, or at breakfast |
| Storage | Under 100 MB per tour, removable | Holiday phones are full of photos |
| Access | Everything can be done without seeing the screen, and everything heard can be read | Ines, and somebody who cannot hear |
| Privacy | The path someone walked never leaves the phone | It reveals where they slept and ate |

The second row contains the word *never* twice. It will not survive contact with a real street, and one of the later sections measures by how much.

## Size it up

**The package.** A tour is one download: a small file that describes the stops, 20 audio clips, some photos and map tiles for the area. At a speaking quality of 64 kilobits per second, an hour of audio is about 29 MB: 64,000 bits × 3,600 seconds is 230 megabits, or 28.8 MB. With an hour of stories and a quarter of an hour of directions between stops, the audio is about 36 MB. Three photos per stop at 150 KB add 9 MB.

The map covers perhaps 3 km by 2 km of old town. A map tile at zoom level 18 is 153 m wide at the equator, about 102 m at 48° north, so the area needs about 30 × 20 = 600 tiles at that level, and coarser levels add a third: some 800 tiles. At an illustrative 25 KB each that is 20 MB. The River Quarter comes to 65 MB, and other tours will lie between 60 and 80.

One warning about those tiles. The free tile server of OpenStreetMap looks like the obvious source, and its usage policy rules this out in plain words: no download for offline use, and no fetching of tiles that nobody is looking at. So the publisher makes its own tiles from the open data, or buys them from a provider whose terms allow offline packages, and either way the map carries the attribution that the data's licence asks for.

**Download time.** 65 MB on hotel Wi-Fi of 10 Mbit/s takes 65 × 8 / 10 = 52 seconds. On roaming data it might cost a few euros, or be impossible, so the app suggests downloading on Wi-Fi and says how big the tour is.

**The server.** 20,000 downloads of 70 MB is 1.4 TB a day. If a sixth of them happen in the busiest hour, that is 233 GB in an hour, about 520 Mbit/s. A content delivery network serves that without effort; the app's own servers should never see those bytes.

**Updates.** A writer re-records one three-minute story: 180 seconds at 8 KB per second is 1.4 MB. If the phone fetched the whole tour again, every owner would download about 70 MB for a 1.4 MB change. The package design below avoids that.

**Battery.** The rates are illustrative; measure your own phones.

| Use | Precise positions all the time | Precise only near stops |
| --- | --- | --- |
| Satellite positioning, 5% per hour | 2 h: 10% | A first guess of 40 min: 3.3% |
| Rough positions from Wi-Fi and phone masts | | 1% |
| Audio playback, 1.5% per hour of stories | 1.5% | 1.5% |
| Screen glances, 12 minutes at 10% per hour | 2% | 2% |
| The phone's idle baseline, 1% per hour | 2% | 2% |
| **Total** | **15.5%** | **About 10%** |

Positioning is the largest cost the app controls, and the difference between the columns is the difference between missing the target and meeting it with room to spare for an older battery. The 40 minutes come from a short sum: positions have to be precise for the last 180 metres before a stop, which is about two minutes on foot, 20 times. Keep an eye on that figure. It is the least certain number in the table, and the section on the battery will put it to the test.

**The walk itself.** The River Quarter's route is 5.1 km. At 1.4 metres per second that is 61 minutes on foot, and 20 stories of three minutes make another hour. Two hours, as promised, for the writer. At the Okafors' pace the walking alone takes two hours, and the tour three. The shop page says "2 hours", and for them that is wrong by half.

## Four faces of one walk

Few screens are needed, and it helps to draw them before the architecture, because they show which facts the app has to hold.

![Four phone outlines. The first, before the walk, shows the tour's size, what the route demands, and the line ready for all 20 stops. The second, during the walk, shows one large sentence, one large button and a small map. The third is the lock screen with the same sentence and button. The fourth is an empty outline with a pocket, listing what the headphones can do: one press pauses, two presses skip, and a soft tone says that all is well](10-four-faces.svg)
<p align="center">Figure 1: Three of the four faces say the same sentence. The fourth has no picture</p>

**Before the walk** the tour page answers three questions in this order: can I do this (length, steps, slopes, benches, pace), is it on my phone (all of it, or how much), and what will it do to me (it speaks by itself, it uses my position, the position stays here). Price comes last and small, since by then the person has decided.

**During the walk** there is one sentence, one button and a map. The sentence is always about *now*: "The bridge", "Next: the market, about 600 metres". The button is always the one thing somebody would want in this state, and it is as large as a thumb in a glove. The list of stops is one swipe away for people who prefer to choose.

**The lock screen** repeats the sentence and the button. Both platforms offer a place for this, the media controls that every audio app gets, and iOS has Live Activities besides, which may run for up to eight hours. A two-hour walk fits; the Lindqvists' day does not, quite.

**The pocket** is the face that is used most. Its whole vocabulary is the headphone button and a few sounds. One press pauses and continues. Two presses skip to the end of the story. And there is one short, quiet tone that Nadia's two worried glances asked for: if the app has said nothing for six minutes, it plays the tone to say that it is alive and knows where it is. If it does not know where it is, it says so in words.

### One sentence for four faces

In a first version, each face made up its own words from the app's state, and within a month they disagreed: the lock screen said "paused" while the app said "searching for you". Chapter 2 argued for one state instead of five flags, and that is half of the remedy here. The other half is that several things really are true at once. The person has paused the story, has also left the route, and the signal is also poor. Somebody must decide which of the three deserves the one sentence, and that decision should exist once.

```swift
/// What is true at this moment. Several of these are often true together.
struct Moment {
    var story: String?
    var paused: Pause?
    var lostFor = 0.0                       // seconds without a usable position
    var offRoute: Double?                   // metres, once it is worth mentioning
    var next: (stop: String, metres: Double)?
}

struct Face: Equatable {
    let title: String
    let detail: String
    let button: String
}

/// A distance as a person would say it.
func spoken(_ metres: Double) -> String {
    if metres < 15 { return "a few steps" }
    let step = metres < 100 ? 10.0 : 50.0
    return "about \(Int((metres / step).rounded() * step)) metres"
}

/// One set of words for the screen, the lock screen and the screen reader.
/// The first line that applies wins, so the order is the design.
func face(_ now: Moment) -> Face {
    let on = now.next.map { "Next: the \($0.stop), \(spoken($0.metres))" } ?? "That was the last stop"
    if let story = now.story, let paused = now.paused {
        switch paused {
        case .call:          return Face(title: "The \(story), paused", detail: "Goes on after your call", button: "Play")
        case .spokenPrompt:  return Face(title: "The \(story), paused", detail: "Goes on in a moment", button: "Play")
        case .headphonesOut: return Face(title: "The \(story), paused", detail: "Your headphones are out", button: "Play")
        case .byPerson:      return Face(title: "The \(story), paused", detail: on, button: "Play")
        }
    }
    if let story = now.story { return Face(title: "The \(story)", detail: on, button: "Pause") }
    if now.next == nil { return Face(title: "The end of the tour", detail: on, button: "Finish") }
    if now.lostFor > 60 { return Face(title: "No position just now", detail: "Pick a stop from the list", button: "Stops") }
    if let off = now.offRoute { return Face(title: "Off the route by \(spoken(off))", detail: on, button: "Map") }
    return Face(title: on, detail: "It will start by itself", button: "Play now")
}
```

(`Pause` is an enumeration with four cases that comes with the audio, later on: a call, a spoken prompt, headphones out, and the person.) The function has no cleverness in it. Its value is the order of its lines, which can be read aloud in a meeting. A story outranks everything, because the listener is in the middle of it. A paused story outranks a lost position, because "Play" is a better offer than an apology. A lost position outranks being off the route, because an app that does not know where you are has no business telling you that you have gone wrong.

| True at the same time | What a face says | The button |
| --- | --- | --- |
| Story playing; 70 m off the route | "The bridge", "Next: the market, about 600 metres" | Pause |
| Paused by a call; no position for two minutes | "The mill, paused", "Goes on after your call" | Play |
| No story; no position for two minutes; 70 m off the route | "No position just now", "Pick a stop from the list" | Stops |
| No story; 70 m off the route | "Off the route by about 70 metres" | Map |
| Nothing special | "Next: the market, about 300 metres", "It will start by itself" | Play now |

The distance is rounded on purpose. A display that counts down 313, 311, 316 shows the jitter of the positions and not the progress of the walker, and read by a voice it is unbearable. `spoken` rounds to tens below a hundred metres and to fifties above, and below 15 metres it says "a few steps", since nobody can use a position that is 8 metres wrong to within 5.

## The design at a glance

![On the phone, a downloader fills the package store from the delivery network and the tours API. Inside the tour engine, positions from the location service pass through a jump filter to the guide, which starts stories in the narrator. A watch plan sets how precise the location service is. The narrator writes to a walk log, and a count sender sends counts to the service's count collector, which feeds the writers' tools](10-architecture.svg)
<p align="center">Figure 2: Only the downloader and the count sender ever use the network</p>

Figure 2 shows the parts. Before the walk, the downloader fetches a tour's *manifest*, the list of its files, from the tours API, and the files themselves from the delivery network, into the package store. During the walk, the engine runs a loop:

1. The location service delivers a position, at the precision the watch plan asked for.
2. The jump filter drops positions that would mean moving impossibly fast.
3. The guide works out whether the person has arrived at a stop, and if so returns the story to start.
4. The narrator plays it, and handles calls, prompts, headphones and the person's own pauses.
5. The watch plan looks at the distance to the nearest unplayed stop and tells the location service how precise to be.

The narrator also records what happened at each stop in a walk log. A count sender sends those counts whenever a connection appears, perhaps days later at home.

Everything inside the engine is ordinary code that takes positions, times and events and returns decisions. It never asks the system for anything. That is what will make it possible, later in this chapter, to walk the tour a hundred times without leaving the desk.

## A walk that survives its app

A phone in a pocket is exactly the phone whose apps get stopped. The person takes forty photographs, the camera wants memory, and the tour app, if it has let itself be suspended, is a candidate for removal. Chapter 1 described who is removed first, and Chapter 6 how an app earns the right to keep running. Here is what a walk needs in particular.

While a story plays, the app is an audio app, and both platforms let it run. Between two stories it plays nothing, sometimes for ten minutes, and then the right to run has to come from somewhere else. On iOS that is an active location session, begun while the app was in front, with the location capability for the background. On Android it is a foreground service, and its type has to include `location` and not merely `mediaPlayback`. This is a trap with a delay in it. Android's media library takes its playback service out of the foreground when the player has been paused or stopped for more than ten minutes, after which the system may destroy it. A tour that relies on the playback service alone works perfectly in the old town, where the stops are close together, and dies quietly on the long stretch by the river.

One more default to change. The location manager on iOS may *pause by itself* when the position is unlikely to change, and the setting that allows it is on unless you turn it off. For an app that has permission only while in use, Apple's documentation says that such a pause ends the updates until the app is launched again. Think of the Lindqvists and their ice cream. Forty minutes on a bench look like the end of a journey, and the tour would never speak again. Turn the setting off, and end the walk by your own rule: after 30 minutes with no movement and no story, ask, with a notification, and go on listening at the cheapest precision until there is an answer.

If the app is stopped in spite of all this, the walk must be able to go on from what was saved.

```swift
/// Everything the app must not forget about a walk. It is saved at every change.
struct Walk: Codable, Equatable {
    let tour: String
    let version: Int
    let language: String
    var played: [String] = []
    var story: String?
    var position = 0.0          // seconds into the story
    var savedAt: Double         // the phone's clock, in seconds
}

enum Return: Equatable { case freshStart, carryOn, ask, over }

/// The app was stopped and is running again. What becomes of the saved walk?
func afterReturn(_ walk: Walk?, now: Double, installed: Set<Int>) -> Return {
    guard let walk else { return .freshStart }
    guard installed.contains(walk.version) else { return .over }
    let away = now - walk.savedAt
    if away < 0 { return .ask }                 // the clock was set back: we do not know
    if away < 5 * 60 { return .carryOn }        // the system made room and brought us back
    return away < 6 * 3_600 ? .ask : .over
}
```

The walk names its tour, version and language, so a half-finished walk always finds the same recordings, even if an update has arrived since. It is written at every change, a few hundred bytes, in one transaction as in Chapter 4.

`afterReturn` answers a question of manners as well as of data. After a gap of under five minutes the walker has probably not noticed that anything happened, and the tour goes on without a word. After an hour the app asks, "Carry on with your walk?", since a voice that starts by itself in a restaurant is an embarrassment. After six hours the walk is over, and the next one starts fresh. The case that people forget is `away < 0`. A phone that crosses a border or is corrected by the network can have its clock set back, and then "how long ago" has no answer. When arithmetic about time gives nonsense, ask the person.

## The tour as a package

The phone asks the service for very little.

| Request | What it does |
| --- | --- |
| `GET /tours?city=…&lang=…` | The catalogue, with sizes, prices and what each route demands |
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

Real fingerprints are 64 hexadecimal characters; they are shortened here. The `stops.json` file holds each stop's name, position, entry and exit distances, opening hours, the text of its story passage by passage, and the city's time zone.

On the phone, files live in one store in the support folder, each named by its fingerprint. A small table records which tour versions are installed and which is current. Nothing of the tour lives in the cache folder, which the system may empty the night before a walk.

The purchase needs a thought of its own, because it is the one thing that a phone without a network cannot ask about. The server checks it when it hands out the manifest. From then on the installed tour is the proof: a phone that holds the package may play it. An app that wants to verify the purchase again at the river, with no signal, has found a way to disappoint an honest customer and nobody else.

### Beside, never on top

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

Figure 3 follows an update. Version 8 rewrites the stop list and one story, and adds a photo. Three of its six files are already on the phone, so the plan fetches 1.86 MB of the 3.56 MB that make up these files. For a real tour the saving is larger: a re-recorded story costs each owner 1.4 MB instead of the whole package.

![A table of six files in versions 7 and 8 of a tour. The stop list, the market story and a new photo have new fingerprints and are fetched; the bridge story, a photo and a map tile are unchanged and reused. Below, four steps: download beside version 7, check every fingerprint, switch when no walk is on, and tidy up files no version uses](10-package-versions.svg)
<p align="center">Figure 3: Only changed files travel, and the switch waits for the walk to end</p>

`TourShelf` holds the rules for switching. A version is accepted only if every file is present at the right size; the real app also recomputes each file's fingerprint, which is what `stored` records. A half-downloaded version is never used. A version whose `format` this app cannot read is refused, so an old app keeps its working tour rather than loading one it would misread; the server keeps building packages in the old format for as long as old apps are in use, as Chapter 3 advised. If a new version arrives during a walk, it waits, and takes over when the walk ends or the next one starts. If two arrive, the newer wins.

After a switch, the app deletes files that no installed version names. The downloads themselves go through the system's background transfer service on Wi-Fi, so a large tour keeps downloading after the person puts the phone away. Chapter 6 covers that service.

| Way to update a tour | Download for one changed story | Weakness |
| --- | --- | --- |
| Replace the whole package | 65 MB | Wasteful, and needs twice the space during the swap |
| Replace changed files by path, in place | 1.4 MB | An interrupted update mixes old and new files under the same names |
| Files named by fingerprint, new version beside the old | 1.4 MB | Needs a tidy-up step; chosen |
| No package: stream each story | Nothing up front | Fails abroad, offline and in patchy old towns |

## Ready to leave?

`TourShelf` refuses a package with a missing file. That is right for an update, when there is a complete older version to walk with. It is wrong on the first morning of a holiday. The taxi is outside, the hotel's Wi-Fi is shared with forty other guests at breakfast, and the bar says 70%. Is that enough? "70%" is an answer about bytes. The question was about streets.

What seventy per cent is worth depends on *which* files have come. A manifest is a list, and a downloader that knows no better works through it from the top, which means by the alphabet: audio, photos, `stops.json`, tiles. The list of stops, 18 KB without which nothing else can be used, waits behind 45 MB of sound and pictures.

```swift
/// The order in which a walker needs the files, and not the order of the alphabet:
/// the list of stops, a small map, the stories along the route, the rest.
func downloadOrder(_ assets: [TourManifest.Asset]) -> [TourManifest.Asset] {
    let groups = ["stops.json", "tiles/14", "tiles/15", "audio/", "tiles/", "photos/"]
    func group(_ path: String) -> Int { groups.firstIndex { path.hasPrefix($0) } ?? groups.count }
    return assets.sorted { (group($0.path), $0.path) < (group($1.path), $1.path) }
}

/// How many stops, counted from the start, have their story on the phone.
/// Without the list of stops none of the others is of any use.
func stopsReady(_ manifest: TourManifest, have: Set<String>) -> Int {
    guard let list = manifest.assets.first(where: { $0.path == "stops.json" }), have.contains(list.sha256) else { return 0 }
    return manifest.assets.filter { $0.path.hasPrefix("audio/") }.sorted { $0.path < $1.path }
        .prefix { have.contains($0.sha256) }.count
}

/// The files that are complete once `bytes` have come in, one file after another.
func complete(_ order: [TourManifest.Asset], after bytes: Int) -> Set<String> {
    var left = bytes, done: Set<String> = []
    for asset in order {
        left -= asset.bytes
        if left < 0 { break }
        done.insert(asset.sha256)
    }
    return done
}

/// The River Quarter in English, 65 MB: the list, 20 stories, 60 photos, 800 pieces of map.
func riverPackage() -> TourManifest {
    func asset(_ path: String, _ bytes: Int) -> TourManifest.Asset { .init(path: path, bytes: bytes, sha256: "f-" + path) }
    func two(_ n: Int) -> String { n < 10 ? "0\(n)" : "\(n)" }
    var assets = [asset("stops.json", 18_400)]
    for stop in 1...20 {
        assets.append(asset("audio/\(two(stop)).m4a", 1_800_000))
        for photo in 1...3 { assets.append(asset("photos/\(two(stop))-\(photo).jpg", 150_000)) }
    }
    for (zoom, count) in [(14, 2), (15, 10), (16, 38), (17, 150), (18, 600)] {
        for n in 0..<count { assets.append(asset("tiles/\(zoom)/\(n).pbf", 25_000)) }
    }
    return TourManifest(tour: "river-quarter", version: 7, format: 2, assets: assets.sorted { $0.path < $1.path })
}
```

`riverPackage` builds a package with the River Quarter's sizes. On a connection of 2 Mbit/s, a fifth of the ordinary hotel's, all 65 MB take 260 seconds. Here is what the walker could set out with if the taxi came earlier.

| Seconds of download | Bytes, as a share | Stops that would play, alphabetical | Stops that would play, walker's order |
| --- | --- | --- | --- |
| 20 | 8% | 0 | 2 |
| 60 | 23% | 0 | 8 |
| 100 | 38% | 0 | 13 |
| 140 | 54% | 0 | 19 |
| 160 | 62% | 0 | 20 |
| 200 | 77% | 20 | 20 |

![Two step curves over 260 seconds of download. In the walker's order the number of playable stops climbs evenly from the first seconds and reaches 20 after about two and a half minutes. In alphabetical order it stays at zero for three minutes and then jumps to 20](10-ready-curve.svg)
<p align="center">Figure 4: The same bytes at the same speed. Only the order differs</p>

The change costs one sort. With it the app can say something true and useful at every moment: "The first 8 stops are ready, as far as the mill. The rest needs 3 more minutes, or any Wi-Fi on the way." So the first installation is a separate case with rules of its own. A tour that has never been complete may be opened as far as it goes, stop by stop. An update may not, because there the choice is between a whole old tour and a broken new one.

Order matters inside the files too. The two coarsest levels of the map, a dozen tiles, come before the first story, so that whoever leaves early has at least a small map of everything. The fine levels come after the sound. A missing photo is a blank square; a missing story is a silence at a place that was promised.

### The evening before

The best download is the one that happened yesterday. After a purchase the app offers one switch, "Get it ready tonight on Wi-Fi", and checks in the evening what the walker will need in the morning.

| Check | If it fails | Why it cannot wait |
| --- | --- | --- |
| Is every file there, with the right fingerprint? | Fetch it now | In the morning there may be no Wi-Fi |
| Is there free space for the walk's photos? | Offer to remove finished tours | The camera and the tour compete for the same phone |
| Are location and headphones set up? | Offer a short trial at home | The permission question at the first stop spoils the first story |
| Are there notices for tomorrow? | Show them with their age | The museum may be closed |
| Is a newer version there? | Fetch it, switch now | Tomorrow it would have to wait until after the walk |

The trial deserves its place in the list. It plays ten seconds of the bridge story in the hotel room, and asks for whatever the walk will need while there is time to think about it. It is also the only moment at which Nadia learns what the "I am still here" tone sounds like. A signal that nobody has been introduced to is only a noise.

One thing cannot be prepared indoors. Satellite positioning needs to know where the satellites are, and phones usually fetch that over the network in a moment. Without a network the phone has to receive it from the satellites themselves, each of which repeats its own data every 30 seconds, and a street with little open sky interrupts it again and again. The first position of the day can take minutes. So the River Quarter begins on the bridge, under an open sky, with a story that starts at the press of a button and gives the phone three minutes to find itself.

## Proofreading a tour

Writers make mistakes that no walker should meet. Two figures exchanged in a coordinate put the mill in a different street. A story translated into French grows by forty seconds and is still talking when the next one is due. The place to find such things is the writers' tool, before a version is built, because a mistake in a package is copied to every phone that has it.

```swift
struct DraftStop {
    var name: String
    var place: Spot
    var enter = 30.0
    var leave = 50.0
    var seconds: [String: Double]       // the length of the story in each language
}

/// Reads a tour as a careful colleague would, before anybody walks it.
func proofread(_ stops: [DraftStop], route: Route, languages: [String]) -> [String] {
    guard !stops.isEmpty else { return ["The tour has no stops."] }
    var notes: [String] = [], before = -1.0
    for (i, stop) in stops.enumerated() {
        guard let point = route.nearest(to: stop.place) else { return ["The route is not a line."] }
        if point.off > 60 { notes.append("The \(stop.name) is \(Int(point.off)) m from the route.") }
        if point.along < before { notes.append("The \(stop.name) comes before the stop above it on the route.") }
        before = point.along
        if stop.leave - stop.enter < 15 { notes.append("The \(stop.name) is entered and left at nearly the same distance.") }
        for language in languages where stop.seconds[language] == nil {
            notes.append("The \(stop.name) has no story in \(language).")
        }
        for other in stops[..<i] where other.place.metres(to: stop.place) < other.enter + stop.enter {
            notes.append("The \(other.name) and the \(stop.name) overlap: \(Int(other.place.metres(to: stop.place))) m apart.")
        }
        if i > 0, let longest = stops[i - 1].seconds.values.max() {
            let walk = max(0, stops[i - 1].place.metres(to: stop.place) - stop.enter)
            if longest > walk / 1.4 + 180 {
                notes.append("The \(stops[i - 1].name) goes on for \(Int(longest)) s. The \(stop.name) is \(Int(walk / 1.4)) s away.")
            }
        }
    }
    return notes
}
```

Each note is a sentence for the writer, naming the stop. That is worth the trouble. An error code would send her to a developer, and she would learn to ignore the tool.

For a draft with three faults put in on purpose, it says:

```text
The well has no story in fr.
The clock is 412 m from the route.
The cloister and the chapel overlap: 25 m apart.
```

The third note asks for a decision and not a correction. Two stops 25 metres apart cannot be told apart by any phone in a narrow street, and with rings of 30 metres somebody standing at one is inside both. The writer has three ways out: make one story of two, shrink the rings and accept that some walkers will have to press play, or say at the end of the first story, "When you are ready for the chapel, press once." She often picks the third, because it hands the timing to the one person who knows whether the listener is ready.

The note about length compares the longest recording in any language with the time a brisk walker needs to reach the next ring, plus three minutes for standing and looking. It is a rule of thumb, and it is allowed to be wrong. A proofreader who can only point at certain errors misses most of what makes a tour tiresome.

## Several languages

"Most tours in three or four languages" sounds like a matter of translating texts. It touches the package, the triggers, the screens and one or two people's patience.

**What differs.** Stops, map, photos and rings are the same in every language. Audio, texts and the names of places are not. Since files are named by fingerprint, a French and a German package of the same tour share 29 of their 65 MB without any special arrangement, on the delivery network as well as on the phone of a couple who download both.

**Which recording.** The phone has a list of the languages its owner reads, in order. The tour has a list of the ones it was recorded in. Matching them is a solved problem with a standard, RFC 4647, which shortens each wish from the right until something fits: `de-CH`, then `de`.

```swift
/// Which recording to play for somebody. First each wish is shortened from the
/// right, as RFC 4647 describes; then any other variety of the same language will do.
func bestVoice(wanted: [String], available: [String]) -> String? {
    for wish in wanted {
        var parts = wish.lowercased().split(separator: "-").map(String.init)
        guard let language = parts.first else { continue }
        while !parts.isEmpty {
            if let match = available.first(where: { $0.lowercased() == parts.joined(separator: "-") }) { return match }
            parts.removeLast()
            if parts.count > 1, parts.last!.count == 1 { parts.removeLast() }
        }
        if let cousin = available.first(where: { $0.lowercased().split(separator: "-").first.map(String.init) == language }) {
            return cousin
        }
    }
    return nil
}

/// Where each passage of a recording begins, in seconds. The first begins at 0,
/// and passage 7 says the same thing in every language.
struct Cues: Equatable {
    let starts: [Double]

    func passage(at seconds: Double) -> Int { starts.lastIndex { $0 <= seconds } ?? 0 }

    /// The last beginning of a passage at least `back` seconds ago.
    func resume(from seconds: Double, back: Double) -> Double { starts.last { $0 <= seconds - back } ?? 0 }

    /// The place in another language's recording where the same passage begins.
    func same(in other: Cues, at seconds: Double) -> Double {
        other.starts.isEmpty ? 0 : other.starts[min(passage(at: seconds), other.starts.count - 1)]
    }
}
```

For somebody with `pt-PT` first and `en-GB` second, and a tour in English, German and `pt-BR`, the standard's lookup finds no Portuguese and goes on to English. `bestVoice` tries a cousin first and plays the Brazilian recording, which most people from Lisbon would rather have than a foreign language. That step belongs to *sound* only. For texts, leave the choice to the platform, which knows for example that a reader in Taiwan expects traditional characters, a difference that nobody can hear. Sound has the opposite trap. A phone set to `yue-Hant-HK` belongs to a speaker of Cantonese, and `zh` stands on the list of recordings. The function goes past it to the second wish, English, because Mandarin is not a variety that a Cantonese speaker is certain to follow. Whatever is chosen, the tour page says it aloud: "In Portuguese, spoken by Marta from Recife", with a button to change it.

**Lengths.** The same story lasts 171 seconds in English, 204 in German and 188 in French (invented, but typical of what a studio delivers). So nothing in the app may assume the length of a story, and the gap after it differs as well. Directions suffer most. "After the arch, turn left" has to end before the arch in every language.

### Changing language in the middle

Mr Okafor's daughter has set up the tour in German, which she reads better than she hears. Half-way through the first story she wants English. The app could begin the story again, or go to the same second. Second 95 of the German recording is a place in the middle of a sentence about hops; second 95 in English is somewhere else entirely.

The remedy is to stop measuring stories in seconds. A story is a row of *passages*, each a thought of one to three sentences. The writer marks them, translators keep them, and the studio notes at which second each begins. `Cues` holds those beginnings for one recording, and `same` finds the passage in another language.

![Three bars for the bridge story in English, German and French, each cut into the same seven passages of different lengths. A line marks second 95 in the German recording, inside passage four. An arrow leads from there to the beginning of passage four in the English recording, at 74 seconds](10-passages.svg)
<p align="center">Figure 5: Second 95 means something different in each language. "Passage four" does not</p>

In Figure 5 she is in the fourth passage, which starts at 92 seconds in German and at 74 in English. The app goes back to its beginning, so she loses nothing and hears a few words twice.

Once passages exist, four other features turn out to be the same feature. Going back after an interruption lands on the beginning of a thought. The transcript on the screen marks the passage that is being spoken. A person who cannot hear reads along and turns the pages by passage. And a writer who re-records one bad sentence can deliver one passage. It is a little more work in the studio, and it is the most rewarding hour in the whole production.

**The screen.** Text in Arabic or Hebrew runs from right to left, and a progress bar with it, but the button to skip and the map do not turn round, because sound and north do not. German labels are longer than English ones. The platforms handle a good deal of this if the app uses their layout tools and does not measure text by hand. People may also want the phone in one language and this app in another. Both platforms have a setting for that (Android since version 13), and an app that keeps a private language switch in a drawer of its own will sooner or later contradict it.

**Names.** "Turn into the Seilergasse" is useless to somebody who has heard the word once and has to find it on a wall. So the transcript shows each place name as it is written on the street, whatever the language of the story, and the sentence that is spoken adds something to see: "the narrow lane beside the blue shop".

## When to play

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

Figure 6 traces eight readings near a bridge, and the table gives the guide's view of each.

![Two rings around a stop at 30 and 50 metres, with eight numbered readings. Reading 3 at 28 metres starts the story; readings 4 to 6 stay within 50 metres; reading 5 is too inaccurate and ignored; reading 7 at 58 metres leaves; reading 8 at 33 metres plays nothing](10-hysteresis.svg)
<p align="center">Figure 6: Enter at 30 metres, leave beyond 50, and never replay by itself</p>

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

There is also a rule about where *not* to begin, which Ines taught the team at the tram lines. The writer draws every crossing on the map as a small area. When an arrival falls inside one, the story is held back until the walker is out of it. The guide does not have to know, since the narrator can keep a story waiting. If a story is already playing when the walker reaches a crossing, it goes on, because a voice that breaks off is a surprise too; the writers avoid telling anything important there, and no story ever says "cross now". An app cannot see a tram.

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

The `patience` rule handles the opposite mistake. If the very first position was the wrong one, say 200 metres off, every true position after it looks like a leap, and a filter without patience would drop them all for ever. With it, three drops in a row mean the filter's reference is suspect, so the fourth reading is accepted and becomes the new reference.

### What "accurate to 22 metres" means

Every reading comes with a number called its accuracy, and it is easy to read too much into it. Android defines it as the radius around the reported spot that contains the true one 68% of the time. So one honest reading in three is *worse* than it says. Apple describes a circle with that radius and does not say how sure it is of it. The United States government's site about GPS puts phones at typically 4.9 metres under an open sky, and names what makes it worse: buildings, bridges and trees that block the signal, and walls that reflect it.

A usual thought is to take several readings and average them. If the errors were independent, like dice, ten readings would cut the error to a third. In a street they are not independent. The same two walls reflect the same satellites, and the error one second later is nearly the error of now.

### Swift
```swift
/// A place on a flat map of the town, in metres east and north of its middle.
struct Spot: Equatable {
    var east = 0.0
    var north = 0.0

    func metres(to other: Spot) -> Double {
        ((east - other.east) * (east - other.east) + (north - other.north) * (north - other.north)).squareRoot()
    }

    /// The spot a given number of metres along the line towards another one.
    func towards(_ other: Spot, by metres: Double) -> Spot {
        let whole = self.metres(to: other)
        guard whole > 0 else { return self }
        let share = metres / whole
        return Spot(east: east + (other.east - east) * share, north: north + (other.north - north) * share)
    }
}

/// Repeatable random numbers: the same seed always gives the same walk.
struct Dice: RandomNumberGenerator {
    private var state: UInt64
    init(seed: Int) { state = UInt64(bitPattern: Int64(seed)) }

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }

    /// A number from the bell curve with average 0 and spread 1.
    mutating func bell() -> Double {
        let u = Double.random(in: Double.leastNormalMagnitude..<1, using: &self)
        let v = Double.random(in: 0..<1, using: &self)
        return (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
    }
}

/// How positions behave under one kind of sky.
struct Sky {
    let spread: Double      // the usual error to the east, and again to the north, in metres
    let memory: Double      // seconds for which an error stays much the same
    let claimed: Double     // the accuracy the phone reports

    static let open = Sky(spread: 4, memory: 20, claimed: 8)
    static let tall = Sky(spread: 14, memory: 30, claimed: 22)
    static let gorge = Sky(spread: 30, memory: 30, claimed: 48)     // the narrowest lanes
}

/// An error that wanders slowly, as it does when the same walls keep
/// reflecting the same satellites.
struct Drift {
    private(set) var error = Spot()

    mutating func step(_ seconds: Double, under sky: Sky, dice: inout Dice) {
        let keep = exp(-seconds / sky.memory)
        let fresh = sky.spread * (1 - keep * keep).squareRoot()
        error.east = keep * error.east + fresh * dice.bell()
        error.north = keep * error.north + fresh * dice.bell()
    }
}
```

`Drift` is a simple model of such an error. Each second it keeps most of itself and adds a little that is new, so that after `memory` seconds only about a third of the old error is left. `Sky` holds three illustrative settings that the rest of the chapter uses: a river bank where the error is 4 metres in each direction, tall streets with 14, and the narrowest lanes with 30. The leaps of the previous section come on top. Now let somebody stand still in a tall street and take the mean of more and more readings.

```swift
/// Somebody stands still. How far off, on average, is the mean of `count`
/// readings taken one second apart?
func averagedError(readings count: Int, sky: Sky, trials: Int, seed: Int) -> Double {
    var dice = Dice(seed: seed)
    var total = 0.0
    for _ in 0..<trials {
        var drift = Drift(), mean = Spot()
        drift.step(.infinity, under: sky, dice: &dice)          // a fresh error to begin with
        for _ in 0..<count {
            mean.east += drift.error.east / Double(count)
            mean.north += drift.error.north / Double(count)
            drift.step(1, under: sky, dice: &dice)
        }
        total += mean.metres(to: Spot())
    }
    return total / Double(trials)
}
```

| Readings averaged, one a second | Error if each were independent | Error with a memory of 30 s |
| --- | --- | --- |
| 1 | 17.3 m | 17.3 m |
| 5 | 7.9 m | 17.0 m |
| 10 | 5.6 m | 16.7 m |
| 30 | 3.2 m | 15.2 m |
| 60 | 2.3 m | 13.2 m |

A whole minute of patience buys four metres. Figure 7 shows why such a mistake is so convincing on a screen. The reported positions do not scatter around the walker. They keep each other company, to one side, for a minute and more, and anybody who sees that track on a map will conclude that the walker took the next lane.

![A walker's true path along a street, a dashed line, beside the positions reported each second. The reported track leaves the street, runs for three minutes inside the row of houses to one side and touches the next lane. Nine open circles lie farther off, in the next lane: a reflection](10-drift.svg)
<p align="center">Figure 7: Two hundred seconds in a tall street. The error keeps to one side for minutes, so no average will remove it</p>

What helps against an error with a memory is *different* evidence. Moving on helps, since new walls make new errors. The shape of the streets helps, and so do the walker's own steps. The next but one section uses both.

## A hundred rehearsed walks

So far there are four rules, and each has been justified by a small story. Are they any good together? Walking the tour takes two hours, and after five walks in the rain nobody can say which of two versions was better. The engine, though, needs only positions and times, so the tour can be walked by a program.

```swift
/// A suggested route: a line with corners.
struct Route {
    let corners: [Spot]

    var length: Double { zip(corners, corners.dropFirst()).reduce(0) { $0 + $1.0.metres(to: $1.1) } }

    /// The spot a given number of metres from the start.
    func spot(at along: Double) -> Spot {
        var left = max(0, along)
        for (a, b) in zip(corners, corners.dropFirst()) {
            let leg = a.metres(to: b)
            if left <= leg { return a.towards(b, by: left) }
            left -= leg
        }
        return corners.last ?? Spot()
    }

    /// The nearest point of the route: how far along it lies, and how far off
    /// the walker is. With `near`, only that part of the route is considered
    /// (150 m either way), which tells apart two legs that run side by side.
    func nearest(to walker: Spot, near: Double? = nil) -> (along: Double, off: Double)? {
        var best: (along: Double, off: Double)?
        var start = 0.0
        for (a, b) in zip(corners, corners.dropFirst()) {
            let leg = a.metres(to: b)
            defer { start += leg }
            guard leg > 0 else { continue }
            let dot = (walker.east - a.east) * (b.east - a.east) + (walker.north - a.north) * (b.north - a.north)
            var part = min(leg, max(0, dot / leg))
            if let near {
                let low = max(0, near - 150 - start), high = min(leg, near + 150 - start)
                guard low <= high else { continue }
                part = min(high, max(low, part))
            }
            let off = a.towards(b, by: part).metres(to: walker)
            if off < best?.off ?? .infinity { best = (start + part, off) }
        }
        return best
    }
}
```

```swift
/// The River Quarter tour: 20 stops along 5.1 km. After the river the route
/// goes to and fro through the old town, in lanes 60 metres apart.
struct RiverQuarter {
    static let names = ["bridge", "market", "well", "guildhall", "clock", "cloister", "tannery", "mill", "bakery",
                        "ropewalk", "prison", "theatre", "school", "pharmacy", "steps", "lookout", "orchard",
                        "ferry", "custom house", "lantern"]
    static let gaps = [600.0, 300, 180, 320, 210, 280, 190, 260, 230, 310, 170, 290, 240, 250, 220, 330, 200, 270, 250]
    static let stops = names.map { Stop(name: $0, enter: 30, leave: 50) }
    static let alongs = gaps.reduce(into: [0.0]) { $0.append($0.last! + $1) }

    static let route: Route = {
        var corners = [Spot(), Spot(east: 0, north: 600)]
        var here = corners[1], east = true
        while Route(corners: corners).length < 5_100 {
            let left = 5_100 - Route(corners: corners).length
            here.east += (east ? 1 : -1) * min(390, left)
            corners.append(here)
            guard left > 390 else { break }
            here.north += min(60, left - 390)
            corners.append(here)
            east.toggle()
        }
        return Route(corners: corners)
    }()

    static let places = alongs.map { route.spot(at: $0) }

    /// The river bank and the last kilometre are open. The lanes between are
    /// tall, and three stretches of 100 metres are worse than that.
    static func sky(at along: Double) -> Sky {
        if along < 600 || along > 4_100 { return .open }
        return [1_250.0, 2_050, 3_300].contains { (0..<100).contains(along - $0) } ? .gorge : .tall
    }
}
```

The route runs 600 metres along the river from the bridge to the market, then to and fro through lanes that lie 60 metres apart, and ends in the open. Three stretches of 100 metres are very narrow, and two stops, the mill and the school, lie in them. This is an unfriendly town on purpose.

```swift
/// A pretend location service. Its error drifts, and now and then a reflection
/// throws the position 90 metres away for some seconds while claiming 10.
struct PretendPhone {
    var dice: Dice
    private var drift = Drift(), next = 0.0, leapUntil = 0.0, leap = Spot()

    init(seed: Int) { dice = Dice(seed: seed) }

    mutating func reading(of walker: Spot, under sky: Sky, at now: Double, plan: Watch) -> (seen: Spot, claimed: Double)? {
        drift.step(1, under: sky, dice: &dice)
        if now >= leapUntil, Double.random(in: 0..<1, using: &dice) < 0.002 {
            let way = Double.random(in: 0..<(2 * .pi), using: &dice)
            leap = Spot(east: 90 * cos(way), north: 90 * sin(way))
            leapUntil = now + .random(in: 3...20, using: &dice)
        }
        guard now >= next else { return nil }
        guard plan == .precise else {
            if case .rough(let every) = plan { next = now + every } else { next = now + 60 }
            return (Spot(east: walker.east + 40 * dice.bell(), north: walker.north + 40 * dice.bell()), 65)
        }
        next = now + 1
        let off = now < leapUntil ? leap : Spot()
        return (Spot(east: walker.east + drift.error.east + off.east, north: walker.north + drift.error.north + off.north),
                now < leapUntil ? 10 : sky.claimed)
    }
}

enum Trigger: CaseIterable { case oneRing, twoRings, accuracyChecked, jumpsDropped, alongRoute }

struct WalkReport: Equatable {
    var starts = 0              // stories begun, repeats included
    var wrong = 0               // begun more than 60 m from where they belong
    var heard: [String] = []    // begun in the right place, in order
    var late: [Double] = []     // seconds from coming within 30 m to the story
    var seconds = 0.0           // the whole walk
    var precise = 0.0           // of which with satellites on
}

/// Walks the River Quarter tour once, a second at a time. The walker stands at
/// a stop for as long as a story plays, and then walks on. `spots` says where
/// along the route each story should begin: at its stop, unless told otherwise.
/// Without a pace, or without one spot for each stop, there is no walk.
func rehearse(_ trigger: Trigger, pace: Double = 1.4, patience: Int = 3, resting: Bool = false,
              spots: [Double] = RiverQuarter.alongs, seed: Int) -> WalkReport {
    let tour = RiverQuarter.self, places = spots.map { tour.route.spot(at: $0) }
    var phone = PretendPhone(seed: seed), report = WalkReport(), guide = Guide(), filter = JumpFilter()
    filter.patience = patience
    var along = 0.0, talking: Int?, until = 0.0, begun: Set<Int> = [], ended: Set<Int> = []
    var near: [Int: Double] = [:], unplayed = 0.0, progress = 0.0
    guard pace > 0, spots.count == tour.names.count else { return report }

    while along < tour.route.length || talking != nil {
        let now = report.seconds, walker = tour.route.spot(at: along)
        if let story = talking, now >= until { ended.insert(story); talking = nil }
        for i in spots.indices where near[i] == nil && abs(spots[i] - along) <= 30 { near[i] = now }

        var plan = watchPlan(nearest: begun.count == tour.names.count ? nil : unplayed)
        if resting, talking != nil, until - now > 20 { plan = .rough(every: until - now - 20) }
        if plan == .precise { report.precise += 1 }
        if let (seen, claimed) = phone.reading(of: walker, under: tour.sky(at: along), at: now, plan: plan) {
            var metres = places.map { $0.metres(to: seen) }
            unplayed = metres.indices.filter { !begun.contains($0) }.map { metres[$0] }.min() ?? 0
            let fix = Fix(latitude: 48 + seen.north / 111_320, longitude: 8 + seen.east / 74_488, accuracy: claimed, seconds: now)
            var start: Int?
            if trigger == .oneRing {
                if let story = talking, metres[story] > 30 { talking = nil }        // out of the ring: it stops
                if talking == nil { start = metres.indices.first { metres[$0] <= 30 && !ended.contains($0) } }
            } else if trigger == .twoRings || trigger == .accuracyChecked || filter.accept(fix) {
                if trigger == .alongRoute, let place = tour.route.nearest(to: seen, near: progress), place.off <= 40 + claimed {
                    progress = place.along
                    metres = metres.indices.map { max(metres[$0], abs(spots[$0] - progress)) }
                }
                let name = guide.update(distances: Array(zip(tour.stops, metres)),
                                        accuracy: trigger == .twoRings ? 0 : claimed, isPlaying: talking != nil)
                start = name.flatMap { tour.names.firstIndex(of: $0) }
            }
            if let start {
                report.starts += 1
                if places[start].metres(to: walker) > 60 {
                    report.wrong += 1
                } else if !begun.contains(start) {
                    report.heard.append(tour.names[start])
                    report.late.append(now - (near[start] ?? now))
                }
                begun.insert(start)
                (talking, until) = (start, now + 180)
            }
        }
        if talking == nil || !tour.alongs.contains(where: { abs($0 - along) < pace / 2 }) { along += pace }
        report.seconds += 1
    }
    return report
}
```

`PretendPhone` stands in for the location service, with leaps that begin about once in eight minutes, last between 3 and 20 seconds, throw the position 90 metres away, and claim to be good to 10. `rehearse` moves a walker along the route a second at a time, asks for readings as often as `watchPlan` says (that function comes with the battery, below), hands them to the filter and the guide, and writes down where the walker *really* was when each story began. That last thing is what a rehearsal has over a real walk. It knows the truth.

Each row of the table is 100 walks at 1.4 metres per second.

| Rules in use | Stories begun | In the wrong place | Stops heard, of 20 |
| --- | --- | --- | --- |
| One ring of 30 m, stopping outside it | 66.4 | 8.0 | 17.2 |
| Two rings | 20.0 | 2.2 | 17.8 |
| Two rings, accuracy checked | 19.1 | 1.8 | 17.3 |
| The same, leaps dropped, patience of 3 readings | 19.0 | 1.7 | 17.4 |
| The same, patience of 20 readings | 18.9 | 1.0 | 17.8 |
| The same, distances measured along the route | 18.9 | 0.6 | 18.3 |
| The same, two triggers moved out of the narrow lanes | 19.9 | 0.4 | 19.5 |

![Seven pairs of horizontal bars, one pair for each set of rules. The bar for stories begun in the wrong place shrinks from 8 to 0.4 per walk. The bar for stops never heard stays near 2 to 3 until the last row, where it falls to half a stop](10-rules-compared.svg)
<p align="center">Figure 8: What each rule bought. The accuracy check, taken alone, silences two stops</p>

The first row is every complaint at once: stories that start three times over and stop in mid-sentence. The second ring does what it promised. After that the table contradicts the text above it three times.

**The accuracy check made something worse.** Fewer stories begin in the wrong place, and fewer stops are heard. The missing ones are nearly always the same two, the mill and the school. In the narrowest lanes the phone claims 48 metres, the guide ignores everything above 40, and so it is deaf exactly where it was meant to be careful. No setting of the limit cures that, because a reading that poor really is not good enough to tell one doorway from the next. The cure is to move the *trigger*. Nothing says that a story about the mill has to begin at the mill. The writer puts its ring 60 metres earlier, at the corner before the lane narrows, where the phone still knows where it is, and lets the story say "walk on until you hear the water". A stop therefore needs two places, the one the story is about and the one where it starts, and the last row shows what that single extra field is worth.

**The leap filter did next to nothing.** Its patience of three readings was chosen when readings came every ten seconds, and there it meant half a minute. At one reading a second it means three seconds, which is shorter than most reflections last. The filter held out for three seconds, concluded that it must have been wrong itself, and followed the reflection. With 20 readings it works. The deeper fault is the unit: patience should be counted in seconds, and then it keeps its meaning when the rate changes.

**Neighbouring lanes confuse the best of rules.** In the old town a stop in the next lane is often nearer in a straight line than the next stop on the walk. `nearest` in `Route`, given the progress so far, looks only at the 150 metres of route on either side, and the distance to a stop is then measured along the lane and not through the houses. Walkers may still wander: once they are further from the route than the accuracy explains, plain distances take over.

Was the requirement met? "A story starts within five seconds of arriving": three times in four. Within 15 seconds: nine times in ten. "Never the wrong stop": once in two or three walks. The honest reaction is to change the requirement and the writing along with it. A story whose first sentence is "You are now standing in front of a red door" fails by ten seconds. One that opens with "There is a red door on this street, and until 1911 nobody was allowed to paint it" can start twenty metres early or late, and gives the walker something to look for. Writers who understood that did more for the figures than any filter.

### What the rehearsal cannot tell you

The numbers belong to an invented town with invented errors. They would be different with a longer memory, with trees, or with two hundred people blocking the sky on a market day. Use such a table to compare rules and to find surprises, never to promise a rate. The mill and the school were a real finding, since they follow from the logic. The 0.4 is an artefact of the settings, and it would be dishonest to print it on a poster.

## Which lane am I in?

Where two lanes run side by side, 35 metres apart, a reading that is 20 metres off can point at either of them. A person who walked in at the corner is in no doubt, though. She knows which lane she turned into, how far she has come, and that nobody walks through houses. The app has all three facts as well and uses none of them.

Here is a way to use them. Cut every street into cells of ten metres. Give each cell a share of belief, how likely it is that the walker is there, all shares together making 1. Then two things happen by turns. When the feet move ten metres, every share moves on to the next cell along the street, and where the street forks, it divides. When a reading comes, every cell is weighed by how well it would explain that reading, and the shares are made to add up to 1 again.

```swift
/// The streets as a chain of short cells. A cell holds its middle and the
/// cells that can be reached from it.
struct StreetMap {
    let size = 10.0                         // metres of street in each cell
    private(set) var middles: [Spot] = []
    private(set) var next: [[Int]] = []

    /// Adds a street. Where it begins or ends on a cell that exists, they join.
    mutating func addStreet(_ corners: [Spot]) {
        guard corners.count > 1 else { return }
        let line = Route(corners: corners)
        var before: Int?
        for step in 0...max(0, Int((line.length / size).rounded())) {
            let spot = line.spot(at: Double(step) * size)
            let here = middles.firstIndex { $0.metres(to: spot) < size / 2 } ?? middles.count
            if here == middles.count { middles.append(spot); next.append([]) }
            if let before, before != here, !next[before].contains(here) {
                next[before].append(here)
                next[here].append(before)
            }
            before = here
        }
    }
}

/// How likely the walker is to be in each cell, and which cell they came from.
/// All shares together make 1.
struct Belief {
    private struct Leg: Hashable { let from, at: Int }
    let map: StreetMap
    private var shares: [Leg: Double] = [:]
    private var walked = 0.0

    /// Somewhere within `metres` of a known spot, heading either way.
    init(map: StreetMap, around spot: Spot, metres: Double) {
        self.map = map
        for (at, middle) in map.middles.enumerated() where middle.metres(to: spot) <= metres {
            for from in map.next[at] { shares[Leg(from: from, at: at)] = 1 }
        }
        scale()
    }

    /// The feet have moved. For each ten metres most of the belief goes one
    /// cell on, a little stays or goes two, and one part in fifty turns round.
    /// Returns true when it moved, which is the moment to look at a reading.
    mutating func walk(metres: Double) -> Bool {
        walked += metres
        guard walked >= map.size else { return false }
        walked -= map.size
        let one = onward(shares), two = onward(one)
        shares = shares.mapValues { $0 * 0.1 }
        shares.merge(one.mapValues { $0 * 0.8 }, uniquingKeysWith: +)
        shares.merge(two.mapValues { $0 * 0.1 }, uniquingKeysWith: +)
        scale()
        return true
    }

    /// Weighs every cell by how well it explains the reading. The small number
    /// added at the end is for readings that have nothing to do with the truth.
    mutating func see(_ reading: Spot, accuracy: Double) {
        let spread = accuracy / 1.51            // 68% of a bell-shaped cloud lies within 1.51 spreads
        for (leg, share) in shares {
            let off = map.middles[leg.at].metres(to: reading) / spread
            shares[leg] = share * (exp(-off * off / 2) + 0.01)
        }
        scale()
    }

    /// The chance that the walker is in a cell that passes the test.
    func chance(_ test: (Spot) -> Bool) -> Double {
        shares.reduce(0) { test(map.middles[$1.key.at]) ? $0 + $1.value : $0 }
    }

    private func onward(_ old: [Leg: Double]) -> [Leg: Double] {
        var new: [Leg: Double] = [:]
        for (leg, share) in old {
            let ways = map.next[leg.at].filter { $0 != leg.from }
            for way in ways { new[Leg(from: leg.at, at: way), default: 0] += share * 0.98 / Double(ways.count) }
            new[Leg(from: leg.at, at: leg.from), default: 0] += share * (ways.isEmpty ? 1 : 0.02)
        }
        return new
    }

    private mutating func scale() {
        let sum = shares.values.reduce(0, +)
        guard sum > 0 else { return }
        shares = shares.mapValues { $0 / sum }
    }
}
```

The method is well known under several names. Navigation systems for cars use a relative of it, the *hidden Markov model*, to decide which road a string of poor positions belongs to; the paper usually cited is by Newson and Krumm, from 2009. A walker differs from a car in ways that make it simpler: slow, able to turn round anywhere, and equipped with feet that can be counted.

Four details matter more than the formula.

**Heading is part of the state.** The belief is about "in this cell, having come from that one". Without the second half, a share would have no reason to keep going, and after ten steps it would have spread both ways and learned nothing from the walking.

**One look per cell, not one per second.** `see` is called when the belief has moved by a cell, and never while the walker stands. The previous section is the reason. Sixty readings from somebody who stands still are nearly the same reading sixty times, and counting them all would make the belief certain of a mistake.

**The accuracy is translated.** The 68% circle of a bell-shaped cloud has a radius of 1.51 spreads, so 22 claimed metres become a spread of 14.6.

**Nothing is ever impossible.** The 0.01 added to every weight is the leaps' share. Without it, one reading from the far side of the river would reduce the truth to zero, and zero cannot recover.

Two lanes make a small test. The mill lies half-way up the left lane, the tannery half-way up the right one, and three hundred people walk up the left.

```swift
/// Two lanes 35 metres apart that leave the same square and meet again at the
/// far end. The mill is half-way up the left one, the tannery half-way up the right.
struct TwoLanes {
    static let left = [Spot(), Spot(east: 0, north: 400)]
    static let right = [Spot(), Spot(east: 35, north: 0), Spot(east: 35, north: 400), Spot(east: 0, north: 400)]
    static let mill = Spot(east: 0, north: 200), tannery = Spot(east: 35, north: 200)

    static let map: StreetMap = {
        var map = StreetMap()
        map.addStreet([Spot(east: 0, north: -100), Spot()])
        map.addStreet(left)
        map.addStreet(right)
        return map
    }()

    enum Story: Equatable { case mill, tannery, none }

    /// Somebody walks up the left lane. Which story starts first: by the
    /// nearest ring, or by a belief that must reach `sure`? With `tunnel`, no
    /// reading comes between those two distances.
    static func walk(sure: Double?, sky: Sky, tunnel: ClosedRange<Double>? = nil, seed: Int) -> (story: Story, at: Double) {
        var dice = Dice(seed: seed), drift = Drift()
        var belief = Belief(map: map, around: Spot(), metres: 15)
        let stops = [(Stop(name: "mill", enter: 30, leave: 50), mill), (Stop(name: "tannery", enter: 30, leave: 50), tannery)]
        var guide = Guide()
        drift.step(.infinity, under: sky, dice: &dice)
        for second in 0..<Int(300 / 1.4) {
            let north = Double(second) * 1.4
            drift.step(1, under: sky, dice: &dice)
            let hidden = tunnel?.contains(north) ?? false
            let seen = Spot(east: drift.error.east, north: north + drift.error.north)
            if let sure {
                let step = 1.4 * (1 + 0.1 * dice.bell())            // counted steps are a little off
                if belief.walk(metres: step), !hidden { belief.see(seen, accuracy: sky.claimed) }
                if belief.chance({ $0.east < 5 && $0.metres(to: mill) <= 30 }) >= sure { return (.mill, north) }
                if belief.chance({ $0.east > 30 && $0.metres(to: tannery) <= 30 }) >= sure { return (.tannery, north) }
            } else if !hidden, let name = guide.update(distances: stops.map { ($0.0, $0.1.metres(to: seen)) },
                                                       accuracy: sky.claimed, isPlaying: false) {
                return (name == "mill" ? .mill : .tannery, north)
            }
        }
        return (.none, 300)
    }
}
```

| Sky | Nearest ring: right, wrong, silent | Belief of 80%: right, wrong, silent |
| --- | --- | --- |
| Open, 4 m | 300, 0, 0 | 300, 0, 0 |
| Tall, 14 m | 270, 30, 0 | 297, 3, 0 |
| Narrowest, 30 m | 0, 0, 300 | 263, 24, 13 |

![The square and the two lanes at four moments, with squares that show the share of belief in each cell. After ten metres 65% lies on the left lane. After twenty metres a reading far to the right pulls the belief over, and 22% is left. After thirty metres it is 76%, after forty 98%, in a small group of cells near the walker](10-two-lanes.svg)
<p align="center">Figure 9: One walker's first forty metres up the left lane. One bad reading pulls the belief to the wrong side, and the next ones pull it back</p>

One listener in ten was told about the wrong building by the ring, and one in a hundred by the belief. In the narrowest lanes the ring, with its accuracy limit, never spoke at all, and the belief was right for 263 of 300, although each single reading was worth almost nothing. It gathered them. Part of the credit goes to the feet: the right lane begins with 35 metres to the side, so somebody who had taken it would be 35 metres further back by now, and the steps know that.

It also moves the design question to a better place. `sure` is a dial between speaking early and speaking correctly, and a writer can understand it: "80% sure" means the story starts some eight metres later than with 60. In front of a lone statue in a park, half that certainty would do.

The cost is modest. The River Quarter has some 500 cells on the route and perhaps twice as many in the side streets, and at any time all but a few dozen shares are so close to nothing that they can be dropped. That is a few thousand multiplications every seven seconds. The price is paid elsewhere, in *data*. A street missing from the map cannot be believed in, and somebody who crosses a square on the diagonal is not on any line. So the app uses the belief in the old town's lanes, where the ring is weakest, and plain rings in parks and squares. The writers' tool decides per stop, and the recorded walks settle disputes.

### Under the railway

Behind the ropewalk the route passes under the railway station, 130 metres of tiled passage with a mosaic in the middle. Down there no satellite is heard. The walker comes out of the far end while the app still thinks that she is at the entrance.

What the phone can still do is count steps. iOS has a pedometer that reports steps and distance. Android has a step counter, which its documentation describes as accurate but up to ten seconds late, and a step detector, which is quick but less accurate. Both platforms ask for permission to use motion data, so this is one more question for the trial at home, with a reason attached: "so that the tour goes on under the station".

In `TwoLanes.walk` a tunnel is a stretch without readings. The belief is moved by steps, whose length is wrong by some ten per cent from one second to the next, and is weighed by nothing.

| Mill in the middle of a 130 m tunnel | Right | Wrong | Silent |
| --- | --- | --- | --- |
| Nearest ring | 117, all of them at the exit | 13 | 170 |
| Belief of 80% | 164 | 0 | 136 |
| Belief of 60% | 287 | 6 | 7 |

![Seven rows show the belief along the lane every twenty-five metres, from before the tunnel to after it. Entering, it is a narrow peak. Inside, with no readings, the peak moves on with the steps and grows wider and lower. At the first reading after the exit it is narrow again](10-tunnel.svg)
<p align="center">Figure 10: In the dark the belief moves with the feet and grows less sure of itself, which is what it should do</p>

The peak trails behind the walker by ten metres or more, since it moves on only when a whole cell has been walked, and the steps are counted a little wrong.

The surprise is the second row. A demand for 80% certainty silences almost half the walkers, because after a few cells without a reading no 60 metres of lane hold that much belief any more. This is the belief behaving correctly. It *is* less sure in there. So the threshold belongs to the stop, and a stop underground gets a lower one, since the chance of confusion is small as well: there is only one mosaic, and whoever is under the station can hardly be somewhere else. What the threshold should follow is the harm done by a mistake.

For a publisher without step counting there is a simple way out that uses no sensor at all. The story at the entrance ends with, "Go down the ramp. When you see the fish on the wall, press once." It is worth considering for every place where the technology is at its limit, and it costs one sentence.

## Wrong turnings

People may wander, so leaving the route is no error. Yet some of those who leave it have only missed a corner, and would like to be told. The app cannot read minds. It can choose a moment and a tone.

```swift
/// Decides when to mention that the walker has left the route. It speaks once,
/// and is ready to speak again only after they have been back.
struct WanderWatch {
    var margin = 35.0           // metres beyond what a poor reading explains
    var patience = 40.0         // seconds of being off before a word is said
    private var since: Double?
    private var told = false

    /// `quiet` is true while a story plays: the remark waits for its end.
    mutating func update(off: Double, accuracy: Double, at now: Double, quiet: Bool) -> Bool {
        guard off > margin + accuracy else {
            since = nil
            if off < margin { told = false }
            return false
        }
        since = since ?? now
        guard !told, !quiet, now - since! >= patience else { return false }
        told = true
        return true
    }
}
```

`margin` keeps a poor reading from counting as a departure: at a claimed 22 metres, the walker must seem to be 57 metres away before anything begins to run. `patience` waits for the walker to notice by herself. `quiet` holds the remark until a story has ended. And `told` makes it a single remark, for a person who hears "you have left the route" twice has a tour that nags.

How patient should it be? Someone walks up a lane, misses the corner at 300 metres, and goes on.

```swift
/// Someone walks 300 m up a lane, misses a corner, and keeps going straight.
/// Returns false alarms before the corner, and metres beyond it at the remark.
func missedCorner(margin: Double, patience: Double, sky: Sky, seed: Int) -> (early: Int, metres: Double?) {
    let route = Route(corners: [Spot(), Spot(east: 0, north: 300), Spot(east: 400, north: 300)])
    var watch = WanderWatch(), phone = PretendPhone(seed: seed), early = 0
    watch.margin = margin
    watch.patience = patience
    for second in 0..<500 {
        let north = Double(second) * 1.4
        guard let (seen, claimed) = phone.reading(of: Spot(east: 0, north: north), under: sky, at: Double(second), plan: .precise),
              let place = route.nearest(to: seen),
              watch.update(off: place.off, accuracy: claimed, at: Double(second), quiet: false) else { continue }
        if north > 300 { return (early, north - 300) }
        early += 1
    }
    return (early, nil)
}
```

| Patience | False alarms before the corner, in 300 walks, tall street | Metres past the corner at the remark, open sky | The same, tall street |
| --- | --- | --- | --- |
| 0 s | 96 | 43 | 53 |
| 10 s | 37 | 58 | 72 |
| 20 s | 1 | 72 | 86 |
| 40 s | 0 | 100 | 114 |
| 60 s | 0 | 128 | 142 |
| 90 s | 0 | 170 | 184 |

Below 20 seconds the app accuses people who are on the right path, because reflections in this rehearsal last up to 20. Beyond that, each further second costs the walker 1.4 metres out and the same back again. The default of 40 seconds means a remark after about 100 metres and a detour of 200, some two and a half minutes. For Tomasz, who pushes every one of those metres uphill, that is a high price for politeness, and his profile sets 25.

![A small street map with the route turning right at a corner and a walker going straight on. A shaded band 57 metres wide surrounds the route. Dots mark each ten seconds. The walker leaves the band about fifty metres past the corner, and the remark comes at 114 metres, with the words that are spoken](10-wrong-turn.svg)
<p align="center">Figure 11: The app waits until the walker is clearly outside the band, and then forty seconds more</p>

### What it says

The remark has to be useful to both kinds of people, the lost and the curious, so it states where things are and leaves the choice open.

| Situation | Spoken |
| --- | --- |
| A missed corner; next stop behind | "The route turned right a little way back. The market is behind you, about 150 metres" |
| Off the route, but another unplayed stop is near | "You have left the route. If you go on like this you will come to the mill, in about 200 metres" |
| Nothing ahead for a kilometre | "The tour is behind you, about 300 metres. I will be quiet until you are back" |
| Position poor as well | Nothing. The app may be the one that is wrong |

The third is the most polite sentence in the app. Somebody who walked off to find a bakery does not want to be accompanied by corrections. After it the app falls back to rough positions, and the battery benefits as well.

There is no word such as "wrong" or "mistake" anywhere, and no "recalculating". A tour is not a delivery. If the walker comes back to the route anywhere at all, even four stops further on, the tour goes on from there. The stops that were missed stay in the list, and the page at the end mentions them once: "You passed three stories on Weavers' Lane. You can listen to them now."

## Left of whom?

"The church is on your left," says the voice, and the walker who has come from the other end of the street turns to a car park.

Directions such as left and behind belong to a person and not to a place. If people may wander, a story can be reached from any side, and there are two honest solutions. The writer can avoid the problem: "the church is the tall building with the green roof". That works for everybody, including people who confuse left and right, and it is what the best writers do. Or the app can find out which way the walker is heading and choose among several first sentences.

```swift
enum Side: String { case ahead, right, behind, left }

/// Degrees clockwise from north.
func bearing(from a: Spot, to b: Spot) -> Double {
    let degrees = atan2(b.east - a.east, b.north - a.north) * 180 / .pi
    return degrees < 0 ? degrees + 360 : degrees
}

/// On which side of somebody heading one way lies a thing in another direction?
func side(of thing: Double, heading: Double) -> Side {
    let turn = (thing - heading + 720).truncatingRemainder(dividingBy: 360)
    switch turn {
    case 45..<135:  return .right
    case 135..<225: return .behind
    case 225..<315: return .left
    default:        return .ahead
    }
}

/// The direction of travel: from the last position at least `metres` away to
/// the newest. Nil when the walker has not come that far, or stands still.
func heading(_ trail: [Spot], over metres: Double) -> Double? {
    guard let here = trail.last, let there = trail.last(where: { $0.metres(to: here) >= metres }) else { return nil }
    return bearing(from: there, to: here)
}

/// How often "on your right" would be wrong for a walker going north past a
/// church due east, when the heading is measured over so many metres.
func wrongSides(over metres: Double, sky: Sky, trials: Int, seed: Int) -> Double {
    var dice = Dice(seed: seed), wrong = 0
    for _ in 0..<trials {
        var drift = Drift(), trail: [Spot] = []
        drift.step(.infinity, under: sky, dice: &dice)
        for second in 0..<90 {
            trail.append(Spot(east: drift.error.east, north: Double(second) * 1.4 + drift.error.north))
            drift.step(1, under: sky, dice: &dice)
        }
        if let way = heading(trail, over: metres), side(of: 90, heading: way) != .right { wrong += 1 }
    }
    return Double(wrong) / Double(trials)
}
```

A platform will supply a course as well; on iOS it is degrees clockwise from north, with a negative value when it is not known, as for somebody who stands still. The compass is no substitute. It tells which way the *phone* points, and the phone is lying upside down in an inside pocket. The way somebody has come is better evidence, if it is long enough.

| Heading measured over the last | Wrong side, open sky | Wrong side, tall street |
| --- | --- | --- |
| 5 m | 8% | 55% |
| 10 m | 1% | 44% |
| 20 m | 0% | 22% |
| 40 m | 0% | 6% |
| 60 m | 0% | 1% |

![Two arrivals at the same church, from the south and from the north. For the first walker the church is on the right, for the second on the left. Beside them a chart shows the share of wrong sides falling as the heading is measured over a longer stretch, quickly under open sky and slowly in a tall street](10-which-side.svg)
<p align="center">Figure 12: The error of a heading shrinks with the length of the path it is measured on</p>

In a tall street the last ten metres of track say almost nothing, and 60 are needed. But a walker who has turned a corner 20 metres ago has not come 60 metres in one direction. So the rule for the recording is this. The writer supplies three openings: left, right, and one that does without sides. The app uses the first two only when the last 40 metres run straight and the sky is good, and otherwise the third. The two extra openings, of eight seconds each, add 128 KB per stop, less than a tenth of its story.

The third opening is not a poor relation. It was written first, and it was so good at most stops that the writers of the River Quarter ended up recording the other two at only six of the twenty.

## At their own pace

A ring of 30 metres means 21 seconds of walking for the writer. For Mr Okafor, at 0.7 metres per second, it means 43. The story tells him to look up at a gargoyle while he is still four houses away from it, and when he gets there it is on the subject of guild taxes. Distances in a tour are really *times*, and the time depends on the person.

```swift
/// Learns how fast somebody walks, from their progress along the route.
struct PaceMeter {
    private(set) var pace = 1.1             // until we know better
    private var speeds: [Double] = []
    private var last: (along: Double, at: Double)?

    /// Call it with `walking` false while they stand and listen.
    mutating func note(along: Double, at now: Double, walking: Bool) {
        guard walking else { last = nil; return }
        guard let last else { self.last = (along, now); return }
        guard now - last.at >= 30 else { return }
        speeds.append((along - last.along) / (now - last.at))
        self.last = (along, now)
        if speeds.count > 15 { speeds.removeFirst() }
        if speeds.count >= 3 { pace = min(2.5, max(0.3, speeds.sorted()[speeds.count / 2])) }
    }
}

/// How far ahead of a stop its story should begin, so that this person hears
/// the first `lead` seconds on the way. Never less than the positions allow,
/// and never more than half as much again as the writer asked for.
func ring(for pace: Double, lead: Double = 21, writer: Double = 30, accuracy: Double) -> Double {
    min(writer * 1.5, max(accuracy, pace * lead))
}
```

`PaceMeter` measures progress along the route every 30 seconds while the person walks, and takes the middle value of the last fifteen measurements. The middle one is used because an average would be spoiled by a leap or a shop window. Measuring along the route matters too. A raw distance between two drifting positions is always too long, since errors to the side add to it whatever direction they have, and somebody creeping along a tall street at 0.5 metres a second would be credited with 0.8. In a check with 50 walks of ten minutes, the middle result was right to within 0.01 metres per second under both skies, and the worst single walk in a tall street was off by 0.25.

| Pace | Seconds from a 30 m ring to the stop | Ring for 21 s, open sky | Seconds it gives | Ring in a tall street | Seconds |
| --- | --- | --- | --- | --- | --- |
| 0.5 m/s | 60 | 10.5 m | 21 | 22 m | 44 |
| 0.7 m/s | 43 | 14.7 m | 21 | 22 m | 31 |
| 1.1 m/s | 27 | 23.1 m | 21 | 23.1 m | 21 |
| 1.4 m/s | 21 | 29.4 m | 21 | 29.4 m | 21 |
| 1.8 m/s | 17 | 37.8 m | 21 | 37.8 m | 21 |

The right-hand half shows the limit. A ring smaller than the accuracy of the positions is a ring that people walk past, so in a tall street slow walkers still hear their stories early, by ten seconds or twenty. For them a second remedy is at hand. The story is in passages, and the first one can be a prelude that is true anywhere in the street. After it, if the person is still further away than a dozen steps, the narrator waits, with a quiet musical bridge, and goes on when they arrive or after 20 seconds, whichever comes first.

Pace has two more uses. The map page can stop promising "2 hours": 5.1 km at 0.7 metres a second is 121 minutes of walking, with an hour of stories, and the app says "about 3 hours at your pace, with 9 benches on the way". And the end of the tour can be planned. If the custom house closes at 17:00 and will be reached at 17:20, that is worth saying at the market, where a short cut is still possible, and not at the locked door.

What must *not* follow the pace is the worst-case arithmetic of the next section. How often to look for the walker is decided by how fast somebody could be walking, for a person who has crept through the old town may be running for a bus a minute later.

## Saving the battery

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

The reasoning is a worst case. A rough position may be 100 metres out, and a brisk walker covers 3 metres a second. With the nearest unplayed stop 600 metres away, the gap to its entry ring is 570 metres and the precise zone starts 150 metres before that ring. Subtract the 100 metres the reading might be wrong by, and at least 320 metres remain, which takes at least 107 seconds. So the next rough check is due in 107 seconds. At 300 metres the sum gives under 10 seconds, and the floor of 10 seconds applies, so the app does not ask the system for positions every second. Within 180 metres of a stop, positions are precise. Figure 13 follows the checks as a walker approaches the next stop.

![A bar from 600 metres down to the stop. Rough checks come at 600, 451, 371, 329 and 306 metres, then every 10 seconds, until precise positions take over at 180 metres; the story starts at 30 metres](10-watch-plan.svg)
<p align="center">Figure 13: Rough checks come closer together as the next stop nears</p>

The plan follows *unplayed* stops. Once the bridge story starts, the bridge no longer counts, and the next stop is 600 metres away, so the app drops back to rough positions while the person stands and listens. Across a two-hour tour of 20 stops, precise positions are needed for about two minutes per stop, some 40 minutes in all. That was the sum behind the battery table's right-hand column.

### The estimate meets the town

The rehearsal counts the seconds for which `watchPlan` asked for precision. At 1.4 metres per second a walk takes 111 minutes, and satellites are on for 94 of them, not 40.

The sum was right for a tour laid out like a string of beads, where the next stop is 250 metres off and no other is near. The River Quarter goes to and fro. Nearly everywhere in the old town some unplayed stop lies within 180 metres in a straight line, in the next lane or the one after, and the plan cannot put the satellites away. So a formula that looked good on paper saves a fifth of the satellite time and not the two thirds it promised, in the very kind of town where tours are made.

The repair comes from looking at what the walker is doing for most of those minutes. She is standing still and listening. The guide never interrupts a story, so while one plays there is nothing that a precise position could decide. If a story has 150 seconds left, the app can ask for one rough position after 130 and go back to precision for the last 20. In the listing this is the switch called `resting`.

| | Satellites, minutes | Satellites | Rough positions | Sound, screen, baseline | Total |
| --- | --- | --- | --- | --- | --- |
| Precise all the time | 120 | 10% | | 5.5% | 15.5% |
| By distance alone | 94 | 7.9% | 0.3% | 5.5% | 13.7% |
| By distance, and resting while a story plays | 50 | 4.2% | 1% | 5.5% | 10.7% |

The last row is close to the first guess, by a different road. (The minutes are results of the rehearsal; the rates are the illustrative ones from the first table.) What the rest costs is a little freshness: when a story ends, the guide needs a few seconds to find the walker again, and one stop more in five walks is missed.

And the Okafors? At 0.7 metres per second the walk lasts 162 minutes, 96 of them with satellites, and the total comes to about 15%. The slow walker pays more for the same tour, at the end of a longer day, and with a phone that may be older. The target in the requirements said "a two-hour walk", and so it hid them. It should read "any walk in the catalogue, at any pace".

### Areas the system watches

Ask the system to wake the app when someone enters an area around each stop. Both major platforms can watch areas on the app's behalf at almost no cost, with limits: iOS watches at most 20 areas per app, and Android 100. The system also reports a crossing only once the person is clearly over the edge. Apple's guide speaks of a cushion beyond the boundary and at least 20 seconds on the other side; Android's says to expect up to two minutes, more in the background, and recommends a radius of 100 to 150 metres at least. So areas around stops should be large, a couple of hundred metres, to wake the app in time to switch to precise positions; they are a wake-up call, not the trigger.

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

A 20-stop tour fits within iOS's limit, but a person with two tours of the same city does not, so the app watches the nearest unplayed stops and chooses again each time it wakes. Having the system start an app that is not running needs the strongest location permission, "always", on iOS, and Android asks for background location before it will watch an area at all. Many people refuse it, so areas are a bonus: without them, the app stays in the rough mode, checking every few minutes. Under iOS's approximate location, watching areas does not work at all.

### The cheap position needs a network

"Rough positions from Wi-Fi and phone masts" sounds like something a phone does alone. It hears the names of networks and masts, but to turn names into a place it needs a map of them, and that map is mostly not on the phone. Android's page about watched areas says it openly: the service relies on the network location provider, which needs a data connection, and without one the alert may never come.

Now read the requirement again: "abroad, no data plan". The person whom the whole offline design is for is the one whose cheap positions may not arrive, or arrive an hour old. The team found out on a test walk with mobile data switched off, when a phone on the river bank sat in the rough mode for eleven minutes and received nothing.

So the rule of the last section needs a guard. If a rough position is overdue by more than half its interval, the app takes a single precise one instead, and goes on in this way: one satellite reading every minute or two, and off again. It is dearer than a rough position and far cheaper than leaving the satellites on. The stretch from 600 metres to the precise zone, in Figure 13, takes four such readings and then one every ten seconds, where the satellites may as well stay on. And what the user interface promises must be tested with the network off, not merely weak. Many phones that seem to manage offline are living on what they fetched at the hotel.

### Showing it openly

The person has started this activity and expects it to continue, so show it openly on the lock screen, with pause and skip. The platforms support this: an app that started location updates in the foreground, with the background location capability, may continue while the screen is off, and the system shows an indicator. On Android the walk is a foreground service with the types for location and for media playback, started while the app is on the screen, since without a further permission a location service may not be started from the background. Stopping the tour stops everything.

## Sound with manners

Lower the volume or pause when navigation speaks, a call comes in or the headphones are pulled out. When a call ends, go back a few seconds before continuing. Support the buttons on headphones, because the phone is in a pocket.

One refinement matters for stories. Music can be made quieter under a navigation prompt, but speech under speech is unintelligible. An app can tell the system that it plays spoken words, and the system will then ask it to pause rather than lower its volume when another app speaks, and tell it when to carry on. On iOS this is the audio session's mode for spoken audio. On Android it is the content type for speech, which exempts the app from having its volume lowered automatically and leaves it to pause by itself. The rules for what to do with each interruption belong in one place:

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

The Lindqvists need one exception. They *want* the loudspeaker, so for them there are no headphones to be pulled out. The app notices at the start of a walk that the sound goes to the speaker, asks once, "Play aloud for everyone?", and remembers the answer until the walk ends. What must never happen is a change from ears to speaker that nobody asked for. Both platforms tell an app when it is about to happen: Android sends every player a message that the sound is becoming noisy, and iOS reports that the old device is no longer available.

### Begin again at a thought

Two, three and five seconds are the numbers of a developer. They land in the middle of words. The recordings are already cut into passages, so the narrator can do better. `resume` in `Cues` goes to the last beginning of a passage that lies at least so many seconds back.

Take the German bridge story, whose passages begin at 0, 28, 59, 92, 128, 156 and 182 seconds, and a call at second 95. Five seconds back is second 90, and the last beginning before it is 59. That repeats 36 seconds, which is too much. So passages need finer marks inside them, at sentences, and the studio's software finds those by itself from the silences. With sentences at 92, 88 and 83, the story goes back to 88. The general point is that a pause has two lengths, how long it lasted and how much was forgotten, and they grow together. After a prompt of three seconds the sentence is enough. After a call of ten minutes the passage is right, and after the ice cream, the beginning of the story with a question: "Shall I start the market again?"

## Two reasons for silence

`Narrator` keeps one reason for its silence, the strongest. That is a neat design, and it has a hole that the table of reasons does not show.

A prompt is speaking, "In 200 metres, keep left," when a call comes in. The call is stronger and takes the place of the prompt. The person glances at the name and declines the call, all in two seconds. The call has ended, the reason stored is the call, so the story goes on, and the prompt is *still speaking*. Two voices, neither understood.

![Three lanes over time: a prompt that lasts from second 2 to second 8, a call from second 4 to second 6, and the story. With one stored reason the story starts again at second 6 and talks over the prompt for two seconds. With all reasons stored it starts at second 8](10-two-reasons.svg)
<p align="center">Figure 14: The stronger reason ended first, and the weaker one had been forgotten</p>

Nobody finds this by thinking about calls, and nobody finds it by thinking about prompts. The number of orders is small enough, though, to try them all. Seven things can happen: a prompt begins or ends, a call begins or ends, the headphones come out, the person presses pause, the person presses play. The next listing plays every possible order of a given length, and knows at each moment whether a call or a prompt is really on.

```swift
enum Happening: CaseIterable { case promptBegins, promptEnds, callBegins, callEnds, unplugged, personPauses, personPlays }

/// Plays every possible order of `length` happenings, and counts those that end
/// with a voice over a call or a prompt, and those that end in needless silence.
func overlaps(length: Int, withFloor: Bool) -> (orders: Int, voiceOver: Int, needless: Int) {
    var result = (orders: 0, voiceOver: 0, needless: 0)
    func go(_ left: Int, _ narrator: Narrator, _ floor: Floor, _ playing: Bool, call: Bool, prompt: Bool, hushed: Bool) {
        if left <= 0 {
            result.orders += 1
            let speaks = withFloor ? playing : narrator.isPlaying
            if speaks && (call || prompt) { result.voiceOver += 1 }
            if !speaks && !call && !prompt && !hushed { result.needless += 1 }
            return
        }
        for event in Happening.allCases {
            var n = narrator, f = floor, p = playing, c = call, m = prompt, h = hushed
            switch event {
            case .promptBegins: guard !m else { continue }; m = true; n.pause(.spokenPrompt, at: 60); f.hold(.spokenPrompt); p = false
            case .callBegins:   guard !c else { continue }; c = true; n.pause(.call, at: 60); f.hold(.call); p = false
            case .promptEnds:   guard m else { continue }; m = false; _ = n.ended(.spokenPrompt); if f.release(.spokenPrompt) { p = true }
            case .callEnds:     guard c else { continue }; c = false; _ = n.ended(.call); if f.release(.call) { p = true }
            case .unplugged:    h = true; n.pause(.headphonesOut, at: 60); f.hold(.headphonesOut); p = false
            case .personPauses: h = true; n.pause(.byPerson, at: 60); f.hold(.byPerson); p = false
            case .personPlays:  h = false; n.play(); p = f.play(granted: !c && !m)
            }
            go(left - 1, n, f, p, call: c, prompt: m, hushed: h)
        }
    }
    var narrator = Narrator()
    narrator.start("bridge")
    go(length, narrator, Floor(), true, call: false, prompt: false, hushed: false)
    return result
}
```

| Happenings in a row | Possible orders | Ending with a voice over a call or a prompt | The same with `Floor` |
| --- | --- | --- | --- |
| 1 | 5 | 0 | 0 |
| 2 | 25 | 2 | 0 |
| 3 | 125 | 16 | 0 |
| 4 | 625 | 88 | 0 |
| 5 | 3,125 | 490 | 0 |
| 6 | 15,625 | 2,558 | 0 |

One order in six goes wrong. Two different faults are mixed in there. One is the story above, which needs three happenings. The other needs only two: a call begins, and the person presses play. The narrator obeys at once and forgets the call. On a real phone the system will most likely refuse the sound, and then the narrator believes that it is speaking while nothing can be heard, which is no better.

The cure is to keep *all* the reasons.

```swift
/// Every reason for silence that holds at this moment. The story may go on
/// when the last of them has gone.
struct Floor {
    private(set) var reasons: Set<Pause> = []
    var maySpeak: Bool { reasons.isEmpty }

    mutating func hold(_ reason: Pause) { reasons.insert(reason) }

    /// A call or a prompt has ended. True if that was the last reason.
    mutating func release(_ reason: Pause) -> Bool {
        guard reason == .call || reason == .spokenPrompt else { return false }
        return reasons.remove(reason) != nil && reasons.isEmpty
    }

    /// The person pressed play, and the system was asked for the sound. If it
    /// was granted, whatever we still held against it was out of date.
    mutating func play(granted: Bool) -> Bool {
        if granted { reasons = [] } else { reasons.subtract([.byPerson, .headphonesOut]) }
        return granted
    }
}
```

A set replaces the strongest reason. Each cause takes back only its own. The story may go on when the set is empty, and the question which of two reasons is stronger never arises, so the numbers for strength are not needed any more. `Narrator` remains the owner of the story and the position; `Floor` decides whether it may be heard.

`play` deserves a second look, because it settles a problem that the platforms themselves admit to. An interruption has a beginning, which is reported, and an end, which sometimes is not. Apple's documentation says that the system cannot always deliver the end, and the newest version of iOS replaces the old pair of messages by one that no longer depends on it. An app that waits for the missing message is silent for the rest of the tour, and Nadia puts it down to a flat battery. So when the person presses play, the app asks the system for the sound. If the system grants it, there cannot be a call, whatever the set says, and every reason held against the story was out of date. If it refuses, the call is real; the person's wish is remembered by removing their own pause, and the story goes on when the call ends.

The guide does the same before it starts a story by itself: it asks for the sound, and believes the answer more than its own records. The permission of the system is a fact. A flag in the app is a memory of one.

Exhaustive trying is worth remembering as a method. It works whenever the happenings are few and the rules are pure functions, and it needs no imagination. The two faults had been in the code for as long as the table of reasons, which had been read by several careful people.

## Four races in a pocket

Chapter 4 drew races between a phone and its server. A tour has races as well, all of them inside one phone.

### The thumb and the guide

At the well, the person opens the list and taps *Play* beside the guildhall, because they can see it already. In the same second the guide decides that they have reached the well. Two stories start.

![Two timelines. In the upper one, a tap on guildhall and the guide's arrival at the well both go straight to the player, and the well replaces the guildhall after half a second. In the lower one both pass through one desk, which gives the tap precedence and puts the well on a list for later](10-thumb-and-guide.svg)
<p align="center">Figure 15: Both roads must lead through one door, and the person has right of way</p>

Every start has to go through one place that handles one request at a time, an actor in Swift or a single thread. That prevents the crash but not the insult, in which the person's choice is played for half a second and then replaced. So the door needs a rule as well: what a person asked for is never replaced by something the app thought of. The well goes on the list of stories to come. When the guildhall has ended, and the walker is still at the well, it plays; otherwise it stays in the list, unplayed.

### The wake and the ten seconds

The app was stopped on the long stretch by the river, and an area around the market wakes it. Apple's guide to region monitoring gives an app in this position around ten seconds. In that time it has to read the saved walk, find the package, start the precise positions, take the audio session, and work out that the walker is not yet near enough to play anything. If the first position needs twelve seconds, it is suspended again before it arrives, and it cannot count on being woken a second time for the same area.

The order of the work decides. First start whatever gives the app the right to stay, the location session or the service, and only then do things that take time. Reading a manifest of 881 entries can wait. Everything the first second needs, namely the walk, the next stop and its two distances, is kept in the saved walk itself.

### The tidy-up and the last story

Version 8 of the tour has been waiting since noon. The walker presses *Finish* while the lantern story is still playing, `endWalk` switches to version 8, and the tidy-up deletes every file that no installed version names. One of them is the old lantern story, which is being read at that moment.

What happens next depends on details. A file that is held open can often still be read after it has been deleted. A player that opens it anew after a pause finds nothing. That kind of difference passes every test and turns up in one crash report in a thousand. The rule is to give the deletion a delay with a meaning: tidy up at the next *start* of the app, before anything has been opened, and never at the end of a walk.

### The other phone's headphones

Nadia's headphones are paired with her phone and with her tablet, which is in the hotel or, on the last day, in her bag. A message arrives on the tablet, and the headphones turn to it. To the phone this looks like headphones that have been pulled out, so the story pauses, which is right. Four seconds later they come back. By the rules of `Narrator` the story stays silent, since only the person may undo that pause.

Here the rule and the experience part company. The person did nothing, and presses play three times in ten minutes. The team looked at the log of its own test walks and found that a return within ten seconds had almost always been a device changing its mind. So the rule received a clause: if the *same* headphones come back within ten seconds, and the story had been playing, it goes on, three seconds earlier. If other headphones come, or a loudspeaker, it waits. No table drawn up at a desk would have contained that line.

## A walk without looking

Put the phone in a drawer, face down, and do everything the app offers with a voice in your ear. That is Ines's normal use of it, and an instructive afternoon for a team.

An audio tour looks like the ideal product for somebody who cannot see. It is not one by itself. The first script was full of "look up", "the red one" and "as you can see", and the app was silent about precisely the things a sighted walker reads from the map: how far, which way, how much is left. Three groups of changes came out of the drawer.

**Two voices, one ear.** The screen reader speaks, and so does the story. When Ines moves her finger over the *Pause* button, the reader says "Pause, button" across the narrator's sentence, and she catches neither. A screen reader can lower other sounds while it speaks, which is no help with speech, as "Sound with manners" explained. Three measures remove most of the clashes. During a story the app announces nothing by itself, since anything it has to say can wait for the gap. A button that starts a story is marked as such; iOS has a trait for controls that start media, so that the reader does not talk over the first words. And all that is needed during a story, stopping and going on, works from the headphones without touching the screen.

**The order of reading.** A screen reader goes through a page from the top. If the map comes first, it reads twenty pins aloud before it reaches the one sentence that matters. So the sentence from `face` is the first element and the button the second. The map is one single element with a spoken summary, "Map: the market is ahead, about 150 metres", and whoever wants the pins can open them. The list of stops has the distance in each row, and the route is available as a list of directions. No information exists only as a picture.

**Sounds that are not words.** Words are slow. A short falling pair of tones for "you are leaving the route" and a rising one for "a story is about to start" reach the listener in half a second and can be understood under traffic. The phone can also vibrate, in one pattern for each. There are four signals and no more, for nobody learns a fifth. The evening-before trial plays all of them.

| Signal | Sound | Vibration | When |
| --- | --- | --- | --- |
| A story is about to begin | Two rising tones | One long | One second before the first word |
| You have left the route | Two falling tones | Two short | Before the spoken remark |
| Paused, or going on | A click | One short | At every press |
| All is well | One soft tone | None | After six minutes of silence |

Then there is the writing. "Look up at the red gable" becomes "The gable above you is red, and shaped like a staircase; people here call it the ladder". The sighted walker loses nothing, and Ines gains the gable. Of all the changes this was the cheapest, and she says that it is the one she notices.

What the app must not do is lead her. She asked for it, and the answer was no. An accuracy of twenty metres does not know which side of the road she is on, and a voice that says "cross here" would be believed. The app says so once, in the introduction, in a sentence that a lawyer did not write: "I know the stories and roughly where you are. I do not know about the traffic, the kerbs or the roadworks. Your cane does."

### Everything heard can be read

The other half of the target is somebody who cannot hear, or is in a street too loud for hearing. For every story there is a transcript, and since the passages have start times, the screen shows the current one in large type and moves on with the voice. Without the voice, the person turns the passages by hand. The text grows with the system's type size, up to the largest setting, at which a passage may fill three screens. And text over a photograph is no way to save space: the contrast that Apple's guidelines ask for, 4.5 to 1 for ordinary text, has to hold in July at noon, with sunglasses.

Fingers count as well. Apple recommends controls of at least 44 by 44 points and Google at least 48 by 48 density-independent pixels. For a person who walks, has gloves on or trembling hands, that is the lower end. The *Pause* button of the River Quarter covers the bottom third of the screen, and nobody has ever complained that it was too big.

## Without steps

Between the pharmacy and the lookout stand sixty-four steps. For Tomasz the tour ended there, and he had not been told. The remedy has three parts, of which the software is the smallest.

**Somebody has to look.** Whether a street can be used with a wheelchair is not in the map's lines. It depends on details: a step at a shop corner, a slope, a pavement that narrows to 80 centimetres behind a lamp-post, a kerb. British guidance on inclusive streets gives useful orders of size: gradients of at most 1 in 20, with 1 in 12 as the absolute limit, a clear width of 2 metres, 1.5 as a minimum and 1 metre for a short obstacle, and dropped kerbs flush with the road. The open map has fields for much of this, for steps, kerbs and wheelchair access. The page describing the last one makes a point that matters for software. There is *no default value*. A street without the field has not been declared passable, and it has not been declared impassable. Nobody has looked.

```swift
/// A stretch of street between two places. Nil means that nobody has looked.
struct Stretch {
    let from: String
    let to: String
    let metres: Double
    var steps: Int? = 0
    var slope: Double? = 2      // per cent, at its steepest
    var width: Double? = 2      // metres, at its narrowest
    var seat = false            // somewhere to sit at the far end or on the way
}

struct Needs {
    var steps = 0               // the most steps in one place
    var slope = 5.0
    var width = 1.0
    var doubt = 3.0             // a metre nobody has checked counts as this many
}

struct Way: Equatable {
    var places: [String]
    var metres: Double
    var unchecked: Double       // how many of those metres nobody has looked at
}

/// The shortest way that somebody with these needs can use, or nil. Stretches
/// known to be impossible are left out; unknown ones are used with reluctance.
func way(from start: String, to goal: String, over stretches: [Stretch], for needs: Needs) -> Way? {
    var open: [(cost: Double, way: Way)] = [(0, Way(places: [start], metres: 0, unchecked: 0))]
    var done: Set<String> = []
    while let nearest = open.indices.min(by: { open[$0].cost < open[$1].cost }) {
        let (cost, soFar) = open.remove(at: nearest)
        let here = soFar.places.last!
        if here == goal { return soFar }
        guard done.insert(here).inserted else { continue }
        for s in stretches where s.from == here || s.to == here {
            if let steps = s.steps, steps > needs.steps { continue }
            if let slope = s.slope, slope > needs.slope { continue }
            if let width = s.width, width < needs.width { continue }
            let unknown = s.steps == nil || s.slope == nil || s.width == nil
            let there = s.from == here ? s.to : s.from
            open.append((cost + s.metres * (unknown ? needs.doubt : 1),
                         Way(places: soFar.places + [there], metres: soFar.metres + s.metres,
                             unchecked: soFar.unchecked + (unknown ? s.metres : 0))))
        }
    }
    return nil
}

/// The hill at the end of the old town, as surveyed for the River Quarter tour.
let hill = [
    Stretch(from: "pharmacy", to: "steps", metres: 250),
    Stretch(from: "steps", to: "lookout", metres: 120, steps: 64, slope: nil),
    Stretch(from: "steps", to: "school gate", metres: 90, slope: nil, width: nil),
    Stretch(from: "school gate", to: "lookout", metres: 160, slope: 4),
    Stretch(from: "pharmacy", to: "tram stop", metres: 180, seat: true),
    Stretch(from: "tram stop", to: "cemetery lane", metres: 220, slope: 5, seat: true),
    Stretch(from: "cemetery lane", to: "lookout", metres: 190, slope: 4.5, seat: true),
    Stretch(from: "tram stop", to: "lookout", metres: 210, slope: 11),
]
```

**Unknown is a value of its own.** That is why the three properties in `Stretch` can be `nil`. A program that reads "nothing recorded" as "no steps" sends someone into a staircase. One that reads it as "impassable" reports that there is no way at all, in every town where nobody has finished the survey. `way` uses an unknown stretch, reluctantly: each of its metres counts as `doubt` metres, so a checked detour is preferred up to three times the length, and the result says how many metres are unchecked.

![A small network of streets from the pharmacy up to the lookout. The direct way has 64 steps and is crossed out. A dashed lane past the school gate is marked as not checked. The way by the tram stop and Cemetery Lane is longer, with gentle slopes and three seats, and is drawn as the chosen way. A steep street between the tram stop and the lookout is crossed out at eleven per cent](10-without-steps.svg)
<p align="center">Figure 16: Four ways up the hill. The longest is the only one that can be promised</p>

| Who asks | Way | Metres | Unchecked |
| --- | --- | --- | --- |
| Somebody who takes stairs | By the 64 steps | 370 | 120 |
| No steps, slopes up to 5%, doubt 1 | Past the school gate | 500 | 90 |
| The same, doubt 3 | Tram stop and Cemetery Lane | 590 | 0 |
| The same, slopes up to 4% | Past the school gate | 500 | 90 |
| Slopes up to 1% | None | | |

(The first row counts 120 metres as unchecked because nobody has measured how steep the stairs are. It does not matter to anybody who takes them.) With a doubt of 1 the function chooses the shorter lane past the school gate, of which nobody knows how wide it is or how steep. With 3 it takes 90 metres more and can vouch for all of them. The fourth row is interesting for its honesty: to somebody who can manage only gentle slopes, the app says, "There is one way, 500 metres, and we have not checked 90 of them. A kerb or a narrow place is possible there." Then a person decides who knows their own chair, arms and day.

**A place to sit is part of the route.** The same British guidance gives recommended limits for distances without a rest: 150 metres for wheelchair users and for people with impaired vision, 100 for people with other difficulties in walking, and 50 for those who use a stick. Mr Okafor walks with a stick. For him a route of 590 metres with three seats may be easy and one of 370 without any impossible.

```swift
/// The longest part of a way without a seat, for people who must rest.
func longestWithoutSeat(_ way: Way, over stretches: [Stretch]) -> Double {
    var longest = 0.0, sinceSeat = 0.0
    for (a, b) in zip(way.places, way.places.dropFirst()) {
        guard let s = stretches.filter({ ($0.from, $0.to) == (a, b) || ($0.from, $0.to) == (b, a) })
            .min(by: { $0.metres < $1.metres }) else { continue }
        sinceSeat += s.metres
        longest = max(longest, sinceSeat)
        if s.seat { sinceSeat = 0 }
    }
    return longest
}
```

The way by the tram stop has 220 metres at most between two seats, still more than four times the 50 recommended. The one past the school gate has 500. The tour page shows this figure beside the length, for some people will look at it first.

**Everything has an age.** A survey is true on the day it was made. Then come roadworks, a lift out of service, a café with tables on the pavement. So each stretch carries the date of its last check, the tour page says "surveyed in May", and one press during the walk, *I can't get through here*, saves a note with the stretch and no name. Three such notes from different days put the stretch at the head of the writers' list. The lift at the ropewalk station is a special case, for the city publishes its state; the evening-before check fetches it with the notices, and shows its age like everything else that was fetched.

Tomasz now gets a variant of the tour that leaves out the steps and tells the story of the staircase from the tram stop, from where it can be seen, all of it, better than from any step. It turned out to be the variant that the Okafors took as well, and the Lindqvists on the second day, with a pushchair. The team had planned it as an exception, for one customer in a hundred. One walk in four now uses it. The name helped. It is not called "accessible route" but "the way without steps".

## If location is refused

The app is still useful. Show the list and the map, and let people press play at each stop. Explain once what automatic playing would add, and do not ask again and again. If only approximate location is granted, the map shows a rough circle and the guide never triggers, because a rough reading never passes its 40-metre accuracy check; the app says so plainly rather than silently failing.

There are now more shades between yes and no than there were a few years ago. A person may allow location once, only while the app is in use, or only roughly, and the newest Android has a button that grants a precise position for the moment. For a tour, "while in use" is the right thing to ask for and entirely sufficient, as long as the walk is shown openly and begun on the screen. The button for the moment suits a different feature, "Which stop am I at?", in the walk by hand. It gives those who refuse the rest exactly one position, at the time they want one.

Walking by hand is also the best rehearsal of the emergency. Every fault in this chapter, the tunnel, the narrow lane, the phone that lies about its accuracy, ends at the same place: a list, sorted by where the walker probably is, with a large *Play* beside each stop. If that list is good, no failure of the clever part ruins an afternoon.

## Counting without watching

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

### The twenty-first walk

"At least 20" sounds safe, and it has a leak that has nothing to do with software. A writer looks at the French figures for the mill on Tuesday evening: 20 walks, 15 heard to the end. On Wednesday evening she looks again: 21 walks, 15 heard to the end. One person walked the tour in French on Wednesday, and did not finish the mill. If her French cousin was in town on Wednesday, she now knows something about him that he did not tell her.

Neither table reveals anything. Their *difference* does. A threshold protects a single publication and not a series of them. The simplest cure is never to publish a step smaller than the crowd.

```swift
struct StopCount: Equatable {
    var walks = 0
    var finished = 0
}

/// Figures for the writers. New walks are held back until there are enough of
/// them to be added in one go, so that no two reports differ by one person.
struct CountDesk {
    let crowd: Int
    private(set) var shown = StopCount()
    private var waiting = StopCount()

    init(crowd: Int) { self.crowd = max(1, crowd) }

    mutating func add(finished: Bool) {
        waiting.walks += 1
        waiting.finished += finished ? 1 : 0
        guard waiting.walks >= crowd else { return }
        shown.walks += waiting.walks
        shown.finished += waiting.finished
        waiting = StopCount()
    }
}
```

`CountDesk` holds new walks back until 20 have gathered, and then adds all of them at once. So any two reports differ either by nothing or by at least 20 walks. Fifty walks a day in four languages are about 12 per language, and new figures appear every second day or so, which is often enough for people who re-record a story twice a year.

It is good protection against curiosity, and it is worth saying what it does not do. If somebody sends in 19 invented walks, the twentieth is exposed. If all 20 skipped the prison, the report says so about each of them. And slicing the same walks by language, day, version *and* stop produces small groups again by the back door, so the writers' tool offers fixed tables and no free filters. For a tour publisher this is proportionate. For figures about health it would not be, and there are stronger methods, which add noise on purpose, and a literature about them.

Two details make the counts right in the first place. The report carries a random identifier, made for this one report, so that a second sending after a lost answer is recognised, as in Chapter 4; it is thrown away with the report. And a walk that never ended is sent as well, on the next start of the app, since "stopped after the clock" is the most valuable line of all. A tool that hears only from people who reached the lantern will conclude that everyone does.

## Three other journeys

The engine of the River Quarter takes positions and returns stories. That sounds general enough to carry over to anything that moves. Three requests that reached the publisher in one year show what does carry over and what breaks.

### The little railway

A narrow-gauge steam railway runs 14 kilometres along a river valley, 50 minutes each way. (It is invented, as are the next two.) The volunteers who run it would like the passengers to hear the story of the valley on their own phones, in their own language. The River Quarter's engine is there already. Can it ride a train?

Most of it can. The package, the shelf, the narrator and the counts do not care how the listener moves. Three things change.

**Nobody stops.** A walker who is told about a red door stands in front of it. A train passes a waterfall that is in view for six seconds, and the story has one sentence that must fall into those six: "Now, on the river side: the Maiden's Leap." The question is no longer *whether* somebody has arrived but *when they will*, because the story leading up to the sentence takes 40 seconds and has to begin before.

**Left and right are hopeless.** Half of the passengers sit facing backwards, and in the afternoon the train returns. The writers found the solution on the first ride: the valley has a river side and a mountain side, all day and in both directions.

**All passengers are at the same place.** If a hundred people hear the same sentence, a hundred phones need not each find out where the train is. More about that below.

#### When to begin talking

The train usually runs at some 6 metres per second, on some days 4.5 and on others 7, and one time in three it is held at the signal before the bridge for anything up to a minute and a half. Three rules were proposed.

```swift
enum Timing: CaseIterable { case byPlace, byArrival, inTwoParts }

/// A train nears a view. The story talks for `lead` seconds and then says "now,
/// on your left". Returns how many seconds late that sentence is (early is
/// negative), and how long the listener sat in silence before it. The train
/// runs at about 6 m/s, and one time in three it is held at a signal.
func nowOnYourLeft(_ timing: Timing, lead: Double = 40, seed: Int) -> (late: Double, silence: Double) {
    var dice = Dice(seed: seed)
    let view = 1_500.0
    let usual = Double.random(in: 4.5...7, using: &dice)
    let signal = Double.random(in: 0..<1, using: &dice) < 1.0 / 3 ? Double.random(in: 900..<view, using: &dice) : nil
    let held = Double.random(in: 20...90, using: &dice)
    var at = 0.0, speed = usual, now = 0.0, waited = 0.0
    var began: Double?, said: Double?, seen: Double?
    while said == nil || seen == nil {
        let halted = signal.map { at >= $0 && waited < held } ?? false
        if halted { waited += 1 } else {
            speed = min(8, max(3, speed + 0.2 * dice.bell() + 0.05 * (usual - speed)))
            at += speed
        }
        if seen == nil && at >= view { seen = now }
        let arrival = (view - at) / speed           // seconds, if it goes on like this
        if began == nil {
            switch timing {
            case .byPlace:    if at >= view - 6 * lead { began = now }
            case .byArrival:  if arrival <= lead { began = now }
            case .inTwoParts: if arrival <= lead + 10 { began = now }
            }
        } else if said == nil && now - began! >= lead {
            if timing != .inTwoParts || at >= view { said = now }
        }
        now += 1
    }
    return (said! - seen!, said! - began! - lead)
}
```

| Rule | "Now" within 3 s, of 2,000 rides | More than 10 s early | More than 3 s late |
| --- | --- | --- | --- |
| Begin at a fixed place, 240 m before the view | 733 | 497 | 324 |
| Begin when the train should arrive in 40 s | 1,142 | 265 | 247 |
| Tell the story, wait, say "now" at the view | 1,999 | 0 | 1 |

Beginning at a fixed place assumes one speed, and little more than a third of the rides have it. Estimating the arrival from the speed is better, and still fails whenever the train changes its mind after the story has begun. With the signal, the passengers hear about a waterfall "now, on the river side" and look at a stationary goods wagon for a minute. No estimate can prevent that. At the moment the story starts, the halt has not happened yet.

The third rule gives up predicting. The recording is cut in two at the sentence that matters. The first part starts a little too early on purpose, ten seconds, and when it is over the narrator waits, with a quiet run of music, until the train is there. Then comes the "now".

![Three timelines of one ride with a halt at a signal. In the first, the story starts at a fixed place and says now while the train is still standing at the signal. In the second, the story starts by the estimated arrival and still speaks too early. In the third, the first part ends, music fills the halt, and the second part begins at the moment the waterfall comes into view](10-railway.svg)
<p align="center">Figure 17: The halt happens after the story has begun, so only a story with a joint in it can react</p>

What it costs is silence: 11 seconds between the two parts in the middle case, 58 seconds in one ride out of ten, and nearly two minutes at worst. So the music has to be written to be extended, in loops of eight bars. If the wait exceeds 30 seconds, the narrator has a spare sentence for it: "We are waiting for the signal. The crew can tell you which goods train it is." Volunteers recorded that one themselves.

**The lesson for the walkers.** The River Quarter took the joint back with it. A slow walker who is given the prelude early, and the story when he arrives, is being treated like a train at a signal.

#### A hundred phones, one train

Twice in the 14 kilometres the line passes through a tunnel, and in the cutting before each, satellites are few. A passenger's phone can bridge that with the speed it had before. But there is a better source. A small box in the guard's van, with an aerial on the roof and a wheel sensor, knows the position to within a few metres. It can call out one number, metres from the station, over short-range radio, several times a second. The phones only listen. They need no location permission from anyone, they use hardly any battery, and all of them say "now" at the same time, so that a whole carriage turns its head at once.

The box is a new thing that can break, so a phone that has heard nothing from it for 20 seconds falls back to its own satellites, and says nothing about it. And the download happens at home or at the station, where a sign gives the size, for the valley has no signal whatever. The volunteers printed the sign larger after the first weekend.

### Eighty-four roses

A botanical garden has a rose garden with 12 beds of seven named roses each, and a gardener who can tell a story about every single one. He would like visitors to walk up to a rose and hear him.

The interview answer is ready to hand: rings, hysteresis, distances. Do the sum before you believe it. The roses in a bed stand 2.5 metres apart and the beds 8 metres. Under the open sky of the garden, with the error of 4 metres in each direction that this chapter has used for a river bank, how often is the nearest rose the right one?

```swift
/// Twelve beds in a row, 8 metres apart, each with seven roses 2.5 metres apart.
/// Somebody stands at a rose. How often is the nearest rose to the position the
/// right one, and how often is at least the bed right?
func nearestRose(spread: Double, trials: Int, seed: Int) -> (rose: Double, bed: Double) {
    var dice = Dice(seed: seed), rose = 0, bed = 0
    for _ in 0..<trials {
        let row = Int.random(in: 0..<12, using: &dice), plant = Int.random(in: 0..<7, using: &dice)
        let north = Double(row) * 8 + spread * dice.bell(), east = Double(plant) * 2.5 + spread * dice.bell()
        let seenRow = min(11, max(0, Int((north / 8).rounded()))), seenPlant = min(6, max(0, Int((east / 2.5).rounded())))
        if seenRow == row { bed += 1 }
        if seenRow == row && seenPlant == plant { rose += 1 }
    }
    return (Double(rose) / Double(trials), Double(bed) / Double(trials))
}
```

| Error in each direction | The right rose | At least the right bed |
| --- | --- | --- |
| 4 m | 25% | 71% |
| 2 m | 52% | 96% |

One time in four. Even with positions twice as good as a phone usually delivers, it would be a toss of a coin, and the gardener would be talking about the Damask while the visitor smells the Bourbon. No amount of cleverness fixes this. The precision asked for, one metre, is finer than the instrument.

So one asks what the position is still good for, and what else there is. The position is good for the bed, more or less. The visitor is good for the rose: she is standing in front of it, and it has a label. If the label carries a number, she can type it.

#### Numbers that forgive

Three digits on a label, read in the sun, typed with one thumb while the other hand holds a child. People mistype. If the roses were numbered 1 to 84, a slip would nearly always give another valid rose, and the gardener's voice would tell a fluent story about the wrong flower. The visitor might not even notice. Choose the numbers so that a slip leads *nowhere*.

```swift
/// Would one slip of the finger turn one label into the other: a wrong digit,
/// or two neighbours exchanged?
func oneSlipApart(_ a: [Int], _ b: [Int]) -> Bool {
    let wrong = a.indices.filter { a[$0] != b[$0] }
    if wrong.count == 1 { return true }
    return wrong.count == 2 && wrong[1] == wrong[0] + 1 && a[wrong[0]] == b[wrong[1]] && a[wrong[1]] == b[wrong[0]]
}

/// Three-digit labels, no two of them one slip apart. It stops at `count`, or
/// when no further label fits.
func labels(_ count: Int) -> [String] {
    var chosen: [[Int]] = []
    for number in 0..<1_000 where chosen.count < count {
        let digits = [number / 100, number / 10 % 10, number % 10]
        if !chosen.contains(where: { oneSlipApart($0, digits) }) { chosen.append(digits) }
    }
    return chosen.map { $0.map(String.init).joined() }
}
```

`oneSlipApart` covers the two commonest mistakes, a wrong digit and two neighbours exchanged. `labels` goes through the thousand possible numbers and keeps each one that is not a slip away from any it has already kept. The first are 000, 011, 022, 033, and it finds 85 before the numbers run out, one more than the garden needs. The last label it gives out for 84 roses is 984.

A thousand numbers, and room for only 85? There is a ceiling, and it is easy to see. Two labels that agree in their first two digits differ only in the third, which is a single wrong digit. So each pair of first digits can be used once, and there are a hundred pairs. The simple method reaches 85 of the possible 100. One of the exercises at the end reaches all of them.

Now a mistyped number is recognised as one, and the app can do better than an error message. It knows the bed, more or less. For "412", which is no label, it finds the three that are one slip away, 212, 414 and 432, sorts them by distance and asks: "Did you mean 414, the Damask in front of you?" Two weak sources, the position and the thumb, make a strong one, provided that they do not make the same mistakes.

#### What else was tried

| Idea | What happened in the trial week |
| --- | --- |
| A square code on each label, read by the camera | Works well, needs sight and a free hand, and the queue at the most famous rose was made longer by people aiming |
| Small radio beacons at each bed | Tell the bed apart, not the rose. Twelve batteries to change in the rain |
| Recognising the flower from a photo | Delightful in June. In March there are 84 thorny sticks |
| Typing the number | Works in every season, for everybody who can read the label or have it read |

The garden took the number and the square code together, on one label, with the number raised so that fingers can read it. The guide was switched off among the roses. It announces the bed, "You are at the old roses, beds one to four," and then it is quiet. Knowing where a technique does not fit is also a result.

### A tour in sign language

A deaf visitor asked the publisher a fair question. The transcripts were good, she wrote, but she reads the local language as a second one; her first is British Sign Language. Could the tour be signed?

It looks like one more language in the list. Every part of the design had to be looked at again.

**The language list was wrong.** British Sign Language is not English on the hands. It has a grammar of its own and is a different language from American Sign Language, although both countries write English. Sign languages have tags of their own in the same registry as all others, `bfi` for the British and `ase` for the American. `bestVoice` accepts them without a change, and there it makes a mistake that nobody had foreseen. For the wishes `bfi`, then `en-GB`, in a city without a signed tour, it returns the English *recording*. For her that is silence. So the profile has a second question, whether sound is of any use at all, and if it is not, the fallback is text. The order of languages and the kind of medium are two choices, and the first version had mixed them into one list.

**The size.** At an illustrative 1 megabit per second, which keeps hands and faces sharp, an hour of video is 3,600 megabits, or 450 MB. The requirement said 100. A quarter of the visitors in the trial did not have that much free space. Two things brought it down. The signer stands before a plain, still background, which compresses well, and at the size of a phone 0.6 megabits looked the same to the four deaf testers: 270 MB an hour. And the package became divisible. `stopsReady` had been written for a taxi at the door. Now it serves a phone that is nearly full: keep the next five stops, and fetch five more wherever there is Wi-Fi. "Everything on the phone before you leave" became "the next hour on the phone".

**The eyes are busy.** This is the deepest difference. Sound leaves the eyes free for the town. A signed story needs the eyes, and somebody who watches a screen while walking steps off the kerb. So a story must not start by itself at all. The phone vibrates, one long, the signal for a story, and the lock screen says, "The mill. Find a place to stand, then press." The video begins at the press. The rings are placed where one can stop, away from doorways and cycle lanes, and that is a survey of its own.

**Look here, look there.** A spoken story can say "see the third window" while the listener looks. A signed one has to break off for that. The signer says where to look, there is a pause of four seconds with a still picture of the window, and she goes on. The video follows the walker's eyes, and it became a third longer than the sound. Not one of the hearing team members had thought of that. The deaf director had, on the first morning.

| Part of the design | Sound | Signed video |
| --- | --- | --- |
| Starts | By itself, on arrival | On a press, after a vibration |
| Size for an hour | 29 MB | 270 MB |
| Screen | Off | On while a story runs, 80 minutes in all |
| Battery for the walk | About 11% | About 20% with the screen at 10% an hour |
| Interrupted by a call | Pause | Goes on, unless the call is a video call |
| Passages | Useful | Necessary, for looking up and back |

The battery exceeds the target, and no trick will change that, since a screen has to be lit to be seen. The honest answer was to say so on the tour page, offer the tour in two halves with a café in between, and recommend a power bank. A target is there to be missed knowingly at times.

The publisher recorded three tours in the end, in the cities whose deaf clubs had offered to help, and paid the clubs. It earns little. The vibration before a story, the list of places where one can stand and the next-five-stops download went back into the ordinary tour, where all walkers use them.

## When things go wrong

| Failure | How it shows | What the design does |
| --- | --- | --- |
| Download cut short | Files missing or fingerprints wrong | The background transfer resumes; `TourShelf` refuses a partial version; `stopsReady` says how far a first one goes |
| Phone full | Free space checked before downloading | Ask for the size plus 20%; offer to remove finished tours |
| System removes the app mid-walk | The walk state is found on the next launch | "Carry on with your walk?", from the same story and passage |
| Poor positions in narrow lanes | Many readings above 40 m of accuracy | The trigger is moved out of the lane, or the belief takes over; manual play is always one tap away |
| Rough positions do not arrive | A reading is overdue by half its interval | One precise reading instead |
| Battery below 15% | The system reports it | Switch to rough positions and manual play, and say so |
| A museum on the route is closed | Opening hours and notices | See the second exercise |
| The phone's time zone is wrong | Hours read in the phone's zone | Read opening hours in the city's zone, from `stops.json` |

A table like this is a list of the failures that somebody thought of. The next four were not on it. They are invented, but each is put together from parts that every team will recognise.

### The well that nobody heard

In April a new writer sent the stops of a hill town as a spreadsheet. The import tool read numbers with a point. Her computer wrote them with a comma, and in one row, which she had typed again by hand, `48,0716` became 48. The well of the hill town lay eight kilometres to the south, in a field.

`proofread` would have said so, "The well is 7961 m from the route." It had run, on the Monday. The row was retyped on the Wednesday, in the published tour, through a small form for "corrections of text".

The tour was walked for seven weeks. Nobody complained, because nobody knew that there was a well. It stood in the list with its *Play* button, and three people in a hundred pressed it. The writers' tool showed "well: started automatically, no data". The writers took "no data" to mean "too few walks, wait".

| Day | What was known | What it was taken for |
| --- | --- | --- |
| 1 | One row edited after proofreading | A small correction |
| 9 | "No data" for one stop out of 18 | The threshold of 20 walks |
| 30 | 400 walks, still "no data" | Nobody looked |
| 49 | A visitor asks why the well has no story | A bad signal by the wall |
| 50 | The writer opens the map, zooms out, and out again | |

The repair took a minute. The changes afterwards took a week. Proofreading now runs when a version is *built*, whichever door the change came in by, so no path leads round it. The tool distinguishes "fewer than 20 walks" from "400 walks, never started", and prints the second in red at the top. A count of zero is information, and usually the most urgent on the page. And the importer refuses a number that has a comma in it, instead of guessing.

### The phone that was always sure

In June the share of stories skipped within ten seconds rose from 4 to 6 per cent, everywhere a little. Nothing had been released. The writers suspected the heat.

What the counts did not contain was the model of the phone, for the privacy page promised so. A colleague at the support desk found it by reading twenty complaints in one sitting: "It told me about the theatre in the middle of the car park." Eleven people had mentioned their phone, and nine of them had the same new, inexpensive one. The team bought two and walked. Every reading of that model claimed an accuracy of 5 metres. In the open, in a lane, inside a shop, always 5.

Two of the chapter's defences live on that number, the limit of 40 metres and the allowance of the leap filter. With a constant 5 the first never works, and the second becomes strict, and after its patience has run out it accepts the leap.

```text
14:02:11  accuracy 5   off the route 12 m
14:02:21  accuracy 5   off the route 31 m
14:02:31  accuracy 5   off the route 38 m
14:02:41  accuracy 5   off the route 9 m
```

The way out was to stop believing and to measure. A walker on the route should be near the line. The engine now keeps the last thirty distances from it, and takes the value that about two thirds of them stay under as its *own* estimate. The larger of the two counts. For an honest phone nothing changes. The liar is treated as a phone with 30 metres, which it is. The guard needs no list of models, so it will recognise next year's as well.

And the counts? The team discussed adding the model after all, and decided against it. Instead a walk now reports one more yes or no: "the claimed accuracy was far better than the measured one". That answers the question for which the model would have been wanted, and names nobody.

### The voice in the chapel

A walker had paused the story at the cloister, and stepped into the chapel, where people were gathered for a funeral. Her headphones ran out of battery. She put them into their case. Two minutes later a man's voice said, at the volume of a phone in a stone room, "...and the monks were known, above all, for their beer."

The log, which she sent with a letter, showed how it came about. The system had removed the app for want of memory. An area around the cloister started it again. `afterReturn` found a saved walk 110 seconds old and returned `carryOn`, as designed, "since the walker has probably not noticed". The story was in the saved walk, and so was its position. That it had been *paused by the person* was not. And that the sound would come from the loudspeaker instead of the headphones was something no function had asked about.

Every single rule had been correct. `Narrator` never resumes after a person's pause; but the narrator had died with the app, and a new one had been made. The reasons for silence were in memory only.

Three repairs followed. The reasons from `Floor` belong to the walk and are saved with it. When the app carries on by itself, it does so only if the sound goes to the same place as before; otherwise it waits and shows its question on the lock screen. And one sentence was added to the list of rules at the beginning of the project: *what the app begins by itself, it never begins on a loudspeaker unless somebody has asked for that on this walk.* The letter was answered by hand.

### The stop that everybody left

The clock, stop 5, was the worst on the River Quarter: 38% of the walkers left its story before the end. The team's data person pointed to the length, 3 minutes 40. It was cut to 2 minutes 50. The figure went to 36%. A different voice was tried, 37%. A more exciting beginning: 38%. Three versions, seven weeks.

One detail had been in the report all along. At other stops the presses of *Skip* came in heaps, at the dull sentence or at the end of the first minute. At the clock they were spread evenly over the whole story. People were not leaving because of what they heard.

Then the writer went there, for the first time since the winter, with headphones on. The clock is a real clock, in a tower, with five bells. It strikes the quarters, and at each full hour it plays a tune of two minutes, for which half the square comes to a standstill. During that nobody hears a word, and people press the button that makes the voice stop.

No time of day is recorded, for good reasons, so the counts could not have shown it. What they could say was "something here, and it is not the text". The rest had to be found out by standing in the square. The new version knows the timetable of the bells from `stops.json`. Shortly before the hour it says, "In a moment the bells will play. Let us listen; I will go on afterwards," and is silent for two minutes. The share fell to 12%. It is the best moment of the tour, says the writer, and she had been trying to talk over it.

| Incident | The number that hid it | What would have found it sooner |
| --- | --- | --- |
| The well | "No data" | Zero shown as zero |
| The sure phone | An accuracy that was always good | Checking a claim against a second source |
| The chapel | None; it took a letter | Restarting the app in each state of the narrator, by routine |
| The bells | An average over all hours | A walk |

## Testing a walk

The engine is pure logic fed by positions, which makes it unusually testable. Staff walk each tour once with a recorder, and the positions, with their accuracies and times, become test files. A test replays each recorded walk through the jump filter, the guide and the watch plan, and checks that every stop starts exactly once and near the right place, that nothing starts twice, and how many minutes were spent on precise positions. Adding artificial jitter and leaps to the recordings tests the bad days. The listings in this chapter were tested in this way too, on the invented walks of the rehearsal.

A recording has a weakness that is easy to overlook: it contains no truth. The file says where the phone *thought* it was. If the phone was one lane over, so is the test. So whoever records presses a button at each stop's door, on the exact spot, and says the name aloud. Twenty true points in two hours are enough to give every trigger a distance and a sign, early or late.

| Kind of test | How many | What it finds | What it cannot find |
| --- | --- | --- | --- |
| Every order of a few happenings | All, in milliseconds | Forgotten reasons for silence, wrong restarts | Anything about places |
| Invented walks | Hundreds a night | Rules that contradict each other; stops that are never heard | Whether the errors are like real ones |
| Recorded walks, replayed | One or two per tour, after every change | A change that breaks a tour that worked | New phones, new streets, crowds |
| The desk, with fake positions fed to a real phone | Before each release | Permissions, lock screen, headphones, being stopped and restarted | Real signals, real batteries |
| A walk outdoors, by somebody else than the author | Each new tour; five streets before each release | Bells, tram lines, blocked pavements, boredom | Rare things |

The fourth row deserves a script, because it is the one that people cut short. Start a walk, lock the phone. Let a story begin. Call the phone and decline; call and accept; let the navigation app speak during the call. Pull out the headphones and put in others. Pause, wait twelve minutes, press play. Force the app out of memory in each of the four states of pause, and start it again. Turn on the screen reader and do all of this once more, without looking. Set the largest text. Turn the mobile data off, and leave it off. This takes an hour and a half on each platform, and in the first year it found more than all the other rows together.

### Five walks before a release

The outdoor test before a release uses the same five streets each time, so that the results can be compared. One runs through the narrowest lanes, one along the river, one under the station, one through a park, and one to and fro over a square where a market is held. Two phones are carried in one coat, one with the old version and one with the new. Two devices in one pocket are a comparison under equal conditions. A walk on Monday against another on Thursday is not.

Once a quarter the walk is done in a different body. A tester with a pushchair, one with a heavy suitcase, one who creeps along at 0.7 metres per second with a watch in his hand. For the way without steps the publisher pays Tomasz and two of his friends, for they see the kerb that a person on foot has climbed without knowing.

## Release and growth

Releases are staged, as in Chapter 8, with any change to triggering behind a server switch. Compare two numbers between the old and new versions: stories started by hand per walk, and stories skipped within ten seconds. A rise in the first means the trigger misses; a rise in the second means it fires in the wrong place.

How long must one wait before such a comparison means something? If 10% of the walkers skip a story, and you want to notice when it becomes 15%, about 700 walks with each version are needed, by the usual rule of a 5% risk of a false alarm and a 20% risk of missing the change. For a new rule in the engine that is no matter, since all tours together have 20,000 walks a day. For a new recording of *one* story in *one* tour with 50 walks a day it is two weeks before and two weeks after. To see the step from 10 to 12% would take 3,800 each, two and a half months a side, and by then the summer is over. So small changes to a single story are not measured at all. The writer decides, and walks there.

A tour has a second release, one that the engineers do not see. The town changes. A shop with a blue front that a story mentions is painted grey, a square is dug up. The writer in the city gets a list each spring of every sentence that names something which can move, and the notices bridge the gap in the meantime. The re-recording is cheap by design: one story, 1.4 MB.

### Ten times as many

If the publisher grows from 20,000 walks a day to 200,000, what breaks first? The delivery network carries ten times the bytes, 14 TB a day, at an illustrative 2 cents per gigabyte for 280 euros. The catalogue is read more often and is a file that changes a few times a day. The counts are 200,000 small messages, two or three a second. The phones bring their own processors, batteries and storage. Few designs grow as calmly as one whose work is done by the customers' own devices.

What does break is everything that people do. Four thousand tours in place of 400 mean ten times as many blocked pavements, closed museums and repainted shops. The survey for the way without steps does not scale at all, for someone has to go there. The next investment therefore belongs in the writers' tools: proofreading, replay on a map, a list of the most suspicious stops each Monday. That was not on the roadmap that the engineers had drawn up, which began with a rewrite of the download.

One kind of growth is sudden. On the day of the city's festival 6,000 people start the same tour between ten and eleven. The network does not notice, but the bridge does. Everybody hears the first story at the same place and stands still for three minutes. That is 300 people at any moment on a bridge that is comfortable for 60. The remedy costs one sentence per stop. Stories start by place and not by order, so a walk can begin at almost any of them, and on such days the app deals out six different starting points by chance, each with its own first sentence. No server has to coordinate that.

### What was left out

It is useful to write down what was considered and dropped, with the reason. It saves the discussion from being held again every spring.

| Idea | Why not |
| --- | --- |
| A voice made by software in place of recordings | Would save 36 MB and allow any language. The writers held a blind test, and listeners finished fewer stories. To be tried again each year |
| Pictures laid over the camera view | Needs the phone in front of the face for two hours; battery, tram lines |
| Points and badges | Makes people hurry |
| A friend can see where you are | A walked path on a server, which is exactly what was promised not to exist |
| Stories chosen by an estimate of your taste | With 20 stops there is little to choose, and nobody can explain why one is missing |

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| Updating a tour in place | A walker hears version 8's story at version 7's stop | Download beside; switch between walks |
| One trigger distance | Stories start, stop and start again | Enter and leave distances |
| Trusting every reading | A reflection starts a story 90 metres early | An accuracy check and a jump filter |
| Averaging readings while standing still | A calm, confident, wrong position | Use movement, streets and steps as further evidence |
| Counting patience in readings | It shrinks to three seconds when the rate goes up | Count in seconds |
| Precise positions for the whole tour | Half as much battery again | Precise only near unplayed stops, and not while a story plays |
| Lowering the volume under a spoken prompt | Two voices at once, neither understood | Declare spoken audio; pause and step back |
| Remembering one reason for silence | The story talks over a prompt when the call ends first | Keep a set of reasons |
| Relying on "always" and on watched areas | Nothing happens for people who said no, or who have no data | The walk runs openly from the first screen |
| Reading "not recorded" as "no steps" | Somebody stands in front of a staircase | Unknown is a third value, and is said aloud |
| Sending the walked path for analytics | A record of where someone slept and ate | Counts per stop, sent later |

## In the interview

Say early that the awkward requirement is starting by itself, and that it costs battery. Then size the package, design it for updates, and spend most of the time on triggering: hysteresis, accuracy, leaps and the battery plan. Interviewers often follow up on the edges. Say aloud who the user is, too. "She has the phone in a coat pocket" is a better opening than any diagram, because half of the design follows from it.

### A mock interview: a guide for a zoo

A candidate with some years of experience, forty-five minutes. The remarks in italics are what an experienced interviewer might have noted.

**Interviewer:** A zoo wants a phone guide. Visitors should learn more about the animals. Go ahead.

**Candidate:** May I first ask who walks there? At a zoo I think of families, so several people to a phone, children, a pushchair.

**Interviewer:** Mostly families, yes. About 8,000 visitors on a good Sunday, 60 enclosures, 40 hectares.

**Candidate:** Do people follow a route?

**Interviewer:** No. They run to the penguins.

**Candidate:** Then there is no order that I could rely on. Is there a connection?

**Interviewer:** Mobile signal is all right at the entrance and poor by the lake. There is Wi-Fi in the restaurant.

**Candidate:** And should it start speaking by itself?

**Interviewer:** What do you think?

*He has turned the question round. A weaker candidate says "yes, like an audio tour".*

**Candidate:** I would say no, not with a voice. An audio tour is for a person with headphones. Here there are four people round one phone, and one of them is shouting. If it starts talking at every enclosure they pass, they switch it off in ten minutes. I would let it *know* where they are and offer something: the page of the animal in front of them is already open when they take the phone out. A press plays the story. For somebody alone with headphones there can be a switch for playing by itself, and then I need the rest of the machinery.

*Has changed the requirement for a stated reason, and kept the original as an option. Good.*

**Interviewer:** Fine. How do you know where they are?

**Candidate:** The enclosures are large, some 30 to 80 metres, and the sky is open except in the houses. So positions of 5 to 10 metres should be good enough for "in front of the bears". I would describe each enclosure by an outline, not by a point with a ring, for the bears can be seen along 100 metres of path. For the houses I would not rely on satellites. When a position was last seen at the door of the tropical house, I would show the list of what is inside and let them choose, or have numbers on the signs.

**Interviewer:** Two enclosures are opposite each other on the same path.

**Candidate:** Then position can't decide it, and I won't pretend that it can. I show both, side by side, as two large pictures. Choosing between two pictures takes a child one second.

*Recognises where precision ends, and lets the user finish the job. I had expected compass directions.*

**Interviewer:** How large is the thing?

**Candidate:** Sixty animals. A story of one minute at 64 kilobits is 480 KB, so 29 MB for all of them in one language. Two photos each at 150 KB make 18 MB. A map of 40 hectares is tiny. About 50 MB. On the zoo's Wi-Fi that... hm. 8,000 visitors, perhaps 2,500 phones, and most of them arrive between ten and twelve. If one in three downloads at the entrance, that is 800 times 50 MB in two hours, 40 GB, 45 megabits per second on average, and at the peak three times as much. That needs proper Wi-Fi at the gate. I would rather make the first download small: the map, the names and one small picture each, say 4 MB, and stories in the background, nearest first.

*The arithmetic is right (40 GB in 7,200 s is 44 Mbit/s), and led to a decision.*

**Interviewer:** Why not stream? There is a signal at most enclosures.

**Candidate:** "Most" is the problem, and it will be the lake, with the flamingos. Also 2,500 phones on one mast on a Sunday. I would fetch ahead: at any time the ten stories nearest to them that are not there yet. That is as good as streaming where there is signal, and works for a while where there is none.

**Interviewer:** The feeding of the seals is at three o'clock. The director wants a message to go to everyone at quarter to three.

**Candidate:** Everyone who asked for it. I'd put a bell beside each event, and a reminder is set on the phone itself, so it needs no server and no signal. It should take the walk into account: from the far end it is 900 metres, and with small children that's 20 minutes, so quarter to three is too late for them and too early for those who are standing next to it.

**Interviewer:** And if the feeding is cancelled at half past two?

**Candidate:** Then a local reminder is wrong, yes. So... the reminder fires on the phone, and shortly before, the app tries to check the day's plan. If it cannot reach the server it says "planned for three o'clock", with the time of its last news. For those with a signal I would send a message as well, which replaces the reminder. A visitor at the lake will sometimes come for nothing. The keeper with a sign at the seals stays necessary.

*Did not claim to have solved the unsolvable. Chapter 7's idea of replacing messages, used correctly.*

**Interviewer:** The director also wants a heat map of where visitors walk.

**Candidate:** What does she want to decide with it?

**Interviewer:** Where to put a second ice cream stand.

**Candidate:** Then I would count on the phone how long it was near each of, say, 20 zones, by hour, and send those counts without any identifier, in the evening. The server adds them up, and shows a zone only from 20 phones upward. It doesn't know any path. She will see that the far playground is full at two o'clock. If she later asks, "Which visitors go from the penguins to the shop?", that's a different question, and I would want to talk to her before I collect for it.

*Asked for the decision behind the wish, then collected exactly that.*

**Interviewer:** Battery?

**Candidate:** The visit lasts four hours, longer than a city tour, and people take hundreds of pictures. With the phone in the pocket the guide does nothing at all, since it does not speak by itself. When the screen goes on, I take one precise position, which under open sky takes a few seconds, and open the right page. That is the nice thing about not starting by itself: there is hardly any battery problem left. Only those who switch on the automatic voice pay, and for them I would go precise near an enclosure and rough otherwise.

*Links two decisions that were ten minutes apart. This is the moment at which I was sure.*

**Interviewer:** What did you leave out?

**Candidate:** Languages, I should have asked; the tourists will want them. Accessibility: a map of paths without steps, and it needs surveying. And the animals themselves. If the bear is asleep in his cave, the story about how he fishes is a disappointment. The keepers could mark an animal as "not on view today", in the plan that is fetched anyway.

**Interviewer:** If you had one developer and six weeks?

**Candidate:** The map, the 60 pages, nearest first, download at home by a link on the ticket. No automatic voice, no counts. Then I would spend a Sunday there and watch how many people take the phone out at all.

*Knows what is first. My remaining doubt is that he never drew a picture, and I had to keep the parts in my head. A box each for package, position, page and plan would have taken one minute.*

What made this a good conversation is not the number of techniques. There are fewer than in this chapter. He got rid of the hardest requirement in the third minute, with a reason, and nearly everything became simpler. If the interviewer had insisted on the voice, he would have needed the rings and the rest, and he had shown that he knew where they were kept.

## Questions and answers

**Why not stream the audio instead of downloading it?** Many people abroad have no data, old towns have patchy signal, and a radio that streams for two hours costs more battery than one that is idle. Streaming suits a short preview before buying.

**How would you do a tour inside a museum, where satellites do not reach?** The guide only needs distances to stops, so it does not care where they come from. Indoors, small Bluetooth beacons near each exhibit give distances, or the visitor types the number on a placard. The hysteresis, the narrator and the counts stay the same.

**Two friends walk together with two phones. Should they hear the same thing?** Usually each phone triggers on its own and they are a few seconds apart, which is acceptable. A "listen together" mode would make one phone lead and send "start this story at this second" to the other over a short-range link, so neither needs the network.

**Why two rings and not one with a delay?** A delay treats the symptom at the edge and is paid at every stop: with five seconds of confirmation each story starts seven metres later. Two rings cost nothing in the ordinary case. They give the decision a memory, and the memory is what one ring lacks.

**What is wrong with a "Kalman filter" as an answer to bad positions?** Nothing, if you can say what it assumes. In its plain form it takes each error to be fresh, and it is certain of itself after a minute of readings that all share one reflection. It also believes in a single place, with a cloud round it, while "left lane or right lane" is two places. Against leaps it needs a gate, which is the jump filter by another name. The platform's own positions have usually been through something similar already.

**The interviewer says: the battery target is 5%. Now what?** Then satellites are nearly out of the question. An hour of stories and the phone's idle baseline take 3.5% already. The honest options are watched areas with late starts, walking by hand with one position per press, or counted steps along a fixed route with a position at each corner. Say which experience each one gives, and ask which the product can bear.

**Why should the position never leave the phone, if people agree to it?** Because it is not needed for anything that was asked. The path of a two-hour walk contains the hotel at its beginning and the restaurant at its end. Whatever has been collected must be protected, disclosed on request and deleted on time, for years, by people who have not been hired yet.

**How would you let writers try a tour without travelling?** Replay. The tool draws a recorded walk on the map, plays the stories at the seconds at which they would have started, and lets the writer drag a ring and hear the difference. It uses the same engine as the app, compiled for the desk, so that there is one set of rules. It does not replace the walk; the bells were not on the recording.

**Could the server decide when to play?** It would need the position each second, a connection, and an answer within a second or two. Three requirements of this product are broken before the first story. Even with perfect signal the server knows less than the phone, for it does not know that a call has just come in.

**What if the walker is on a bicycle?** The rings get too small: 30 metres at 5 metres a second is six seconds. `ring` stops at half as much again as the writer's distance, so it does not save the situation. The jump filter, at 3 metres a second, would call a ride a leap as soon as readings come more than ten seconds apart. Above a pace that no pedestrian has, the app should say, "This tour is written for walking," and offer the list. A tour for bicycles is a different piece of writing, with stories for the stretches between the stops.

**Which parts would you share between iOS and Android?** The engine, if the team already has a way to share code that it trusts: guide, filter, belief, watch plan, narrator rules, and above all the recordings with their expected results. A shared set of recordings is worth having even with two separate programs, for it proves that they agree. Location, sound, lock screen and permissions stay native. They are different on purpose, and this chapter has listed how.

**Someone reports: "It just stopped." What do you ask?** Whether the voice stopped in the middle of a story or the next one never came. The first is sound: a call, a prompt, headphones, a missing end of an interruption. The second is position or life: a lane, a tunnel, the app stopped by the system, a pause of the location service. One question halves the search, and the support page asks it with two pictures.

**How do you handle a tour that costs money and a phone without a network?** The purchase is checked when the package is downloaded, and after that the package is enough. A few people will pass on a tour to a friend. Compare what they cost with the cost of locking out one honest customer on a bridge in the rain, who will write about it.

**Is all of this too much for a small publisher?** For the first tour, certainly. Start with the package, the two rings, the accuracy check, the narrator and the list for playing by hand. That is some 300 lines, and good for most towns. The belief, the learned pace and the split stories come when a recorded walk shows that they are needed, and for the tours that need them.

## Try it

The first four can be done with a pencil. For the others, take the listings along.

1. Two stops are 25 metres apart. What does the code above do, and is it what you would want?
2. A museum on the route is closed today. How could the app know, if it is offline?
3. With the default `watchPlan`, the nearest unplayed stop is 900 metres away. When does the app check again, and how close could the walker be by then?
4. Someone pauses a story at the market, chats while walking 300 metres to the next stop, and presses play. What happens, and what should?
5. Write the one-condition change to `Guide` that the first answer proposes. What does it cost?
6. Rewrite `JumpFilter` so that its patience is counted in seconds. How many readings does it drop before it gives in, at one reading per second, per 10 seconds and per minute?
7. The battery falls below 15%, and the app switches to walking by hand. Where does that line belong in `face`?
8. A family has the River Quarter in English and buys a second tour of the same city, of the same size, whose area is the same. How much is downloaded, how long does it take at 2 Mbit/s, and after how long can they leave?
9. `labels` finds 85 labels for the rose garden. Reach the ceiling of 100.
10. Write a function for the number of walks a comparison needs. How many with each version to notice a rise from 30 to 35%? How many would have shown the effect of the bells, 38 to 12%?
11. Extend `Floor` so that the same headphones, back within ten seconds, let the story go on. Which cases must be tested?
12. A walker makes 0.5 metres per second in a tall street. Her ring is 22 metres. The prelude lasts 14 seconds. How long does she wait in silence at most, and what would you change?
13. The city wants to know how many people cross the old bridge per hour, and asks for the publisher's data. What do you answer?
14. Design the tour for a river boat: 90 minutes, an open deck, 200 passengers, a captain who speaks too. There is no single right answer. Write down first what is easier than on foot and what is harder.

### Answers

**1.** With 30 and 50 metres, walking straight past both, the first story starts 30 metres before the first stop. The person stays "inside" the first stop until 50 metres beyond it, which is 25 metres *past* the second stop, and only then can the second story start. If they turn back at the second stop, it never plays. Neither is what you want. Better fixes: the writer merges the two stops into one story, or the guide lets a stop that has been played give way to an unplayed stop whose entry ring the person is in. That is a one-condition change, and the recorded walks would show whether it causes new false starts.

**2.** The package holds regular opening hours, read in the city's time zone, so the app can say "usually closed on Mondays" offline. One-off closures come from the notices request, a few KB fetched whenever there is any connection, for example on the hotel's Wi-Fi at breakfast, and shown with their age: "notices as of 08:10". If the phone has had no connection at all, the app cannot know, so stories should not assume the door is open: "if the museum is open, step inside".

**3.** The gap is 870 metres, so the check is due in (870 − 250) / 3, about 207 seconds. A walker at 3 m/s covers 620 metres in that time. If the rough reading was 100 metres optimistic, the walker could be 900 − 100 − 620 = 180 metres away: exactly the edge of the precise zone, which is what the formula was built to guarantee. At a normal 1.4 m/s they would still be over 600 metres away.

**4.** The narrator resumes the market story where it was paused. The guide, told the narrator is busy, has noted that the person is inside the next stop and starts its story when the market story ends, if they are still there. That is correct, but after 300 metres the market story is out of place. Better: when play is pressed more than 100 metres from the paused story's stop, offer a choice: "Carry on at the market, or start the next stop?"

**5.** One possibility:

```swift
/// `Guide`, with one more condition: a stop whose story has been told gives
/// way to a stop that is near enough and has not been heard.
struct KeenGuide {
    private(set) var inside: String?
    private(set) var played: Set<String> = []

    mutating func update(distances: [(stop: Stop, metres: Double)], accuracy: Double, isPlaying: Bool) -> String? {
        guard accuracy <= 40 else { return nil }
        let entered = distances.filter { $0.metres <= $0.stop.enter }.sorted { $0.metres < $1.metres }
        let fresh = entered.first { !played.contains($0.stop.name) }
        if let here = distances.first(where: { $0.stop.name == inside }) {
            let told = played.contains(here.stop.name) && !isPlaying && fresh != nil
            if here.metres > here.stop.leave || told { inside = nil }
        }
        if inside == nil { inside = (fresh ?? entered.first)?.stop.name }
        guard let name = inside, !isPlaying, !played.contains(name) else { return nil }
        played.insert(name)
        return name
    }
}
```

Someone who strolls past both stops while a first story of 30 seconds plays hears the second story 12 metres after the first stop. With `Guide` it would have been 51. The price is paid by the person who stands still. At the first stop, 25 metres from the second, they are inside both rings, and the second story follows the first without a pause, although they have not moved. If that annoys you more than the old fault does, demand in addition that the walker has moved by ten metres since the first story began.

**6.**

```swift
/// `JumpFilter`, with its patience counted in seconds.
struct SteadyFilter {
    var fastest = 3.0
    var patience = 20.0
    private(set) var last: Fix?
    private var doubtful: Double?       // when the present run of leaps began

    mutating func accept(_ fix: Fix) -> Bool {
        if let last {
            let reach = fastest * max(0, fix.seconds - last.seconds) + last.accuracy + fix.accuracy
            if walkMetres(last, fix) > reach {
                let since = doubtful ?? fix.seconds
                doubtful = since
                if fix.seconds - since < patience { return false }
            }
        }
        last = fix
        doubtful = nil
        return true
    }
}
```

At one reading per second it drops 20 and accepts the one after them. At one per 10 seconds it drops 2, and at one per minute a single one, because by the next reading 20 seconds have long passed. In the last case even that one is hard to justify: in a minute a walker can cover 180 metres at the filter's top speed, so that only a very large leap is noticed at all.

**7.** Below everything about a story, playing or paused, since the listener is in the middle of it, and above the lost position and the route. By hand there is no automatic start to promise, so the last line, "It will start by itself", would be a lie. The title could be "Saving battery: you choose", with the button for the list. If you put the line at the very top, the walker loses the *Pause* button when the battery reaches 15%, which is the classic mistake with such functions.

**8.** The map, 20 MB, is on the phone already, under the same fingerprints. That leaves 45 MB of sound, photos and the stop list, which at 2 Mbit/s take 180 seconds. In the walker's order the first story is there after some 7 seconds and all twenty after 144. The second or so that the coarse map took the first time is saved too. If the publisher had named files by tour and path, it would be 65 MB and 260 seconds.

**9.** Choose the first two digits freely and compute the third, so that every slip breaks the sum. An ordinary sum of digits notices each wrong digit, but not an exchange, because 1 + 2 is 2 + 1. What is needed is an operation in which the order counts. H. Michael Damm described tables of that kind in his doctoral thesis of 2004.

```swift
/// A table in which no row and no column holds a digit twice, and which also
/// notices when two digits change places.
let latin = ["0317598642", "7092154863", "4206871359", "1750983426", "6123045978",
             "3674209581", "5869720134", "8945362017", "9438617205", "2581436790"]
    .map { $0.compactMap(\.wholeNumberValue) }

/// The hundred labels: any two digits, and a third that brings the table back to 0.
func hundredLabels() -> [String] {
    (0..<100).map { number in
        let row = latin[latin[0][number / 10]][number % 10]
        return "\(number / 10)\(number % 10)\(latin[row].firstIndex(of: 0) ?? 0)"
    }
}
```

Among the hundred labels no two are one slip apart. You can check it with `oneSlipApart`, in 4,950 comparisons, and you should, because a table of a hundred digits is easy to mistype.

**10.** The rule compares the squared difference with the noise of both shares.

```swift
/// Walks needed with each version to notice that a share has moved from `old`
/// to `new`: a false alarm in 5% of cases, a miss in 20%. Nil if nothing moved.
func walksNeeded(from old: Double, to new: Double) -> Int? {
    guard old != new, (0...1).contains(old), (0...1).contains(new) else { return nil }
    let noise = old * (1 - old) + new * (1 - new)
    return Int((pow(1.96 + 0.84, 2) * noise / pow(new - old, 2)).rounded(.up))
}
```

From 30 to 35% takes 1,373 walks with each version, twice as many as from 10 to 15%, because shares near a half are noisier. The bells would have needed 40. For large effects you do not need many walks, only the right idea, and that came from the square.

**11.** `Floor` has to know when the headphones left and which they were; the time is handed in, as everywhere in the engine. When they return, it takes back its own reason and nothing else, and it says that the story may go on only if no other reason is left. To be tested: the same headphones after 9 and after 11 seconds; others after 3; the same ones after 3 with a call in between, before, and still going on; the same ones after 3 when the person had paused *before* they left. The last must stay silent, and it is the case that a rule written in a hurry gets wrong. All orders can be tried by adding two happenings to `overlaps`.

**12.** Twenty-two metres at half a metre a second take 44 seconds. After 14 seconds of prelude, 30 remain. The narrator waits for the walker's arrival "or 20 seconds, whichever comes first", so there are 20 seconds of quiet music, and then the story begins 10 seconds, 5 metres, too early. For her that is good enough. A longer prelude for slow walkers would be the wrong cure. A second passage that is true anywhere in the street is better, and faster walkers can hear it at the end.

**13.** That the publisher does not have it. The counts say on which day a tour was walked and which stories were played. They do not say at what hour, or which way anybody went. The number of tours on which the bridge story started is available, per day, from 20 walks upward, and it covers only the customers of an audio tour. Those are certainly not a fair sample of people on a bridge. A person with a counter at the railing gives the better answer in two afternoons. Offering to "add it to the app" would change what every customer was promised, for a purpose none of them has heard of.

**14.** Easier: nobody goes astray, all are at the same place, the boat's position is known and can be called out to all phones, there is power on board, and the route is a line. Harder: the wind and the engine, sun on the screens, a boat that lies in a lock for 20 minutes, port and starboard for people who sit facing each other, and the captain. The captain is a second voice, with precedence. A switch at his microphone could send one bit to all phones, "I am speaking", which is a new reason in `Floor`. The stories should have joints, like those of the little railway. If your design begins with satellites in 200 pockets, start again from the first sentence of this answer.

## Summary

A walking tour is a package and a loop. The package holds everything a two-hour walk needs, with files named by fingerprint so that updates move only what changed; a new version is checked beside the old one and switched in only between walks. A first download arrives in the walker's order, so that it is useful long before it is complete.

The loop takes positions, drops those that leap, decides arrival with two distances instead of one, and starts each story once. Position errors have a memory, so averaging hardly helps. Movement, the shape of the streets and counted steps do. Where the phone cannot know, move the trigger, split the story, or ask for one press.

Precise positions are used only near unplayed stops and not while a story plays; the system's areas wake the app when allowed. A plan that is safe on paper can still be dear in a dense town, so rehearse it. Abroad without data, cheap positions may never come.

The narrator keeps every reason for its silence, carries on by itself only when that is polite, goes back to the beginning of a thought, and never begins aloud unasked. Try all orders of events, for nobody will imagine them.

People walk at different speeds, with sticks and wheels, without sight or without hearing. What a route demands is said before the start, "not checked" is said as such, and a list with large buttons is always there. What the writers learn comes from counts per stop, sent later in crowds, never from the path a person walked. And somebody goes there and listens to the bells.
