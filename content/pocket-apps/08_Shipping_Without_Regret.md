# 08. Shipping Without Regret

On the web, a bad release can be undone in minutes. On phones it can take days, and some people will keep the broken version for months. So the work goes into finding problems early and being able to switch things off.

The examples follow a city's bike-hire app. People find a dock on a map, unlock a bike, ride, and pay; the app keeps their ride history in a local database. Version 5.2 brings a new way to unlock: tap the bike's number instead of scanning its code. If that flow breaks, nobody in the city can ride, so it is a good test of everything this chapter describes.

## How to read this chapter

The order is that of a release. First the calendar: version numbers, the fortnightly train, the review. Then the two brakes, switches and stages, with a good deal of arithmetic about how fast each one works and how much it can prove. Then the part of a release that no brake can stop, the change to data already on the phone. Then crashes: how to read them, count them, and survive the ones that happen before the app has started. Three case studies follow, in which the usual tools do not fit. The last third is practice: thirteen weeks in the life of one feature, four bad releases, a plan for the first hour, testing, numbers to watch, an interview, questions and exercises.

| Reading | What to read |
| --- | --- |
| First | "There is no undo", "The release train", "Separate shipping from turning on", "Release in stages", "Moving stored data", "Learn from crashes" and "Choosing the fastest fix". Together they are a working release process |
| Second | The rest, with a compiler at hand. The Swift runs on the command line, and every measured table comes from running it |
| The night before an interview | The rollout table, "Two versions called 4", "Common mistakes", the mock interview and the summary |

The bike-hire app, the case studies and the incidents are invented, and so are all their figures. What the chapter says about the stores, iOS, Android and SQLite was looked up in their documentation in December 2026. Store rules change more often than anything else in this book, so look again before you rely on one.

Chapter 1 showed how slowly people move to a new version, and Chapter 3 how a server lives with the old ones. This chapter is about the app's side: what to put into a version, and what to do in the two weeks around its release.

## There is no undo

Three facts make mobile releases different from server releases.

**You cannot go back.** Neither app store lets you return people to an earlier build. A phone that has the new version keeps it until something with a higher number arrives. "Rolling back" therefore means building a *new* version that contains the old code, and sending it through review again.

**Review takes time.** Each build is checked by the store before release. Apple says that it typically reviews at least half of all submissions within 24 hours and 90 per cent within 48. Google warns that for some accounts a review can take seven days, or longer in exceptional cases. Apple can speed up the review of a critical fix if you ask, but it is a request, not a promise.

**People update slowly.** Chapter 1 modelled the curve: a fast start, then a long tail that never reaches zero. A week after release, a third of people may still run the old version; months later, a few per cent still do.

| | Server release | App release |
| --- | --- | --- |
| Time from fix to everyone | Minutes | Days for most people; never for some |
| Undo | Deploy the previous build | Ship a new build with the old code, through review |
| Versions in use at once | One, or two during a deploy | A dozen or more |
| Who decides when to update | You | Each person, or their phone overnight |

Google Play has moved a little. A release that has already reached everybody can now be halted. New people then get the version before it, and nobody else is offered the halted one. There is also a recovery tool that puts a full-screen request to update in front of people on a version you name, provided a newer one exists. Neither takes anything back from a phone. They keep the hole from getting deeper.

Everything below follows from that table. Since you cannot pull code back, you ship code that can be switched off. Since you cannot fix quickly, you release to a few people first and watch. And since old versions live on, every change to stored data and every server change must work with all of them.

## What a version number decides

If the only way back is a higher number, the numbers deserve a minute's thought. An app has two. People see the *version*, 5.2.1. The stores and the phones also compare a *build number*, which nobody else sees.

On the App Store the version must rise from release to release, and the build number must rise among the builds of one version. On Android a single whole number, the `versionCode`, decides everything: each release needs a greater one than the last, the system refuses to install a lower one over a higher one, and Google Play accepts nothing above 2,100,000,000. The visible version name is only a label.

Most teams let the build machine count: build 1,203, build 1,204. That works until two versions are in progress at once. Suppose 5.3 is with the beta testers as build 1,204, and a serious bug in 5.2 needs a hotfix. The machine builds 5.2.1 and calls it 1,205.

Google Play gives a person who belongs to several tracks the highest number published in any of them. The beta testers have 1,204, production now offers 1,205, and overnight their phones "update" from 5.3 to 5.2.1. The features they were testing disappear. Worse, 5.3 had already changed the shape of the stored data, and 5.2.1 opens a database written by a version it has never heard of.

The cure is to let the version decide the number, with the attempt in the last places.

```swift
import Foundation

/// One whole number for each build, for stores that compare whole numbers. The
/// parts keep their places, so a later version always has the higher number,
/// whichever of the two was built first. Nil when a part does not fit.
func buildNumber(_ major: Int, _ minor: Int, _ patch: Int, attempt: Int) -> Int? {
    guard (0..<210).contains(major), (0..<100).contains(minor), (0..<100).contains(patch),
          (1..<1_000).contains(attempt) else { return nil }
    return ((major * 100 + minor) * 100 + patch) * 1_000 + attempt
}
```

| Build | The machine's count | `buildNumber` |
| --- | --- | --- |
| 5.2.0, fourteenth attempt | 1,190 | 50,200,014 |
| 5.3.0, sixth beta | 1,204 | 50,300,006 |
| 5.2.1, the hotfix | 1,205 | 50,201,001 |

Now the hotfix sorts below the beta, where it belongs, and the beta testers keep 5.3. They also keep the bug, because no phone will move from 5.3.0 to 5.2.1. The fix must reach them inside the next beta, 5.3.0 attempt 7, and on the same day. Numbering cannot spare you that. It can only decide whether the testers are overlooked or thrown backwards, and being overlooked is easier to notice and to repair.

The largest number the scheme can produce is 2,099,999,999, for version 209.99.99, just inside the limit. Check that before you adopt a scheme of your own, since there is no way down. The number of seconds since 1970, a popular choice, reaches the limit in July 2036.

## The release train

Most teams release on a fixed schedule, called a *release train*: every week or two, whatever is finished leaves on time, and whatever is not waits for the next one. The schedule matters more than it seems. Without it, every release waits for "one more feature", grows larger, and becomes harder to test and riskier to ship. With it, releases stay small, and a missed train costs a week, not a crisis. Figure 1 shows one train.

![A two-week timeline. Monday: the release branch is cut. Monday to Wednesday: the team and beta testers use the build. Thursday: submitted for review. Friday: approved. The next Monday to Sunday: phased release from 1 per cent to everyone. A lower lane shows a hotfix going from fix to expedited review to everyone in about two days.](08-release-train.svg)
<p align="center">Figure 1: One release train, and the faster lane for a hotfix</p>

On Monday the team cuts a *release branch*: a copy of the code that receives only fixes from then on, while new work continues elsewhere. The build goes to the team and then to beta testers, people who agreed to try early versions. On Thursday it goes to review, and the following week it reaches people in stages, as described below.

Unfinished features ride the train too, switched off. That is what makes a fixed schedule possible: half-built work does not have to be kept out of the code, only out of sight. A later section shows how.

A *hotfix* is a release outside the schedule, for a problem that cannot wait. It contains the fix and nothing else, because every extra change is another thing that could break. Even so, it takes a day or two to reach most people, which is why the tools in the rest of this chapter, flags and staged releases, matter more than a fast hotfix lane.

### How often should it leave?

"Small releases are safer" can be put into numbers. Suppose the team finishes four changes on each working day, and one change in a hundred is bad enough to stop the release it travels in. From the branch to the last stage takes ten working days, as in Figure 1. When a release is stopped, everybody aboard waits four more days for the repair.

```swift
/// What a release schedule costs. `changes` are finished on each working day, and
/// each has the chance `bad` of being something that stops the release it is in.
struct Schedule {
    let workingDays: Int                // between two departures
    var changes = 4.0
    var bad = 0.01
    var road = 10.0                     // from the branch to the last stage
    var repair = 4.0                    // added for everybody aboard when a release is stopped

    var aboard: Double { changes * Double(workingDays) }
    var stopped: Double { 1 - pow(1 - bad, aboard) }
    /// Working days from finishing a change to its reaching everybody, on average.
    var wait: Double { Double(workingDays) / 2 + road + repair * stopped }
}
```

| A train every | Changes aboard | Chance that something stops it | Average wait of a finished change | Trains a year |
| --- | --- | --- | --- | --- |
| Week | 20 | 18% | 13.2 working days | 50 |
| Two weeks | 40 | 33% | 16.3 | 25 |
| Four weeks | 80 | 55% | 22.2 | 12 or 13 |
| Eight weeks | 160 | 80% | 33.2 | 6 |

The figures are illustrative; the shape is not. With an eight-week train, four releases in five are stopped by *something*, so a stopped release becomes normal and nobody hurries any more. And when 160 changes are aboard, finding the guilty one is itself a week's work.

The model leaves out the price of a departure. If preparing, testing and watching a release takes three days of somebody's time, the weekly train costs 150 days a year and the fortnightly one 75. That is the real reason why small teams travel less often, and it points at the right investment: whatever makes a release cheaper to carry out also makes it safer, because it can then happen more often.

### A fix must go home as well

When a problem turns up on the release branch, there are two places that need the repair: the branch, which is about to ship, and the main line, from which the next version will be cut. Fix it on the main line first and copy the change to the branch. In the other order, the copy back is a job for "after the release", and two weeks later version 5.3 brings back a bug that 5.2 had already cured. Nothing is more embarrassing to explain to a customer.

People forget, so let the build machine ask, each time a new branch is cut. Git can list the changes on the release branch that have no counterpart on the main line:

```text
$ git log --oneline --cherry-pick --right-only --no-merges main...release/5.2
4003616 fix price
```

One fix has not come home. The comparison is made by content, so a change copied with `cherry-pick` counts as the same even though its id differs, unless it had to be altered on the way. The list should be empty, or each line should have a name and a reason beside it.

### What the reviewer must be told

Unfinished features that ride along switched off raise a question of honesty. Apple's review guidelines forbid hidden, dormant or undocumented features, and require that new features be described specifically in the notes for the reviewer and be accessible for review.

So a flag is a way of deciding *when* people get something, and never a way of getting it past the review. In practice: list each new flagged feature in the review notes, say that it will be switched on in stages, and give the reviewer's test account the feature switched on. Half-built screens that nobody can reach and that will be finished in a month are a different matter. Leave them out of the build if you can. If you cannot, say what they are. And keep the servers behind the new feature running while the review lasts, since the reviewer will press the button.

## Separate shipping from turning on

Put new features behind a switch that the server controls. The code goes out turned off. Then you turn it on for the team, for 1% of people, for 10% and for everyone. If something breaks, turn it off without a new release.

The switch has to work when the server cannot be reached. Keep the last known values on the device, and build in a safe default for the first launch.

### Swift
```swift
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

## Flags on the device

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

### Beyond a percentage

Sooner or later somebody wants the flag to be on "for the west of the city", "for people who have ridden more than ten times", or "not on that one model". Each wish is reasonable, and each adds a rule that the app must be able to evaluate, in versions that you cannot change afterwards. An old app that meets a rule it does not know has only one safe answer, which is *off*.

Two ways keep this simple. The first is to let the server do the work. The app sends its version, model and system with the request for the document and receives plain answers, so that a new kind of rule needs no new app. The price is that the document now differs from phone to phone and cannot be kept in shared copies on the way. The second is to agree early on two or three rules that every version understands, such as a minimum build, a maximum system version and a list of excluded models, and to refuse all others.

Whichever you choose, avoid flags that depend on other flags. "The new receipt is on only if the new unlock flow is on" looks harmless in the document. On the phone it is a third state that nobody has tested. If two things belong together, they are one flag.

### Who may turn the switch

A flag can change the app for 400,000 people in a minute, with no review and no second pair of eyes. That is more power than the release itself has, and it is often guarded less well. A few habits put that right. Every change to a flag records who made it, when, and why, in the same list as the releases, because the first question on a bad morning is "what changed?". A second person confirms any step above 10 per cent. Turning something *off* needs nobody's permission at all.

Remember also that flag names travel to every phone and can be read by anybody who is curious enough to look at the traffic of their own device. `price_increase_june` tells the newspapers what the company has not told them yet.

## How fast is "at once"?

"Turn the flag off" sounds instant, and tables like the one near the end of this chapter say "minutes". It is worth asking what really happens in those minutes, because the riders do not come to the switch. The switch has to travel to them, and it arrives only when their app asks.

![Timeline of one visit at a dock. The app starts at 0 seconds and asks for the flags. The rider taps a bike's number at 3.1 seconds. The answer saying that the flow is switched off arrives at 4.4 seconds, too late. A second row shows the app waiting up to 2 seconds before the risky step, so that the answer arrives in time](08-switch-race.svg)
<p align="center">Figure 2: The kill switch is thrown, the phone asks for it, and the rider is faster</p>

At 08:10 on a Monday the new unlock flow starts to fail, and at 08:20 somebody throws the switch. A rider opens the app at 08:21. The app still holds yesterday's document, in which the flow is on. It asks for a new one, and while the answer is on its way the rider taps a bike's number. Figure 2 shows the race. In commuter traffic, with people who open the app in order to do one thing quickly, the rider often wins.

The next function puts 40,000 riders through that race, under three rules for when the app looks at the switch. They open the app about twice a day. A fetch takes two seconds on average on a street corner, and one in twenty never gets an answer. The rider reaches the risky step after two seconds at the earliest and six on average. All of this is illustrative.

```swift
/// Repeatable random numbers: the same seed gives the same run.
struct Draws: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: Int) { state = UInt64(truncatingIfNeeded: seed) }

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }

    mutating func fraction() -> Double { Double.random(in: 0..<1, using: &self) }

    /// A waiting time with the given mean: mostly shorter, now and then much longer.
    mutating func wait(_ mean: Double) -> Double { -mean * log(1 - fraction()) }
}

/// When the app looks at the switch.
enum Looks { case atNextLaunch, onArrival, beforeTheStep }

