# 08. Shipping Without Regret

On the web, a bad release can be undone in minutes. On phones it can take days, and some people will keep the broken version for months. So the work goes into finding problems early and being able to switch things off.

The examples follow a city's bike-hire app. People find a dock on a map, unlock a bike, ride, and pay; the app keeps their ride history in a local database. Version 5.2 brings a new way to unlock: tap the bike's number instead of scanning its code. If that flow breaks, nobody in the city can ride, so it is a good test of everything this chapter describes.

## There is no undo

Three facts make mobile releases different from server releases.

**You cannot go back.** Neither app store lets you return people to an earlier build. Both insist that each new upload is numbered higher than the last, so "rolling back" means building a *new* version that contains the old code and sending it through review again.

**Review takes time.** Each build is checked by the store before release, which usually takes hours and sometimes days. Apple offers an expedited review for serious fixes, but it is a request, not a promise.

**People update slowly.** Chapter 1 modelled the curve: a fast start, then a long tail that never reaches zero. A week after release, a third of people may still run the old version; months later, a few per cent still do.

| | Server release | App release |
| --- | --- | --- |
| Time from fix to everyone | Minutes | Days for most people; never for some |
| Undo | Deploy the previous build | Ship a new build with the old code, through review |
| Versions in use at once | One, or two during a deploy | A dozen or more |
| Who decides when to update | You | Each person, or their phone overnight |

Everything below follows from that table. Since you cannot pull code back, you ship code that can be switched off. Since you cannot fix quickly, you release to a few people first and watch. And since old versions live on, every change to stored data and every server change must work with all of them.

## The release train

Most teams release on a fixed schedule, called a *release train*: every week or two, whatever is finished leaves on time, and whatever is not waits for the next one. The schedule matters more than it seems. Without it, every release waits for "one more feature", grows larger, and becomes harder to test and riskier to ship. With it, releases stay small, and a missed train costs a week, not a crisis. Figure 1 shows one train.

![A two-week timeline. Monday: the release branch is cut. Monday to Wednesday: the team and beta testers use the build. Thursday: submitted for review. Friday: approved. The next Monday to Sunday: phased release from 1 per cent to everyone. A lower lane shows a hotfix going from fix to expedited review to everyone in about two days.](08-release-train.svg)
<p align="center">Figure 1: One release train, and the faster lane for a hotfix</p>

On Monday the team cuts a *release branch*: a copy of the code that receives only fixes from then on, while new work continues elsewhere. The build goes to the team and then to beta testers, people who agreed to try early versions. On Thursday it goes to review, and the following week it reaches people in stages, as described below.

Unfinished features ride the train too, switched off. That is what makes a fixed schedule possible: half-built work does not have to be kept out of the code, only out of sight. The next section shows how.

A *hotfix* is a release outside the schedule, for a problem that cannot wait. It contains the fix and nothing else, because every extra change is another thing that could break. Even so, it takes a day or two to reach most people, which is why the tools in the rest of this chapter, flags and staged releases, matter more than a fast hotfix lane.

## Separate shipping from turning on

Put new features behind a switch that the server controls. The code goes out turned off. Then you turn it on for the team, for 1% of people, for 10% and for everyone. If something breaks, turn it off without a new release.

The switch has to work when the server cannot be reached. Keep the last known values on the device, and build in a safe default for the first launch.

### Swift
```swift
import Foundation

struct Flag {
    let name: String
    let percent: Int          // 0 to 100
    let minimumBuild: Int
}

/// A stable number from 0 to 99 for this user and flag (FNV-1a hash).
func bucket(user: String, flag: String) -> Int {
    var hash: UInt64 = 0xcbf2_9ce4_8422_2325
    for byte in "\(flag):\(user)".utf8 {
        hash = (hash ^ UInt64(byte)) &* 0x0000_0100_0000_01b3
    }
    return Int((hash ^ (hash >> 32)) % 100)
}

func isOn(_ flag: Flag?, user: String, build: Int) -> Bool {
    guard let flag, build >= flag.minimumBuild else { return false }
    return bucket(user: user, flag: flag.name) < flag.percent
}
```

