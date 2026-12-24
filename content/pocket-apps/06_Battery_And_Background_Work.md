# 06. Battery and Background Work

People do not see which app drained the battery until they open the settings page that lists them in order. The aim is not to be on it.

This chapter follows a public radio station's listening app. People use it to hear the live stream, follow the station's programmes as podcasts, download episodes for the commute, and carry on listening on another device from where they stopped. Most of its use happens with the screen off and the phone in a pocket, which makes it a good teacher: everything it does in the background is paid for from a battery the person never sees it touching.

Chapter 1 introduced the main costs, and showed that the radio's tail makes scattered network requests expensive. This chapter puts numbers on all four costs, shows how to gather work so it is done once, explains how to ask the system to run work later instead of running it yourself, and covers jobs that must survive being stopped halfway.

## What uses power

- **The screen.** Mostly not up to you, though dark pages help on some displays.
- **The radio.** It stays awake for several seconds after each transfer, so ten small requests a few seconds apart cost far more than one larger one.
- **Location.** Precise satellite positioning is expensive. Knowing the neighbourhood is cheap.
- **Work on the processor,** above all work that runs while the screen is off.

The common theme is to gather work together, do it once and then be quiet.

To reason about energy, you need rough power figures. The ones below are round numbers for reasoning, not measurements: real values vary by phone, by signal and by what else is running. The battery is taken as 15 watt-hours, a mid-range phone. One watt for one hour is one watt-hour, and 3,600 joules.

| Activity | Rough draw | What makes it worse |
| --- | --- | --- |
| Screen on, medium brightness | 1 W | Brightness; on some displays, light colours |
| Mobile radio awake | 1 W | A weak signal, which makes the phone transmit harder |
| Wi-Fi awake | 0.5 W | Less than mobile, with a much shorter tail |
| Satellite positioning (GPS) | 0.3 W | Running continuously; indoors, where it searches longer |
| Playing audio, screen off | 0.2 W | Little; this is what phones are built to do |
| Processor busy on one core | 1–2 W | Heavy work, such as decoding video or parsing large files |
| Asleep, screen off | Well under 0.1 W | Anything that wakes it |

### Swift
```swift
import Foundation

/// One kind of activity and its rough power draw. The watts are round
/// figures for reasoning, not measurements of any particular phone.
struct Activity {
    let name: String
    let watts: Double
    let secondsPerDay: Double
}

/// Watt-hours used in a day, and that as a percentage of the battery.
func dailyCost(_ activities: [Activity], batteryWattHours: Double) -> (wattHours: Double, percent: Double) {
    let joules = activities.reduce(0) { $0 + $1.watts * $1.secondsPerDay }
    let wattHours = joules / 3600
    return (wattHours, wattHours / batteryWattHours * 100)
}
```

Here is a day for a typical listener: an hour of podcasts with the screen off, five minutes of browsing with the screen on, and two 60 MB episodes downloaded over home Wi-Fi at 20 Mbit/s, which takes 48 seconds. The app also reports the listening position, so that another device can carry on from the same place and the station can count listeners. Suppose it does so every 30 seconds, as soon as each position is known. Each report wakes the mobile radio for half a second of transfer and a ten-second tail, Chapter 1's figures, and 30 seconds apart the tails never overlap: 120 reports cost 120 × 10.5 = 1,260 seconds of radio.

| Activity | Watts | Seconds | Joules |
| --- | --- | --- | --- |
| Audio, screen off | 0.2 | 3,600 | 720 |
| Screen on | 1 | 300 | 300 |
| Downloads on Wi-Fi | 0.5 | 48 | 24 |
| Position reports, sent at once | 1 | 1,260 | 1,260 |
| Total | | | 2,304, or 0.64 Wh: 4.3% of the battery |

The position reports cost more than the audio. That is typical: the work the person asked for is cheap, and the overhead around it, sent without thought, is what puts an app on the settings page. Sent in batches, as the next section shows, the reports cost 42 seconds of radio and the day's total falls to 1,086 joules, 2 per cent of the battery.