/// The share of people who still get the broken flow `minutes` after it was
/// switched off. They open the app about twice a day. Fetching the document
/// takes 2 seconds on average, and one time in twenty it fails; people reach the
/// step after 2 seconds or more. `cached` is how many minutes a copy may be kept
/// by machines on the way.
func stillExposed(_ looks: Looks, minutes: Double, cached: Double, people: Int = 40_000) -> Double {
    var draws = Draws(7)
    var exposed = 0
    for _ in 0..<people {
        let lastOpened = draws.wait(12 * 60).rounded(.down)     // whole minutes before this visit
        let fetch = Int(draws.fraction() * 20) == 0 ? .infinity : draws.wait(2)
        let reaches = 2 + draws.wait(4)                 // seconds
        let copyAge = draws.fraction() * cached
        let knewBefore = lastOpened < minutes - copyAge // the visit before came after the switch
        let hearsNow = copyAge < minutes && fetch < (looks == .beforeTheStep ? reaches + 2 : reaches)
        if !(knewBefore || (looks != .atNextLaunch && hearsNow)) { exposed += 1 }
    }
    return Double(exposed) / Double(people)
}
```

Here is the share of riders who still get the broken flow, by the time since the switch was thrown.

| The app looks at the switch | 1 minute | 10 minutes | 1 hour | 6 hours | 1 day |
| --- | --- | --- | --- | --- | --- |
| At the next launch | 99.8% | 98.5% | 91.9% | 60.6% | 13.3% |
| When a new document arrives | 17.1% | 16.9% | 15.7% | 10.3% | 2.3% |
| The same, and it waits up to 2 seconds before the risky step | 9.5% | 9.4% | 8.8% | 5.8% | 1.3% |
| The same, but a copy on the way may be 15 minutes old | 93.9% | 39.6% | 8.8% | 5.9% | 1.3% |

The first row is the ordinary rule for rollout values, and it shows why kill switches need a rule of their own. After an hour, nine riders in ten still get the broken flow, because their last visit was before the trouble began. That row also applies to every flag that was not registered as a kill switch. If a feature is risky, its flag should appear in the `killed` list from the first day.

The last row is about something outside the app. Documents that everybody asks for are usually served through a content network, which keeps copies close to the people. If a copy may be kept for 15 minutes, the first ten minutes of your emergency are spent handing out yesterday's flags. So give the flag document a short life there, a minute or less, or clear the copies as part of throwing the switch, and practise it.

Even the best rule leaves nearly one rider in ten, about half of them because their phone got no answer at all. For them only one brake is left, and it is not in the app. The request that unlocks a bike goes to your server. If it says which flow sent it, the server can refuse the broken one, and the app can answer the refusal by falling back to the scanning screen. That works for every rider, in the first second, with any document or none. For a feature that ends in a request, put `flow: "by_number"` in the request before the first release, and test the refusal.

## Turning it off is also a change

A team tests a new flow, switches it on, and feels safe: if anything goes wrong they can go back to the old one. But the old flow will not find the phone as it left it. While the switch was on, the new flow has been writing data.

In the bike-hire app the old flow scans a code, and it needs that code again at the end of the ride to lock the bike. The new flow knows only the number painted on the frame. Suppose the switch is thrown while 300 people are riding. Their open rides were written by the new flow, the app that comes back is the old one, and 300 bikes cannot be locked.

So the states to test are not "on" and "off". They are *histories*: on then off, off then on then off. A history of three visits has only eight forms, and a program can walk through all of them.

```swift
/// Lives through every history of a switch being on or off for `sessions`
/// visits. Each visit reads what the one before it left, then writes its own.
/// Returns the histories in which something could not be read.
func brokenHistories<Record>(sessions: Int, write: (Bool) -> Record,
                             canRead: (Bool, Record) -> Bool) -> [[Bool]] {
    (0..<(1 << sessions)).map { bits in (0..<sessions).map { bits >> $0 & 1 == 1 } }.filter { history in
        zip(history, history.dropFirst()).contains { before, now in !canRead(now, write(before)) }
    }
}

/// A ride that is still open. The old flow scanned a code and needs it again to
/// lock the bike; the new flow knows only the number painted on the frame.
struct OpenRide { var code: String?, number: Int? }
```

```swift
/// The old flow reads a ride only by its code. The new flow can use either.
let canResume = { (byNumber: Bool, ride: OpenRide) in ride.code != nil || (byNumber && ride.number != nil) }
let firstTry = brokenHistories(sessions: 3, write: { byNumber in
    byNumber ? OpenRide(code: nil, number: 4417) : OpenRide(code: "QX-81", number: nil)
}, canRead: canResume)
let secondTry = brokenHistories(sessions: 3, write: { byNumber in
    OpenRide(code: "QX-81", number: byNumber ? 4417 : nil)
}, canRead: canResume)
```

`firstTry` holds four of the eight histories, and each of them contains an "on" followed directly by an "off". The way out is in `secondTry`, which is empty: the new flow asks the server for the bike's code when it unlocks, and writes it down although it has no use for it. It is speaking the old flow's language for as long as the old flow may come back.

That is the general rule. Until the flag is removed, whatever the new code writes must be readable by the old code beside it. New fields may be added, and old ones must still be filled. The rule ends on the day the flag goes, and not before, which is one more reason to give that day a date.

## Twelve switches, seven runs

By the summer the app has twelve flags. Twelve switches allow 2¹² = 4,096 different apps, and riders hold a good many of them. Which ones has anybody tested?

Usually two: everything off, which is what the store's reviewer might see, and everything on, which is what the developers use all day. A careful team adds one run for each flag alone. All of that misses the typical fault of flags, which needs exactly two of them: the new unlock flow works, the new price screen works, and with both on, the price is asked for a bike that has no code.

Faults that need two particular settings are common, and faults that need three are much rarer. So aim at pairs. For any two flags there are four combinations to see: off and off, off and on, on and off, on and on. Twelve flags form 66 pairs, which makes 264 combinations. One run with all twelve flags set shows 66 of them at once, so it is worth asking how few runs can show them all.

Four is the lower limit, but four runs are not enough for twelve flags. Seven are, and there is a neat way to find them.

```swift
/// Test runs for on/off switches in which any two switches meet in all four
/// ways: off and off, off and on, on and off, on and on. In the first run
/// everything is off. Each switch is on in its own choice of the other runs, and
/// every choice has the same size, just over half of them.
func switchRuns(_ switches: Int) -> [[Int]] {
    var others = 1, choices = [1]
    while choices.count < switches {
        others += 1
        choices = (0..<(1 << others)).filter { $0.nonzeroBitCount == others / 2 + 1 }
    }
    return [Array(repeating: 0, count: switches)]
        + (0..<others).map { run in (0..<switches).map { choices[$0] >> run & 1 } }
}

/// The share of all possible meetings that a set of runs contains. `values[i]` is
/// how many values condition `i` can take; `size` is how many conditions meet.
func met(_ runs: [[Int]], _ values: [Int], size: Int = 2) -> Double {
    func groups(from first: Int, _ left: Int) -> [[Int]] {
        if left == 0 { return [[]] }
        return (first..<values.count).flatMap { i in groups(from: i + 1, left - 1).map { [i] + $0 } }
    }
    var possible = 0, seen = 0
    for group in groups(from: 0, size) {
        possible += group.reduce(1) { $0 * values[$1] }
        seen += Set(runs.map { run in group.map { run[$0] } }).count
    }
    return possible == 0 ? 1 : Double(seen) / Double(possible)
}
```

![A grid of seven runs by twelve switches, with a filled square where a switch is on. The first run is empty. Below it, each column has exactly four filled squares among the six remaining runs, and no two columns are the same](08-seven-runs.svg)
<p align="center">Figure 3: Seven runs in which any two of the twelve switches meet in all four ways</p>

Why it works can be read off Figure 3. In the first run everything is off, so every pair has met as off and off. In the other six runs each flag is on in four. Two flags that are each on in four runs out of six must share at least two of them, because 4 + 4 is more than 6: that is on and on. And since no two flags have the *same* four runs, each is on somewhere without the other. With six runs there are 15 ways to choose four, so the same seven runs would serve up to 15 flags, while six runs built in this way serve only ten. For a hundred flags, ten runs are enough.

| What is tested | Runs | Pairs seen | Combinations of three seen |
| --- | --- | --- | --- |
| All off, all on | 2 | 50% | 25% |
| All off, and each flag alone | 13 | 75% | 50% |
| Seven runs chosen by chance | 7 | 87% | 61% |
| Seven runs from `switchRuns` | 7 | 100% | 72% |
| Everything | 4,096 | 100% | 100% |

(The third row is the average of 400 draws.) Look at the second row. Thirteen runs, nearly twice the work, and the quarter that is missing is the very case that matters, two features on together.

The same counting serves other test conditions. Six of them, namely old, middle or new system, small, normal or large phone, normal, large or largest text, then writing direction, light or dark, and full or empty disk, make 216 combinations. Nine runs can show every pair:

| Run | System | Phone | Text | Direction | Colours | Disk |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | old | small | normal | left to right | dark | roomy |
| 2 | old | normal | large | left to right | light | nearly full |
| 3 | old | large | largest | right to left | dark | roomy |
| 4 | middle | small | large | right to left | dark | roomy |
| 5 | middle | normal | largest | right to left | dark | nearly full |
| 6 | middle | large | normal | left to right | light | nearly full |
| 7 | new | small | largest | left to right | light | nearly full |
| 8 | new | normal | normal | right to left | light | roomy |
| 9 | new | large | large | right to left | dark | roomy |

The table was found by letting a program fill the last three columns at random and ask `met` about each attempt. The same works for conditions of your own. Then share out the nine runs among the people who test the release, and nobody will have tested the same phone in the same state twice.

None of this replaces the run that matters most, the exact settings that most people will have tomorrow. Do that one first and by hand.

## Release in stages

App stores can offer an update to a small share of people first. Watch these before going further:

- Share of sessions without a crash, compared with the last version.
- Time until the app is usable.
- The main thing people do: orders, messages, bookings.
- Reviews and support messages that mention the version.

Decide *beforehand* which numbers would make you stop.

Apple's *phased release* offers an update automatically to 1, 2, 5, 10, 20 and 50 per cent of people over six days, then to everyone on the seventh. It can be paused, for up to 30 days in all. It applies only to automatic updates; anyone can still update by hand. Google Play's *staged rollout* lets you choose the percentage, raise it when you like, and halt it. Neither can take a version back from people who already have it, which is why a flag is the faster brake and the staged release the second line of defence.

![Seven stages from 1 per cent to 100 per cent. The early stages, 1 to 10 per cent, are labelled "catch disasters"; the gates before 50 and 100 per cent are labelled "need proceed". From any stage, a halt arrow leads to "pause; turn the flag off or fix the build".](08-rollout-gates.svg)
<p align="center">Figure 4: Small stages catch disasters; later gates need evidence</p>

The two brakes belong one behind the other. First 5.2 goes out in stages with the new unlock flow switched off for everybody. What can go wrong in that week is the build: a crash at launch, a migration, a slow start. When 5.2 has reached everyone who will take it soon, the flag is raised in stages of its own, and what can go wrong now is the flow. Do both at once, and each bad number has two possible causes.

The second round has a quiet advantage. Who gets 5.2 first is partly decided by habit, by phones that update overnight and people who update by hand. Who gets the *flag* first is decided by `bucket`, which is as good as drawing lots. The riders on 5.2 without the flag are then the ideal comparison: same version, same weather, same week, same mixture of phones.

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

That is the lesson of Figure 4. The small early stages cannot prove a release good; they exist to catch disasters while few people are exposed, so "wait" is enough to continue through them. The gates before 50 and 100 per cent are different: they need "proceed".

Two traps distort the comparison. Compare the same days, since weekends and weather change how people ride and therefore how they crash. And remember who updates first: people with automatic updates and newer phones, plus enthusiasts who update by hand. An early group with newer phones can make a release look healthier than it will be on the old phones that arrive at 50 per cent.

Crashes are one signal. The others need limits too, written down before the release starts.

| Signal | Stop if (illustrative) | Why it matters |
| --- | --- | --- |
| Crash rate per session | Clearly worse by more than 0.02 points | Crashes lose rides and trust |
| Time until usable, 90th percentile | Slower by more than 10% | A slow start at the dock feels broken |
| Rides started per session | Lower by more than 2% | The main task is failing without crashing |
| Support messages mentioning unlock | More than double the usual | People notice what metrics miss |

The third row catches the worst kind of failure, one that does not crash: an unlock button that does nothing shows up only as fewer rides.

## Trying the rule before trusting it

One bad release and one good one make a pleasant table. They do not tell you how the rule behaves over years: how often it stops a good release for nothing, and how much damage it lets through. That can be found out in advance, by inventing releases whose true crash rate is known and sending them through the stages by the thousand.

```swift
/// One release taken through the early stages by `judge` alone.
struct Rollout: Equatable {
    var haltedOn: Int?          // the day it was stopped
    var clearedOn: Int?         // the day it was allowed past 20 per cent
    var crashes = 0             // suffered by then
}

/// `rate` is the true crash rate of the new version, which only we know. The
/// share grows as on Apple's store up to 20 per cent, and stays there until
/// `judge` says that the release may go on, for at most `patience` days.
func takeThrough(rate: Double, patience: Int = 14, draws: inout Draws) -> Rollout {
    let old = Health(sessions: 2_000_000, crashes: 1_600)
    var result = Rollout(), sessions = 0
    for day in 1...max(patience, 1) {
        let today = day < 5 ? [8_000, 16_000, 40_000, 80_000][day - 1] : 160_000
        sessions += today
        var gap = draws.wait(1 / rate)                  // sessions until the next crash
        while gap < Double(today) { result.crashes += 1; gap += draws.wait(1 / rate) }
        let verdict = judge(new: Health(sessions: sessions, crashes: result.crashes), old: old)
        if verdict == .halt { result.haltedOn = day; return result }
        if verdict == .proceed && day >= 5 { result.clearedOn = day; return result }
    }
    return result
}
```

Two thousand releases for each rate give this:

| True crash rate | Halted by day 1 | By day 3 | By day 5 | By day 14 | Cleared by day 5 | By day 14 |
| --- | --- | --- | --- | --- | --- | --- |
| 0.08%, the same as before | 0 | 0 | 0 | 0 | 74% | 100% |
| 0.09% | 0 | 0 | 0 | 0 | 10% | 73% |
| 0.10%, worse by exactly the margin | 0 | 0.1% | 0.2% | 0.4% | 0.1% | 0.2% |
| 0.12% | 0 | 4% | 52% | 100% | 0 | 0 |
| 0.15% | 0.4% | 61% | 100% | 100% | 0 | 0 |
| 0.30% | 61% | 100% | 100% | 100% | 0 | 0 |
| 1% | 100% | 100% | 100% | 100% | 0 | 0 |

![Lines for five true crash rates over 14 days, showing the share of releases halted so far. The line for 0.30 per cent reaches the top on day 2, the one for 0.15 per cent on day 5 and the one for 0.12 per cent by day 9. The line for 0.10 per cent stays at the bottom. A dashed line shows good releases being cleared from day 5](08-judge-days.svg)
<p align="center">Figure 5: What becomes of 2,000 releases of each kind. Hardly anything happens to the one that is worse by exactly the margin</p>

Three things can be read from this. The rule never cried wolf: not one of the 2,000 good releases was stopped. That is the reward for asking for three standard errors and a margin besides.

A quarter of the good releases are not cleared on day five. Nothing is wrong with them; the evidence has not arrived yet. A plan that says "50 per cent on Saturday" must therefore allow for Sunday or Monday, or somebody will be tempted to overrule the numbers in order to keep the date.

And there is a row in which hardly anything ever happens. A release that is worse by exactly the margin is neither clearly within it nor clearly beyond it, and after two weeks `judge` still says "wait" for 99 in every 100. This is no fault in the arithmetic. It is a decision that the arithmetic hands back: such a release costs about 160 extra crashes a day once everybody has it, and somebody has to say whether that is acceptable. Write a name and a date next to the rule. "If there is no verdict after eight days, Priya decides."

### What a margin costs

Where does a margin of 0.02 points come from? Not from statistics. It is an answer to the question how much worse you would accept without noticing. Once everybody has the version, 0.02 points of 800,000 sessions are 160 more crashes a day. That is a number one can argue about in a meeting, and 0.0002 is not.

The margin also has a price, in days. The next table asks `judge` how many sessions a release needs before it is cleared, if it is exactly as good as the old one.

| Margin, in points | Extra crashes a day that you would accept | Sessions needed | Reached on day |
| --- | --- | --- | --- |
| 0.08 | 640 | 20,000, the minimum | 2 |
| 0.04 | 320 | 48,000 | 3 |
| 0.02 | 160 | 193,000 | 5 |
| 0.01 | 80 | 1,113,000 | 11, staying at 20% until then |
| 0.005 | 40 | no number is enough | never |

Halving the margin takes at least four times the sessions, because chance shrinks only with the square root of the count. The last row is stricter still. It fails on the *old* version: 1,600 crashes in 2,000,000 sessions are themselves uncertain by more than 0.005 points, and no quantity of new sessions repairs that. So use as long a period of the old version as is fair, and choose the smallest margin that lets a good release through before the train behind it arrives. For a fortnightly train, that is 0.02 points here.

## When there are only three crashes

`judge` has a weakness at the other end. It works with an approximation that is good for large counts and poor for small ones. Its lower bound is the rate less three standard errors, and for a small rate the standard error of a count of $k$ crashes is about $\sqrt{k}$. So `low` can be positive only if $k > 3\sqrt{k}$, which means about nine crashes or more. With fewer, `judge` does not halt, however few sessions they came from, unless a good part of *all* sessions crashed.

Now picture the first hour of day one: about 330 sessions, and five of them crashed. The old version would have had one crash in four such hours. Nobody would call five an accident, and `judge` says "wait".

For small counts, ask the question directly: if nothing had changed, how likely would so many be? Rare and independent events follow the Poisson distribution, whose tail is a short sum.

```swift
/// The chance of `count` or more rare events when `expected` are usual
/// (the upper tail of a Poisson distribution).
func chanceOfAtLeast(_ count: Int, expected: Double) -> Double {
    guard count > 0 else { return 1 }
    guard expected > 0 else { return 0 }
    var term = -expected, sum = 0.0                     // logarithms, so that nothing underflows
    for k in 1...count { term += log(expected / Double(k)) }
    for k in count..<(count + 1_000 + Int(expected)) {
        sum += exp(term)
        term += log(expected / Double(k + 1))
    }
    return min(sum, 1)
}