Swift's own `hashValue` changes every time the app starts, so it cannot be used here. A person would flicker in and out of the feature.

`bucket` gives each person a fixed number from 0 to 99 for each flag, and `isOn` compares it with the flag's percentage. Three details matter.

The hash covers the flag's name *and* the person, not the person alone. Hashing only the person would put the same 10 per cent first in line for every new feature, the same unlucky riders meeting every new bug, and two experiments running at once would always share their groups, so neither could be measured cleanly. With the name included, each flag picks its own independent 10 per cent.

The comparison is "bucket below percent", so raising the percentage only ever adds people. A rider in bucket 7 is in at 10 per cent and stays in at 20, 50 and 100. Nobody loses a feature because more people gained it.

The last line folds the high half of the hash into the low half before taking the remainder. Multiplication carries changes upwards, never downwards, so the low bits of this hash are its weakest; the fold gives every byte of the input a say in them.

The minimum build matters too. If version 40 has a crash in the feature, turn it on for build 41 and later only.

Remove a flag once everyone has the feature. Old switches pile up, and nobody dares to touch them.

Flags differ in purpose and lifetime, and knowing which kind each one is tells you when it should go.

| Kind | Example | Lives for | Changed by |
| --- | --- | --- | --- |
| Release flag | The new unlock flow, off until ready | Weeks, until everyone has it | The feature team |
| Experiment | Two designs of the price screen | The length of the test | Whoever runs the test |
| Kill switch | Stop showing live dock counts if their service fails | Indefinitely, rarely used | Whoever is on call |
| Setting | Minutes of free riding per day | Indefinitely | Operations staff |

A release flag that outlives its rollout becomes a trap: two code paths, one of which nobody runs any more, until someone switches it off by accident a year later and resurrects code that no longer works. Give every release flag a removal date when it is created.

### Flags on the device

The app needs more than `isOn`. It needs to know where the values come from when the server cannot be reached, when new values take effect, and what to do with a document it cannot read.

### Swift
```swift
/// The app's flags: built-in defaults, overridden by the last values the server
/// sent. Rollout values are frozen for a session, so a screen never changes
/// under someone's thumb; kill switches act the moment they arrive.
struct FlagStore {
    private let defaults: [String: Flag]
    private var latest: [String: Flag] = [:]    // saved to disk in a real app
    private var session: [String: Flag]
    private(set) var killed: Set<String> = []

    init(defaults: [Flag]) {
        self.defaults = Dictionary(defaults.map { ($0.name, $0) }, uniquingKeysWith: { $1 })
        session = self.defaults
    }

    /// At each launch: freeze the values this session will use.
    mutating func startSession() {
        session = defaults.merging(latest) { $1 }
    }

    /// A document from the server. If any part is unreadable or out of range,
    /// the whole document is refused and the previous values stay.
    @discardableResult
    mutating func receive(_ json: Data) -> Bool {
        guard let document = try? JSONDecoder().decode(FlagDocument.self, from: json),
              document.flags.allSatisfy({ (0...100).contains($0.percent) }) else { return false }
        latest = Dictionary(document.flags.map {
            ($0.name, Flag(name: $0.name, percent: $0.percent, minimumBuild: $0.minimumBuild))
        }, uniquingKeysWith: { $1 })
        killed = Set(document.killed ?? [])
        return true
    }

    func enabled(_ name: String, user: String, build: Int) -> Bool {
        !killed.contains(name) && isOn(session[name], user: user, build: build)
    }
}

private struct FlagDocument: Decodable {
    struct Entry: Decodable {
        let name: String
        let percent: Int
        let minimumBuild: Int
    }
    let flags: [Entry]
    let killed: [String]?
}
```

At launch the app reads the last saved document from disk and passes it to `receive`, then calls `startSession`. Then it asks the server for a fresh document in the background. The fresh values are stored at once but, apart from kill switches, used only from the next launch.

Why wait? Picture a rider halfway through unlocking a bike when the new unlock flow reaches 20 per cent and their bucket is 12. If the change applied at once, the screen would switch to a different flow mid-tap. Freezing values per session makes each session consistent. Kill switches are the exception because they exist for emergencies: if the new flow is failing, the rider halfway through it is exactly who needs it gone.