Each line of the table has a lever. **The screen** is mostly the person's business, but an app that keeps it awake, for example by stopping it from dimming on a "now playing" page, pays the largest cost there is. **The radio** costs most when it is woken often, and on a weak signal, when it transmits harder and transfers take longer; the same download costs several times more in a basement than in a living room. **Location** is the subject of its own section below. **The processor** matters most while the screen is off, because then the app's work may be the only reason the phone is not asleep. On Android, code that holds a *wake lock*, which keeps the processor running with the screen off, and forgets to release it, is a classic cause of a dead battery by lunchtime.

## Gather work, then be quiet

Most of what an app does in the background can wait a little. A report of the listening position is useful within minutes, not milliseconds. Gathering such work and sending it together is called *batching*, and the question is when a batch should go.

Four moments make sense. When the batch is **big enough** to be worth a trip. When the oldest item has **waited long enough**: nothing should wait for ever. When something **urgent** joins it: if the person pauses, the position should reach the server at once, because they may pick up a tablet a minute later and expect to carry on. And when the radio is **already awake** for something else, such as the app refreshing the episode list. Joining a transfer that is happening anyway costs almost nothing, because its tail is already being paid for; this is called *piggybacking*.

### Swift
```swift
/// Keeps small reports until a trip on the radio is worth it.
struct ReportBatcher {
    var maxCount = 50
    var maxAge = 900.0          // seconds: nothing waits longer than 15 minutes
    private(set) var queued: [(report: String, at: Double, urgent: Bool)] = []

    mutating func add(_ report: String, at now: Double, urgent: Bool = false) {
        queued.append((report, now, urgent))
    }

    /// `radioAwake` is true when the app has just used the network for
    /// something else, so the radio's tail is already paid for.
    func shouldSend(at now: Double, radioAwake: Bool) -> Bool {
        guard let oldest = queued.first?.at else { return false }
        return radioAwake || queued.count >= maxCount || now - oldest >= maxAge
            || queued.contains { $0.urgent }
    }

    /// The first `count` reports reached the server. After a failure, call
    /// nothing: the reports stay where they are, and keep their age.
    mutating func sent(_ count: Int) { queued.removeFirst(min(count, queued.count)) }
}
```

The batcher does not send anything itself. It holds the reports with the time each was added, and answers one question: should the app send now? The app asks after adding a report and whenever it uses the network for something else. Removing reports only after the server confirms them, with `sent`, means a failed send loses nothing, and the reports keep their original times, so the age rule still applies to them.

Trace an hour of listening. A position report is added every 30 seconds from 0 to 3,570 seconds. At 1,200 seconds the person opens the app and the episode list refreshes, so the radio is awake. At 3,600 seconds they pause, which adds an urgent report.

| Time (s) | Why it sends | Reports sent |
| --- | --- | --- |
| 900 | The report from 0 s has waited 15 minutes | 31 |
| 1,200 | The radio is awake for the episode list | 10 |
| 2,130 | The report from 930 s has waited 15 minutes | 31 |
| 3,060 | The report from 2,160 s has waited 15 minutes | 31 |
| 3,600 | The pause is urgent | 18 |

![Two timelines over an hour. Sending each report at once wakes the radio 120 times. Batching sends at 15 minutes, joins the episode-list refresh at 20 minutes, sends at 35.5 and 51 minutes, and sends at once when the person pauses at 60 minutes](06-report-batching.svg)
<p align="center">Figure 1: The same 121 reports, sent at once or gathered</p>

All 121 reports arrive, and the radio is woken for them only four times; the fifth send rides on the episode-list refresh. Four wake-ups cost 4 × 10.5 = 42 seconds of radio, against 1,260 for sending each at once, as Figure 1 shows. The person loses nothing: the position that matters most, where they paused, arrives at once.