/// A brake for the first hours. `usual` is the old version's crash rate. True
/// when so many crashes would come by chance less than once in a thousand
/// releases, even if the new version used up the whole margin.
func earlyHalt(_ new: Health, usual: Double, margin: Double = 0.0002) -> Bool {
    new.crashes >= 2 && chanceOfAtLeast(new.crashes, expected: Double(new.sessions) * (usual + margin)) < 0.001
}
```

| Sessions so far | Crashes to expect from 5.1 | Crashes needed for `judge` to halt | For `earlyHalt` |
| --- | --- | --- | --- |
| 100 | 0.08 | 9 | 3 |
| 1,000 | 0.8 | 11 | 6 |
| 8,000 | 6.4 | 23 | 19 |
| 24,000 | 19 | 44 | 41 |
| 304,000 | 243 | 365 | 360 |

With several hundred thousand sessions the two rules nearly agree. With a hundred, one of them needs three times as many casualties. A version that crashes in 5 per cent of its sessions is stopped by `judge` after 171 sessions on average and by `earlyHalt` after 47; at 330 sessions an hour, that is half an hour against nine minutes. The price is a small one. Looking once an hour through the whole first day, `earlyHalt` stopped one good release in 4,000 simulated ones.

Run both: `earlyHalt` from the first minute, as an automatic brake that may pause a release and wake somebody, and `judge` at each gate.

### Crashes are not always independent

Both rules count crashes as though each were a separate throw of the dice. They are not. On day four of a good release, 144,000 sessions have produced 115 crashes, and then a single phone with a damaged file crashes 1,000 times in an afternoon. The rate is now 0.77 per cent, and `judge` halts a release that has nothing wrong with it.

The cure costs nothing. Neither function cares what it counts, so give them *people*: how many riders opened the version, and how many of them had at least one crash. The unlucky phone then counts as one. Compare with riders on the old version over the same number of days, because a person who has had the app for four days has had four days in which to crash. Use sessions to find out how much annoyance there is, and people to decide.

### A question for each model

A crash that hits everybody a little is easy to see in the total. One that hits a few people completely is not. Say that a five-year-old model accounts for 0.02 per cent of sessions, and that 5.2 cannot start on it at all. The total rate moves from 0.08 to 0.10 per cent, which is the row in the rollout table in which hardly anything ever happens. Yet for the owners of that phone the app is gone.

So ask the same question once more for each model of phone. The difficulty is that there are many of them. Riders in one city use some 600 models. If each is given an alarm that goes off by accident one day in a hundred, then with 600 of them you will be called about once or twice every day for nothing, and by the second week nobody will answer. The threshold for each has to be stricter in proportion.

```swift
/// Phones of one model that opened the new version, and how many of them have
/// never got as far as a usable first screen.
struct ModelCount {
    let model: String
    let phones: Int
    let stuck: Int
}

/// Models on which far more phones are stuck than is usual. With 600 models,
/// something odd happens to one of them every day, so the alarm for each is set
/// 600 times stricter, and all of them together cry wolf once in `oneIn` days.
func modelsInTrouble(_ counts: [ModelCount], usual: Double, oneIn: Double = 100) -> [String] {
    counts.filter { count in
        count.stuck >= 2
            && chanceOfAtLeast(count.stuck, expected: Double(count.phones) * usual) < 1 / (oneIn * Double(counts.count))
    }.map(\.model)
}
```

What counts as failure here is chosen with care: phones that opened the new version and have never reached a usable first screen. A model on which nothing starts produces that signal at once.

| Day | Sessions so far on the old model | Phones, roughly | All of them stuck: chance if nothing were wrong |
| --- | --- | --- | --- |
| 1 | 1 or 2 | 1 | 1 in 1,250: could be an accident among 600 models |
| 2 | 5 | 2 | 1 in 780,000: alarm |
| 3 | 13 | 5 | 1 in 100 million million: alarm |

On day two, with two phones, the alarm goes, and it can be believed, since the limit for 600 models is 1 in 60,000. The total would have said "wait" for ever.

Two phones are a small fact with a large meaning, so look at what they have in common before you act. Perhaps it is the model, perhaps the system version, perhaps the language. Then use the finest brake you have. Google Play lets you exclude a model of device from the app: its owners keep the version they have and are offered nothing newer. (That includes the repair, so remember to lift the exclusion when it is ready.) A flag document can carry a list of models for which a feature stays off. Stopping the release for 99.98 per cent of riders is the last resort, to be used when you cannot tell who is affected.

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

`failed(atVersion:)` leaves the data at the last version that worked, never half-way through a step. But the app's code reads only the latest shape, so it still cannot use what is there. Figure 6 shows the way out.

![Boxes for versions 1 to 4 joined by arrows labelled km to metres, add rating and rename dock. Above them, "copy the file aside", and a note that each step is saved with its version number. Below, a failure path: stop at the last good version, send the outbox, start a fresh database, download.](08-migration-chain.svg)
<p align="center">Figure 6: Every step in order, and a safe way out when one fails</p>

Before the first step, copy the database file aside. If a step fails, send anything the person has not yet sent, start a fresh database at the latest version and download what the server holds. The rides come back from the server; the copy is kept so that a later version can recover anything that only lived on the device. Report the failure with the version it stopped at, so the next release can fix that step.

"Send anything unsent" only works if the outbox from Chapter 4 can be read by every version. Keep its format small and change it rarely, so that a person whose ride history cannot be migrated still gets their unsent ratings home.

`tooNew` covers the reverse case: a database written by a newer version than the code running. Stores do not allow going back, but beta testers do it, installing the store version over a beta. The app must not open the file, and above all must not "fix" it by deleting it; it should ask the person to update.

Two practical points. Migrations run at launch, and the system may end an app that takes too long to start, so a long migration on a big database should run after the first screen appears, behind a short "updating your rides" message. And testing is cheap: keep a real database from every shipped schema version, filled with awkward values, and run each through to the latest on every build.

### Copying the file aside, properly

"Copy the database file" is a trap of its own. In write-ahead mode, which Chapter 4 described, the most recent changes are not in the database file yet. They are in a second file beside it. This is what happens on a Mac with a database of three rides, the last two of them recent (SQLite 3.53.3; the sizes are from one laptop):

```text
rides.db        8,192 bytes
rides.db-wal    8,272 bytes

copy rides.db to aside.db with an ordinary file copy:    aside.db has 1 ride
VACUUM INTO 'aside.db'                                   aside.db has 3 rides
```

The ordinary copy is a valid database that opens without complaint and has lost two rides. SQLite's documentation lists copying a database without its log among the ways to damage one, and names two safe methods an app can use: `VACUUM INTO`, which writes a complete new file, or the backup interface. Both copy the schema number along with the rows.

A copy needs room. If the phone has less free space than the database is long, the copy fails before the migration has begun, and that is a good moment to fail. Do not carry on without a copy. Start the app with the old data read-only, or with the history hidden and the unlock button working, and say what is needed: "Free 40 MB to see your old rides". A person who wants to ride home cares about the button.

## A step is history

The first migration was written three years ago, and people still arrive who need it. That gives migrations a property that no other code in the app has: they must go on doing exactly what they did on the day they shipped, while everything around them changes.

Here is how that goes wrong. The programmer who wrote step one was tidy and did not write the conversion twice.

```text
version 2.0    step 1 calls  parseDistance(km)  from the app's shared helpers

version 5.1    somebody improves parseDistance: rides under 0.1 km are treated
               as accidental unlocks and return nothing

today          a phone goes from version 1 to version 4, and every short
               ride from three years ago loses its distance
```

No test noticed, since the new rule was right for new rides. So a step contains everything it needs: its own copy of the conversion, the names of fields as text and not as today's constants, its own limits. It looks like bad style, and it is correct. A step is a record of something that happened, and nobody should be able to edit it by improving something else.

To make sure, keep the result as well as the input. For each old database in the test collection, store what it looked like after the migration on the day the step was released. If a later build produces anything different, somebody has changed the past.

### The engine is part of the phone

There is one thing that a step cannot contain. On both platforms SQLite comes with the system, and its version changes from one release of the system to another, so a step that works on your new phone may be a syntax error on an old one.

| The step uses | Needs SQLite | Which Android first has it |
| --- | --- | --- |
| `VACUUM INTO` | 3.27 | Android 11 (3.28) |
| `ALTER TABLE ... RENAME COLUMN` | 3.25 | Android 11 (3.28) |
| `ALTER TABLE ... DROP COLUMN` | 3.35 | Android 14 (3.39) |

(From SQLite's list of changes and Android's list of the versions it contains. Some makers ship a different one.) An app that supports Android 10 and renames a column in the obvious way has a migration that fails for everybody with that system, at every launch. You can bring your own copy of SQLite inside the app, or use only what the oldest supported system understands: create a new table, copy the rows over, drop the old table and rename the new one, in a single transaction. SQLite's documentation describes that procedure step by step and warns about doing it in any other order. In either case, "the oldest supported phone" on the test list is there for this reason as much as for its slowness.

### Others who open the same database

An app is often more than one program. The widget on the home screen, the part that answers a share from another app, and the one that handles a push message in the background each run on their own, and they often read the same database. After an update, nobody knows which of them starts first. It may well be the widget, at 03:00, while the app itself has not been opened for a week.

If each of them migrates when it finds an old version, two may do so at the same moment. The widget also has far less time and memory than the app, so it is the likeliest to be cut off in the middle. Give the job to one program only, the app that the person opens. The others look at the number first. If it is lower than they expect, they show what they showed last, or "open the app to update", and write nothing. If it is higher they do the same, since that is `tooNew` once more. This has to be tested on purpose: install the update over the old version, do not open the app, and look at the widget.

A watch is a harder case, because its half of the app sits on another device and may be a version behind for days. Treat what the phone and the watch send each other as you would treat a server that you do not control: with a version number, and with a tolerant reader.

## Two versions called 4

Schema versions are numbered, and two people can take the same number.

![Two branches from schema 3. On the main line, the beta of 5.2 renames dock and calls the result 4. On the release branch, hotfix 5.1.1 adds a currency and also calls the result 4. Both phones then receive 5.2 whose schema is 5: one gets the rename twice and never the currency, the other gets both](08-two-fours.svg)
<p align="center">Figure 7: The number says how many steps a phone has had, and not which ones</p>

This is how it might have gone at the bike-hire company. In March, version 5.2 is with 900 beta testers. Its migration renames `dock`, and their databases are at version 4. The same week a neighbouring town joins the scheme and charges in another currency, and the shops cannot wait: hotfix 5.1.1 adds a `currency` to each ride, on the release branch, where the latest schema is 3. So that is a version 4 as well.

When the branches are brought together, somebody puts the steps in order: metres, rating, currency, rename. The schema of the final 5.2 is 5. On a phone with the hotfix all is well. It is at 4, needs one more step, and gets the rename.

A tester's phone is also at 4. It too needs "one more step", and gets the rename that it has already had. No error appears, since the step finds nothing to rename and does no harm. The database now says 5, and there is no currency in it. The first screen that shows a price reads a field that does not exist.

The runner did what it was told. The trouble is the number: it counts steps, and the phones had taken different ones. So remember the names instead.

```swift
/// A migration known by its name and not by its position.
struct NamedStep {
    let name: String
    let run: (inout StoredData) throws -> Void
}

/// Runs the steps that this phone has not had, in the order of the list, and
/// notes each name together with its result. `done` is stored in the database.
/// Returns false if the phone has had steps that this version does not know.
func catchUp(_ data: inout StoredData, done: inout Set<String>, steps: [NamedStep]) throws -> Bool {
    guard done.isSubset(of: steps.map(\.name)) else { return false }
    for step in steps where !done.contains(step.name) {
        var copy = data
        try step.run(&copy)
        data = copy                     // in SQLite, one transaction with the line below
        done.insert(step.name)
    }
    return true
}

/// The step that a hotfix needed: every ride costs money in some currency.
func addCurrency(_ data: inout StoredData) {
    for i in data.rows.indices where data.rows[i]["currency"] == nil { data.rows[i]["currency"] = "EUR" }
}
```

```swift
let rideSteps = [
    NamedStep(name: "distance in metres", run: kilometresToMetres),
    NamedStep(name: "rating", run: addRating),
    NamedStep(name: "currency", run: addCurrency),
    NamedStep(name: "end dock", run: renameDock),
]
```

The tester's phone holds three names, and `catchUp` finds the one that is missing. The names live in a small table in the same database, and each is added in the transaction that carries out its step.

Names bring a duty with them. Phones will now run the steps in different orders, the tester's rename before the currency and everybody else's after it, so steps that were written on different branches must not depend on each other. A step that reads `dock` and another that renames it do depend on each other, and then somebody has to look. A test can do the looking: start from every combination of steps that has ever been shipped, run `catchUp`, and compare the ends. For four steps in one list that means a handful of databases and one line of code.

If you would rather keep numbers, make a rule that costs nothing: a hotfix never changes the shape of stored data. In this story, 5.1.1 could have treated a missing currency as euros in its code, and left the database alone.

## Thirty thousand rides

Some migrations are correct and still never finish.

A courier company uses the bike-hire app with one account for all its riders, and its history has 30,000 rides. On an ordinary phone the conversion to metres takes about a millisecond for each ride (illustrative), so 30 seconds. On the oldest supported phone it is four times that. If this runs before the first screen, the system ends the app for not starting. Apple's documentation shows an example with a limit of just under 20 seconds and names the migration of a large database among the usual causes. The transaction is undone, the next launch begins again from ride one, and the best customer of the company has an app that cannot be opened.

Moving the work behind the first screen helps, and brings a new trouble. While one long transaction is writing, nothing else can write. The ride of a courier who unlocks a bike in that half minute has to wait to be saved, and is lost if the app is put away first.

So do not convert the table. Teach the app to live with both shapes, and convert a few rows at a time.

```swift
/// A ride in either shape: as version 1 stored it, or as the app wants it now.
enum StoredRide: Equatable {
    case old(km: String)
    case new(metres: Int?)
}