A document that cannot be read, or that contains a percentage of 150, is refused as a whole, and the previous values stay. Accepting the readable half of a broken document is worse than accepting none, because the missing half might be a kill switch. A flag that disappears from the server's document falls back to its built-in default, which is why the default for a risky new feature must be *off*: it is what a new installation with no network gets, and what everyone gets if the server forgets the flag.

## Release in stages

App stores can offer an update to a small share of people first. Watch these before going further:

- Share of sessions without a crash, compared with the last version.
- Time until the app is usable.
- The main thing people do: orders, messages, bookings.
- Reviews and support messages that mention the version.

Decide *beforehand* which numbers would make you stop.

At the time of writing, Apple's *phased release* offers an update automatically to 1, 2, 5, 10, 20 and 50 per cent of people over six days, then to everyone on the seventh, and can be paused. It applies only to automatic updates; anyone can still update by hand. Google Play's *staged rollout* lets you choose the percentage and halt it. Neither can take a version back from people who already have it, which is why a flag is the faster brake and the staged release the second line of defence.

![Seven stages from 1 per cent to 100 per cent. The early stages, 1 to 10 per cent, are labelled "catch disasters"; the gates before 50 and 100 per cent are labelled "need proceed". From any stage, a halt arrow leads to "pause; turn the flag off or fix the build".](08-rollout-gates.svg)
<p align="center">Figure 2: Small stages catch disasters; later gates need evidence</p>

### Is it worse, or just unlucky?

"Compared with the last version" needs care, because crashes are rare. Suppose version 5.1 crashed 1,600 times in 2,000,000 sessions last week, a rate of 0.08 per cent. On day one, 5.2 has 8,000 sessions and 12 crashes: 0.15 per cent. Is that nearly twice as bad, or chance? With 12 crashes, a few either way changes the rate a lot. The function below asks the question the way a statistician would.

### Swift
```swift
/// Sessions and crashes for one version, counted over the same days.
struct Health {
    let sessions: Int
    let crashes: Int
}

enum Verdict: Equatable { case proceed, wait, halt }

/// Compares the new version's crash rate with the old one's. `margin` is the
/// worsening you accept; `z` is how sure you want to be (3 is very sure).
/// Halts as soon as the new version is clearly worse by more than the margin;
/// proceeds only with enough sessions and a clear answer the other way.
func judge(new: Health, old: Health, margin: Double = 0.0002, z: Double = 3,
           minimumSessions: Int = 20_000) -> Verdict {
    guard new.sessions > 0, old.sessions > 0 else { return .wait }
    let p1 = Double(new.crashes) / Double(new.sessions)
    let p0 = Double(old.crashes) / Double(old.sessions)
    let spread = (p1 * (1 - p1) / Double(new.sessions) + p0 * (1 - p0) / Double(old.sessions)).squareRoot()
    let low = p1 - p0 - z * spread
    let high = p1 - p0 + z * spread
    if low > margin { return .halt }
    if new.sessions >= minimumSessions && high <= margin { return .proceed }
    return .wait
}
```

`spread` is the standard error of the difference between two rates: how much the difference would wobble by chance alone. `low` and `high` bracket the true difference with high confidence. If even `low`, the most hopeful reading, is worse than the margin, the release is clearly bad: halt. If even `high`, the most pessimistic reading, is within the margin, and there are enough sessions to trust it, the release is clearly fine: proceed. Otherwise there is not yet enough evidence: wait. The margin of 0.02 percentage points and the minimum of 20,000 sessions are illustrative; choose your own before the release, not after looking at the numbers.

The rule is deliberately lopsided. A disaster halts at once, whatever the sample: 10 crashes in 500 sessions is 2 per cent, and `judge` halts on that alone. But proving a release *good* takes many sessions.

Trace two releases, assuming 400,000 riders and two sessions each a day, so 1 per cent of riders is 8,000 sessions a day. The numbers are illustrative.