The four numbers are choices, not laws. A `maxAge` of 15 minutes means the station's listener counts are up to 15 minutes old, which suits a station but would not suit a live vote. `maxCount` keeps a single request from growing too large after a long offline stretch; when more than 50 wait, the app sends 50 and asks again. And the urgent rule should be used sparingly: if every report is urgent, nothing is batched. Chapter 4's outbox and this batcher are cousins; the outbox protects the person's work, while the batcher spends the radio wisely on data nobody typed.

## Ask the system to run it

Modern phones do not let apps run freely in the background. You describe the job and its conditions, and the system picks a moment: *upload these when on Wi-Fi*, *refresh this about once a day, preferably while charging*.

| Need | Tool |
| --- | --- |
| Finish a short task when the app is closing | A few extra seconds from the system |
| A transfer that must survive closing | The background transfer service |
| Regular refresh, exact time not important | Scheduled background work |
| Something the person is following now, such as a run | An ongoing activity, visible to them |
| React to something on the server | A push notification |

Never promise that something will happen at an exact time in the background. It may be delayed for hours, or not run at all.

The two platforms name these differently, but the shapes match.

| Need | iOS | Android |
| --- | --- | --- |
| A few extra seconds to finish | Asking for background time as the app leaves; about half a minute | Expedited work under the job scheduler (WorkManager) |
| A transfer that survives closing | A background URL session; the system relaunches the app when it ends | Long-running work under the job scheduler (WorkManager), or the download manager for plain downloads |
| Refresh about once a day | Background app refresh and processing tasks, from the background tasks framework | Periodic work with conditions such as "unmetered network" and "charging" |
| Something the person follows now | Background modes for audio, navigation or calls, and Live Activities | A foreground service with a notification the person can see |
| News from the server | Background push, which the system limits | High-priority messages through the platform's push service, also limited |

Why so strict? Because the system is protecting one battery for every app at once. It knows things the app does not: whether the phone is charging, whether it is on Wi-Fi, whether the battery is low, and when this person usually opens this app. Given conditions rather than times, it can group the work of many apps into one wake-up, which is batching across the whole phone. It also judges apps by how they are used. On both platforms, an app the person rarely opens gets fewer chances to run, and an app that has used its chances badly gets fewer still. Low Power Mode on iOS and battery saver on Android pause most deferred work entirely.

### When will it run?

A job described by conditions runs at the first moment they all hold, or later. The station publishes new episodes at 18:00, and the app wants to download them for the next morning's commute. Here is a weekday for one listener's phone, as Figure 2 shows: on the charger and home Wi-Fi overnight; off the charger but on home Wi-Fi from 7:00; on the mobile network for the commute from 7:45; office Wi-Fi from 9:00; the mobile network again from 17:30; home Wi-Fi from 18:15; and on the charger from 23:00.

### Swift
```swift
/// What the phone is doing from `from` until the next stretch begins.
struct Stretch {
    let from: Double            // hour of the day, 0 to 24
    let charging: Bool
    let wifi: Bool
}

/// What a deferred job asks the system for.
struct Conditions {
    var needsCharging = false
    var needsWiFi = false
    var notBefore = 0.0         // hour of the day
}

/// The earliest hour at which every condition holds, or nil if there is none
/// today. The system may still choose a later moment.
func firstChance(_ conditions: Conditions, day: [Stretch]) -> Double? {
    for (i, stretch) in day.enumerated() {
        let end = i + 1 < day.count ? day[i + 1].from : 24
        let start = max(stretch.from, conditions.notBefore)
        let suits = (stretch.charging || !conditions.needsCharging) && (stretch.wifi || !conditions.needsWiFi)
        if start < end && suits { return start }
    }
    return nil
}
```

![A day from midnight to midnight with bands for charging and Wi-Fi. Episodes are published at 18:00. With no conditions the download can start at 18:00 on the mobile network; needing Wi-Fi it starts at 18:15; needing Wi-Fi and charging it waits until 23:00](06-day-conditions.svg)
<p align="center">Figure 2: The same job, three sets of conditions, three different start times</p>