/// Ride history that changes its shape a few rides at a time. Reading
/// understands both shapes, writing always uses the new one.
struct RideHistory: Equatable {
    private(set) var rides: [StoredRide]
    private(set) var next = 0           // every ride before this one is converted

    init(_ rides: [StoredRide]) { self.rides = rides }

    var finished: Bool { next == rides.count }

    func metres(_ i: Int) -> Int? {
        switch rides[i] {
        case .new(let metres): return metres
        case .old(let km):
            guard let km = Double(km), km.isFinite, km >= 0, km < 1_000 else { return nil }
            return Int((km * 1_000).rounded())
        }
    }

    mutating func correct(_ i: Int, metres: Int?) { rides[i] = .new(metres: metres) }

    /// One short transaction: a few rides, and how far we have got.
    mutating func convertSome(_ count: Int) {
        let end = min(next + max(count, 0), rides.count)
        for i in next..<end { rides[i] = .new(metres: metres(i)) }
        next = end
    }
}
```

`metres(_:)` reads a ride in either shape, so every screen works from the first second, converted or not. `correct`, which is what happens when a person or the server changes a ride, always writes the new shape. `convertSome` is the slow work, cut into short transactions, and each of them saves how far it has got along with the rows. The three may happen in any order. If a ride has been corrected before the conversion reaches it, `metres` reads the corrected value and writes it back unchanged.

![A strip of ride history at four moments. At first all rides are in the old shape. After some batches the left part is converted and a marker shows where to go on. In the third strip one ride in the unconverted part has been corrected and is already in the new shape. In the last strip everything is converted](08-pieces.svg)
<p align="center">Figure 8: Both shapes live side by side until the marker reaches the end. The app can be stopped at any point between two batches</p>

How large should a batch be? Suppose visits last 40 seconds on average, sometimes much less, and whatever was not finished when the app is put away is lost.

```swift
/// Visits until a history of `rides` is converted, when the work is cut off at
/// the end of each visit and a batch that was not finished is lost. Visits last
/// `visit` seconds on average. Gives up after `limit` visits.
func visitsToFinish(rides: Int, secondsEach: Double, batch: Int, visit: Double,
                    limit: Int = 1_000, draws: inout Draws) -> Int {
    var left = rides, visits = 0
    while left > 0 && visits < limit {
        visits += 1
        var time = draws.wait(visit)
        while left > 0 {
            let piece = min(max(batch, 1), left)
            time -= Double(piece) * secondsEach
            if time < 0 { break }
            left -= piece
        }
    }
    return visits
}
```

| Rides | A ride takes | Size of a batch | Visits until finished, on average | One time in ten, more than | Longest wait for another write |
| --- | --- | --- | --- | --- | --- |
| 30,000 | 1 ms | everything at once | 2.1 | 4 | 30 s |
| 30,000 | 1 ms | 500 | 1.7 | 3 | 0.5 s |
| 30,000 | 4 ms | everything at once | 21 | 48 | 120 s |
| 30,000 | 4 ms | 5,000 | 4.9 | 8 | 20 s |
| 30,000 | 4 ms | 500 | 4.0 | 6 | 2 s |
| 30,000 | 4 ms | 50 | 4.0 | 6 | 0.2 s |

For 1,500 rides, an ordinary rider's five years, none of this matters: any size finishes on the first visit. That is why the trouble is so easy to ship. It exists only for the few who use the app the most, and they do not work in your office.

Below 500 nothing more is gained in visits, but the waiting time goes on falling, so choose the batch by the wait that a person would notice. Fifty rides, a fifth of a second on the slowest phone, is a good answer here.

The price is paid in patience. Both shapes must be understood for as long as any phone may have unconverted rides, so the reading code stays for a year or more. The old column can go in a later version, whose first act is to check that `finished` is true, and to finish the work if it is not. Server teams know the pattern as *expand and contract*: add the new shape, write both or read both, move the old rows at leisure, and remove the old shape when nobody needs it. On a phone the only difference is that "nobody" takes longer.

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

Finally, pick the right rate. *Crash-free sessions* of 99.92 per cent sounds excellent. But 400,000 riders with two sessions a day make 5.6 million sessions a week, and 0.08 per cent of those is about 4,500 crashes: if they fall on different people, one rider in ninety had a crash this week. Report *crash-free people* alongside sessions; it is the number that matches what riders feel.

### What makes two crashes the same

Naming a crash after one frame has two failures, in opposite directions.

It can put different bugs into one box. Many apps have a small helper, here `Rides.Check.stop`, which is called wherever something impossible has happened, writes a line and ends the app. The first of the app's own frames is then always the helper. Five unrelated bugs arrive as one group of 900 people, somebody repairs the most obvious of the five, and the group hardly shrinks.

It can also spread one bug over many boxes. If the signature contains line numbers, a comment added at the top of a file renames every crash below it, and with each release old bugs return as "new". Names of functions are steadier than line numbers, and that is why `signature` uses them.

The next version skips the helpers it is told about and looks at two frames in place of one. A crash in `confirm` that was reached from the tariff screen is then kept apart from one that was reached from the receipt.

```swift
/// Names a crash by the first two of the app's own functions, leaving out the
/// helpers that every other function calls.
func pairSignature(of report: CrashReport, ownModule: String, helpers: Set<String>) -> String {
    let own = report.frames.filter { $0.hasPrefix(ownModule + ".") && !helpers.contains($0) }
    var names: [String] = []
    for frame in own where frame != names.last { names.append(frame) }      // a function calling itself
    return names.isEmpty ? signature(of: report, ownModule: ownModule) : names.prefix(2).joined(separator: " < ")
}
```

Two frames are a compromise. The more frames you use, the more likely it is that one bug, reached along four paths, becomes four small groups that never get to the top of the list. When a group will not shrink, look at two frames. When the list has a long tail of rare groups, look at one. No setting is right for both, and good crash services let you change it for one group at a time.

The most useful label on a group is whether it is *new*. Crashes with a signature that 5.1 never produced belong to 5.2, whatever the totals say, and somebody on the team changed that code in the last two weeks and still remembers why.

But look twice at a new name before you believe it. In 5.2, `Rides.UnlockModel.finish` was renamed `Rides.RideEnder.finish`, and nothing else about it changed.

| Signature (illustrative) | People per 100,000 on 5.1 | On 5.2 |
| --- | --- | --- |
| `Rides.UnlockModel.finish` | 12 | 0 |
| `Rides.RideEnder.finish` | 0 | 11 |

Read on its own, the second row is a new bug in 5.2, and the first is one that has been repaired. Read together they are one old bug that has moved house. So when a group appears, look for one of about the same size that has disappeared.

## From an address to a name

What the phone sends is less friendly than the table above. This is a stack from version 5.2, as it arrives:

```text
build 5.2.0-14, app loaded at 0x10459c000
0   0x10459d040
1   0x10459c8d4
2   0x10459c138
```

An address is a position in the phone's memory, and the system puts the app in a different place at each launch, so that attackers cannot rely on finding anything. That is why the report also says where the app was loaded. The difference between the two is the same on every phone with that build: 4,160 bytes from the start for the first line. A symbol file is, at heart, a sorted list of where each function begins. Finding the name means finding the last function that begins at or before the offset.

```swift
/// Where each function of one build begins, counted from the start of the app.
struct Symbols {
    let build: String                   // the build's unique id, also in every crash report
    private let starts: [(offset: Int, name: String)]
    private let end: Int

    init(build: String, functions: [(name: String, bytes: Int)]) {
        self.build = build
        var at = 0
        starts = functions.map { function in
            defer { at += function.bytes }
            return (at, function.name)
        }
        end = at
    }

    /// The function that contains this offset: the last one to begin at or before it.
    func name(at offset: Int) -> String? {
        guard offset >= 0, offset < end else { return nil }
        var low = 0, high = starts.count            // the answer is in low..<high
        while high - low > 1 {
            let middle = (low + high) / 2
            if starts[middle].offset <= offset { low = middle } else { high = middle }
        }
        return starts[low].name
    }

    /// Turns a stack of addresses, innermost first, into names. `loadedAt` is
    /// where the system put the app this time. Every address but the first is
    /// where its function will *return* to, one step after the call it made.
    func names(_ addresses: [Int], loadedAt: Int, build: String) -> [String]? {
        guard build == self.build else { return nil }       // another build's names would look right
        return addresses.enumerated().map { depth, address in
            name(at: address - loadedAt - (depth == 0 ? 0 : 1)) ?? "not ours"
        }
    }
}
```

![A strip of memory with the functions of build 5.2 laid end to end from offset 0 to 4,240. The first address of the stack falls inside Check.stop. The second address is 2,260, exactly the boundary between UnlockModel.byNumber and UnlockModel.start. One byte to the left is the function that made the call](08-address.svg)
<p align="center">Figure 9: The second address is the first byte of an innocent function. The call was made one step before it</p>

```swift
let symbols52 = Symbols(build: "5.2.0-14", functions: [
    ("Rides.App.start", 400), ("Rides.Map.draw", 1_360), ("Rides.UnlockModel.byNumber", 500),
    ("Rides.UnlockModel.start", 640), ("Rides.UnlockModel.finish", 320), ("Rides.Payments.confirm", 900),
    ("Rides.Check.stop", 120),
])
let symbols51 = Symbols(build: "5.1.0-9", functions: [
    ("Rides.App.start", 400), ("Rides.Map.draw", 1_200), ("Rides.UnlockModel.start", 640),
    ("Rides.UnlockModel.finish", 320), ("Rides.Payments.confirm", 900), ("Rides.Check.stop", 120),
    ("Rides.Legacy.scan", 900),
])
let loaded = 0x1_0459_C000
let crashStack = [loaded + 4_160, loaded + 2_260, loaded + 312]
```

| Read how | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Correctly | `Check.stop` | `UnlockModel.byNumber` | `App.start` |
| Without stepping back from return addresses | `Check.stop` | `UnlockModel.start` | `App.start` |
| With the symbols of 5.1 | `Legacy.scan` | `UnlockModel.finish` | `App.start` |

The second row needs explaining. The innermost address is where the crash happened. The others are where each function would have *continued* once the one it called had returned. Usually that is a few bytes further on in the same function. But `byNumber` ends by calling `Check.stop`, which never returns, so nothing follows the call, and the place to return to is already the first byte of the next function. Figure 9 shows it. Without the step back, the report accuses `UnlockModel.start`, which was not involved, and a good developer can lose a day looking for a bug in it.

The third row is worse, because nothing about it looks wrong. `Legacy.scan` does not even exist in 5.2. Every build has a unique id, which the crash report repeats, and `names` refuses a file whose id does not match. On Apple's platforms the symbol file is the `dSYM` and the id is a UUID. On Android, `mapping.txt` translates shortened names back, and an app bundle carries it to Google Play by itself. Building the same source twice gives two builds: keep the symbols of the one you shipped.

You will hardly ever write this code, since the crash service does it. You will meet its failures: a report full of bare numbers (no symbols were uploaded), or one that makes no sense at all (it was the wrong build). Now you know which to check first.

## Endings that leave no report

Some deaths leave no crash report of the app's own. When the system ends an app for using too much memory, or for taking too long to start, the process is simply gone, and no line of its code runs any more. An app that leaks memory on the map screen can lose a third of its visits and still show 99.9 per cent crash-free sessions.

Both platforms can tell you more. On Android 11 and later the app can ask, at its next start, why its recent processes ended, and gets a reason for each: a crash, a frozen screen, low memory, removed by the person, updated. On iOS, a daily report counts the endings by kind, among them the watchdog and the memory limit. That is a count for the day and not an explanation of one particular visit.

To connect an ending with what the person was doing, keep a mark of your own. The app writes a few facts to disk as it runs. At the next launch it reads them and strikes out every innocent explanation in turn.

```swift
/// What the app writes to disk as it runs, and reads at the next launch.
struct RunMark: Codable, Equatable {
    var appVersion: String
    var systemVersion: String
    var boot: Int                       // which start of the phone this was
    var onScreen = true                 // set on every move to and from the screen
    var saidGoodbye = false             // the system told us that we were ending
    var reportWritten = false           // the crash reporter's last act
}

enum Ending: Equatable {
    case goodbye, crash, appUpdated, systemUpdated, phoneRestarted, outOfSight, killedOnScreen
}