| Day | Share | Sessions so far | Bad release: crashes | Verdict | Good release: crashes | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1% | 8,000 | 12 | wait | 6 | wait |
| 2 | 2% | 24,000 | 36 | wait | 19 | wait |
| 3 | 5% | 64,000 | 96 | halt | 51 | wait |
| 4 | 10% | 144,000 | | | 115 | wait |
| 5 | 20% | 304,000 | | | 243 | proceed |

The bad release crashes at 0.15 per cent throughout. On day three the difference, 0.07 points, finally stands well clear of chance: `low` is 0.024 points, above the margin of 0.02, and the release stops with 5 per cent of riders exposed. The good release matches the old rate, yet `judge` says "wait" until day five, because only with 300,000 sessions is the uncertainty smaller than the margin.

That is the lesson of Figure 2. The small early stages cannot prove a release good; they exist to catch disasters while few people are exposed, so "wait" is enough to continue through them. The gates before 50 and 100 per cent are different: they need "proceed".

Two traps distort the comparison. Compare the same days, since weekends and weather change how people ride and therefore how they crash. And remember who updates first: people with automatic updates and newer phones, plus enthusiasts who update by hand. An early group with newer phones can make a release look healthier than it will be on the old phones that arrive at 50 per cent.

Crashes are one signal. The others need limits too, written down before the release starts.

| Signal | Stop if (illustrative) | Why it matters |
| --- | --- | --- |
| Crash rate per session | Clearly worse by more than 0.02 points | Crashes lose rides and trust |
| Time until usable, 90th percentile | Slower by more than 10% | A slow start at the dock feels broken |
| Rides started per session | Lower by more than 2% | The main task is failing without crashing |
| Support messages mentioning unlock | More than double the usual | People notice what metrics miss |

The third row catches the worst kind of failure, one that does not crash: an unlock button that does nothing shows up only as fewer rides.

## Moving stored data

An update may need to change the local database. Someone may skip five versions, so keep every step from old to new and run them in order. Test with real old databases, not only empty ones. If a step fails, keep the original file, and send any unsent changes to the server before you give up on it.

Each change to the shape of stored data is a *migration*, and the database records its *schema version*, the number of the last migration applied. SQLite, the database most apps use, has a slot for exactly this, `PRAGMA user_version`. On launch, the app compares that number with the version its code expects and runs the missing steps in order.

The bike-hire app's ride history has changed three times. Version 1 stored the end dock and the distance in kilometres, as text. Version 2 stores whole metres. Version 3 adds a rating. Version 4 renames "dock" to "endDock", because rides now record where they started too.

### Swift
```swift
/// Stored data reduced to what migrations need: a schema version and rows of
/// named text fields. A real app would use SQLite, keep the version in
/// `PRAGMA user_version`, and run each step inside one transaction.
struct StoredData: Equatable {
    var version: Int
    var rows: [[String: String]]
}

enum MigrationResult: Equatable {
    case upToDate
    case migrated(from: Int)
    case tooNew                     // written by a newer app: leave it untouched
    case failed(atVersion: Int)     // left at the last version that worked
}

struct Migrator {
    /// steps[0] turns version 1 into 2, steps[1] turns 2 into 3, and so on.
    let steps: [(inout StoredData) throws -> Void]
    var latest: Int { steps.count + 1 }

    func run(_ data: inout StoredData) -> MigrationResult {
        let start = data.version
        if start == latest { return .upToDate }
        if start > latest { return .tooNew }
        guard start >= 1 else { return .failed(atVersion: start) }
        while data.version < latest {
            var copy = data
            do { try steps[data.version - 1](&copy) } catch { return .failed(atVersion: data.version) }
            copy.version = data.version + 1
            data = copy                 // the step and its version number are saved together
        }
        return .migrated(from: start)
    }
}

/// Version 1 kept distances as kilometres in text; version 2 keeps whole metres.
/// A value that cannot be a real ride becomes empty, which the screen shows as a dash.
func kilometresToMetres(_ data: inout StoredData) {
    for i in data.rows.indices {
        let km = data.rows[i].removeValue(forKey: "km").flatMap { Double($0) }
        if let km, km.isFinite, km >= 0, km < 1_000 {
            data.rows[i]["metres"] = String(Int((km * 1_000).rounded()))
        } else {
            data.rows[i]["metres"] = ""
        }
    }
}

/// Version 3 lets people rate a ride; old rides have no rating.
func addRating(_ data: inout StoredData) {
    for i in data.rows.indices where data.rows[i]["rating"] == nil {
        data.rows[i]["rating"] = ""
    }
}

/// Version 4 records where a ride started, so "dock" becomes "endDock".
func renameDock(_ data: inout StoredData) {
    for i in data.rows.indices {
        if let dock = data.rows[i].removeValue(forKey: "dock") { data.rows[i]["endDock"] = dock }
    }
}

let rideMigrations = Migrator(steps: [kilometresToMetres, addRating, renameDock])
```