The function walks the day in order and returns the start of the first stretch, or part of one, where every condition holds. The `notBefore` line handles a job created part-way through the day: the stretch from 17:30 counts only from 18:00.

| Conditions, from 18:00 | Earliest start | Cost and risk |
| --- | --- | --- |
| None | 18:00, on the mobile network | Fastest, but 120 MB of the person's mobile data, at the worst time for signal |
| Wi-Fi | 18:15, at home | Free data; the battery pays for it, a little |
| Wi-Fi and charging | 23:00 | Costs the battery nothing; ready long before the commute |

For a commute the next morning, "Wi-Fi and charging" is the considerate choice, and it still leaves eight hours to spare. But change one fact and the answer changes. If an episode is published at 7:15 for a programme that people listen to on the way to work, "Wi-Fi and charging" gives 23:00, after the commute. "Wi-Fi" gives 7:15, at home, just in time. The conditions should come from when the person needs the result, not from a habit. And remember that `firstChance` is the earliest the system *could* start: on a phone where the app is rarely opened, it may be much later, or not today. For anything with a deadline, design for "not done in time": the app shows what is downloaded, and offers to stream the rest.

### Work the person can see

Some work cannot wait and should not hide: playing the live stream, recording a run, giving directions. Both platforms allow it to continue in the background, provided the person can see that it is happening: the lock screen shows what is playing, and Android requires a notification for a foreground service. The rule that comes with this freedom is honesty. An app that plays silent audio to stay awake in the background, a trick that has been tried, is consuming the battery under false pretences, and app review rejects it. Stop the activity as soon as the person stops: when the stream is paused for a few minutes, release the audio session, and the app can be suspended like any other.

## Jobs must survive being cut off

The system can stop a job halfway. Write it as small steps, save after each and continue from the last one. Doing a step twice should be harmless.

### Swift
```swift
struct ResumableJob {
    let steps: [String]
    private(set) var done: Int  // saved after every step

    init(steps: [String], done: Int = 0) {
        self.steps = steps
        self.done = done
    }

    /// Work until finished or out of time. Returns true when nothing is left.
    mutating func run(hasTime: () -> Bool, perform: (String) -> Bool, save: (Int) -> Void) -> Bool {
        while done < steps.count {
            guard hasTime(), perform(steps[done]) else { return false }
            done += 1
            save(done)
        }
        return true
    }
}
```

The job knows only how many steps are done. Before each step it asks `hasTime`, so it never starts a step it cannot expect to finish. If `perform` reports a failure, the job stops without counting the step, so the next run tries it again. After each success it calls `save`, which in an app writes the number to disk. When the system next gives the app time, a new job is made with the saved count, and the loop starts at the first step not done.

Take the station app's nightly job, which prepares the morning: refresh the episode list, hand episodes 212 and 213 to the background transfer service, delete episodes finished more than a week ago, and rebuild the search index. Figure 3 follows two runs.

![Five steps in a row. In the first run, steps one and two are done and saved, then time runs out before step three. In the second run, the job starts at step three and finishes all five](06-resumable-job.svg)
<p align="center">Figure 3: The second run starts where the first one stopped</p>

| Run | `hasTime` | Steps performed | Saved count afterwards | Result |
| --- | --- | --- | --- | --- |
| First, 23:10 | true, true, false | refresh list; hand over 212 | 2 | false: cut off |
| Second, 01:40 | true each time | hand over 213; delete finished; rebuild index | 5 | true: finished |

Two details make this safe. The first is that the count is saved after every step, so the worst a cut-off can do is lose one step in progress. The second is that every step can be done twice without harm. If the system stops the app just after it hands episode 212 to the transfer service but before the count is saved, the second run hands it over again. The transfer service must then recognise a download it already has, which it can if each transfer is named after the episode. "Delete finished episodes" is harmless to repeat by nature. Steps that are not, such as "send this report", need the idempotency keys of Chapter 3.