/// Why the last run ended, by striking out every innocent explanation.
func ending(of last: RunMark, appVersion: String, systemVersion: String, boot: Int) -> Ending {
    if last.reportWritten { return .crash }
    if last.saidGoodbye { return .goodbye }
    if !last.onScreen { return .outOfSight }
    if last.appVersion != appVersion { return .appUpdated }
    if last.systemVersion != systemVersion { return .systemUpdated }
    if last.boot != boot { return .phoneRestarted }
    return .killedOnScreen              // too much memory, or too long without an answer
}
```

![A column of six questions asked in order about the last run: was a crash report written, did the app say goodbye, was it off the screen, has the app been updated, has the system been updated, was the phone restarted. Each yes leads to an innocent or known ending. Six times no leaves: killed on screen](08-last-run.svg)
<p align="center">Figure 10: What is left when every other explanation has been struck out</p>

What remains at the bottom of Figure 10 is a run that was on the screen, in the same version, on the same system, without a restart of the phone, with no goodbye and no report. Something killed it in front of the person's eyes. It is an inference and not a fact, and some innocent cases will slip in, such as an empty battery on a phone that does not count its restarts. As a rate that you compare between two versions it is dependable, because the slips are the same in both.

Two details decide whether it works. `onScreen` must be written to disk at every change, at once, since there will be no later opportunity. And attach the name of the current screen and the amount of memory in use, so that the answer to "how many?" is followed by an answer to "where?".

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

### Launches that nobody sees

There is a bug waiting in the way this guard is used. Both systems start apps without showing them: to finish a transfer, to handle a push message, to run a job at night (Chapter 6). Such a launch never draws a first screen, so nobody calls `launchFinished`. Two quiet launches in the night, and in the morning the rider's app opens in safe mode, with its caches gone and the new features missing.

So call `launchStarted` only once it is clear that a screen will be shown, and give background work a counter of its own if it can crash too. (iOS may also prepare an app's process in advance. Apple's documentation says that no code of the app runs then, so that case takes care of itself.)

And be sure that safe mode avoids the actual danger. If the launch dies in a migration, clearing caches changes nothing, and safe mode dies in the same place. A second step is needed: after two failures leave out the caches, the flags and the restored screen; after four, leave out *everything*, the database included, and show one plain screen that can unlock a bike through the server, send a report and open the store. It is an ugly screen. Try it once in every release, because a rescue that nobody has tested is a second thing that can break.

## Which of them was it?

Safe mode saves the person and leaves a question. It switched off eight things at once: the flag document, three caches, the restored screen, and three kits that start early. One of them is to blame, and the rider would like the other seven back.

The phone can find out by itself. At each launch it switches some of the suspects on again and watches whether the launch survives. The question is how many to try at a time.

```swift
/// One of `count` suspects makes the app crash when it is switched on. Finds it
/// by launching, and counts what that costs the person holding the phone. There
/// must be at least one suspect.
func hunt(_ count: Int, culprit: Int, halving: Bool) -> (found: Int, launches: Int, crashes: Int) {
    var suspects = Array(0..<count), launches = 0, crashes = 0
    while suspects.count > 1 {
        let on = suspects.prefix(halving ? suspects.count / 2 : 1)      // the rest stay off
        launches += 1
        if on.contains(culprit) {
            crashes += 1
            suspects = Array(on)
        } else {
            suspects.removeFirst(on.count)
        }
    }
    return (suspects[0], launches, crashes)
}
```

Anybody who has searched a sorted list will want to halve: switch on four of the eight, and whatever happens, only four suspects remain. Here is what each way costs, averaged over which of the suspects is guilty.

| Suspects | One at a time: launches | Crashes | At most | Halving: launches | Crashes | At most |
| --- | --- | --- | --- | --- | --- | --- |
| 4 | 2.3 | 0.8 | 1 | 2 | 1.0 | 2 |
| 8 | 4.4 | 0.9 | 1 | 3 | 1.5 | 3 |
| 16 | 8.4 | 0.9 | 1 | 4 | 2.0 | 4 |

![Two ways of searching eight suspects, with the seventh guilty. One at a time: six quiet launches, then a crash. Halving: a quiet launch with suspects one to four, a quiet one with five and six, then a crash with seven. A chart below compares the average number of crashes, below 1 for one at a time and growing by a half with each doubling for halving](08-hunt.svg)
<p align="center">Figure 11: Halving needs fewer launches and costs more crashes. Launches are free to the rider, and crashes are not</p>

Halving is the wrong instinct. It counts launches, and a launch that works costs the rider nothing: the app opens, most of it is back, and they get their bike. Only the crashes hurt. One at a time can never cost more than one, since the first crash names the culprit. The fast algorithm is optimal for the wrong price. When you borrow a method, look at what its steps cost *here*.

The search assumes that exactly one suspect is guilty, and that it crashes every time. If two of them are harmful only together, or if the guilty one is not on the list at all, `hunt` still names somebody, the last one left. So confirm the verdict before you act on it: one launch with everything back except the accused. If that one crashes too, stay in safe mode and send a report.

And there is no reason for one phone to do all the work. If 2,000 phones are in safe mode this morning, let each try one suspect, chosen at random. No rider has more than one further crash, seven phones in eight have none, and within an hour about 250 reports all name the same kit. The team then switches it off for everybody from the server, and the other 1,750 phones never need to know what the matter was.

## Three apps that the rules do not fit

The bike-hire app is a comfortable example. It has many riders, they come every day, they are strangers to one another, and there is a server behind them. Each of the next three apps lacks one of these things, and in each case the standard advice gives the wrong answer. The apps and their figures are invented.

### Thirty thousand at the gates

A football club checks tickets with 24 handheld scanners, one at each gate, running an app that a small company wrote for it. The new version is prettier. After each good ticket the whole screen turns green, the seat appears in large figures, and a tick is drawn. The stewards asked for the large figures. The release goes through every stage in this chapter: no crash in testing, none in the first friendly match with 2,000 people, no report from anybody.

Then comes the first full house. With a quarter of an hour to go, more than four thousand people are standing in the street, and the police ask the club to delay the kick-off. Not one scanner has crashed, and every ticket was read correctly. What happened?

The tick takes 0.6 seconds to draw, and the scanner reads no new ticket until it has finished. A scan took 3.0 seconds, and now takes 3.6. In the friendly nobody noticed. The next model shows why, minute by minute: 30,000 people arrive during the 90 minutes before kick-off, more and more until half an hour before it and then fewer.

```swift
/// An evening at the ground, minute by minute. People arrive over `minutes`
/// minutes before kick-off, more and more of them until `peak`, then fewer.
struct Evening {
    var people = 30_000.0
    var minutes = 90
    var peak = 60
    var gates = 24.0

    func arriving(in minute: Int) -> Double {
        let t = Double(minute) + 0.5, top = 2 * people / Double(minutes)
        return t < Double(peak) ? top * t / Double(peak)
                                : top * (Double(minutes) - t) / Double(minutes - peak)
    }

    /// The queue at the end of each minute, when a scan takes this long.
    func queue(secondsPerScan: Double) -> [Double] {
        let served = gates * 60 / secondsPerScan
        var waiting = 0.0
        return (0..<minutes).map { minute in
            waiting = max(0, waiting + arriving(in: minute) - served)
            return waiting
        }
    }
}
```

| Seconds for a scan | People through in a minute | Longest queue | When | Longest wait | Outside at kick-off |
| --- | --- | --- | --- | --- | --- |
| 3.0 | 480 | 2,350 | 22 minutes before | 4.9 minutes | nobody |
| 3.6 | 400 | 4,800 | 18 minutes before | 12 minutes | 1,200 |

![Two curves of the number of people waiting outside, over the 90 minutes before kick-off. At 3.0 seconds a scan the queue grows to 2,350 and is gone seven minutes before kick-off. At 3.6 seconds it grows to 4,800 and 1,200 people are still outside at kick-off](08-gate-queue.svg)
<p align="center">Figure 12: A fifth more time for each scan, twice the queue</p>

The scan became a fifth slower, and the queue twice as long. A queue is what is left over when arrivals exceed the service, minute after minute. At the busiest time 667 people arrive in a minute. The old scanners fell behind by 187 a minute and the new ones by 267, they started to fall behind seven minutes earlier, and they needed longer to catch up. With 2,000 people at a friendly, arrivals never exceed the service in either version, so there is no queue and nothing to see. No amount of testing at a quarter load would have shown it.

Now go through the tools of this chapter and see how each must change.

**The measure.** Crashes per session say nothing here. The number that matters is seconds from one good ticket to the next while people are waiting, and it needs a limit written down in advance: no version may be slower than 3.1 seconds. The app knows that time without any effort. It should have been a line in the table of stop limits, next to "time until usable".

**The stages.** One per cent of 24 scanners is nobody, and "wait three days" means nothing to an app that is used on 25 afternoons a year. What can be divided is the gates. Put the new version on two of the 24 for one full house. The other 22 are a perfect comparison: same evening, same weather, same crowd. Single scans vary, say by a second and a half either way, because people fumble for their phones. After 100 scans the average is uncertain by about 0.15 seconds, so a difference of 0.6 stands out clearly. A gate with a queue makes 100 scans in six minutes, and most of the crowd is still to come. Two slow gates send their queue to the neighbours, and nobody misses the kick-off.

**The switch.** The drawing should have been behind a flag, and a flag from the server would not have helped. With 30,000 phones around it, the mobile network at the ground is at its worst just when the queue is at its longest. The brake must work without a network. This is a scanner, so let it read its orders: the head steward carries a card with a printed code, and a scanner that reads the card returns to the plain screen. The code is signed, so that a visitor cannot make one at home: the scanner holds only the public half of the key, which can check a signature and not produce one. Walking to 24 gates takes ten minutes. Throwing a switch in an office takes one second and reaches nobody.

**The way back.** The club owns the scanners and installs the app itself, which sounds like freedom. But the system still refuses to install a lower version over a higher one. The way out is to keep the last good version on the device as a *separate app*, with its own id and its own icon in grey. Changing back takes a finger and five seconds. Few public apps could ask that of people. For a tool that belongs to an organisation, it is the best undo there is, as long as the two share nothing: tickets already used are known to the server and to the neighbouring gates, never only to one of the two apps.

**The calendar.** Nothing changes in the 48 hours before a match, neither the app nor the system on the scanners. On the morning, one person walks round and reads the version from 24 start screens. It is a dull job, and it will find the one scanner that was charging in a cupboard and missed the last two updates.

What the company learned can be put in one sentence for its next release: test at the load that hurts, on the clock that people feel.

### Nine hundred beekeepers

Two people run an app in which beekeepers note what they find when they open a hive: the queen, the brood, the stores, the mites, the treatments. It has 900 users and about 450 sessions a day between April and September. The old version crashed ten times in the last 12,000 sessions, a rate of 0.08 per cent, about the same as that of the bike-hire app.

They have read about staged releases and set theirs to 1 per cent. That is nine people. How long until `judge` can clear the release? It wants 20,000 sessions as a minimum, and at 450 a day those take 44 days, with everybody on the new version. Even then it would say "wait", because ten crashes are too few to know how good the *old* version was. And a week without a single crash tells them little. It can be said exactly how little.

```swift
/// The highest failure rate that is still believable, at 95 per cent
/// confidence, after `runs` runs without a single failure.
func ceilingAfter(cleanRuns runs: Int) -> Double {
    runs > 0 ? 1 - pow(0.05, 1 / Double(runs)) : 1
}

/// The chance that at least one of `testers` people picked at random belongs to
/// the `share` of people who meet a problem.
func chanceSomeoneMeets(share: Double, testers: Int) -> Double {
    1 - pow(1 - share, Double(testers))
}
```

| Runs without a failure | The true rate may still be as high as |
| --- | --- |
| 30 | 9.5% |
| 100 | 3.0% |
| 300 | 1.0% |
| 900 | 0.33% |
| 3,000 | 0.10% |

The reasoning is short. If a run fails with probability $p$, then $n$ runs in a row succeed with probability $(1-p)^n$. The table gives the $p$ for which that chance has dropped to one in twenty. A good approximation for the head is three divided by the number of runs, known as the *rule of three*. If all 900 beekeepers open the new version once and nothing happens, it can still fail one time in 300.

So statistics cannot protect this release, and knowing it is a relief. They can stop watching a dashboard that has nothing to say and spend the time on what does work for a small app.

**Choose the testers, instead of drawing them.** `chanceSomeoneMeets` answers a simple question: if a problem touches some share of the users, how likely is it that a group of testers contains one of them?

| Share of users with the problem | 25 testers at random | 60 testers at random |
| --- | --- | --- |
| 20% | 99.6% | over 99.9% |
| 10% | 93% | 99.8% |
| 3% | 53% | 84% |
| 1% | 22% | 45% |

Twenty-five people are enough for anything common, and they are little help with what is rare. But the beekeepers are not strangers. The two developers know that one man has 400 hives and most have five; that three people use a phone from 2016; that one woman keeps her records in Welsh; that a school shares one account among 30 children. Ask exactly those. A tester who is picked because she is unusual is worth more than a dozen picked by chance, since the rare problems live with the unusual people.

**Rehearse on everybody's data.** The coming version changes how treatments are stored, and people may need those records for years. Old databases from a test collection are fine for 400,000 riders, whose data resembles each other's. Here all 900 databases can be tried. Version 4.1 changes nothing that anyone can see. It contains the migration for 4.2 and runs it at night, while the phone is charging, on a *copy* of the database. Then it compares: as many hives as before, as many inspections, the same number of treatments for each hive. It deletes the copy, and reports three numbers and yes or no.

```text
4.1, rehearsal of the 4.2 migration (illustrative)
reported     812 of 900
fine         806
different      5     treatments fewer than before
stopped        1     no room for the copy
```

The five turn out to have treatments with no date, which an old version allowed and the migration dropped. Nobody has lost anything, because nothing was real yet. The step is corrected, 4.1.1 rehearses again, and only then does 4.2 do it in earnest. The rehearsal costs one release and a fortnight. It suits large apps too; what the small one gains is that "812 of 900" is almost everybody.

**Give people their own copy.** Before the real migration, the app writes the records to a plain file that a spreadsheet can open, and offers to save it where the beekeeper wants. If all else fails, that file is the undo. It costs an afternoon to build, and it is the feature for which users write thank-you letters.

**Answer the telephone.** With 900 users, a message "the queen's colour has gone" is a finding, since one report may stand for 20 people who said nothing. Put the version number and a button "tell us" on the settings screen, and answer on the same day in release week.

**Mind the season.** In May and June, when colonies swarm, a beekeeper opens every hive each week, in gloves, with a smoker in one hand. A bug in those weeks costs records that can never be caught up. The two developers now freeze the app from the middle of April to the end of July and release in the autumn, when hives stay closed and there is time to repair. Every app has such weeks. For a tax adviser's app they are in January, for a school's in September, and for the bike-hire app on the first warm weekend of the year. Write them into the release calendar before anything else.

### A farrier, a phone and a tablet

A farrier shoes horses at 60 stables. Her app keeps one card for each horse, with the shoes it wears, the last visit and remarks such as "kicks". It runs on her phone, which is in her pocket, and on a tablet that lies in the van and is used for drawing. There is no server. Both devices keep the cards in one file in her own cloud folder. The developer chose this so that he would never have to hold anybody's data.

Now version 3 of the app wants to record the front hooves separately. The file needs a new format. In all the examples so far, each phone had its *own* database, and a migration was a private matter between an app and its data. Here two devices share the data, and they will not be updated on the same day. The phone updates itself overnight. The tablet does so when it is charged, on Wi-Fi, and not in use, which may be next week or in the autumn.

What will happen on the first morning, if nobody thinks about it? The phone opens the file, migrates it to the new format and saves it. In the evening the tablet opens a file that it does not understand. If the farrier is lucky, the old app says so and she cannot use the tablet. If she is unlucky, the old app reads what it knows, ignores the rest and saves the file, and the new notes on 60 horses are gone.

Three measures solve it, and they have to be in the app *before* the version that needs them.

**Keep what you do not understand.** An app that reads a card into fixed fields and writes those fields back destroys everything else on the card. The card should hold on to all the fields that came with it, known or not.

```swift
/// One horse's card as this version of the app knows it. The fields it does not
/// know came from a newer version on another device, and are kept as they are.
struct HorseCard: Equatable {
    private(set) var fields: [String: String]

    init(fields: [String: String]) { self.fields = fields }

    var name: String {
        get { fields["name"] ?? "" }
        set { fields["name"] = newValue }
    }

    var frontShoe: String {
        get { fields["frontShoe"] ?? "" }
        set { fields["frontShoe"] = newValue }
    }

    /// Fields that this version cannot show, so that it can say that they exist.
    var unknown: [String] { fields.keys.filter { !["name", "frontShoe"].contains($0) }.sorted() }
}
```

`unknown` serves honesty. The tablet can show "2 more notes, made with a newer version", and the farrier knows why she cannot find what she typed this morning.

**Do not write what the others cannot read.** Each device notes in the shared file which format its app can read and when it last opened the file. Whoever wants to save looks at that list first.

```swift
/// What each of a person's devices says about itself, in the shared file.
struct SharingDevice {
    let name: String
    let reads: Int              // the highest file format its app understands
    let lastSeen: Int           // the day on which it last opened the file
}