The runner's central line is `data = copy`. Each step works on a copy, and only when it has finished are its changes and the new version number stored together. In SQLite the same guarantee comes from running each step and its `PRAGMA user_version` update inside one transaction. If the app is killed in the middle of step two, the database is still exactly at version 2, and the next launch runs step two again from the start. Without that pairing, a step could run twice, and this one is not safe to repeat: the second run finds no kilometres and blanks every distance.

Trace a rider who last opened the app at version 1 and has just installed version 4. `run` sees version 1 and applies three steps. A ride stored as `km: "2.4"` becomes `metres: "2400"`, gains `rating: ""`, and has its `dock` renamed. Someone already at version 3 runs only the last step, and someone at 4 runs nothing.

Real old data is where migrations break, which is why they must be tested on real old databases. Two traps are hidden in the first step. A ride of 1.005 km times 1,000 is 1004.9999999999999 in floating point, so `Int(km * 1000)`, which truncates, stores 1004 metres; rounding first gives 1005. And `Double("nan")` parses successfully, then crashes the app when converted to an `Int`. An old version with a bug might well have written "nan" for a ride with no GPS fix, so the step checks that the value is finite and plausible, and stores an empty distance otherwise. A migration that crashes on one odd row crashes on every launch, for ever, for that person.

### When a step fails

`failed(atVersion:)` leaves the data at the last version that worked, never half-way through a step. But the app's code reads only the latest shape, so it still cannot use what is there. Figure 3 shows the way out.

![Boxes for versions 1 to 4 joined by arrows labelled km to metres, add rating and rename dock. Above them, "copy the file aside", and a note that each step is saved with its version number. Below, a failure path: stop at the last good version, send the outbox, start a fresh database, download.](08-migration-chain.svg)
<p align="center">Figure 3: Every step in order, and a safe way out when one fails</p>

Before the first step, copy the database file aside. If a step fails, send anything the person has not yet sent, start a fresh database at the latest version and download what the server holds. The rides come back from the server; the copy is kept so that a later version can recover anything that only lived on the device. Report the failure with the version it stopped at, so the next release can fix that step.

"Send anything unsent" only works if the outbox from Chapter 4 can be read by every version. Keep its format small and change it rarely, so that a person whose ride history cannot be migrated still gets their unsent ratings home.

`tooNew` covers the reverse case: a database written by a newer version than the code running. Stores do not allow going back, but beta testers do it, installing the store version over a beta. The app must not open the file, and above all must not "fix" it by deleting it; it should ask the person to update.

Two practical points. Migrations run at launch, and the system may end an app that takes too long to start, so a long migration on a big database should run after the first screen appears, behind a short "updating your rides" message. And testing is cheap: keep a real database from every shipped schema version, filled with awkward values, and run each through to the latest on every build.

## Learn from crashes

Collect crash reports with the version, the device and the last few things that happened, without personal content. Sort them by the number of *people* affected, not by the number of crashes, because one unlucky phone can crash a thousand times.

A crash report's most useful part is the *stack*: the chain of functions that were running, innermost first. The app ships without readable function names, so each build's *symbol files* must be uploaded to the crash service, which uses them to turn addresses back into names. A build whose symbols were not uploaded produces reports nobody can read, so make the upload part of the build, not a step someone remembers.

Reports are grouped by a *signature*, which decides which crashes are "the same bug". The top frame is often a system function such as `abort`, shared by thousands of unrelated bugs; the first frame from the app's own code is a far better name.