How often to save is a trade-off.

| Save | Writes to disk | Work lost to a cut-off | Suits |
| --- | --- | --- | --- |
| After every step | One per step | At most one step | Steps that take seconds, as here |
| Every 50 steps | One per 50 | Up to 50 steps | Thousands of tiny steps, such as indexing |
| Only at the end | One | Everything, every time | Nothing in the background; the job may never finish |

The last row is the trap. A job that saves only at the end, and is cut off at 80 per cent each night, does the same 80 per cent every night and never finishes, using the battery every time.

On iOS, a background task is given an *expiration handler*, called when time is about to run out. That is the moment to stop the loop and save, which is what `hasTime` stands for here. Android's job scheduler similarly tells a job it has been stopped. In both cases, the job should end quickly when asked: an app that overruns its time is stopped harder and trusted less next time.

Large transfers are a special case and should not be steps in a job at all. A 60 MB episode cannot be downloaded in half a minute on a poor signal, so the job hands it to the system's transfer service, which carries on while the app is suspended, retries on its own, and resumes a broken download from the bytes it already has where the server allows it. The app is woken when the file is complete, moves it from the temporary location to its own folder (Chapter 1 explained why downloads the person relies on do not belong in the cache), and records it as downloaded.

## Location, politely

Ask yourself how precise it has to be. A weather app needs the town. A running app needs every turn, but only during a run. Ask for the lowest accuracy that works, stop as soon as you can, and let the system tell you when someone enters an area instead of checking yourself.

The phone has several ways to find itself, and they differ in cost by a factor of a hundred. Satellite positioning is precise to a few metres outdoors but needs the receiver on and can take seconds to find itself. Wi-Fi networks and mobile masts nearby give tens to hundreds of metres, almost for free, because the radios are listening anyway. The system mixes them according to the accuracy the app asks for. Asking for "best" when "within a kilometre" would do is the commonest waste.

| Need | Ask for | Cost |
| --- | --- | --- |
| Weather for the town | Approximate location, once, when the app opens | Very low |
| The nearest studio for a live event | One precise reading, then stop | Low |
| A message when the person reaches the festival grounds | A region, watched by the system | Very low; shared across apps |
| Local news that follows the person between towns | Significant-change updates | Very low |
| A route recorded during a charity run | Continuous precise updates, only during the run | High, and expected |

The arithmetic explains the care. At 0.3 W, an hour of continuous positioning costs 0.3 Wh, 2 per cent of the battery, which is fair for a recorded run. Left on all day by mistake, the same receiver costs 7.2 Wh, 48 per cent. The usual mistake is not asking for too much once; it is forgetting to stop.

Regions, often called *geofences*, deserve a special mention. Instead of the app checking the position every few minutes to see whether the person has arrived, it tells the system "wake me when this phone enters this circle". The system watches with the radios it is already using, for every app at once, and wakes the app only when it matters. iOS limits each app to 20 regions at a time, so an app with hundreds of places watches the nearest few and changes them as the person moves. Chapter 10 builds a walking tour on this idea.

Location also follows the permission rules of Chapter 1: ask in context, design for a refusal, and know that the person can choose "approximate" or "only while using the app". An app that asks for background location without a clear reason is refused by people and questioned by app review.

## When the phone is tired

Phones tell apps about their own state, and a considerate app listens. When **Low Power Mode** or battery saver is on, the person has said that battery matters more than freshness: stop prefetching artwork, refresh less often, skip work that is merely nice, and turn down animations. When the phone reports that it is **hot**, through the thermal state on iOS or the thermal status on Android, heavy work makes it worse and the system will slow the processor anyway: pause downloads of things not needed soon, and avoid heavy processing. And when the **battery is low**, the job scheduler's "battery not low" condition keeps deferred work from running at all.