/// The newest format that every device still in use can read. A device that has
/// been silent for longer than `patience` days no longer holds the others back.
func formatToWrite(_ devices: [SharingDevice], today: Int, patience: Int = 60) -> Int? {
    devices.filter { today - $0.lastSeen <= patience }.map(\.reads).min()
}
```

![Timeline from day 95 to day 140 with two lanes. The phone gets the new version on day 98 and goes on writing format 1, because the tablet was last seen on day 71 and reads only format 1. The tablet is updated and opens the file on day 112, and from that moment both write format 2. A dashed line shows that a tablet that stayed silent would have stopped holding the phone back on day 132](08-farrier.svg)
<p align="center">Figure 13: The new format is used when the last device can read it, and not when the first one could write it</p>

```swift
let phone = SharingDevice(name: "phone", reads: 2, lastSeen: 100)
let tablet = SharingDevice(name: "tablet in the van", reads: 1, lastSeen: 71)
let onDay100 = formatToWrite([phone, tablet], today: 100)                  // 1
let onDay131 = formatToWrite([SharingDevice(name: "phone", reads: 2, lastSeen: 131), tablet], today: 131)   // 1
let onDay132 = formatToWrite([SharingDevice(name: "phone", reads: 2, lastSeen: 132), tablet], today: 132)   // 2
```

Until the tablet has been updated, the phone goes on writing format 1. It may offer the new screen already and keep the separate hooves in fields that the old app does not know, since those now survive. After 60 days without a sign of the tablet, the phone stops waiting. Otherwise one lost device would hold the format back for ever. If the tablet turns up on day 150 after all, it finds a file in format 2. It must then do what the bike-hire app does with a database that is `tooNew`: say "please update this app", and write nothing.

(A device always finds itself in the list, seen today, so a real list is never empty. For an empty one `formatToWrite` returns `nil`, and the caller has to decide.)

**Notice what the other one changed.** Version 3 writes `frontLeft` and `frontRight`, and for the old app it goes on filling in `frontShoe`. On day 105 the farrier changes the size on the tablet from 5 to 6. The old app knows only `frontShoe`, so the card now says:

```text
frontShoe    6      changed on the tablet
frontLeft    5      kept by the tablet, which does not know what it is
frontRight   5
```

Which is right? Nobody can tell from this card. So the new version writes one thing more, what `frontShoe` said when it filled in the two others: `splitFrom: 5`. If `frontShoe` and `splitFrom` differ, an old app has been here since, and its value goes to both hooves. If they are the same, the separate values count. It is one field, and it settles every case, provided it was there from the first day on which the new fields were.

Compare this with "Turning it off is also a change". That section had an old flow and a new one on the same phone, taking turns. This one has an old app and a new one on two devices, taking turns. The rule is the same: as long as the old reader may come back, write what it can read, and leave a trace that shows whether it has been.

## Thirteen weeks in the life of a feature

Before the things that went wrong, here is how it looks when it goes right, which does not mean that nothing breaks. This is the new way to unlock, from its first train to the day when its flag is deleted. The dates and numbers are illustrative.

![Two lanes over thirteen weeks. In the upper lane trains 5.2 to 5.8 leave every second week. In the lower lane the flag rises to 10 per cent in week 4, falls back to zero, and rises again from week 7 with version 5.4, reaching 100 per cent in week 9. In week 13 the old path is deleted with version 5.8](08-thirteen-weeks.svg)
<p align="center">Figure 14: The trains keep their rhythm. The feature takes the time it needs</p>

**Week 1.** The branch for 5.2 is cut on Monday. The build machine lists what has changed, and one line surprises everybody: the app asks for contacts. It came with an update of the payment kit, which goes back to the old version the same afternoon. On Tuesday the build reaches 900 testers. On Wednesday the test that installs it over 5.1 finds that a ride left open is not open afterwards. The repair goes to the main line first and then to the branch. Attempt 14, build 50,200,014, goes to review on Thursday. The note to the reviewer describes unlocking by number, says that it will be switched on in steps, and names a test account that has it.

**Week 2.** 5.2 goes out in stages with the flag at zero. On day three there are 51 crashes in 64,000 sessions, and `judge` says "wait", as it should. On day five there are 243 in 304,000, and it says "proceed". By Sunday everybody has been offered the version. No rider has seen anything new, and this is the best thing that can be said of the week.

**Week 3.** The flag goes on for 40 people on the staff. One of them finds that the number field stays under the keyboard on the smallest phone. That needs a new build, so for the time being that model is left out of the flag. On Wednesday the flag goes to 1 per cent. 5.3 leaves on time, without the feature being ready, and nobody minds.

**Week 4.** On Monday morning the flag goes to 10 per cent. There are no crashes, and as many rides start as before. But messages that mention unlocking have risen to three times the usual, against a limit of twice. Riders read a number upside down, 9166 for 9916, and unlock a bike three metres away. The app did what it was told and the person did not get a bike. On Tuesday at 15:00 the flag goes back to zero. Riders who are on the way with a bike notice nothing, since the new flow had been storing the code for the old one.

**Weeks 5 and 6.** The repair is a question, "Bike 9916, the third from the left?", and a line under every number on the frames. It rides on 5.4 with everything else that is ready. The number field is repaired too.

**Week 7.** The flag starts again, now with `minimumBuild: 50400009`, so that nobody on 5.2 or 5.3 gets the version without the question. A tenth of riders have it by Friday. Messages stay at their usual level.

**Weeks 8 and 9.** At 50 per cent the comparison is as fair as it can be, with half of the riders on 5.4 or later on each side and `bucket` deciding who is where. Unlocking takes 7 seconds by number and 11 by code. The flag goes to 100, and the calendar gets an entry: delete by week 13.

**Week 13.** The entry is due. The old flow is not deleted, because a scratched number can still be scanned, so it becomes a button of its own. What goes is the flag and the question "old or new?" in twelve places. It goes with 5.8. On the server, the flag stays at 100 for as long as versions 5.4 to 5.7 are in use.

Count the days on which this feature caused trouble: one and a half, for 10 per cent of the riders. The bug was a serious one, which no test had found and no crash report could have shown. What made it small was the order of events: build before feature, few before many, and a limit that somebody had written down in week 1.

## Releases that went wrong

Four stories, all invented, all from the bike-hire company. In each of them somebody had a flag, a stage or a safe mode, and used it as the manual says.

### The name that had been used before

In the spring of version 4.3 the team had tried unlocking by Bluetooth: walk up to the bike and it opens. The trial was called `quick_unlock`. It ended, the locks that supported it were taken off the bikes, and the flag was deleted from the server. The code stayed. Somebody removed it in 5.0, long after anybody thought of it.

Two years later a developer looks for a name for the new way to unlock, checks the list on the server, finds `quick_unlock` free, and takes it. The flag goes to 1 per cent, to 10, to 100. All the numbers for 5.2 are good.

![Lanes for four app versions along a time axis. Versions 4.3 to 4.9 contain the Bluetooth trial under the name quick_unlock. Version 5.2 contains the new flow under the same name. When the flag is raised to 100 per cent, an arrow reaches both lanes: the new flow starts in 5.2 and the dead trial comes back to life in 4.9](08-reused-flag.svg)
<p align="center">Figure 15: Deleting a flag on the server does not delete it from the phones</p>

The support desk hears of it first. Riders stand in front of a bike while the app says "searching for lock". They are the 3 per cent who still run 4.3 to 4.9, some 12,000 people. For their app, `quick_unlock` still means Bluetooth, and it has just been switched on for everybody.

The dashboards showed nothing, since they compared 5.2 with 5.1. The kill switch works, and it switches off both, so the new flow disappears for the other 97 per cent as well. What would have prevented it is one field that the flag already has:

```swift
let careless = Flag(name: "quick_unlock", percent: 100, minimumBuild: 0)
let careful = Flag(name: "quick_unlock", percent: 100, minimumBuild: buildNumber(5, 2, 0, attempt: 14)!)
let reachesOldPhones = isOn(careless, user: "rider 7", build: buildNumber(4, 9, 0, attempt: 3)!)     // true
let staysAway = !isOn(careful, user: "rider 7", build: buildNumber(4, 9, 0, attempt: 3)!)            // true
```

So three rules went on the wall. A flag without a minimum build is refused by the tool that edits flags. The list of names keeps the dead ones, with a cross beside them, and a name is never used twice. And removing a flag begins in the code and ends on the server, months later, when the last version that knows it has faded away.

This one has a famous relative. On 1 August 2012 the trading firm Knight Capital put new software on its servers that reused an old flag. One server of eight had not received the new code, and there the flag woke up a function that had been out of use for years. In about 45 minutes it sent millions of orders that nobody wanted, and the firm lost more than 460 million dollars. Before the market opened, its own systems had sent 97 messages pointing at an error, and nobody acted on them. The account is in the published order of the American securities regulator from October 2013. They had eight servers to check. An app has every phone that has not been updated.

### The repair at the back of the queue

Version 5.2 is on its third day and at 5 per cent when it turns out that the receipt never arrives if the ride ended in another town. The release is paused. By evening the repair is ready, a good review takes until the next afternoon, and 5.2.1 starts its own phased release, as the rules demand. Everybody goes home.

The phased release of 5.2.1 begins at the beginning. On its first day it is offered to 1 per cent, picked at random from *all* riders with automatic updates. Of the 20,000 who have the broken version, about 200 get the repair. The others wait their turn, among 380,000 people who have nothing to repair.

| Day of the 5.2.1 release | Offered to | Of the 20,000, still without an offer |
| --- | --- | --- |
| 1 | 1% | 19,800 |
| 2 | 2% | 19,600 |
| 3 | 5% | 19,000 |
| 4 | 10% | 18,000 |
| 5 | 20% | 16,000 |
| 6 | 50% | 10,000 |
| 7 | 100% | 0 |

Added up, the 20,000 spend 5.1 days each without even an offer. The stages that protect the healthy from a new version keep the medicine from the ill.

The stores differ here. Google says that a new release during a staged rollout goes to the same group of people as the one before it, so at 5 per cent the repair reaches exactly those who need it. Apple's description speaks of a random sample of people with automatic updates, and does not promise that it starts with those who had the last version. For such a release you have three ways. Release the repair to everybody at once, if it is one small change that has been tested properly: the button exists, even in the middle of a phased release. Or keep the stages, and let version 5.2 itself ask: anybody can update by hand from the first day, so a line in the flag document, `askToUpdate: 50200014`, makes exactly that build show "A repair is ready". Or make the repair unnecessary, because the broken part has a switch.

The second way works only if 5.2 already knew how to read that line. Build it into the first version you ever ship, next to the safe mode.

### Two launches in three

At 07:30 the service that supplies the map of docks publishes a file with a mistake in it. Every version of the app that opens the file crashes while it draws the first screen.

But there is a safe mode. After two failed launches the app starts for the third time with its caches cleared, the bad file is gone, the rider sees a map without docks and can unlock a bike. The first screen has been usable for a few seconds, `launchFinished` is called, and the counter goes back to zero. The guard has done its job.

On the next launch the cache is empty, so the app fetches the file of docks. It is still the broken one.

```swift
var launchGuard = LaunchGuard()
var morning: [String] = []
for _ in 1...6 {
    if launchGuard.launchStarted() {
        morning.append("safe mode")
        launchGuard.launchFinished()
    } else {
        morning.append("crash")         // the broken file has been fetched again
    }
}
```

`morning` reads crash, crash, safe mode, crash, crash, safe mode. Two launches in three fail, all day, and each third one downloads everything afresh from a server that is already having a bad morning.

The guard forgot too quickly. Safe mode finishing its launch proves that safe mode works. It says nothing about the normal start. So the counter should fall to zero only after a *normal* launch has finished, and a launch in safe mode should leave a note saying what it switched off. The next launch then brings things back one at a time, as `hunt` does, and stops at the one that kills it.

The second repair is at the source of the trouble. The app threw away a file that had worked yesterday in order to fetch one that nobody had tried. A downloaded file should prove itself before it replaces the last one: read it to the end, check that it contains what a map must contain, and only then swap. The old file is kept until the new one has been on the screen once. That is the rule which `FlagStore` applies to its document, and it belongs to everything that arrives from outside and is read at launch.

### The best numbers we ever had

Version 5.3 goes to 5 per cent. After three days it is a triumph: 45,000 sessions, 18 crashes, a rate of 0.04 per cent, half of what it has ever been. `judge` says "proceed", and at 20 per cent the messages begin. "Does not open." "Closes at once."

On one older system version, 5.3 dies in its first milliseconds, while a kit from another company sets itself up. The crash reporter is set up *after* that kit. There is no report, because nobody was there to write one, and there is no session either, since a session is counted when the first screen appears. The phones that crash have vanished from both halves of the fraction. The rest look better than ever, because the old phones, which used to have most of the crashes, are the ones that are missing.

The missing people were there to be seen, in a number that nobody had asked for. At 5 per cent, 20,000 riders with two sessions a day should have produced 64,000 sessions in those three days, and there were 45,000. A rate cannot show this. Only a count can.

Two things changed. The crash reporter is now the first thing that starts, before any other kit, and a test in the build checks the order. And the dashboard's first line is no longer a rate. It says how many phones took the new version, according to the store, and how many of those have been heard from by our own server, which sees the version number in each request.

| Three days after the start of 5.3 | Phones |
| --- | --- |
| Took the update, according to the store | 20,000 |
| Our server has heard from them since | 14,100 |
| Silent | 5,900 |

Some silence is normal, since people take an update overnight and do not cycle in the rain. The old version tells you how much: after three days, 5.1 had been silent on fewer than 500 phones in 20,000. The question "who is missing?" should come before the question "how are they?".

## Choosing the fastest fix

When something goes wrong, the question is which lever reaches people soonest.

| What broke | Fastest fix | Reaches most people in |
| --- | --- | --- |
| Text, prices or rules the app fetches | Change them on the server | Minutes |
| A feature that ends in a request to your server | Let the server refuse it, and the app fall back | Seconds |
| A feature behind a flag | Turn the flag off | Minutes (kill switch) or the next launch |
| A crash at launch, with safe mode built in | Safe mode, then a fixed build | Two launches; then days |
| A bug in code without a flag | A hotfix, with expedited review | One to several days |
| A version that writes bad data | Raise the minimum version (Chapter 3); make the server reject the bad writes | Minutes to block; days to update |

The last row deserves a note. Blocking a version with "please update" is a heavy hand, since it stops people mid-journey, so it is for versions that do real harm. Making the server refuse the bad writes protects the data while people update.

### The first hour

At 08:12 on a Tuesday `earlyHalt` pauses the release of 5.2 at 10 per cent and wakes the person on call. This is the sheet she works from. It fits on one page, because at that moment nobody reads two.

| Minute | Do | Do not |
| --- | --- | --- |
| 0 to 5 | Pause the release in both stores, even if it seems unrelated. Note the time | Look for the cause first |
| 5 to 10 | Ask "what changed?": releases, flags, server deployments and files from others in the last 24 hours, in one list | Trust the memory of whoever is in the room |
| 10 to 15 | Turn off the likeliest thing that can be turned off. Note the time | Turn off three things at once, or you will not know which it was |
| 15 to 25 | See whether the *new* crashes stop. Count people, by version, model and system | Wait for the total to fall: it contains the whole morning |
| 25 to 30 | Tell the support desk what riders see and what to answer. Put a line in the app if the flag document allows it | Promise a time |
| 30 to 60 | Decide with one other person: is a hotfix needed, and who is making it? | Let the one who writes the fix also answer the telephone |

Some of these need a reason. Pausing comes before thinking because it costs almost nothing. A release that was paused by mistake is a day late, and Apple allows 30 days of pauses in all. Every minute without a pause adds people who cannot be sent back.

One change at a time is hard advice when people are standing in the rain. If riders are locked out altogether, switch everything off, get them moving, and look for the cause afterwards by switching things on for the staff only. The choice is between knowing and stopping the damage, and someone has to make it aloud.

And there are two different ends. The *trouble* is over when riders can ride again. The *incident* is over when the last phone with the bad version has the good one, and that may take months. Until then the switch stays off for the build that had the bug, by raising `minimumBuild` to the repaired one, even while everybody else has the feature back. Forgetting this is common: the team switches the feature on again for its birthday, and the 6,000 phones still on the bad build all fail once more.

### What to tell people

Chapter 3 described the messages on the screen while something is broken. A release adds the store page. Its release notes are read by people who are deciding whether to update, and by those who are angry already, so they should be true and useful: "Repairs receipts that did not arrive for rides ending in Oldkirk or Marsby. If yours is missing, open the ride once and it will be sent." The person learns whether it concerns them and what to do. "Bug fixes and improvements" tells them that you know something and are not saying it.

If somebody lost data or money, write to them, and to nobody else. You know who they are, because the server knows which rides ended without a receipt. Say what happened, what you have done, and what they need to do, which should be nothing.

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

Do it as a rider would. Install the version from the store on a real phone, sign in, take a ride, leave it open, and install the new build over it. Is the ride still open? Are you still signed in? Is the saved receipt there? Then do the same from the oldest version that still has more than 1 per cent of your people. It takes half an hour, and it covers what no fresh installation can.

Test the *finished* build, too, the very file that goes to the store. What developers run all day differs from it in ways that matter. It is optimised, its unused code has been removed, it talks to the real server, and the system gives it no special patience. A function that is only ever called by name, from a text, may have been thrown away as unused, and only the finished build will show it.

### Practise the brakes

Flags, safe mode, the pause button and the plan for the first hour have one thing in common. They are used rarely, by tired people, and nobody knows whether they still work. So use them when nothing is wrong. Once in every quarter is enough.

| Exercise | What it might show (invented examples) |
| --- | --- |
| Throw a kill switch at eleven on a Wednesday, for the staff's phones only, and time it with a stopwatch | The person on call had no right to edit flags. After that was settled, it took 14 minutes, of which 12 were a copy on the way |
| Install a build that crashes at launch on purpose, three times | Safe mode started, and crashed in the same kit |
| Let somebody who has never done it release a hotfix that changes one word, from the branch to the store | The certificate had expired nine days before |
| Take a crash from a real report and find the line in the code | The symbols of the last but one version were missing |
| Restore the ride history from the copy put aside before a migration | The copy existed, and no code could read it |

Each of these took an hour or two on a quiet day. Found on the evening on which they are needed, any one of them would have cost the night. Write down how long each took, and compare it with last time. The person who does the exercise should be a different one each quarter, so that the knowledge does not live in one head.

### What changed in this build?

A finished app is a file, and a file can be read. Some of the most awkward surprises are visible there, days before any phone starts it: a kit that somebody updated has begun to ask for the location, or the app has grown by 30 megabytes because the photographs from a test were packed into it. Nobody decided these things. They came along.

So let the build machine write down a few facts about each release and compare them with the last one.

```swift
/// What can be read from a finished build without running it.
struct BuildFacts {
    let version: String
    let minimumSystem: Int
    let megabytes: Double
    let permissions: Set<String>
    let hosts: Set<String>              // servers that the app may talk to
    let kits: [String: String]          // other people's code, and its version
    let schema: Int                     // the newest shape of stored data
}