### Swift
```swift
/// What the app sends after a crash. No names, no content: an anonymous id
/// for counting people, the version, the stack, and the last few events.
struct CrashReport {
    let person: String
    let version: String
    let frames: [String]        // innermost first, such as "Rides.UnlockModel.start"
    let trail: [String]
}

struct CrashGroup: Equatable {
    let signature: String
    let crashes: Int
    let people: Int
}

/// The first frame in the app's own code names the crash. System frames tell
/// you where it ended, not why.
func signature(of report: CrashReport, ownModule: String) -> String {
    report.frames.first { $0.hasPrefix(ownModule + ".") } ?? report.frames.first ?? "unknown"
}

/// Groups crashes and puts the ones that hurt the most people first.
func triage(_ reports: [CrashReport], ownModule: String) -> [CrashGroup] {
    var crashes: [String: Int] = [:]
    var people: [String: Set<String>] = [:]
    for report in reports {
        let key = signature(of: report, ownModule: ownModule)
        crashes[key, default: 0] += 1
        people[key, default: []].insert(report.person)
    }
    return crashes.map { CrashGroup(signature: $0.key, crashes: $0.value, people: people[$0.key, default: []].count) }
        .sorted {
            if $0.people != $1.people { return $0.people > $1.people }
            if $0.crashes != $1.crashes { return $0.crashes > $1.crashes }
            return $0.signature < $1.signature
        }
}

/// The last few events before a crash: names of screens and actions only,
/// never what the person typed.
struct Trail {
    let capacity: Int
    private(set) var events: [String] = []

    mutating func record(_ event: String) {
        events.append(event)
        if events.count > capacity { events.removeFirst(events.count - capacity) }
    }
}
```

Trace a morning of version 5.2. One phone crashed 1,000 times in `Rides.MapCache.load`, probably a damaged cache file. Three hundred people crashed once each in `Rides.UnlockModel.start`, under a system frame. Forty people crashed 250 times between them in `Rides.Payments.confirm`.

| Signature | Crashes | People | Rank by crashes | Rank by people |
| --- | --- | --- | --- | --- |
| `Rides.MapCache.load` | 1,000 | 1 | 1st | 3rd |
| `Rides.UnlockModel.start` | 300 | 300 | 2nd | 1st |
| `Rides.Payments.confirm` | 250 | 40 | 3rd | 2nd |

Sorted by crashes, the team would spend the morning on one phone. Sorted by people, they start with the unlock crash, which stops 300 riders at a dock and is in the new flow behind a flag; turning the flag off stops it within the hour. The prefix test includes the dot, so a module called `RidesExtra` is not mistaken for `Rides`.

`Trail` keeps the last few events in memory, here "launch", "map", "dock 14", "unlock", and attaches them to the report. It records names of screens and actions only: what someone typed into a search box has no place in a crash report.

Some deaths leave no report. When the system ends an app for using too much memory, or for taking too long to start, there is no crash for the app to record. The way to see them is to note that a session started and never ended cleanly; the same marker drives the safe mode in the next section.

Finally, pick the right rate. *Crash-free sessions* of 99.92 per cent sounds excellent. But 400,000 riders with two sessions a day make 5.6 million sessions a week, and 0.08 per cent of those is about 4,500 crashes: if they fall on different people, one rider in ninety had a crash this week. Report *crash-free people* alongside sessions; it is the number that matches what riders feel.

## When it breaks before anything can help

The worst release crashes during launch, before the app has read its flags. A kill switch cannot help, because the code that would read it never runs. The defence has to be in the app already: notice repeated failed launches, and start in a *safe mode* that avoids whatever might be causing them.

### Swift
```swift
/// Notices an app that keeps dying while it starts, and starts it in safe mode:
/// flags at their built-in defaults, caches cleared, no restored screens.
struct LaunchGuard {
    private(set) var unfinished: Int    // written to disk at once in a real app
    let limit: Int

    init(unfinished: Int = 0, limit: Int = 2) {
        self.unfinished = unfinished
        self.limit = limit
    }

    /// Call first, before anything that could crash. True means safe mode.
    mutating func launchStarted() -> Bool {
        let safe = unfinished >= limit
        unfinished += 1
        return safe
    }

    /// Call once the first screen has been usable for a few seconds.
    mutating func launchFinished() {
        unfinished = 0
    }
}
```