| The phone says | The station app does |
| --- | --- |
| Low Power Mode or battery saver is on | Stops prefetching artwork and episode lists; reports position only on pause |
| Thermal state is serious | Pauses downloads that are not needed today |
| On mobile data and the person chose "Wi-Fi only" | Downloads nothing; shows what is waiting |
| Charging on Wi-Fi | Catches up on everything deferred |

## Push instead of polling

The station wants the app to know about new episodes soon after they appear. Asking every 15 minutes in the background would be the wrong design: the system would not allow it reliably, and if it did, each check would wake the radio and nearly every answer would be "nothing new". The server knows when an episode is published, so the server should say so. A *background push*, a message the system delivers to the app without showing anything, can wake the app briefly to fetch the new episode list.

The system treats these messages as hints, not orders. It limits how many an app receives, delays them when the battery is low, and drops them if the person has force-closed the app. So the design must work if a push never arrives: the app still checks when it opens. A push for each of 40 programmes, several times a day, will soon be throttled; one push saying "new episodes are available" is better than forty. Chapter 7 covers the visible kind of notification.

## Measure it

Use the tools from the platform makers to record energy use during ordinary sessions, including an hour in a pocket. Compare versions before release. Look at how many background wake-ups each user gets per day, because that number tends to creep up as teams add features.

Both platforms provide two kinds of tool. On a test phone, profilers record power, radio activity, location use and processor time while you use the app: Xcode's energy reports and Instruments on iOS, and Android Studio's power profiler and Battery Historian on Android. From real users, the platforms collect daily reports in the field: MetricKit on iOS reports processor time, background time, location use and network bytes per day, and Android vitals in the Play Console flags apps with excessive wake-ups or wake locks held too long. The field reports matter more, because test phones sit on fast Wi-Fi next to a charger.

| Metric | Why it matters | A budget for the station app |
| --- | --- | --- |
| Background wake-ups per user per day | Each costs radio, processor and a tail | Under 10 |
| Processor seconds in the background per day | Work nobody is watching | Under 30 |
| Bytes on mobile data per day, excluding streaming | The person pays for them | Under 2 MB |
| Minutes of location use per day | Location is the costliest sensor | 0 for most users |
| Battery share during an hour of playback with the screen off | What the person compares | Close to the platform's own player |

The budgets are this app's choices, not universal numbers. What matters is having them, checking each release against the last, and giving every feature that adds background work a line in the budget. Energy problems rarely arrive in one release; they arrive as ten small reasonable features, each of which wakes the phone a few more times a day.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| Sending each analytics event as it happens | The radio's tail is paid for every event | Batch, with an age limit, and piggyback |
| Timers in the background to "check for updates" | The system stops them, or the battery pays | Conditions for the system, and pushes from the server |
| A long job that saves only at the end | It is cut off at the same point every night | Small steps, saved after each, safe to repeat |
| Precise location when the town would do | A sensor a hundred times costlier than needed | The lowest accuracy that works, and stop |
| Forgetting to stop location or audio | Hours of cost after the person has finished | Stop when the activity ends |
| Ignoring Low Power Mode and heat | The app works hardest when the phone can least afford it | Do less when the phone says so |
| Testing only on Wi-Fi, on the charger | Costs that appear only on mobile data, in a pocket | Measure ordinary sessions, and read the field reports |

## In the interview

Battery questions test whether you see the phone as a shared, limited machine. Name the four costs and give a rough number for each. Then show how your design spends them: what is gathered and sent together, what is deferred to the system with which conditions, what the person can see running, and what you will measure. The strongest answers say "this can wait" and "the system decides when" without being prompted.

**"Our app is at the top of the battery list. How do you find out why?"** Start from the field reports: background time, processor time, location minutes, wake-ups and network bytes, split by app version. Compare with the release before the complaints began. Then reproduce on a test phone with a profiler, in a pocket for an hour, not on the desk. The usual causes are a feature that polls, location left on, a background task that never finishes and is retried, or a wake lock that is never released.