/// Everything about a new build that somebody should have meant to change.
func surprises(old: BuildFacts, new: BuildFacts, growth: Double = 0.05) -> [String] {
    var found: [String] = []
    if new.minimumSystem > old.minimumSystem {
        found.append("needs system \(new.minimumSystem), was \(old.minimumSystem): who is left behind?")
    }
    if new.megabytes > old.megabytes * (1 + growth) { found.append("grew from \(old.megabytes) to \(new.megabytes) MB") }
    found += new.permissions.subtracting(old.permissions).sorted().map { "asks for \($0)" }
    found += new.hosts.subtracting(old.hosts).sorted().map { "talks to \($0)" }
    for (kit, version) in new.kits.sorted(by: { $0.key < $1.key }) where old.kits[kit] != version {
        found.append(old.kits[kit].map { "\(kit) went from \($0) to \(version)" } ?? "contains \(kit) \(version), which is new")
    }
    if new.schema != old.schema { found.append("stored data goes from \(old.schema) to \(new.schema)") }
    return found
}
```

```swift
let build51 = BuildFacts(version: "5.1.0", minimumSystem: 16, megabytes: 61, permissions: ["location", "camera"],
                         hosts: ["api.rides.example", "tiles.rides.example"], kits: ["Charts": "4.1", "Pay": "9.0"], schema: 3)
let build52 = BuildFacts(version: "5.2.0", minimumSystem: 17, megabytes: 74, permissions: ["location", "camera", "contacts"],
                         hosts: ["api.rides.example", "tiles.rides.example", "ads.pay.example"],
                         kits: ["Charts": "4.1", "Pay": "9.2"], schema: 4)