The counter is written to disk before anything risky happens, and cleared only once the first screen has been usable for a few seconds, so that a crash while loading the map counts as a launch failure too. Two launches die, so `unfinished` reaches 2; the third launch sees it and returns `true`. In safe mode the app ignores the saved flag document and uses built-in defaults, clears its caches, skips restoring the last screen, and reports that it did so. That would have saved the phone with the damaged map cache in the previous section. Once a launch finishes, the counter returns to zero.

Safe mode must be harmless, because it will sometimes trigger by mistake, for example when someone swipes the app away twice during launch. Clearing a cache costs a few downloads; deleting the ride history would be a disaster. Its whole value is that it is already in the version that breaks.

## Choosing the fastest fix

When something goes wrong, the question is which lever reaches people soonest.

| What broke | Fastest fix | Reaches most people in |
| --- | --- | --- |
| Text, prices or rules the app fetches | Change them on the server | Minutes |
| A feature behind a flag | Turn the flag off | Minutes (kill switch) or the next launch |
| A crash at launch, with safe mode built in | Safe mode, then a fixed build | Two launches; then days |
| A bug in code without a flag | A hotfix, with expedited review | One to several days |
| A version that writes bad data | Raise the minimum version (Chapter 3); make the server reject the bad writes | Minutes to block; days to update |

The last row deserves a note. Blocking a version with "please update" is a heavy hand, since it stops people mid-journey, so it is for versions that do real harm. Making the server refuse the bad writes protects the data while people update.

## Test where it hurts

Automated tests cover the logic. The bugs that reach people often come from elsewhere: a small and old phone, a full disk, a slow network, large text, a right-to-left language, a call in the middle of paying. Keep a short list and go through it before each release.

| Condition | Why it bites | How to test |
| --- | --- | --- |
| Upgrade from the last store version, with real data | Migrations and saved state; the commonest release bug | Install the old version, use it, then install the new build over it |
| The oldest supported phone | Slow launch, memory pressure, older system | Keep one on a desk |
| A nearly full disk | Writes fail; downloads stop half-way | Fill the device with a large file |
| A slow, lossy network | Timeouts, double taps, retries | The platform's network conditioning tools |
| Largest text size; a right-to-left language | Clipped labels; mirrored layouts | Accessibility settings; switch the device language |
| Interruption while paying | The app removed mid-flow | Switch to the banking app, or take a call |
| First launch with no network | Defaults, empty states | Flight mode before the first launch |

The first row matters most and is the easiest to skip, because developers rarely upgrade; they reinstall. A fresh installation never runs a migration, never reads a saved flag document, and never meets last year's odd data.

## From one developer to many teams

The process should grow with the app, not arrive all at once.

| Stage | Typical process |
| --- | --- |
| One or two developers | Release when ready; a checklist; crash reports; the store's staged release |
| A team of ten | A fortnightly train; release flags; beta testers; written stop limits |
| Many teams | A weekly train with a release manager; automated rollout checks like `judge`; flag removal dates enforced; every migration tested against every shipped schema |

At the largest stage the train leaves without waiting for anyone, which is only fair because flags let every team ship unfinished work switched off.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| A feature switched on by shipping it | No brake but a new build | Ship it off; turn it on with a flag |
| Bucketing with `hashValue` or the person alone | People flicker; the same riders test everything | A stable hash of flag and person |
| A risky feature defaulting to on | New installations without a network get it | Default off |
| Accepting half a flag document | A missing kill switch, or 100 per cent by accident | Refuse the whole document |
| Widening a rollout on "no crashes yet" | Too few sessions to know | Limits set beforehand; evidence before the big gates |
| Migrations tested only on fresh installs | Real old data crashes at launch | Real databases from every shipped version |
| Sorting crashes by count | A morning spent on one phone | Sort by people |
| No plan for a crash at launch | A kill switch nobody can reach | Safe mode, shipped in advance |