**"The product team wants analytics in real time."** Ask what decision needs seconds-old data. Usually none does: dashboards are read hourly. Offer batching with a 15-minute age limit, piggybacking on other requests, and urgent sending for the few events that need it, such as a failed payment. Show the cost of the alternative in battery per hour of use.

**"A feature must run every 15 minutes in the background. How?"** It cannot, reliably, on either platform, and that is deliberate. Find out what it is for. If it reacts to something on the server, the server should push. If it reacts to place, use regions. If it reacts to time for the person, such as a reminder, schedule a local notification. If the person is actively doing something, such as a workout, it can be visible work they can see and stop.

**"How do you make sure tomorrow's episodes are downloaded before the commute?"** Schedule the download with conditions that suit the deadline: Wi-Fi and charging if they will be met overnight, Wi-Fi alone if the episode arrives in the morning. Hand the transfer itself to the system's transfer service. Use a background push as a hint when episodes are published. And design for failure: show what is downloaded, offer to stream the rest, and measure how often episodes are ready in time.

## Try it

1. An app sends a small usage report after every tap. What would you change?
2. A step counter needs data all day. How can it avoid running all day?
3. Using `firstChance` and the day in Figure 2, when could a job that needs charging, created at 23:30, start? And one that needs Wi-Fi, created at 17:40?
4. A `ReportBatcher` with the defaults receives a report every 60 seconds from 0, and nothing else happens. When does it first send, and how many reports go?
5. A nightly job of 200 steps of one second each is given 30 seconds a night and saves its count every 50 steps. How many nights does it take? What if it saved after every step?

### Answers

**1.** Keep reports on the device in a batcher, and send them together: when 50 have gathered, when the oldest is 15 minutes old, when the app is already using the network, and at once only for the rare events that cannot wait. If the app is closing, include the batch in its last request or let the system send it later. On a busy session of 100 taps over 10 minutes, this replaces 100 radio wake-ups with one or two.

**2.** It should not run at all. Phones count steps in a low-power motion chip that works all the time, whatever apps do, and keeps a history. The app reads the history when it is opened and shows the day so far. If it needs to react during the day, for example to congratulate someone on 10,000 steps, it can ask the system for occasional background time or use a notification scheduled for the evening, accepting that the moment will not be exact.

**3.** The first job can start at 23:30: the phone is charging from 23:00, and `notBefore` moves the start to 23:30. The second needs Wi-Fi from 17:40, but the phone is on the mobile network until 18:15, so the earliest is 18:15.

**4.** Reports arrive at 0, 60, 120 and so on. The rule "the oldest has waited 900 seconds" first holds at 900 seconds, after the report added then, so the first send carries the reports from 0 to 900, which is 16. Without anything else happening, the batcher sends every 15 minutes, 16 reports at a time.

**5.** Each night it does 30 steps, but it saves only at multiples of 50, so the first night saves nothing and the next night starts again at step 0. It never finishes. Saving after every step, it finishes in 200 / 30, so 7 nights. Even every 10 steps would work: 30 steps a night, all saved, also 7 nights.

## Summary

Every background action is paid for from a battery the person shares with every other app, and they judge you by the settings page. Put rough numbers on the four costs, the screen, the radio, location and the processor, and look first at the overhead around the work the person asked for, which is often larger than the work itself. Gather small transfers, send them when a batch is big enough, old enough or urgent, and piggyback on transfers already happening. Describe deferred work by its conditions and let the system choose the moment, choosing the conditions from when the result is needed, and never promise an exact time. Work the person is following may run in the background if they can see it, and must stop when they stop. Write background jobs as small steps, saved after each and safe to repeat, and hand large transfers to the system. Ask for the least precise location that works, prefer regions to checking, and stop. Listen to Low Power Mode and heat, push from the server instead of polling, and measure wake-ups, background time, location and mobile bytes on every release.