```

For these two, `surprises(old: build51, new: build52)` has six lines:

```text
needs system 17, was 16: who is left behind?
grew from 61.0 to 74.0 MB
asks for contacts
talks to ads.pay.example
Pay went from 9.0 to 9.2
stored data goes from 3 to 4
```

The third and the fourth belong to the fifth. The new version of the payment kit wants the address book and talks to an advertising server. Somebody updated it for a harmless repair and read none of that.

The list is no judge. Each line needs a person who says "yes, I meant that", and a name beside it. Some lines have consequences outside the build. A new permission or a new kind of data changes what you must declare to the stores. Since May 2024, Apple has refused uploads in which the app or certain listed kits use some system interfaces without giving a reason in a *privacy manifest*. And raising the oldest supported system leaves people behind, who keep the last version that suited them for as long as their phone lives. Say goodbye to them deliberately, in a version that repairs everything you know of, since it will be their last.

## The one per cent nobody counts

Every rule so far compares numbers, and numbers speak for groups that are large enough. Some people will never be a large enough group.

Take riders who use a screen reader, which reads the screen aloud. Suppose they are one in 200, which makes 2,000 of the 400,000. At the first stage 20 of them get the new version. In the new unlock flow, the field for the bike's number has no label, and the screen reader says "text field". All 20 are stuck, and the share of rides started falls by a two-hundredth. The stop limit was 2 per cent. The release goes on to everybody, with all signals green, and 2,000 people can no longer ride.

The conclusion is not to set a finer limit. It is to test these paths by hand, before the first stage, because the statistics cannot see them. Going through the main task with a screen reader, with the largest text, and with one hand takes twenty minutes. Ask a rider who works that way every day to be one of the testers and pay her for it. And treat one such report as proof. When a blind rider writes that she cannot unlock a bike, no second message is needed before the release is paused.

It is tempting to solve this with data: send "uses a screen reader" with every session, and watch the group separately. Think about what that sentence says about a named person. Health is among the most sensitive things that a company can store, and a setting for blind people comes close to it. If you do count, count without the person: a total for each day, sent without an id. For most teams the twenty minutes by hand are cheaper and tell more.

### What a crash report gives away

Chapter 1 discussed what an app may know about a person. A release process collects in places where nobody looks for personal data, so go through them once.

| Where | What slips in | Instead |
| --- | --- | --- |
| The trail before a crash | The search text; the same dock every morning | Names of screens and actions; a place only with a short-lived id |
| The message of an error | "No account for anna@mail.example" | A code, `account_missing` |
| The anonymous id | The same id for years, so the reports become a diary | A new random id every month; enough to count people |
| The device's own name | "Anna's phone" | The model |
| An attached picture of the screen | Everything | None, unless the person sends it herself |
| The flag document | Names of plans that are not public | Dull names |

The trail in this chapter contains "dock 14", and that is already at the edge. One dock tells you where a bug happens. The same dock every morning, under an id that never changes, tells you where somebody lives. With a new id each month the entry is worth keeping, and without one it is not.

Then give the reports an end. After 90 days the build that crashed has been replaced twice, and a report from it is only a risk. Keep the counts and delete the rest.

### The keys to the shop

A release depends on a handful of things that are not code: two store accounts, certificates and signing keys, the password of the crash service, the right to edit flags. Usually one person set them up, long ago.

Losing them can be worse than any bug. On Android each update must be signed with the same key as the version before it. If Google Play keeps that key for you, a lost *upload* key can be replaced on request. If you keep the signing key yourself and lose it, nobody can update the app again, and you begin a new one with no users. Somebody else getting hold of them is worse still: that person can send an update to 400,000 phones in your name.

So: two people can reach every one of these, and no more than need to. Nobody shares an account. The keys live in the build system and on no laptop. The expiry dates are in the calendar, with a month's warning. And when somebody leaves the team, the list is on the table that afternoon.

## After the release

A release is finished when somebody has said so. Otherwise it simply stops being talked about, with the flag at 50 per cent and the hotfix branch unmerged. Give every train an owner for its two weeks, and give the owner a short list.

| When | Look at | Question |
| --- | --- | --- |
| First hour | `earlyHalt`; phones heard from | Does it start at all? |
| Day 1 | New crash signatures; the messages, read one by one | Is there something that 5.1 never had? |
| Day 2 to 5 | Models and systems, one by one; the slowest tenth of starts | Is somebody hit completely? |
| Before 50% | `judge` on people; rides started; support messages | Is it as good as the old one? |
| Day 14 | Phones that stopped in the middle of a migration; unmerged fixes | What is left lying around? |
| Six weeks | Flags at 100%; old code paths | What can be deleted? |

Four numbers, kept over a year, show whether the process itself is any good. How many releases were stopped? How long did it take from the first bad session to the pause? How many flags are past their removal date? And what share of sessions still runs on versions older than a year? The first should be neither high nor zero. A team that never stops a release is either very good or not looking, and it is worth finding out which.

When a release has gone wrong, meet once, a few days later, and ask two things: why did it happen, and why did the brakes take as long as they did? The second question is more useful. Bugs will always come. Whether they reach 4,000 people or 400,000 depends on the brakes.

### From one developer to many teams

The process should grow with the app, not arrive all at once.

| Stage | Typical process |
| --- | --- |
| One or two developers | Release when ready; a checklist; crash reports; the store's staged release |
| A team of ten | A fortnightly train; release flags; beta testers; written stop limits |
| Many teams | A weekly train with a release manager; automated rollout checks like `judge`; flag removal dates enforced; every migration tested against every shipped schema |

At the largest stage the train leaves without waiting for anyone, which is only fair because flags let every team ship unfinished work switched off.

If you are alone, do four things in this order. Put the crash reporter in, started first. Keep a database from every version you ship. Write the safe mode. Then add one flag document, read from a plain file on any web server. That is about a week's work, and it holds most of what this chapter can give you.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| A feature switched on by shipping it | No brake but a new build | Ship it off; turn it on with a flag |
| Bucketing with `hashValue` or the person alone | People flicker; the same riders test everything | A stable hash of flag and person |
| A risky feature defaulting to on | New installations without a network get it | Default off |
| Accepting half a flag document | A missing kill switch, or 100 per cent by accident | Refuse the whole document |
| Using a flag's name a second time | Old builds wake up old code | Never reuse a name; always set a minimum build |
| Widening a rollout on "no crashes yet" | Too few sessions to know | Limits set beforehand; evidence before the big gates |
| Raising the version and the flag together | One bad number, two possible causes | First the build, then the feature |
| Watching rates only | A build that dies too early to report looks perfect | Count the phones you have heard from |
| Migrations tested only on fresh installs | Real old data crashes at launch | Real databases from every shipped version |
| A migration step that calls today's helpers | Old data is converted by new rules | Each step carries its own copy |
| Converting all rows in one go | The heaviest users never get through | A few rows at a time, both shapes readable |
| Sorting crashes by count | A morning spent on one phone | Sort by people |
| No plan for a crash at launch | A kill switch nobody can reach | Safe mode, shipped in advance |
| A repair that starts again at 1 per cent | Those who need it wait longest | Release it to all, or let the bad build ask for it |

## In the interview

Release questions test whether you know that you cannot take an app back. Say so early, then show the tools that replace an undo button: flags that are off by default, a staged release with limits agreed in advance, migrations that survive any starting version, crash triage by people, and a safe mode.

**"How would you roll out a risky new checkout?"** Ship it behind a release flag, off by default, with a minimum build. Turn it on for staff, then 1, 5, 20, 50 and 100 per cent, comparing crash rates, completion of checkouts and support messages against the old checkout, with stop limits written down first. Keep the old checkout in the code until the new one has been at 100 per cent for a few weeks, then remove the flag and the old path.

**"Your new version crashes at launch for 3 per cent of people. What do you do?"** Pause the staged release at once, so no more people get it. Use the crash reports, grouped by people and by device, to find the cause. If the crash is in code behind a flag, turn the flag off; if safe mode exists and covers it, those people recover after two launches. Otherwise build a hotfix containing only the fix, request expedited review, and release it to everyone on the new version. Afterwards, ask why the stages did not catch it sooner, and whether the launch path needs a guard.

**"How do you test database migrations?"** Keep a real database from every schema version ever shipped, with awkward data: empty fields, very long text, values an old bug wrote. On every build, migrate each one to the latest and check the result. Also kill the app in the middle of a migration and check that the next launch finishes it correctly.

### A mock interview: sixty thousand warm flats

The remarks in italics are for you. The product is invented.

**Interviewer:** A housing company has thermostats in 60,000 rented flats, and tenants control the heating with an app. We have rewritten the screen that connects a new thermostat to a flat. How would you release it?

**Candidate:** Behind a flag, off by default. I would turn it on for 1 per cent of people, compare it with the old screen, and go on in steps to 100.

**Interviewer:** About 60 thermostats are connected each day.

**Candidate:** In all 60,000 flats together? Then my answer was too quick. One per cent of people would give me a connection every other day. I would be looking at nothing and calling it a good sign.

*The first plan was the standard one, and it was wrong here. The recovery is what counts: the candidate heard a number, did the division aloud and withdrew the plan.*

**Interviewer:** So what do you do?

**Candidate:** I count connections and not people or days. May I ask how often the old screen fails, and what a failure means for the tenant?

**Interviewer:** One attempt in twenty fails. The tenant tries again or calls us. In January that is a cold flat for a night.

**Candidate:** Then I would separate two questions. Is it broken, and is it slightly worse? The first needs few attempts, and I can make them myself. I would have staff connect thermostats in the office, 20 times for each model of thermostat. If 5 of 20 fail where I expect one, that happens by accident about once in 270 times, so I would stop there.

**Interviewer:** And slightly worse? Say, one in ten fails.

**Candidate:** That takes numbers. To tell 5 per cent from 10 with some confidence I need about 400 attempts on each side. If half of all connections use the new screen, that is 30 a day for each, so two weeks. I would run that fortnight in September and not in January.

*There is a formula behind "about 400", and the candidate could be asked for it: sixteen times the variance, divided by the square of the difference. With a rate near 7 per cent the variance is 0.07 × 0.93, or 0.065, and 16 × 0.065 / 0.0025 is 416. Knowing the order of magnitude is enough.*

**Interviewer:** How do you choose the half?

**Candidate:** With a hash of the flag's name and an id, so that the choice is stable. I would take the id of the flat and not of the person. If a couple stands in front of the thermostat with two phones, they should see the same screen.

**Interviewer:** Good. Our own technicians connect 40 of the 60.

**Candidate:** That changes the comparison. A technician who does ten a day learns any screen by the second morning, and a tenant does it once in a lifetime. I would look at the two groups separately, and the tenants' group is now only 20 a day. For them, six weeks. I might instead decide for the technicians by numbers, and for the tenants by watching ten of them do it.

*The interviewer added a fact that split the group, and the candidate noticed that forty attempts by four people are not forty independent attempts.*

**Interviewer:** The new screen fails in the middle: the thermostat has forgotten its old connection and has not made a new one. What now?

**Candidate:** This is the case I should have started with. A failure must leave the heating as it was. The thermostat should keep the old connection until the new one has been confirmed by both sides, and go on heating to its last setting without any app. If its own software cannot do that, the app must not begin until it has checked everything it can check beforehand. And there should be a button "use the old way" on the new screen, so that a tenant at 22:00 has a way out that needs no decision from us.

**Interviewer:** You mentioned the thermostat's own software. There are three versions of it in the flats.

**Candidate:** Which cannot all be updated, I assume, just as phones cannot. So the new screen has to be tested with each of the three, and with the old and the new app, since the flat below may have either. That is six combinations, and I would do all six. If there were more conditions I would test pairs.

**Interviewer:** It is Friday, 18:00, the first cold evening of the year. Somebody reports that the app closes at once on some phones. The release is at 20 per cent. Go.

**Candidate:** First I pause the release, before I know whether it is to blame. Then I ask what changed today: a flag, a file, the server. I look at which phones: model, system, version, and at the count of phones we have heard from, because an app that dies at once may not send reports. If the crash is tied to something that I can switch off, I do that. In parallel somebody tells the support desk to say that the wheel on the thermostat works without the app. That sentence helps more people tonight than any repair.

**Interviewer:** And if there is no switch?

**Candidate:** Then I hope that we built a safe mode, and I check whether it covers this. If it does not, a hotfix with one change, an expedited review, and it goes to everybody who has the bad version at once, not to 1 per cent. Realistically that is Saturday night or Sunday.

**Interviewer:** What would you want to have built before that Friday?

**Candidate:** Four things. A crash reporter that starts before everything else. A safe mode that can reach the "warmer" and "colder" buttons and nothing more. A flag document that the app reads before it does anything optional. And a rule that nothing is released between October and the end of the first cold spell.

*A strong ending: the candidate connects the tools with the product. In this app the week of release matters more than any percentage.*

What made it good? The candidate changed the unit of counting when the first number arrived, asked what a failure costs, and said "realistically" about the time. What was missing? There was no word about people who cannot see the screen, or about what the crash report may say about who is at home. Ten minutes are short, and one sentence on each would have been enough.

## Questions and answers

**Should the percentages be of people, phones or accounts?** Use whatever has to agree with itself. If two phones of one person share data, use the account, or one phone will write what the other cannot show. If the feature belongs to a place, use the place. For someone who has not signed in there is only a random id kept on the phone. Decide what happens at sign-in, since the bucket then changes: keep the old answer until the next launch.

**What percentage should a new flag start with?** With none, and a list of names. Staff first, then the testers, then 1 per cent. The first two find what is broken, and only then is it useful to ask what is worse.

**Our team is small. Do we need a service for flags?** No. A file on a web server, with a number that rises, read at launch and checked before use, does everything in this chapter. What you would miss is the history of who changed what. Keep the file in the same repository as the code, and you have that as well.

**How do I test a change to the flag document before it reaches everybody?** Run the app's own reading code on it in the tool that publishes it, so that a document that phones would refuse never leaves the house. Then publish it for the staff's phones, look, and publish it for all. It takes five minutes. An unreadable document does little harm, because phones refuse it and somebody notices; a *readable* document with a zero too many is the one to fear.

**How do I remove a flag?** In four steps, and in this order. Set it to 100 per cent and wait a few weeks. Delete the old path and the question from the code, and release that. Wait until the versions that still ask have shrunk to a share you can bear, or are below the minimum version. Only then delete it on the server, and put its name on the list of names that may not be used again.

**May a hotfix skip the beta?** It may skip the waiting and not the testing. Install it over the bad version, on a phone that has the problem, and see that the problem is gone. Then take one ride. That is half an hour. Many second hotfixes exist because the first one was released without it.

**How long must we keep the first migration steps?** Until the data they convert is worth less than the trouble. The server knows how many people still open versions that old. When it is a handful, change the route: for anything below version 3, copy the file aside, send the outbox, and download the history afresh, exactly as after a failed step. That is one tested path in place of ten old ones.

**Can a migration be undone?** Hardly ever by running it backwards, since the step from kilometres to metres forgot which rides had been written as "2.40". What you can do is add a step forwards that repairs the damage, from the copy that was put aside if need be. Keep that copy for as long as you might need it, two versions or so, and then delete it: it holds personal data and takes up room.

**Is 99.9 per cent of sessions without a crash good?** It depends on how many sessions a person has. With two a day, one person in 17 has a crash each month at that rate. Count people. The store has a view as well: Google Play calls an app's behaviour bad when 1.09 per cent of its daily users notice a crash, or 0.47 per cent notice it freezing, and also when 8 per cent do on one single model of phone. An app beyond those limits may be shown to fewer people. They are the bottom of what is acceptable, and no target.

**The app froze but did not crash. Does any of this see it?** Not unless you ask. A frozen app looks alive to the crash reporter until the system or the person ends it. Android keeps "not responding" as a reason for an ending. For your own count, let a second thread check every few seconds that the main one answers, and write down when it does not. Put freezes into the stop limits, because for the rider at the dock there is no difference.

**Should iOS and Android be released on the same day?** The two reviews take different times, so a common day is a matter of luck. Release each when it is ready, with the feature off, and raise the flag when both have arrived. Give the two platforms separate percentages. A crash on one is no reason to stop the other, and a feature that friends use together should be there for both.

**Who may overrule the numbers?** One named person, in writing, with a reason. "We continue at 50 per cent although `judge` says wait, because the affected model has been excluded" is a good reason. "The campaign starts on Monday" is a reason too, and a week later it is useful that somebody wrote it down.

**Do we need all this for an app that is used inside one company?** Less of the statistics and more of the telephone. You know every user, you may be able to install versions yourself, and you can ask people to wait until the shift is over. The parts about stored data, about the crash at launch and about two versions at once apply without any change. The scanners at the football ground are the example.

**What do beta testers find, and what do they miss?** They find what is broken for many, and they are kind to it. They have new phones and good networks, and they are curious, so they never represent the people who only want to get home. With Apple's TestFlight a build can be tested by up to 10,000 outsiders and stops working after 90 days, so a tester who has lost interest may one day have an app that no longer opens. Tell them how to get back to the version from the store, and remember that their database may then be `tooNew`.

## Try it

1. A flag is on for 10% of people. You raise it to 20%. Which of the first 10% lose the feature?
2. An update cannot read the old database for 0.5% of people. What do they see?
3. The server's flag document has a typo and cannot be parsed. What does `FlagStore` do, and what do riders notice?
4. A new version crashes at every launch on one old phone model, which accounts for 0.02 per cent of sessions. Does `judge` notice? What would?
5. A rider on schema version 2 installs the latest app, and the phone dies during the step from version 3 to 4. What happens on the next launch?
6. Which makes a fortnightly train safer: halving the number of changes, or halving the chance that a change is bad?
7. In the first hour of a release there are 330 sessions and 5 crashes. The old version crashes in 0.08 per cent of its sessions. What do `judge` and `earlyHalt` say, and what do you do?
8. The app now has 20 flags. How many runs does `switchRuns` need? And at how many flags does it need a ninth?
9. The club cannot get a new version of the scanner app before the next match. How many extra gates would make up for the 0.6 seconds?
10. Somebody throws the kill switch. A minute later a phone receives an *older* copy of the flag document from a machine on the way. What happens in `FlagStore`? Repair it.
11. The number of phones heard from each day falls on every weekend. Write an alarm that notices when a day is much too quiet, without going off each Saturday.
12. The farrier lends her tablet to an apprentice, who uses it daily and never updates it. Which format do the two devices write, and for how long? What would you change?
13. Your own app has 8,000 users who open it once a day. You release a new version to 5 per cent. What can you learn on the first day, and what not?

### Answers

**1.** None of them. Each person's bucket for this flag is fixed, and they had the feature because their bucket was below 10. Any bucket below 10 is also below 20, so raising the percentage only adds people, those in buckets 10 to 19.

**2.** Nothing alarming, if the failure path was built. The migration stops at the last good version, and the original file was copied aside before it began. The app sends any unsent changes, starts a fresh database and downloads rides from the server, behind a short "updating your rides" message. They lose nothing the server has. The report tells the team which step failed, and the next release can fix that step and recover anything device-only from the saved copy. With 400,000 riders, 0.5 per cent is 2,000 people, too many to treat as noise.

**3.** It refuses the whole document and keeps the previous values, so riders notice nothing: flags stay as they were, and so do kill switches. The danger is on the server side, because nobody may notice that changes have stopped arriving; the app should report refused documents so a typo is seen within minutes.

**4.** Not as a halt. The overall crash rate rises from about 0.08 to about 0.10 per cent, a difference just under the margin of 0.02 points, so `judge` never halts; at best it stays on "wait" at the big gates. Yet nobody with that phone can use the app at all. Grouping by people reveals it: a new signature, all on one model. Check rates per device model and system version, and count launches that never finish per model; a model whose launches all fail should stop the rollout on its own. `modelsInTrouble` does this, and needs two phones to be sure.

**5.** Steps from 2 to 3 finished and were saved together with version 3, so the database is at exactly version 3. The step from 3 to 4 never completed, so none of its changes were stored. On the next launch, `run` sees version 3 and runs only the last step. Nothing runs twice, and nothing is half-done.

**6.** It makes no difference that you could measure. With 20 changes at 1 per cent, the chance of a stop is 18.2 per cent; with 40 changes at 0.5 per cent it is also 18.2. (The exact values differ in the fourth place.) For small chances only the product counts, changes times badness. Halving the number of changes is usually the cheaper of the two, because it needs only a calendar, and it also halves the search when something does go wrong.

**7.** `judge` says "wait": with five crashes its lower bound is still below zero. `earlyHalt` says stop. Even with the whole margin allowed for, 0.1 per cent, one would expect a third of a crash in 330 sessions, and five or more would come by chance about once in 40,000 such hours. Pause, then look whether the five are five people. If they are one phone, count that phone once, and there is nothing to stop.

**8.** Eight: the empty run and seven others, in which each flag is on in four. There are 35 ways to choose four of seven, so eight runs serve up to 35 flags. The 36th needs a ninth run. Two flags that are each on in four runs of seven must share one, since 4 + 4 is more than 7. That is the whole proof for "on and on".

**9.** Each gate now lets 16.7 people through in a minute and before it was 20. To keep the old 480 a minute you need 480 / 16.7 = 28.8, so 29 gates, five more. `Evening` with 29 gates and 3.6 seconds gives a longest queue of 2,267, slightly better than before the update. With only two more the queue still reaches 3,672, though it is gone by kick-off. Trying the numbers in the model costs a minute, and finding five more scanners and stewards may be easier than anything that involves an app store.

**10.** `FlagStore` takes every readable document, so the older one replaces the newer, the `killed` list is empty again, and the broken flow returns. The document needs a number that rises with each change, and the app must refuse anything that does not go up.

```swift
/// A numbered flag document. The number rises with every change on the server.
struct NumberedDocument: Decodable { let number: Int }

struct CarefulFlags {
    private(set) var store: FlagStore
    private(set) var number = 0

    init(defaults: [Flag]) { store = FlagStore(defaults: defaults) }

    /// Takes a document only if it is newer than the one we have.
    mutating func receive(_ json: Data) -> Bool {
        guard let new = try? JSONDecoder().decode(NumberedDocument.self, from: json).number,
              new > number, store.receive(json) else { return false }
        number = new
        return true
    }
}
```

Test it with document 8, which kills the flow, followed by document 7: the second is refused, and the flow stays off. The number brings a new danger. If somebody restores the server from an old backup, its count begins again at a lower number, and every phone refuses every change from then on, in silence. A number made from the time of the change is safer than a counter, and phones should report the number they hold, so that you can see them lag behind. Save the number to disk together with the document.

**11.** Compare each day with the same weekday of the weeks before, and use the middle value so that one public holiday does not spoil the comparison.

```swift
/// The days on which too few phones had been heard from by the usual hour.
/// `heard[d]` is the count on day `d`. A day is compared with the same weekday
/// of the four weeks before it.
func quietDays(_ heard: [Int], drop: Double = 0.3) -> [Int] {
    heard.indices.filter { day in
        let before = (1...4).map { day - 7 * $0 }.filter { $0 >= 0 }.map { Double(heard[$0]) }.sorted()
        guard before.count >= 2 else { return false }
        let usual = (before[(before.count - 1) / 2] + before[before.count / 2]) / 2     // the median
        return Double(heard[day]) < usual * (1 - drop)
    }
}
```

With fewer than two earlier weeks it stays silent, since there is nothing to compare with. A drop of 30 per cent is a coarse limit for a whole country and a fine one for a single city in the rain. Then try to break it: a fault that lasts for weeks becomes the new normal after two of them, and the alarm stops. That is why the owner of the release writes the day down as an incident and excludes it from the comparison.

**12.** Format 1, for as long as the apprentice uses the tablet, because `formatToWrite` waits for every device that has been seen within 60 days. Nothing is lost: the phone keeps the separate hooves in fields that the tablet preserves. But the wait has no end, and one day a version comes that *needs* the new format. So give it a last date. From the first day the tablet shows "This device keeps the others on the old format", with a button that opens the store. After a date that has been announced on both screens, the phone writes format 2 all the same, and the tablet can only read until it is updated. Whether you may do that depends on what the tablet is needed for that week, and the farrier should be the one to press the button.

**13.** Five per cent of 8,000 are 400 sessions a day. If the old rate was 0.08 per cent, `earlyHalt` stops the release at the fourth crash, which means a version that crashes in about 1 per cent of its sessions. So the first day finds disasters. A version that is twice as bad as the last one, at 0.16 per cent, gives less than one crash on that day, and you will not see it. `judge` wants 20,000 sessions, which take two and a half days with everybody on the new version, and to be sure within 0.02 points it would need the 193,000 of the table, more than three weeks. Therefore raise the share quickly once the first day is quiet, choose a coarser margin, and put your time into the upgrade test, a few well-chosen testers, and reading every message.

## Summary

You cannot take an app back from people's phones, so build the brakes in advance.

Ship on a fixed train, so that releases stay small, and let build numbers follow the version. Ship unfinished features switched off. Bucket people with a stable hash of flag and person, keep flag values on the device with safe defaults, freeze them per session, let kill switches act at once, and refuse any document you cannot fully read. Remember that a switch arrives only when the app asks, so let the server be the last brake. While a flag exists, the new code must write what the old code can read.

Release in stages, first the build and then the feature, with limits chosen beforehand. Small stages catch disasters; proving a release good needs many sessions. Count people, look at each model of phone, and ask who is missing before you ask how the others are.

Migrate stored data one step at a time, saving each step with its version number. A step contains everything it needs and is never edited again. Large histories change a few rows at a time, with both shapes readable. Copy the database properly before you begin, and have a way out when a step fails.

Triage crashes by the people they affect. Keep the symbols of the build you shipped. Keep a safe mode for crashes that come before anything else can help, make sure that it covers the real danger, and bring things back one at a time.

Where the usual tools do not fit, change the unit: gates and seconds at a football ground, chosen testers for nine hundred beekeepers, two devices and one file in a farrier's van. Test the upgrade from the last version with real data, because that is the path every person takes and the one developers rarely do.

And when it goes wrong, pause first. Then ask what changed.