## In the interview

Release questions test whether you know that you cannot take an app back. Say so early, then show the tools that replace an undo button: flags that are off by default, a staged release with limits agreed in advance, migrations that survive any starting version, crash triage by people, and a safe mode.

**"How would you roll out a risky new checkout?"** Ship it behind a release flag, off by default, with a minimum build. Turn it on for staff, then 1, 5, 20, 50 and 100 per cent, comparing crash rates, completion of checkouts and support messages against the old checkout, with stop limits written down first. Keep the old checkout in the code until the new one has been at 100 per cent for a few weeks, then remove the flag and the old path.

**"Your new version crashes at launch for 3 per cent of people. What do you do?"** Pause the staged release at once, so no more people get it. Use the crash reports, grouped by people and by device, to find the cause. If the crash is in code behind a flag, turn the flag off; if safe mode exists and covers it, those people recover after two launches. Otherwise build a hotfix containing only the fix, request expedited review, and release it to everyone on the new version. Afterwards, ask why the stages did not catch it sooner, and whether the launch path needs a guard.

**"How do you test database migrations?"** Keep a real database from every schema version ever shipped, with awkward data: empty fields, very long text, values an old bug wrote. On every build, migrate each one to the latest and check the result. Also kill the app in the middle of a migration and check that the next launch finishes it correctly.

## Try it

1. A flag is on for 10% of people. You raise it to 20%. Which of the first 10% lose the feature?
2. An update cannot read the old database for 0.5% of people. What do they see?
3. The server's flag document has a typo and cannot be parsed. What does `FlagStore` do, and what do riders notice?
4. A new version crashes at every launch on one old phone model, which accounts for 0.02 per cent of sessions. Does `judge` notice? What would?
5. A rider on schema version 2 installs the latest app, and the phone dies during the step from version 3 to 4. What happens on the next launch?

### Answers

**1.** None of them. Each person's bucket for this flag is fixed, and they had the feature because their bucket was below 10. Any bucket below 10 is also below 20, so raising the percentage only adds people, those in buckets 10 to 19.

**2.** Nothing alarming, if the failure path was built. The migration stops at the last good version, and the original file was copied aside before it began. The app sends any unsent changes, starts a fresh database and downloads rides from the server, behind a short "updating your rides" message. They lose nothing the server has. The report tells the team which step failed, and the next release can fix that step and recover anything device-only from the saved copy. With 400,000 riders, 0.5 per cent is 2,000 people, too many to treat as noise.

**3.** It refuses the whole document and keeps the previous values, so riders notice nothing: flags stay as they were, and so do kill switches. The danger is on the server side, because nobody may notice that changes have stopped arriving; the app should report refused documents so a typo is seen within minutes.

**4.** Not as a halt. The overall crash rate rises from about 0.08 to about 0.10 per cent, a difference just under the margin of 0.02 points, so `judge` never halts; at best it stays on "wait" at the big gates. Yet nobody with that phone can use the app at all. Grouping by people reveals it: a new signature, all on one model. Check rates per device model and system version, and count launches that never finish per model; a model whose launches all fail should stop the rollout on its own.

**5.** Steps from 2 to 3 finished and were saved together with version 3, so the database is at exactly version 3. The step from 3 to 4 never completed, so none of its changes were stored. On the next launch, `run` sees version 3 and runs only the last step. Nothing runs twice, and nothing is half-done.

## Summary

You cannot take an app back from people's phones, so build the brakes in advance. Ship on a fixed train so that releases stay small, and ship unfinished features switched off. Bucket people with a stable hash of flag and person so that rollouts only ever add people, keep flag values on the device with safe built-in defaults, freeze them per session, let kill switches act at once, and refuse any document you cannot fully read. Release in stages with limits chosen beforehand, remembering that small stages catch disasters while proving a release good needs many sessions. Migrate stored data one step at a time, saving each step with its version number, handle the odd values that real old databases contain, and have a safe way out when a step fails. Triage crashes by the people they affect, not their count, and keep a safe mode for crashes that happen before anything else can help. Finally, test the upgrade from the last version with real data, because that is the path every person takes and the one developers rarely do.
