# 06. Battery and Background Work

People do not see which app drained the battery until they open the settings page that lists them in order. The aim is not to be on it.

This chapter follows a public radio station's listening app. People use it to hear the live stream, follow the station's programmes as podcasts, download episodes for the commute, and carry on listening on another device from where they stopped. Most of its use happens with the screen off and the phone in a pocket, which makes it a good teacher: everything it does in the background is paid for from a battery the person never sees it touching.

Chapter 1 introduced the main costs, and showed that the radio's tail makes scattered network requests expensive. This chapter puts numbers on all four costs, shows how to gather work so it is done once, explains how to ask the system to run work later instead of running it yourself, and covers jobs that must survive being stopped halfway. Later sections leave the radio station for a pond, a night walk and a fridge, where the same ideas give different answers.

## How to read this chapter

The first third is about energy: what costs what, and how to spend less of it on the same result. The middle third is about time: when the system will run your work, what happens when it stops it, and how to plan for a job that does not run. The last third puts both to use in three case studies and four bad weeks, then turns to measuring, testing, running the app after release, and interviews.

On a first reading, take "What uses power" to "Gather work, then be quiet", "Ask the system to run it", "Jobs must survive being cut off" and "When the phone is tired". Those stand on their own. On a second reading, take the sections between them, which go one level deeper and come with small simulations, and then the cases. The night before an interview, read the table of what one per cent buys, "The numbers behind the promises", the mock interview and the questions after it.

Where the text gives a limit of iOS or Android as a number, it was looked up in Apple's or Google's documentation in December 2026. Such limits change with nearly every release, so look again before you build on one. The energy figures are round numbers for reasoning. The station, its listeners' habits, the other organisations and all the incidents are invented. Everything the text says a listing prints or counts came from running that listing.

## What uses power

Four things on a phone cost enough for an app to worry about.

- **The screen.** Mostly not up to you, though dark pages help on some displays.
- **The radio.** It stays awake for several seconds after each transfer, so ten small requests a few seconds apart cost far more than one larger one.
- **Location.** Precise satellite positioning is expensive. Knowing the neighbourhood is cheap.
- **Work on the processor,** above all work that runs while the screen is off.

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

The position reports cost more than the audio. That is typical: the work the person asked for is cheap, and the overhead around it, sent without thought, is what puts an app on the settings page. Sent in batches, as a later section shows, the reports cost 42 seconds of radio and the day's total falls to 1,086 joules, 2 per cent of the battery.

Each line of the table has a lever. **The screen** is mostly the person's business, but an app that keeps it awake, for example by stopping it from dimming on a "now playing" page, pays the largest cost there is. Apple's documentation says so in as many words: an app that plays sound should let the screen go dark, and the setting that prevents it is meant for maps, games and the like. **The radio** costs most when it is woken often, and on a weak signal, when it transmits harder and transfers take longer; the same download costs several times more in a basement than in a living room. **Location** is the subject of its own section below. **The processor** matters most while the screen is off, because then the app's work may be the only reason the phone is not asleep. On Android, code that holds a *wake lock*, which keeps the processor running with the screen off, and forgets to release it, is a classic cause of a dead battery by lunchtime.

### What one per cent buys

A percentage is what the listener sees, so it helps to be able to turn one into work. One per cent of a 15 Wh battery is 540 joules. At the rates above, that is:

| Spent on | One per cent buys |
| --- | --- |
| Playing sound with the screen off | 45 minutes |
| The screen | 9 minutes |
| Position reports sent one at a time | 51 of them |
| Position reports sent 31 at a time | About 1,600 of them |
| Downloading over fast Wi-Fi | 2.7 GB |
| Satellite positioning | 30 minutes |
| One busy core at 1.5 W | 6 minutes |

The third and the fifth lines are the ones to remember together. Fifty-one reports are perhaps ten kilobytes of text, and they cost the same as 45 episodes. On a radio with a tail, the number of bytes hardly enters into it. What counts is how often you wake it.

### Dark pages

The advice about dark colours depends on the display. On an LCD the light behind the picture is on whatever the picture shows, and black saves nothing worth having. On an OLED display each dot makes its own light, so a black dot is an unlit one. How much that saves depends on brightness far more than people expect. A study by Dash and Hu of Purdue University, presented at the MobiSys conference in 2021, measured popular Android apps and found that dark mode saved 39 to 47 per cent of the phone's power at full brightness, but only 3 to 9 per cent at the 30 to 50 per cent brightness people use indoors. For the station app the conclusion is modest. Follow the system's setting, because the person chose it for their eyes, and put the engineering time into the hour when the screen is off.

## Fast, then asleep

There is an old piece of advice about processor work: do it as fast as you can and go back to sleep. It is right often enough to be repeated and wrong often enough to be worth taking apart.

A processor core that runs faster needs a higher voltage, and its power grows much faster than its speed. A common rule of thumb is the cube: twice the speed, eight times the power. If the core were the only thing drawing power, the thriftiest speed would be the slowest one. It is not the only thing. While the core works, memory, clocks and other parts of the phone are awake with it, and they draw the same power at any speed. Working slowly keeps them up for longer.

### Swift
```swift
/// Joules to get through `work` (in billions of steps) at `speed` (billions
/// of steps a second). `awake` is the power the rest of the phone draws only
/// because this work keeps it from sleeping. The core's own power rises with
/// the cube of its speed.
func joules(work: Double, speed: Double, awake: Double, core: Double = 0.1) -> Double {
    let seconds = work / speed
    return seconds * (awake + core * speed * speed * speed)
}

/// The speed at which the same work costs least.
func thriftiestSpeed(awake: Double, core: Double = 0.1) -> Double {
    cbrt(awake / (2 * core))
}
```

Take the station app's search index, which is rebuilt from the text of 3,000 episodes. Say that this needs 60 billion steps and that the rest of the phone draws 0.4 W only because the core is awake. These are illustrative figures. At a speed of 0.3 the work takes 200 seconds and costs 80.5 joules, nearly all of it spent on keeping the rest of the phone up. At a speed of 3 it takes 20 seconds and costs 62 joules, nearly all of it spent on the core. In between, at 1.26, the cost is 28.6 joules. The solid curve in Figure 1 is this U.

![Two curves of energy against processor speed. When the phone is awake only for this work the curve is U-shaped with its lowest point at a speed of 1.26 and 28.6 joules. When the phone is awake anyway because it is playing sound, the curve is far lower and its lowest point is at 0.46 and 3.9 joules](06-race-to-sleep.svg)
<p align="center">Figure 1: The same work at different speeds, when the phone is awake only for it, and when it is awake already</p>

The lowest point can be found exactly. If the rest of the phone draws $a$ watts and the core draws $c s^3$ at speed $s$, the energy for $W$ steps is

$$E = \frac{W}{s}\,(a + c s^3) = W\left(\frac{a}{s} + c s^2\right)$$

which is smallest where its slope is zero, at $s^3 = a / 2c$. Put that back into the core's own power, $c s^3$, and it equals $a/2$. At the thriftiest speed, the core draws half as much as everything it is keeping awake.

You do not set the core's speed; the system does that. What you decide is $a$, by deciding when the work happens. Suppose the index is rebuilt while the listener has an episode playing. The memory and clocks are awake for the sound in any case, so the work's own share of them is perhaps 0.02 W. Now the dashed curve applies. The best speed falls to 0.46, the cost falls to 3.9 joules, and racing at full speed costs fourteen times as much as strolling.

So there are two sorts of moment, and they want opposite treatment. When the app has been woken for a job and nothing else is going on, get it over with: have the data ready, do not wait for the network in the middle, do not sleep for a second between items "to be gentle", and finish. When the phone is awake anyway, because the person is listening or the screen is lit, spread the work thinly and mark it as unimportant. Both platforms let you label work by urgency, and a low label lets the system give it a slower, thriftier core. Marking the index as urgent, so that it finishes in 20 seconds that nobody is waiting for, is the expensive choice.

The model leaves things out. Much real work waits for memory, which does not get faster with the core. The cube is a rule of thumb. And none of this applies to the radio, whose tail is the same length whatever you do. For the radio, what saves energy is waking it seldom.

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
| 2,130 | The report from 1,230 s has waited 15 minutes | 31 |
| 3,060 | The report from 2,160 s has waited 15 minutes | 31 |
| 3,600 | The pause is urgent | 18 |

![Two timelines over an hour. Sending each report at once wakes the radio 120 times. Batching sends at 15 minutes, joins the episode-list refresh at 20 minutes, sends at 35.5 and 51 minutes, and sends at once when the person pauses at 60 minutes](06-report-batching.svg)
<p align="center">Figure 2: The same 121 reports, sent at once or gathered</p>

All 121 reports arrive, and the radio is woken for them only four times; the fifth send rides on the episode-list refresh. Four wake-ups cost 4 × 10.5 = 42 seconds of radio, against 1,260 for sending each at once, as Figure 2 shows. The person loses nothing: the position that matters most, where they paused, arrives at once.

The four numbers are choices, not laws. A `maxAge` of 15 minutes means the station's listener counts are up to 15 minutes old, which suits a station but would not suit a live vote. `maxCount` keeps a single request from growing too large after a long offline stretch; when more than 50 wait, the app sends 50 and asks again. And the urgent rule should be used sparingly: if every report is urgent, nothing is batched. Chapter 4's outbox and this batcher are cousins; the outbox protects the person's work, while the batcher spends the radio wisely on data nobody typed.

One question the batcher leaves open is how it learns that the radio is awake. Android can say so: an app may ask whether the network is in its high-power state, and be told when it next enters it, whichever app woke it. On iOS I know of no such call. What you always know is when your own last request finished: route every request through one place, let that place note the time, and treat the next few seconds as cheap. Requests made by a library you do not control are invisible to it, which is one more reason to ask, before you add a library, how often it speaks to its server.

## Timers that agree to meet

Open the station's player and count the timers. One tops up the sound buffer every 10 seconds. One notes the listening position every 30. One asks for the title of the current piece of music every 45. One checks the sleep timer every minute, and one redraws "42 minutes left" every minute. Each was added by a sensible person. With the screen off, each firing wakes the processor for a moment, and because they were started at different moments they never fire together.

The remedy is to say how late a timer may be. If the position is due at 33 seconds and may be noted up to 3 seconds late, and the title is due at 35, one wake-up can serve both. The system can only do this for you if you tell it there is slack. On iOS a timer's *tolerance* is zero unless you set it, and Apple recommends at least a tenth of the interval for a timer that repeats. A late firing does not push back the ones after it: the next is worked out from the original schedule, so the timer does not drift.

How much does it save? To count wake-ups you need to know the best the system could do, which is a neat little problem. Each firing is a window, from when it is due until its tolerance runs out. Find the fewest moments such that every window contains one.

### Swift
```swift
/// A timer that repeats. Each firing may come up to `tolerance` seconds late.
struct Repeating {
    let name: String
    let every: Double
    var first = 0.0
    var tolerance = 0.0
}

/// The fewest moments at which the processor must wake so that every firing
/// before `end` happens inside its window. Take the window that closes first,
/// wake at its last possible moment, and let every other open window share it.
func wakeUps(_ timers: [Repeating], until end: Double) -> [Double] {
    var windows: [(opens: Double, closes: Double)] = []
    for timer in timers where timer.every > 0 {
        for due in stride(from: timer.first, to: end, by: timer.every) {
            windows.append((due, due + timer.tolerance))
        }
    }
    var moments: [Double] = []
    for window in windows.sorted(by: { $0.closes < $1.closes }) {
        if let last = moments.last, last >= window.opens { continue }   // already awake inside this window
        moments.append(window.closes)
    }
    return moments
}
```

Why is it right to look at the window that closes first? Some wake-up has to fall inside it. If a plan wakes earlier than its last moment, move that wake-up to the last moment. Any other window that contained the old moment has not closed yet, since this one closes first, so it contains the new moment too. Nothing is lost by waiting to the end, and later windows may be gained.

For an hour of listening, with every timer given the same share of its interval as tolerance, the counts are:

| Tolerance | All five timers | Without the buffer timer |
| --- | --- | --- |
| None | 680 | 320 |
| A tenth of the interval | 520 | 240 |
| A fifth | 480 | 160 |
| Half | 360 | 120 |
| The whole interval | 180 | 80 |

![Four timers with their windows drawn as bars over three minutes. With no tolerance the processor wakes 16 times. With tolerance of half the interval, six moments, drawn as vertical lines, each pass through several windows and serve every timer](06-timer-windows.svg)
<p align="center">Figure 3: Three minutes of four timers. Every bar must be crossed by a line; six lines are enough</p>

Tolerance helps. Look across the rows, though, and compare them with the columns. Taking away one careless timer, without any tolerance at all, saves more than giving all five a fifth of their interval. That timer never needed to exist: the audio system can tell the app when the buffer runs low, and the next section will give it something better to do than top up every 10 seconds.

The other four deserve the same question. The label "42 minutes left" is on a screen that is off, so its timer should stop when the page is hidden and the label should be worked out afresh when it returns. The sleep timer does not need to be checked each minute, because the moment it ends is known: one timer, set once. The title of the music can travel with the sound itself, as many streaming formats allow. That leaves the position, and the position can be read from the player whenever it is wanted. Five timers became one, or none.

## Sound in bursts

The live stream is where the station's app spends most of its radio time, and until now it has been missing from the sums. The stream carries 128 kilobits a second. The mobile link in these examples carries 8 megabits a second, so one second of radio brings 62.5 seconds of sound. Sending the sound is hardly any work. Yet a player that fetches each few seconds of sound just before it is needed never lets the radio sleep, because each fetch begins before the last tail has ended. An hour of that costs 3,600 joules, 6.7 per cent of the battery, for sound that costs 720 joules to play.

The cure is to fetch far more than is needed and then stop. If each burst brings $b$ seconds of sound, a burst comes every $b$ seconds and keeps the radio awake for $b/62.5$ seconds of transfer and 10 of tail:

| Sound in each burst | Radio awake in an hour | Sound thrown away, on average, when the person stops |
| --- | --- | --- |
| 10 s | 3,600 s, never asleep | 5 s, or 80 kB |
| 30 s | 1,258 s | 15 s, or 240 kB |
| 1 min | 658 s | 30 s, or 480 kB |
| 2 min | 358 s | 1 min, or 1 MB |
| 5 min | 178 s | 2.5 min, or 2.4 MB |
| 10 min | 118 s | 5 min, or 4.8 MB |

The last column is the price. Whatever has been fetched and not heard when the person stops was paid for by somebody. Going from 30 seconds to 2 minutes saves 900 seconds of radio an hour and wastes three quarters of a megabyte per stop. Going from 5 minutes to 10 saves 60 and wastes 2.4. The first is a bargain and the second is not.

### Two marks on the buffer

A player that works in bursts has two settings. When the sound it holds falls below the *low mark*, it starts to fetch. When it reaches the *high mark*, it stops and leaves the radio alone.

```swift
/// A player that fills its buffer in bursts. When less than `low` seconds of
/// sound are left it fetches until it holds `high`, then leaves the radio alone.
struct BurstPlayer {
    let low: Double, high: Double           // seconds of sound
    private(set) var buffered: Double
    private(set) var filling = false
    private(set) var silence = 0.0          // seconds in which there was nothing to play

    init(low: Double, high: Double) {
        self.low = low
        self.high = high
        buffered = high                     // playing starts with a full buffer
    }

    /// One second of playing. `fetch` is how many seconds of sound the link
    /// carries in a second: 0 with no signal. Returns true if it was used.
    mutating func tick(fetch: Double) -> Bool {
        if buffered < low { filling = true }
        let used = filling && fetch > 0
        if used { buffered = min(high, buffered + fetch) }
        if buffered >= high { filling = false }
        if buffered >= 1 { buffered -= 1 } else { silence += 1 }
        return used
    }
}

/// Plays through a journey and counts the seconds the radio was awake, its
/// tail included. `signal` holds one entry for each second of the journey.
func listen(_ player: BurstPlayer, signal: [Bool], fetch: Double, tail: Int = 10) -> (radio: Int, silence: Double) {
    var player = player, radio = 0, awakeUntil = -1
    for (second, hasSignal) in signal.enumerated() {
        if player.tick(fetch: hasSignal ? fetch : 0) { awakeUntil = second + tail }
        if second <= awakeUntil { radio += 1 }
    }
    return (radio, player.silence)
}
```

The two marks do different jobs, and it is easy to turn the wrong one. To see which does what, send a listener on 300 imaginary journeys of 40 minutes, on which the signal is good for four minutes at a time on average and then gone for twenty seconds. The journeys come from a small random generator that gives the same journeys for the same seed, so that you can repeat the experiment and change one thing. It will be used again later.

```swift
/// Repeatable random numbers: the same seed gives the same experiment.
struct Seeded: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: Int) { state = UInt64(truncatingIfNeeded: seed) &* 0x5851_F42D_4C95_7F2D | 1 }

    mutating func next() -> UInt64 {            // xorshift, then a multiplication
        state ^= state >> 12
        state ^= state << 25
        state ^= state >> 27
        return state &* 0x2545_F491_4F6C_DD1D
    }

    mutating func chance(_ p: Double) -> Bool { Double.random(in: 0..<1, using: &self) < p }
    mutating func between(_ a: Double, _ b: Double) -> Double { Double.random(in: a..<b, using: &self) }
    /// A waiting time with this average, when the past says nothing about the future.
    mutating func wait(_ average: Double) -> Double { -average * Foundation.log(1 - Double.random(in: 0..<1, using: &self)) }
}

/// A journey with a signal that comes and goes.
func journey(seconds: Int, goodFor: Double, goneFor: Double, dice: inout Seeded) -> [Bool] {
    var signal: [Bool] = [], good = true
    while signal.count < seconds {
        let length = max(1, Int(dice.wait(good ? goodFor : goneFor)))
        signal += Array(repeating: good, count: length)
        good.toggle()
    }
    return Array(signal.prefix(seconds))
}
```

| Low and high mark | Radio awake | Silence | Journeys with no gap |
| --- | --- | --- | --- |
| 5 s and 11 s | 2,263 s | 129.8 s | None |
| 10 s and 30 s | 1,188 s | 73.8 s | 2% |
| 20 s and 60 s | 615 s | 31.8 s | 25% |
| 30 s and 90 s | 418 s | 13.6 s | 52% |
| 60 s and 120 s | 418 s | 3.0 s | 86% |
| 60 s and 180 s | 229 s | 1.6 s | 92% |
| 60 s and 360 s | 106 s | 0.5 s | 98% |

Compare the fourth and fifth rows. Both leave 60 seconds between the marks, and their radio time is the same to the second. The silence is four times shorter with the higher low mark. The *distance* between the marks decides how often the radio wakes. The *low* mark decides how long a gap in the signal can be before anybody hears it, because the gap may begin at the worst moment, just before the player was about to fetch. So choose the low mark from the tunnels on your listeners' way to work, and the distance from the battery.

![Ten minutes of two players with two gaps in the signal. The player with marks at 60 and 180 seconds draws a tall sawtooth, survives both gaps, and wakes the radio four times. The player with marks at 10 and 30 seconds wakes it 24 times and falls silent in both gaps](06-burst-buffer.svg)
<p align="center">Figure 4: The same ten minutes with two pairs of marks</p>

In Figure 4, the player with the wider marks has the radio awake for 50 seconds out of 600 and is never silent. The narrow one uses 256 seconds and is silent for 75. Here nothing has to be traded: the player with the longer rests is also the one that survives the gap.

You will rarely write such a player yourself, but you will set one up. On iOS the player takes a preferred length for the sound held ahead, where zero leaves the choice to the system; the documentation warns that a small value makes stalls more likely and a large one uses more of the phone's resources. Google's Media3 player for Android takes a minimum and a maximum, which are the low and high marks, and both were 50 seconds by default when this was written. Equal marks mean topping up steadily instead of in bursts. If a listening app on Android has one setting worth an afternoon of measuring, it is that one.

### How far behind is live?

An episode is a file, and any part of it can be fetched at any time. A live stream is different, and the difference catches people out. You cannot hold two minutes of sound that has not been spoken yet. If the player holds two minutes ahead of the listener's ear, then the listener's ear is at least two minutes behind the studio.

Live streams are always a little behind. In HTTP Live Streaming, a common way to send them, the sound is cut into short pieces, and the standard advises a player to begin at least three pieces' lengths before the newest one. With pieces of ten seconds, a typical length according to the same document, that is half a minute behind already.

So the depth of the buffer on a live stream is a decision about what "live" is for, and it belongs to the station and not to the engineer who sets up the player. The invented station went through its programmes. Music at night can be three minutes behind and nobody will ever know. The news can be one minute behind. A football match cannot, because the listener's neighbour has it on the television and cheers through the wall. The app ended up with a value for each programme, sent by the server with the schedule: marks of 60 and 180 seconds as a rule, and "as close as the stream allows" for sport, with the hour's extra cost of 6 per cent accepted for those two hours a week. It also gained a small line on the player, "3 minutes behind the studio", after a presenter read out a phone number and wondered why the calls came late.

## After the pause

Starting to play is a moment everybody tests. Stopping is several moments spread over five minutes, and each has something to let go of. Follow one press of the pause button.

At once, the sound stops, and so does the timer that notes the position, since the position has stopped moving. The pause is an urgent report, so the batcher sends what it has. The radio is now awake, which makes this the cheapest time to fill the buffer to its high mark, so that pressing play again works even in a tunnel. After half a minute both are done, and from then on the network is silent.

The audio session is a harder choice. While the app holds it, play on the headphones or the lock screen works instantly. The price is that the app, or on Android its service, stays up. At an illustrative 0.1 W, five minutes of that is 30 joules, about what three position reports cost. A night of it is 2,880, or 5 per cent of the battery. People who come back mostly come back soon: the doorbell, a question from the next desk. So the session is kept for five minutes and then released. Somebody who returns after an hour opens the app, and finds the place that was written down when they paused.

```swift
/// Things that cost energy for as long as the player holds on to them.
enum Held: CaseIterable {
    case sound, positionTimer, network, audioSession
}

/// Whether the player may still hold something this many seconds after the
/// listener paused. Nil means that it is playing.
func mayHold(_ thing: Held, sincePause seconds: Double?) -> Bool {
    guard let seconds else { return true }
    switch thing {
    case .sound, .positionTimer: return false
    case .network: return seconds < 30          // the last report, and one last filling of the buffer
    case .audioSession: return seconds < 300    // people often come straight back
    }
}

/// What is being held and should have been let go.
func overstaying(_ held: Set<Held>, sincePause seconds: Double?) -> [Held] {
    Held.allCases.filter { held.contains($0) && !mayHold($0, sincePause: seconds) }
}
```

![Four bars from the moment of pausing. The sound and the position timer end at once. The network ends after 30 seconds. The audio session ends after five minutes. After that nothing is held](06-after-pause.svg)
<p align="center">Figure 5: What the player holds after the listener presses pause</p>

The function is small enough to look pointless. Its use is in test builds, where the app lists what it holds once a minute and stops with an error if `overstaying` returns anything. A forgotten stream, a timer started twice and stopped once, and a session kept by a half-closed screen are all found on the first day, by whoever happens to be using the test build. Later in the chapter is the story of a release that went out without it.

There is another ending that nobody presses. A listener falls asleep with the live stream playing, and it plays until morning. Eight hours of sound at 0.2 W and radio in bursts comes to about 2.4 Wh, 16 per cent of the battery, and nobody heard it. The sleep timer helps those who set it. For the others the app asks, between one and five in the morning, when nothing has been touched for three hours: it lowers the sound over a minute, shows "Still listening?" and stops if there is no answer within ten. Night-shift workers complained, reasonably, and the question now comes with "Don't ask me again", which is remembered for good.

## Tonight on Wi-Fi, or tomorrow on the train

The app downloads episodes overnight so that they are there in the morning. Some of them will never be played. When is it worth fetching an episode that may not be heard?

Start with energy. A 60 MB episode takes 24 seconds on the home Wi-Fi at 0.5 W: 12 joules. Fetched tomorrow on the train in one go, it takes a minute of transfer and ten seconds of tail at 1 W: 70 joules. If the listener plays it with probability $p$, fetching tonight costs 12 for certain, and waiting costs $70p$ on average. Tonight wins if $p$ is above 12/70, about one in six. And if the phone is on the charger, the 12 joules come from the wall, so tonight always wins.

Now count mobile data. Tonight is free and tomorrow costs 60 MB of the person's allowance. Tonight always wins again.

By both measures the app should download everything, and an app that reasons so is the one people delete. Two other budgets were left out. The first is space. The person has given the app, say, 500 MB, and eight unplayed episodes fill it. The second belongs to the station. With 200,000 installs and two episodes a night, it sends 24 terabytes a night. If three in ten episodes are played, almost 17 of those were for nobody. At an illustrative price of 2 pence a gigabyte that is £336 a night, more than £120,000 a year, to fill phones with sound that will be deleted unheard.

So the threshold comes from the scarcest budget, which is seldom the one an engineer thinks of first. For this app it is space for some listeners and money for the station; energy never enters into it. Written down, the rule needs two parts: an estimate of how likely each episode is to be played, and a choice of what to take.

```swift
/// One new episode, and how likely this listener is to play it.
struct Candidate {
    let name: String
    let megabytes: Double
    let likelihood: Double
}

/// How often this listener has played a programme, from the last few episodes.
/// Adding one play and one miss keeps a new programme at a half instead of
/// at "never", and a single play from meaning "always".
func likelihood(played: Int, published: Int) -> Double {
    Double(played + 1) / Double(published + 2)
}

/// What to fetch tonight: everything likely enough, the likeliest first, for
/// as long as it fits in the space the listener has given us.
func tonight(_ episodes: [Candidate], atLeast: Double, space: Double) -> [Candidate] {
    var left = space
    return episodes.filter { $0.likelihood >= atLeast }
        .sorted { ($1.likelihood, $0.name) < ($0.likelihood, $1.name) }
        .filter { episode in
            guard episode.megabytes <= left else { return false }
            left -= episode.megabytes
            return true
        }
}
```

The estimate deserves a look, because the obvious version, plays divided by episodes, fails exactly where it matters. For a programme followed yesterday it divides zero by zero. After one episode played it says "certain", and after one missed it says "never", and an app that believes "never" stops downloading and so never finds out that it was wrong. Adding one imaginary play and one imaginary miss to the record, as `likelihood` does, starts a new programme at a half and lets the evidence take over: 9 out of 10 becomes 0.83, 1 out of 1 becomes 0.67, and 0 out of 10 becomes 0.08.

Here is an evening for one listener with 200 MB free and a threshold of 0.3. The programmes and the counts are invented.

| Programme | Size | Played | Likelihood | Taken? |
| --- | --- | --- | --- | --- |
| Harbour News | 30 MB | 9 of 10 | 0.83 | Yes: 170 MB left |
| Night Ferry | 140 MB | 3 of 4 | 0.67 | Yes: 30 MB left |
| The Long Wave | 60 MB | 5 of 8 | 0.60 | No room |
| Kitchen Physics | 60 MB | New | 0.50 | No room |
| Brass Hour | 60 MB | 1 of 10 | 0.17 | Below the threshold |

Is this the best use of the space? Not by one reasonable measure. Leaving out Night Ferry would make room for The Long Wave and Kitchen Physics, and the expected number of wanted episodes on the phone would rise from 1.5 to 1.93. Taking the likeliest first is a rule that people can predict, though, and when the listener asks "why isn't Kitchen Physics here?", the app can answer "because your space was full, and you play this one less often than the others". An optimal packing has no such answer. The app shows the reason next to the episode, with a button to fetch it anyway.

Two rules sit outside the function. An episode the person downloaded by hand is never removed to make room for a guess. And when five automatic downloads of a programme in a row have expired unplayed, the app stops fetching it and says so once in the list: "Not downloading Brass Hour any more. Turn it back on?" The listener's silence is the evidence, and one line gives them the last word.

## Ask the system to run it

Modern phones do not let apps run freely in the background. You describe the job and its conditions, and the system picks a moment: *upload these when on Wi-Fi*, *refresh this about once a day, preferably while charging*.

| Need | iOS | Android |
| --- | --- | --- |
| A few extra seconds to finish as the app closes | Asking for background time as the app leaves | Expedited work under the job scheduler (WorkManager) |
| A transfer that survives closing | A background URL session; the system relaunches the app when it ends | Work under the job scheduler with a network condition; from Android 14, a *user-initiated data transfer* for one the person asked for |
| Refresh about once a day | Background app refresh and processing tasks, from the background tasks framework | Periodic work with conditions such as "unmetered network" and "charging" |
| Something the person follows now | Background modes for audio, navigation or calls, and Live Activities | A foreground service with a notification the person can see |
| News from the server | Background push, which the system limits | Messages through the platform's push service, also limited |

Never promise that something will happen at an exact time in the background. It may be delayed for hours, or not run at all.

Why so strict? Because the system is protecting one battery for every app at once. It knows things the app does not: whether the phone is charging, whether it is on Wi-Fi, whether the battery is low, and when this person usually opens this app. Given conditions rather than times, it can group the work of many apps into one wake-up, which is batching across the whole phone. It also judges apps by how they are used. On both platforms, an app the person rarely opens gets fewer chances to run, and an app that has used its chances badly gets fewer still. Low Power Mode on iOS and battery saver on Android pause most deferred work entirely.

### The numbers behind the promises

Vague warnings are easy to nod at and ignore. Here are the figures the two documentations gave in December 2026.

| | iOS | Android |
| --- | --- | --- |
| Time as the app leaves the screen | About five seconds; more on request, with no length promised | A job can be started, under the limits below |
| A short scheduled refresh | Up to 30 seconds; at most one such task waiting at a time | Periodic work no more often than every 15 minutes, and a run may be skipped |
| A longer job | Minutes, when the phone is idle; stopped when the person picks it up; at most ten waiting | May be stopped after 10 minutes if the system is busy |
| After a background push | 30 seconds; not more than two or three an hour advised | Depends on the message's priority and the app's standing |
| Rarely opened apps | No figures published | Placed in *buckets* with less and less time; see the next section |
| The person closes the app by force | Background work, transfers and pushes stop until the next launch | "Force stop" in Settings has the same effect; swiping away the card, as a rule, has not |

Read the iOS column as a planner. A refresh of 30 seconds will fetch a list of episodes. It will not fetch an episode, and it is not a place to rebuild an index. The documentation's own name for the date you give is telling: *earliest begin date*. It is a "not before", and nothing is said about after.

One more iOS tool arrived with version 26, the *continued processing task*. The person starts something long with a tap, such as exporting an hour of sound, and leaves the app. The work goes on, with its progress shown by the system and a way to cancel it. Work that reports little or no progress is the first to be stopped when the phone needs its resources. The station app uses it for "Download the whole series", fourteen episodes that somebody wants before a flight.

### When will it run?

A job described by conditions runs at the first moment they all hold, or later. The station publishes new episodes at 18:00, and the app wants to download them for the next morning's commute. Here is a weekday for one listener's phone, as Figure 6 shows: on the charger and home Wi-Fi overnight; off the charger but on home Wi-Fi from 7:00; on the mobile network for the commute from 7:45; office Wi-Fi from 9:00; the mobile network again from 17:30; home Wi-Fi from 18:15; and on the charger from 23:00.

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
<p align="center">Figure 6: The same job, three sets of conditions, three different start times</p>

The function walks the day in order and returns the start of the first stretch, or part of one, where every condition holds. The `notBefore` line handles a job created part-way through the day: the stretch from 17:30 counts only from 18:00.

| Conditions, from 18:00 | Earliest start | Cost and risk |
| --- | --- | --- |
| None | 18:00, on the mobile network | Fastest, but 120 MB of the person's mobile data, at the worst time for signal |
| Wi-Fi | 18:15, at home | Free data; the battery pays for it, a little |
| Wi-Fi and charging | 23:00 | Costs the battery nothing; ready long before the commute |

For a commute the next morning, "Wi-Fi and charging" is the considerate choice, and it still leaves eight hours to spare. But change one fact and the answer changes. If an episode is published at 7:15 for a programme that people listen to on the way to work, "Wi-Fi and charging" gives 23:00, after the commute. "Wi-Fi" gives 7:15, at home, just in time. The conditions should come from when the person needs the result, not from a habit. And remember that `firstChance` is the earliest the system *could* start: on a phone where the app is rarely opened, it may be much later, or not today. For anything with a deadline, design for "not done in time": the app shows what is downloaded, and offers to stream the rest.

### Work the person can see

Some work cannot wait and should not hide: playing the live stream, recording a run, giving directions. Both platforms allow it to continue in the background, provided the person can see that it is happening: the lock screen shows what is playing, and Android requires a notification for a foreground service. The rule that comes with this freedom is honesty. An app that plays silent audio to stay awake in the background, a trick that has been tried, is consuming the battery under false pretences, and Apple's review guidelines allow background services only for the purposes they were made for. Stop the activity as soon as the person stops: when the stream is paused for a few minutes, release the audio session, and the app can be suspended like any other.

Android makes the honesty formal. A foreground service declares its type, and the type decides what it may do and for how long. Sound playback has no time limit. A service declared as `dataSync`, for apps that target Android 15 or later, gets six hours in any twenty-four, and one that uses the microphone or the location normally cannot be started while the app is in the background at all.

## Inside the scheduler

Handing your job to the system feels like posting a letter: it goes in, and at some point something happens. It is easier to live with once you have seen what the system gains by keeping you waiting.

Imagine a phone lying on a bedside table for eight hours. Its apps between them have 40 small jobs: twelve want to run every quarter of an hour, six every half hour, fourteen every hour and eight every two hours. Each takes between two and eight seconds, and each time the phone is woken, ten more seconds pass before it is asleep again. All these numbers are made up, and modest.

```swift
/// A small job that some app on the phone wants done every so often.
struct Chore {
    let every: Double           // minutes
    let first: Double           // minutes after the phone is put down
    let seconds: Double         // how long it runs
}

/// One night with the phone lying still. Each chore runs at the first moment
/// in `openings` at or after it is due, or exactly when it is due if there are
/// none. Chores that start together share one waking.
func nightAwake(_ chores: [Chore], minutes: Double, openings: [Double]? = nil, wakeCost: Double = 10)
    -> (wakings: Int, awake: Double, runs: Int, meanDelay: Double) {
    var starts: [Double: Double] = [:]          // moment: seconds of work
    var delay = 0.0, runs = 0
    for chore in chores where chore.every > 0 {
        var due = chore.first
        while due < minutes {
            guard let start = openings == nil ? due : openings!.first(where: { $0 >= due }) else { break }
            starts[start, default: 0] += chore.seconds
            delay += start - due
            runs += 1
            due = max(due, start) + chore.every         // the next is due after this one has run
        }
    }
    let awake = starts.values.reduce(0) { $0 + $1 + wakeCost }
    return (starts.count, awake / 60, runs, runs == 0 ? 0 : delay / Double(runs))
}

/// An allowance of running time in a window that moves with the clock. All
/// the jobs of one app draw on it. Times and lengths are in minutes.
struct RollingQuota {
    let allowance: Double
    let window: Double
    private var spent: [(at: Double, minutes: Double)] = []

    init(allowance: Double, window: Double) {
        self.allowance = allowance
        self.window = window
    }

    func left(at now: Double) -> Double {
        allowance - spent.filter { $0.at > now - window }.reduce(0) { $0 + $1.minutes }
    }

    /// Runs a job for as long as the allowance lasts, and says how long that was.
    mutating func run(_ minutes: Double, at now: Double) -> Double {
        let granted = max(0, min(minutes, left(at: now)))
        if granted > 0 { spent.append((now, granted)) }
        return granted
    }
}
```

| The rule | Wakings | Phone awake | Runs | Average delay |
| --- | --- | --- | --- | --- |
| Each job runs when it is due | 619 | 153 minutes | 619 | None |
| Jobs run only on the quarter hour | 31 | 54 minutes | 605 | Half a minute |
| Openings after 30, 90, 210 and 450 minutes | 4 | 13 minutes | 152 | 78 minutes |

![Eight hours of a phone lying still. Run each at its own moment, 40 jobs wake it 619 times, a nearly solid band. On the quarter hours they wake it 31 times. With widening gaps it is woken 4 times](06-system-night.svg)
<p align="center">Figure 7: One night, forty small jobs, three rules</p>

With no rule at all, the phone is awake for a third of the night to do 50 minutes of work. Nobody wrote a greedy app. The waste is in the gaps between them, and no single app can see it, let alone fix it. That is the case for a scheduler in the system.

The second rule is almost free. After the first quarter hour, every job that has run is due again exactly on some later quarter hour, so the jobs stay in step for the rest of the night. The average delay of half a minute comes entirely from the first round.

The third rule is roughly what Android's *Doze* does. When the phone is unplugged, lying still and dark, the system stops the network, ignores wake locks, and holds back jobs and ordinary alarms until a *maintenance window*. The windows come further and further apart. Picking the phone up, lighting the screen or plugging it in ends Doze at once. In the table, the price is that three runs in four never happen. If your job asked to run every quarter of an hour and ran four times in the night, nothing is broken.

### One allowance for the whole app

Android adds a second limit, by app instead of by phone. Every app is in a *standby bucket* according to how recently and how often it is used, and the bucket sets how long its jobs may run in a moving window of time. The documentation calls the figures approximate, and phone makers may change them. All but the last row apply only while the phone is on battery.

| Bucket | Ordinary jobs may run | Ordinary alarms |
| --- | --- | --- |
| Active: in use, or used very recently | 20 minutes in any hour, since Android 16 | No limit |
| Working set: used most days | 10 minutes in any 4 hours | 10 an hour |
| Frequent: used often, not daily | 10 minutes in any 12 hours | 2 an hour |
| Rare | 10 minutes in any 24 hours, without network | 1 an hour |
| Restricted: unused for 8 days, or badly behaved | Once a day, up to 10 minutes, without network | 1 a day |

The `RollingQuota` in the listing above is that rule. Try it with the allowance of the "frequent" bucket, ten minutes in twelve hours, and a job that wants four minutes every hour, starting at midnight. It gets 4 minutes, 4 minutes, 2 minutes, and then nothing until noon, when the first four minutes leave the window.

Now notice whose allowance it is. It belongs to the app. The station app has three jobs: one fetches artwork, one tidies old files, one prepares the morning's episodes. If the artwork job wakes at midnight, one and two and spends the ten minutes on pictures, the job that matters is refused at five in the morning, and no log line will say "because of the artwork". Each job was reasonable and tested alone. Before you ask why the system is so mean, list your own jobs in order of what the listener would miss, and make the lesser ones wait for the charger, where these limits do not apply.

There is a remedy for the bucket too, and it is not a technical one. Apps that people open are in good buckets. The station app is opened daily by commuters and weekly by those who listen on Sundays, so its Sunday listeners live in "frequent" and will never get the service the commuters do. The team wrote that down as a fact about the product, and made the app do its catching up in the first seconds after it is opened, when it is active by definition.

## Conditions that loosen

"Wi-Fi and charging" was the considerate choice for the ordinary weekday. How often is a night ordinary? Give 20,000 imaginary listeners an evening each. In this invented population, 94 in 100 get home to Wi-Fi, some time between six and nine. Independently of that, 82 in 100 put the phone on the charger, some time between half past nine and half past midnight. They unplug it between six and half past seven, and leave the house at a quarter to eight. Hours are counted on past midnight, so 30 means six in the morning.

```swift
/// One step of a plan: until this hour, hold out for these conditions.
struct Rung {
    let until: Double
    let conditions: Conditions
}

/// Walks down the plan, each rung beginning where the one before it ended.
/// Hours run on past midnight, so 30 is six in the morning, and the phone's
/// last stretch only marks the end of what we know.
func startTime(plan: [Rung], from created: Double, phone: [Stretch]) -> (hour: Double, rung: Int)? {
    var opens = created
    for (i, rung) in plan.enumerated() {
        var conditions = rung.conditions
        conditions.notBefore = max(conditions.notBefore, opens)
        if let hour = firstChance(conditions, day: phone), hour < rung.until { return (hour, i) }
        opens = max(opens, rung.until)
    }
    return nil
}
```

```swift
/// One listener's evening and night, from 18:00 to 7:45 the next morning.
/// The habits are invented: see the text.
func someNight(_ dice: inout Seeded) -> [Stretch] {
    let home = dice.chance(0.94) ? dice.between(18, 21) : 99        // Wi-Fi from here, or not at all
    let plugged = dice.chance(0.82) ? dice.between(21.5, 24.5) : 99
    let unplugged = dice.between(30, 31.5)
    let moments = [18, home, plugged, unplugged].filter { $0 < 31.75 }.sorted()
    return moments.map { t in
        Stretch(from: t, charging: t >= plugged && t < unplugged, wifi: t >= home)
    } + [Stretch(from: 31.75, charging: false, wifi: false)]
}

let free = Conditions(needsCharging: true, needsWiFi: true), wifiOnly = Conditions(needsWiFi: true)
let morningPlans: [(name: String, plan: [Rung])] = [
    ("Wi-Fi and charging", [Rung(until: 31.75, conditions: free)]),
    ("Wi-Fi", [Rung(until: 31.75, conditions: wifiOnly)]),
    ("Anything", [Rung(until: 31.75, conditions: Conditions())]),
    ("Three rungs", [Rung(until: 29, conditions: free), Rung(until: 31, conditions: wifiOnly),
                     Rung(until: 31.75, conditions: Conditions())]),
]

/// Shares of nights on which the episodes were ready, were fetched on battery
/// power, and were fetched with mobile data.
func readiness(_ plan: [Rung], nights: Int, seed: Int) -> (ready: Double, onBattery: Double, onMobile: Double) {
    var dice = Seeded(seed), ready = 0, battery = 0, mobile = 0
    for _ in 0..<nights {
        let phone = someNight(&dice)
        guard let start = startTime(plan: plan, from: 18, phone: phone) else { continue }
        let then = phone.last { $0.from <= start.hour }!
        ready += 1
        if !then.charging { battery += 1 }
        if !then.wifi { mobile += 1 }
    }
    let share = { (n: Int) in Double(n) / Double(nights) }
    return (share(ready), share(battery), share(mobile))
}
```

| Plan | Ready by 7:45 | Fetched on battery | Fetched on mobile data |
| --- | --- | --- | --- |
| Wi-Fi and charging | 77.1% | None | None |
| Wi-Fi | 93.9% | 93.9% | None |
| Anything goes | 100% | 100% | 100% |
| Three rungs | 100% | 21.3% | 6.1% |

The considerate plan leaves 23 listeners in 100 standing on the platform with nothing to hear. It works perfectly on the developer's phone, which is charged every night. The second plan helps most of the others, and runs every download from the battery. The third wastes everybody's data to help six in a hundred.

The fourth plan holds out for the best conditions until five in the morning, then for Wi-Fi alone until seven, then takes whatever there is. Each condition is dropped only when the time for it has run out, and so each cost falls only on the people for whom there was no better way. Figure 8 shows one listener on each rung.

![Three nights against a plan with three rungs. A phone with Wi-Fi and a charger starts at 23:00. A phone that is never plugged in starts at 5:00 on battery, over Wi-Fi. A phone away from home starts at 7:00 on mobile data](06-three-rungs.svg)
<p align="center">Figure 8: The same plan on three different nights</p>

Is the third rung right? Check it against the promise the station made for itself, less than 2 MB of mobile data a day apart from streaming. Six nights in a hundred at 120 MB comes to more than 7 MB a day on average, and it falls on people away from home, who may be abroad. So the last rung is not the engineer's to add. In the station's app it exists only for listeners who switched on "download over mobile data if I would otherwise go without", and it fetches one episode, the likeliest, instead of two. For the others the plan ends at seven, and what is not ready is offered as a stream.

On Android, part of this ladder is built in. Since version 14 the system's scheduler treats a job as though it had asked for ideal conditions and relaxes that as the job's deadline approaches. It can only do so for a job that has a deadline, so where the interface you use lets you state one, state the true one. On iOS you build the ladder yourself. Hand the transfers over in the evening, marked as *discretionary*, which lets the system wait for power and Wi-Fi. When the app next gets a turn towards morning, look at what has arrived, cancel what has not, and hand it over again without the mark. There is a trap in that last step: a transfer started while the app is in the background is treated as discretionary whatever you say. So unless the person happens to open the app in time, the second rung may not hold on iOS. Trying it costs nothing, but judge the plan there by its first rung and by the offer to stream.

## Jobs must survive being cut off

The system can stop a job halfway. Write it as small steps, save after each and continue from the last one. Doing a step twice should be harmless.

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

Take the station app's nightly job, which prepares the morning: refresh the episode list, hand episodes 212 and 213 to the background transfer service, delete episodes finished more than a week ago, and rebuild the search index. Figure 9 follows two runs.

![Five steps in a row. In the first run, steps one and two are done and saved, then time runs out before step three. In the second run, the job starts at step three and finishes all five](06-resumable-job.svg)
<p align="center">Figure 9: The second run starts where the first one stopped</p>

| Run | `hasTime` | Steps performed | Saved count afterwards | Result |
| --- | --- | --- | --- | --- |
| First, 23:10 | true, true, false | refresh list; hand over 212 | 2 | false: cut off |
| Second, 01:40 | true each time | hand over 213; delete finished; rebuild index | 5 | true: finished |

Two details make this safe. The first is that the count is saved after every step, so the worst a cut-off can do is lose one step in progress. The second is that every step can be done twice without harm. If the system stops the app just after it hands episode 212 to the transfer service but before the count is saved, the second run hands it over again. The transfer service must then recognise a download it already has, which it can if each transfer is named after the episode. "Delete finished episodes" is harmless to repeat by nature. Steps that are not, such as "send this report", need the idempotency keys of Chapter 3.

On iOS, a background task is given an *expiration handler*, called when time is about to run out. That is the moment to stop the loop, which is what `hasTime` stands for here. Android's job scheduler similarly tells a job it has been stopped, and it may do so because a condition has gone, for example when the phone leaves the Wi-Fi, long before any time limit. In both cases the job should end quickly when asked: an app that overruns its time is stopped harder and trusted less next time.

### How often to save

| Save | Writes to disk | Work lost to a cut-off | Suits |
| --- | --- | --- | --- |
| After every step | One per step | At most one step | Steps that take seconds, as above |
| Every 50 steps | One per 50 | Up to 50 steps | Thousands of tiny steps, such as indexing |
| Only at the end | One | Everything, every time | Nothing in the background; the job may never finish |

The last row is the trap. A job that saves only at the end, and is cut off at 80 per cent each night, does the same 80 per cent every night and never finishes, using the battery every time.

The middle row hides a second trap. Take the last step of the nightly job, the search index, and break it up too: 3,000 episodes at a twentieth of a second each. Saving the index costs four tenths of a second, as long as indexing eight episodes. The system gives the job 30 seconds a night. The work alone needs 150 seconds, so five nights is the least that could ever do.

```swift
/// Nights needed for a job of equal steps that is given `night` seconds at a
/// time, saves after every `block` steps and loses whatever was not saved.
/// Nil if it never gets anywhere.
func nightsNeeded(steps: Int, step: Double, saving: Double, block: Int, night: Double) -> Int? {
    guard block > 0 else { return nil }
    var saved = 0, nights = 0
    while saved < steps {
        let before = saved
        var left = night
        nights += 1
        while saved < steps {
            let size = min(block, steps - saved)
            let cost = Double(size) * step + saving
            if cost > left + 1e-9 { break }
            left -= cost
            saved += size
        }
        if saved == before { return nil }
    }
    return nights
}
```

| Save after every | Nights to finish |
| --- | --- |
| 1 episode | 46 |
| 10 | 10 |
| 50 | 6 |
| 100 | 6 |
| 300 | 10 |
| 592 | 6 |
| 593 | Never |

![Nights to finish against episodes between saves. The line falls from 46 at one episode to 6 around a hundred, goes up and down between 6 and 10, and ends at a wall: from 593 episodes on, the job never finishes](06-save-cliff.svg)
<p align="center">Figure 10: Saving too often is slow; saving too seldom is fatal, and nothing warns you as the edge comes near</p>

Look at the right-hand side of Figure 10. With 592 episodes between saves, a block takes 29.6 seconds and its save takes the rest of the 30. It is one of the best settings in the table. With one episode more, the job makes no progress for as long as the phone lives. Now consider that the 30 seconds is not a promise, that an older phone needs a tenth of a second per episode where yours needed a twentieth, and that the archive grows. A setting near the edge is one that worked in testing.

The bumps have a simpler cause. With 300 episodes to a block, one block takes 15.4 seconds and two need 30.8, so nearly half of each night is thrown away.

Both problems vanish if you save by time instead of by count: after each step, if two seconds have passed since the last save, save. Saving then takes about a sixth of the night here, a slower phone simply saves after fewer episodes, and a cut-off loses two seconds of work. It is tempting to go further and save only in the expiration handler, since the system says when time is up. It usually does. It does not when the app crashes, when the battery runs out, or when the phone needs the memory at once. Save in the handler as well, and not instead.

### Two ways to end

A background task ends in one of two ways. Its work is done, and the app tells the system so. Or its time is up: the expiration handler runs, and the app tells the system that it stopped early. The trouble is that these come from different threads, and that a job given 30 seconds tends to need about 30.

| Time | The work | The expiration handler |
| --- | --- | --- |
| 29.5 s | Finishes a block and begins to save | |
| 29.7 s | Still saving | Runs, and tells the system "stopped early" |
| 29.8 s | Saves the count, and tells the system "finished" | |

Two things are wrong here. The system has been told twice, with different answers. Worse, it was told at 29.7 that the app had nothing more to do, so from then on the app could be suspended at any instruction, and one of those instructions was in the middle of a save.

```swift
/// A background task is ended by its own work or by the system, sometimes
/// both within a moment. The first to come decides how it ended.
struct TaskEnding {
    enum Outcome { case finished, cutOff }
    private(set) var outcome: Outcome?

    /// True for the first caller only, whose duty it is to tell the system.
    mutating func end(_ how: Outcome) -> Bool {
        guard outcome == nil else { return false }
        outcome = how
        return true
    }

    var mayWork: Bool { outcome == nil }
}
```

Both sides call `end`, and only the one that hears `true` speaks to the system. The work looks at `mayWork` before each step, which makes it a good thing to pass as `hasTime`. For the save, the order matters: the handler must not speak while one is going on. If the work, the handler and the saving all go through one serial queue, or one actor, then the handler waits for its turn, which is a fraction of a second later, and finds the count written. A lock around the outcome alone would not have been enough. It stops the two answers, and leaves the interrupted save.

A save should survive interruption in any case, since a dead battery asks nobody. Write the new version beside the old one and swap them in a single step, or let a database transaction do it, as in Chapter 4.

## A transfer that outlives the app

Large transfers are a special case and should not be steps in a job at all. A 60 MB episode cannot be downloaded in half a minute on a poor signal, so the job hands it to the system's transfer service, which carries on while the app is suspended, or not in memory at all.

Follow episode 212 through one night, as Figure 11 draws it. The app hands it over and is suspended seconds later. After four minutes the camera needs memory, and the app is thrown out. The service carries on in its own process. The Wi-Fi drops at 40 of the 60 megabytes; the service waits, then asks for the rest. When the file is complete, the system starts the app again, in the background, and tells it which session has news. The app must create that session again under the same name, or the news has nobody to go to. It is given a file in a temporary place, which exists only until the function that receives it returns. So the first act is to move the file to the app's own folder, not to note it for later. Then the database learns that 212 is here.

![Three lanes over time. The app is running, then suspended, then not in memory, then relaunched. The transfer service works on episode 212 throughout, breaking at 40 megabytes and asking for the rest, and wakes the app when it is done. The disk receives the finished file last](06-transfer-lanes.svg)
<p align="center">Figure 11: One download, three parties with three separate lives</p>

Count the gaps in that picture. The app can be stopped between handing over and noting that it did. The service can lose a transfer: on iOS all of an app's transfers are cancelled if the person closes the app by force from the app switcher. The app can be stopped after moving the file and before telling the database. The person can delete the episode while it is on its way. A design that tries to keep one flag per episode, "downloading" or "done", correct through all of this will drift from the truth, and each bug report will be a new combination.

There is a calmer way. Do not remember what state each episode ought to be in. Whenever the app gets a turn, look at the three places where the truth is: the list of wanted episodes in the database, the transfers the service says it is working on, and the files on disk. Then work out what to do.

```swift
enum TransferStep: Equatable {
    case start(String), cancel(String), delete(String)
}

/// Compares three lists that can each change while the app is not running: the
/// episodes wanted, those the transfer service is working on, and the files on
/// disk. Returns the steps that bring them into line.
func reconcile(wanted: Set<String>, inService: Set<String>, onDisk: Set<String>) -> [TransferStep] {
    let start = wanted.subtracting(inService).subtracting(onDisk)
    let cancel = inService.subtracting(wanted).union(inService.intersection(onDisk))
    let delete = onDisk.subtracting(wanted)
    return start.sorted().map { .start($0) } + cancel.sorted().map { .cancel($0) } + delete.sorted().map { .delete($0) }
}
```

An episode is in each of the three lists or it is not, so there are eight cases. That is few enough to check them all.

| Wanted | In service | On disk | What to do | How it comes about |
| --- | --- | --- | --- | --- |
| No | No | No | Nothing | |
| No | No | Yes | Delete the file | The person removed it while the app was being stopped |
| No | Yes | No | Cancel | The person changed their mind |
| No | Yes | Yes | Cancel, delete | Both of the above |
| Yes | No | No | Start | New, or lost by the service |
| Yes | No | Yes | Nothing | The normal end |
| Yes | Yes | No | Nothing: on its way | |
| Yes | Yes | Yes | Cancel | Handed over twice |

The function never asks how things came to be so. It can be run at launch, after each finished transfer and at the end of every nightly job, as often as you like, because running it twice changes nothing the second time. The steps come out sorted, so that a test or a log shows the same steps in the same order.

"On disk" must mean "complete and in its final place". That holds because a file is moved into the folder in one act, once it is whole. If the app wrote into the folder bit by bit, a half file would look like a finished one.

Two habits of the services shape how you hand work over. iOS notices an app that is woken by a finished background download, starts another, and is woken by that one, and it makes the app wait longer each time; the delay is reset when the person opens the app. Fourteen episodes passed over one after another may take days, and fourteen passed over at once arrive in a night. Give the system everything you want as soon as you know it. The second habit is Android's: from version 14, a large download the person asked for with a tap may run as a user-initiated data transfer, which is exempt from the bucket limits but must begin while the app is visible and show a notification throughout.

### The rest of which file?

The service asked the server for "the rest". HTTP lets a client ask for a range of bytes, and a server that supports it answers with status 206 and just those. But the rest of what? Suppose the station found a mistake in episode 212 and replaced the file at a quarter past eleven, under the same address. The phone has 40 megabytes of the old version. The last 20 megabytes of the new one will be sent gladly, and the two halves will be joined into an episode that jumps in the middle of a sentence, or does not play.

The protocol has an answer. The server gives each version of the file a mark, its *entity tag*. The phone sends the tag back in a header called `If-Range`, which means: if this is still the version you have, send me the rest, otherwise send me the whole thing. The standard adds that a *weak* tag, one that only promises the content is equivalent, may not be used here, since the bytes must match exactly.

```swift
/// What a server sends back when a phone asks for the rest of a file.
enum RangeReply {
    case rest(from: Int, version: String, bytes: [UInt8])   // 206: the part that was asked for
    case whole(version: String, bytes: [UInt8])             // 200: the entire file as it is now
}

/// A server that keeps to HTTP's rule for `If-Range`: the rest is sent only if
/// the phone's version is still the current one.
func serve(_ file: [UInt8], version: String, from: Int, ifRange: String?) -> RangeReply {
    if let ifRange, ifRange == version, from > 0, from < file.count {
        return .rest(from: from, version: version, bytes: Array(file[from...]))
    }
    return .whole(version: version, bytes: file)
}

/// Part of a download, and the version of the file that it is a part of.
struct PartialFile {
    private(set) var version: String?
    private(set) var bytes: [UInt8] = []

    /// Adds as much of a reply as arrived before the connection broke.
    /// Returns false, and changes nothing, if the pieces do not belong together.
    mutating func take(_ reply: RangeReply, arrived: Int = .max) -> Bool {
        switch reply {
        case let .whole(newVersion, all):
            version = newVersion
            bytes = Array(all.prefix(arrived))
            return true
        case let .rest(from, partVersion, part):
            guard partVersion == version, from == bytes.count else { return false }
            bytes += part.prefix(arrived)
            return true
        }
    }
}
```

The system's transfer services do this for you when the server plays its part. Its part is to support ranges and to send a strong tag with every file. That is worth a test against your own file server today, because if the tag is missing the client has nothing to compare: it can start again from nothing, or gamble. Better still is not to change files at all. If a corrected episode gets a new address, `212-b.mp3`, then no phone, no cache and no half-finished download can ever confuse the two. The station does both, and keeps the tags for the day somebody forgets.

`PartialFile` refuses a part that does not follow on from what it has, even with the right tag. A server that ignores the start you asked for is rare, but the check costs one comparison, and the alternative is a file of the right length with the wrong contents.

## Location, politely

Ask yourself how precise it has to be. A weather app needs the town. A running app needs every turn, but only during a run. Ask for the lowest accuracy that works, stop as soon as you can, and let the system tell you when someone enters an area instead of checking yourself.

The phone has several ways to find itself, and they differ greatly in cost. Satellite positioning is precise to a few metres outdoors but needs the receiver on and can take seconds to find itself. Wi-Fi networks and mobile masts nearby give tens to hundreds of metres, almost for free, because the radios are listening anyway. The system mixes them according to the accuracy the app asks for. Asking for "best" when "within a kilometre" would do is the commonest waste, and on iOS it is what an app gets if it sets nothing: the default accuracy is the best available, and by default every movement is reported.

| Need | Ask for | Cost |
| --- | --- | --- |
| Weather for the town | Approximate location, once, when the app opens | Very low |
| The nearest studio for a live event | One precise reading, then stop | Low |
| A message when the person reaches the festival grounds | A region, watched by the system | Very low; shared across apps |
| Local news that follows the person between towns | Significant-change updates | Very low |
| A route recorded during a charity run | Continuous precise updates, only during the run | High, and expected |

The arithmetic explains the care. At 0.3 W, an hour of continuous positioning costs 0.3 Wh, 2 per cent of the battery, which is fair for a recorded run. Left on all day by mistake, the same receiver costs 7.2 Wh, 48 per cent. The usual mistake is forgetting to stop.

Regions, often called *geofences*, deserve a special mention. Instead of the app checking the position every few minutes to see whether the person has arrived, it tells the system "wake me when this phone enters this circle". The system watches with the radios it is already using, for every app at once, and wakes the app only when it matters. iOS limits each app to 20 regions at a time, so an app with hundreds of places watches the nearest few and changes them as the person moves. Chapter 10 builds a walking tour on this idea.

Cheap location is also late location, and the feature has to be able to bear it. iOS describes its significant-change service as reporting moves of about 500 metres or more, and not more often than every five minutes. Android gives an app in the background a new position only a few times an hour, and says that a geofence may take a couple of minutes to notice. For local news on a train, that is plenty: the listener changes towns every twenty minutes. For "turn left here" it is useless, and no setting will change that. When a product idea needs a precise position at a precise moment in the background, the honest choices are a visible activity the person has started, or a different idea.

Location also follows the permission rules of Chapter 1: ask in context, design for a refusal, and know that the person can choose "approximate" or "only while using the app". An app that asks for background location without a clear reason is refused by people and questioned by app review. Google's store asks for a declaration, with a video of the feature, before it will accept one.

## When the phone is tired

Phones tell apps about their own state, and a considerate app listens. When **Low Power Mode** or battery saver is on, the person has said that battery matters more than freshness: stop prefetching artwork, refresh less often, skip work that is merely nice, and turn down animations. When the phone reports that it is **hot**, through the thermal state on iOS or the thermal status on Android, heavy work makes it worse and the system will slow the processor anyway: pause downloads of things not needed soon, and avoid heavy processing. And when the **battery is low**, the job scheduler's "battery not low" condition keeps deferred work from running at all.

| The phone says | The station app does |
| --- | --- |
| Low Power Mode or battery saver is on | Stops prefetching artwork and episode lists; reports position only on pause |
| Thermal state is serious | Pauses downloads that are not needed today |
| On mobile data and the person chose "Wi-Fi only" | Downloads nothing; shows what is waiting |
| Charging on Wi-Fi | Catches up on everything deferred |

A table like this starts life as four rows and four `if` statements in four files. A year later there are seven kinds of work, five facts about the phone, and rules written by five people. The combinations are where it goes wrong, so put the whole policy in one function.

```swift
/// How the phone is doing. `heat` runs from 0, normal, to 3, critical.
struct PhoneState: Equatable {
    var charging = false, wifi = false
    var lowPower = false, batteryLow = false
    var heat = 0
}

enum Work: CaseIterable {
    case playSound, reportOnPause, reportInBatches, fetchArtwork, refreshList, downloadTonight, rebuildIndex
}

/// What the app may do now. Every rule reads as "only if".
func allowed(_ work: Work, _ phone: PhoneState) -> Bool {
    switch work {
    case .playSound, .reportOnPause: return true
    case .reportInBatches:  return !phone.lowPower
    case .refreshList:      return !phone.lowPower && phone.heat < 3
    case .fetchArtwork:     return !phone.lowPower && !phone.batteryLow && phone.heat < 2
    case .downloadTonight:  return phone.wifi && (phone.charging || !(phone.lowPower || phone.batteryLow)) && phone.heat < 2
    case .rebuildIndex:     return phone.charging && phone.heat < 1
    }
}

/// True if `a` is in no respect better off than `b`.
func isWorseOrEqual(_ a: PhoneState, _ b: PhoneState) -> Bool {
    (!a.charging || b.charging) && (!a.wifi || b.wifi)
        && (a.lowPower || !b.lowPower) && (a.batteryLow || !b.batteryLow) && a.heat >= b.heat
}

let everyPhone: [PhoneState] = (0..<64).map { n in
    PhoneState(charging: n & 1 != 0, wifi: n & 2 != 0, lowPower: n & 4 != 0, batteryLow: n & 8 != 0, heat: n >> 4)
}

/// Pairs of phones where the worse-off one is allowed work that the better-off
/// one is refused. There should be none, for any kind of work.
func unfairPairs(_ rules: (Work, PhoneState) -> Bool) -> [(work: Work, worse: PhoneState, better: PhoneState)] {
    var found: [(Work, PhoneState, PhoneState)] = []
    for work in Work.allCases {
        for worse in everyPhone where rules(work, worse) {
            for better in everyPhone where isWorseOrEqual(worse, better) && !rules(work, better) {
                found.append((work, worse, better))
            }
        }
    }
    return found
}
```

The station's rules had been scattered, and when they were first gathered into one place somebody dealt with Low Power Mode at the top, to get it out of the way:

```swift
/// The version that was nearly released. Low Power Mode was dealt with first,
/// in a rule of its own.
func hastyRules(_ work: Work, _ phone: PhoneState) -> Bool {
    if phone.lowPower {
        return work == .playSound || work == .reportOnPause || (work == .downloadTonight && phone.charging)
    }
    return allowed(work, phone)
}
```

Every line of that can be defended. In Low Power Mode, only playing and reporting on pause are allowed, and downloads too if the phone is on the charger, since then the battery is not being used. It was reviewed and nobody objected. Can you see what it does?

No single example shows it, but a principle does: *a phone that is worse off must never be allowed something that a better-off phone is refused*. If taking away the Wi-Fi, or turning on Low Power Mode, or heating the phone up makes the app do more, a rule is wrong, whatever the rule was for. You do not need to know the right answer for each case to test that. There are only 64 phone states, 16 combinations of yes and no at four heats, so compare every state with every state that is no worse, for each kind of work.

For `allowed`, `unfairPairs` finds nothing. For `hastyRules` it finds 48 pairs, all of them about downloads. The first says: on the charger, without Wi-Fi, in Low Power Mode, download; the same phone without Low Power Mode, do not. The hasty rule forgot to ask for Wi-Fi. A listener charging in the car, who had turned on Low Power Mode to save what was left, would have had 120 megabytes fetched over the mobile network *because* they asked the phone to do less. The other pairs are about heat: a phone in Low Power Mode went on downloading however hot it became.

A test that checked the hasty function's intentions would have passed. This one needs no intentions, and when the eighth kind of work is added, it is already covered.

## Push instead of polling

The station wants the app to know about new episodes soon after they appear. Asking every 15 minutes in the background would be the wrong design: the system would not allow it reliably, and if it did, each check would wake the radio and nearly every answer would be "nothing new". The server knows when an episode is published, so the server should say so. A *background push*, a message the system delivers to the app without showing anything, can wake the app briefly to fetch the new episode list.

The system treats these messages as hints, not orders. Apple's documentation asks for no more than two or three an hour, gives the app 30 seconds for each, keeps only the newest of several that are waiting, and drops them if the person has force-closed the app. So the design must work if a push never arrives: the app still checks when it opens. A push for each of 40 programmes, several times a day, will soon be throttled; one push saying "new episodes are available" is better than forty. Chapter 7 covers the visible kind of notification.

What should the message carry? A push that says "something is new" costs each phone a request to find out what, and Chapter 3 described what a crowd of phones asking in the same second does to a server. If the message itself lists the day's new episodes, by number, title and size, many phones need not ask at all. The nightly job can work from what came with the push, and check with the server only when it is about to download.

## One door for background work

Energy problems rarely arrive in one release. They arrive as ten small features, each of which wakes the phone a few more times a day. The station set itself a budget of fewer than ten background wake-ups per listener per day, wrote it on a wiki page, and went over it within two releases. Nobody had broken a rule, because nobody could see the total.

A budget needs a place where the spending happens. In the app, that place is one small object. Every feature that wants to do something in the background, whether it was woken by a push, by the scheduler or by a finished download, asks there first.

```swift
/// The one place that lets a feature run in the background. Each feature has a
/// number of wake-ups a day, agreed beforehand, and every request is noted.
struct Doorman {
    let allowance: [String: Int]
    private(set) var day = 0
    private(set) var admitted: [String: Int] = [:]
    private(set) var refused: [String: Int] = [:]

    init(allowance: [String: Int]) { self.allowance = allowance }

    /// `day` is a count of days, so that a new one empties the book.
    mutating func ask(_ feature: String, day today: Int) -> Bool {
        if today != day { (day, admitted, refused) = (today, [:], [:]) }
        guard admitted[feature, default: 0] < allowance[feature, default: 0] else {
            refused[feature, default: 0] += 1
            return false
        }
        admitted[feature, default: 0] += 1
        return true
    }

    /// Wake-ups that the platform counted today and nobody asked the doorman for.
    func unexplained(platformCount: Int) -> Int {
        max(0, platformCount - admitted.values.reduce(0, +))
    }
}
```

| Feature | Allowance a day | Asked on Tuesday | Admitted | Refused |
| --- | --- | --- | --- | --- |
| Episode list, after a push | 3 | 5 | 3 | 2 |
| Finished downloads | 3 | 2 | 2 | 0 |
| Nightly job | 2 | 2 | 2 | 0 |
| Artwork | 1 | 4 | 1 | 3 |
| Total | 9 | 13 | 8 | 5 |

The figures are an invented Tuesday. The allowances add up to nine, so the budget holds by construction, and the conversation about a new feature changes. "Can recommendations refresh in the background?" used to be answered by whoever was in the room. Now somebody has to say which of the nine they would like.

The refusals are information too. The episode list asked five times because the station had begun to send a push for each programme again. Artwork asked four times because its failed attempts were being repeated without a pause. Both were found in the refusals, on the first day, before they had cost anybody anything.

Ask at the right moment. A push has already woken the phone by the time the feature asks, so a refusal there saves the radio and the work but not the waking. Work that the app schedules for itself should ask when it is scheduled, and then a refusal saves everything.

A feature that has no line in the book gets nothing, since a missing allowance counts as zero. That is deliberate: forgetting to ask for a budget should break the new feature in testing, not the old ones in the field.

The door has a weakness. It counts only those who knock. A library that sets its own timer or registers its own background task walks past it. But the platforms count wake-ups for themselves, and `unexplained` compares the two. If the phone's own report says 14 wake-ups and the book says 8, there are six that nobody in the team knows about.

## Case: listening for frogs

A small wetland trust wants to know at which of its thirty ponds a rare frog still calls. Volunteers used to stand by the water at midnight. Now people have donated old phones, and the plan is to leave one in a waterproof box beside each pond from Monday evening to Saturday morning, listening. The organisation, the frog's habits and the figures in this case are invented.

This is a background app with no foreground. Nobody will look at the phone for five nights, there is no charger and no signal, and the phone has no other duty. Most of the chapter's politeness is beside the point: there is no person whose battery is being shared. What remains is arithmetic with a fixed purse.

**The purse.** A donated phone had a 10 Wh battery when new and has perhaps 70 per cent of that left: 7 Wh. Batteries give less in the cold, so plan with 5 for a frosty week. Asleep in aeroplane mode the phone draws 0.02 W. Awake with the microphone on and writing to storage it draws 0.4 W.

Recording all night, eight hours, comes to 3.5 Wh a day. That is two nights on a good battery and one and a half on a cold one. The box has to last five.

So the phone must sleep for most of the night and listen in snatches. How long may it listen? With 5 Wh for five days, there is 1 Wh a day. Sleeping takes 0.48 of it. The other 0.52 buys 82 minutes a day of recording at the extra 0.38 W. The trust chose 48 minutes, to have something in hand.

**Forty-eight minutes, but which?** The first version recorded from nine o'clock to twelve minutes to ten, because that is when volunteers used to go. The frogs do not keep the volunteers' hours. According to the trust's notes, on a mild night they call in bouts of about a quarter of an hour, with silences of about three hours between them, at any time of the night.

```swift
/// The share of nights on which recordings catch some calling. The frogs call
/// in bouts of `bout` minutes on average, with silences of `gap` between them.
/// `clips` recordings of `minutes` each are spread evenly over the night.
func shareHeard(clips: Int, minutes: Double, bout: Double = 15, gap: Double = 180,
                night: Double = 480, nights: Int = 20_000, seed: Int = 3) -> Double {
    guard clips > 0 else { return 0 }
    var dice = Seeded(seed), heard = 0
    for _ in 0..<nights {
        var calling = dice.chance(bout / (bout + gap)), from = 0.0, caught = false
        while from < night && !caught {
            let to = from + dice.wait(calling ? bout : gap)
            if calling {                                // does any clip overlap this bout?
                caught = (0..<clips).contains { i in
                    let start = Double(i) * night / Double(clips)
                    return start < to && start + minutes > from
                }
            }
            (from, calling) = (to, !calling)
        }
        if caught { heard += 1 }
    }
    return Double(heard) / Double(nights)
}

/// Days until the box is empty. Asleep it draws `asleep` watts, recording it
/// draws `awake`, and each start costs five more seconds of being awake.
func daysInTheBox(wattHours: Double, clips: Int, minutes: Double, asleep: Double = 0.02, awake: Double = 0.4) -> Double {
    let recording = Double(clips) * (minutes + 5.0 / 60) / 60       // hours a day
    return wattHours / (asleep * (24 - recording) + awake * recording)
}
```

| Recordings a night | Length of each | Nights on which calling is caught | Days in the box, 7 Wh | Days, 5 Wh |
| --- | --- | --- | --- | --- |
| 1 | 48 min | 29% | 8.9 | 6.4 |
| 4 | 12 min | 45% | 8.9 | 6.4 |
| 8 | 6 min | 59% | 8.9 | 6.3 |
| 16 | 3 min | 75% | 8.8 | 6.3 |
| 48 | 1 min | 88% | 8.6 | 6.2 |
| 96 | half a minute | 91% | 8.4 | 6.0 |
| All night | 8 hours | 93% | 2.0 | 1.4 |

![A night from nine in the evening to five in the morning with three bouts of calling. One long recording at the start catches the first by luck. Eight recordings of six minutes fall between all three. Forty-eight recordings of one minute catch every bout](06-frog-patterns.svg)
<p align="center">Figure 12: The same 48 minutes of recording, spent three ways on one night</p>

The same battery, spent in small coins, hears three times as much. A long recording is mostly repetition: if the frogs are silent now, they will probably be silent a minute from now, and if they are calling, the first minute settled the matter. Figure 12 shows an unlucky night for the middle plan, whose six-minute recordings fall between every bout.

The rows also show where to stop. From 48 recordings to 96 the gain is three nights in a hundred, and each start costs its own five seconds of waking up. There is a floor as well that the table cannot show: the person who listens to the clips needs long enough to be sure. The trust stayed with 48 of one minute, one every ten minutes.

And even the all-night row does not reach 100, because on some nights nothing calls. If half the nights are too cold for frogs, 48 short recordings a night hear a frog that lives there at least once in five nights with probability $1 - (1 - 0.5 \times 0.88)^5$, which is 94 per cent. For the single long recording it is 54. That counts each night as independent, and weather is not, so the trust leaves the boxes out for a second week when the first was cold.

**Which phone, and how to wake it.** The app must record from the background, on a timer, for a week. On iOS there is no tool for it: nothing wakes a suspended app at a set time every ten minutes, and an app that keeps the microphone running all night has the all-night battery. The donated Android phones can do it, within rules that fit this case by a hair. A phone lying still in a box is soon in Doze, and ordinary alarms stop. The alarm type that is allowed to fire in Doze may do so no more than once every nine minutes for each app. One every ten minutes fits. One every five, which somebody proposed, would not have fired, and the box would have come back with half the recordings and no error message.

The microphone has a rule of its own. A foreground service that records cannot normally be started from the background. So the volunteer starts it, by pressing the one large button in the app while kneeling beside the pond, and the service stays up for the week with the phone asleep between recordings. While it records, a wake lock keeps the processor on, taken with a time limit of 90 seconds so that a crash in the recorder cannot hold it all night.

**What the box must say about itself.** When a box comes back empty, was the pond silent or was the phone dead? Every start is written to a log, with the battery level and the loudness of the clip, and a clip that could not be made is written as such. On Saturday the app shows one line for each night: "48 of 48 recorded", or "31 of 48, stopped at 02:20, battery 0". Only the first allows anyone to say that the pond was silent. And each phone spends one night in its volunteer's garden before it is trusted with a pond, because an old battery that says 70 per cent may mean 30.

**People walk past ponds.** A box that records at night will now and then record two people talking. The box carries a label saying what it is, whom to ring, and that it records sound between nine and five. Clips are filtered on the phone when it comes back, before anyone hears them: those with no energy in the narrow band where this frog calls are deleted. What is left goes to two named listeners and is erased when the pond has been judged. The trust also asked a lawyer what the law on recordings says where the ponds are, which is a question to ask before the boxes go out.

## Case: a walk through the night

A hospice raises money with a sponsored walk: 60 kilometres along an old railway line, from three in the afternoon until most people are done the next morning. Six hundred walk it. Their families want to see on a map how far they have got, and will look at the map more often than anyone admits. The charity, the walk and the walkers are invented; the pace of the imaginary walkers wanders between 3 and 6 kilometres an hour, they rest at every tenth kilometre, and they stop now and then for a stone in the shoe. The average walk takes 16 hours.

The walkers' phones have to last that long, and be able to make a call at the end of it. That comes first. The map is a luxury.

The obvious design sends the position every minute: 960 reports, each with its tail, for 10,080 joules. That is 19 per cent of a new 15 Wh battery and much more of an old one. The second most obvious sends it every ten minutes, and families see dots that stand still for ten minutes and then jump. How far is the dot from the walker, on average? About 285 metres, and at one moment in twenty more than 675.

Before improving that, ask what the map could do for itself. If a walker was at kilometre 23 ten minutes ago and walking 80 metres a minute, a map that shows kilometre 23 is almost certainly wrong. Let the report carry the speed too, and let the map move the dot along the route. There are no more reports than before, and the average error falls from 285 metres to 50.

It still goes wrong, and always in the same way: the walker sits down and the dot walks on. The phone knows this at once. It knows where it is, and it can work out what the map is showing, because the map is following the phone's own last report. So the phone need not report on a timetable at all. It can stay silent while the map is right and speak when it is wrong.

```swift
/// One report from a walker, and what a map can make of it afterwards.
struct Report {
    let minute: Int
    let metres: Double          // along the route
    let speed: Double           // metres a minute, over the last few minutes

    func place(at now: Int) -> Double { metres + speed * Double(now - minute) }
}

/// Follows one walk, given as metres along the route for every minute. The
/// phone looks at its position every `check` minutes and knows what the
/// families' map is showing, so `report` can decide from how wrong that is.
/// Returns the number of reports and the map's error at every minute.
func follow(_ walk: [Double], check: Int, mapMoves: Bool = true,
            report: (_ wrongBy: Double, _ minutesSince: Int) -> Bool) -> (reports: Int, errors: [Double]) {
    guard let start = walk.first, check > 0 else { return (0, []) }
    var last = Report(minute: 0, metres: start, speed: 0), reports = 1, errors: [Double] = []
    for (now, here) in walk.enumerated() {
        let wrong = { abs((mapMoves ? last.place(at: now) : last.metres) - here) }
        if now > 0, now % check == 0, report(wrong(), now - last.minute) {
            let back = max(0, now - 5)
            last = Report(minute: now, metres: here, speed: (here - walk[back]) / Double(now - back))
            reports += 1
        }
        errors.append(wrong())
    }
    return (reports, errors)
}

/// Sixty kilometres on foot, minute by minute: a pace that wanders and slowly
/// falls, a rest at every tenth kilometre, and a short stop now and then.
func longWalk(_ dice: inout Seeded) -> [Double] {
    var walk = [0.0], pace = 82.0, resting = 0, nextRest = 10_000.0
    while walk.last! < 60_000 && walk.count < 24 * 60 {
        if resting == 0 && walk.last! >= nextRest {
            resting = Int(dice.between(12, 30))
            nextRest += 10_000
        } else if resting == 0 && dice.chance(0.012) {
            resting = Int(dice.between(2, 6))
        }
        if resting > 0 {
            resting -= 1
            walk.append(walk.last!)
        } else {
            pace = min(100, max(50, pace + dice.between(-2.5, 2.46)))
            walk.append(walk.last! + pace)
        }
    }
    return walk
}
```

The position is a distance along the route, one number, since everyone is on the same path. `longWalk` makes up a walk, and `follow` replays it. These are averages over 200 walks:

| The phone reports | Reports | Radio | Average error | Error exceeded 1 moment in 20 |
| --- | --- | --- | --- | --- |
| Every minute | 961 | 10,086 J | None | None |
| Every 5 minutes, dot stands still | 192 | 2,021 J | 127 m | 321 m |
| Every 10 minutes, dot stands still | 96 | 1,013 J | 285 m | 676 m |
| Every 10 minutes, dot moves | 96 | 1,013 J | 50 m | 289 m |
| Every 30 minutes, dot moves | 33 | 341 J | 242 m | 1,186 m |
| When the map is wrong by 250 m, or after 30 minutes | 44 | 457 J | 66 m | 245 m |

The last row uses less than half the reports of a ten-minute timetable, and its bad moments are milder. A timetable spends its reports evenly. This rule spends them at the bends: Figure 13 shows few along the steady stretches and two for each rest, one when the walker sits down and one when they get up.

![Distance against time for three hours of a walk. The map's line of guesses follows the walker's line closely. When the walker rests, the guess runs on for a few minutes, a report is sent, and the guess goes flat until the walker sets off again](06-walk-guess.svg)
<p align="center">Figure 13: What the map believes. Reports come where the guess has gone wrong</p>

**The sensor had been forgotten.** To know that the map is wrong, the phone has to look at its position. In the last row it looks every five minutes. If a reading takes ten seconds at 0.3 W, that is 3 joules a look and 574 for the walk, already more than the radio. The first version looked every minute, which came to 2,879 joules: six times what its clever reports cost. Having made one cost small, the team had not noticed that another was now the largest. Looking every five minutes leaves the average error at 66 metres instead of 57, and the whole feature at about 1,030 joules, 1.9 per cent of a new battery for sixteen hours.

**Silence has a meaning.** The rule sends at least one report every 30 minutes, even if the map is right. That costs a few reports a night and buys something: when 35 minutes have passed, the family's page can say "last heard from at 02:14, near kilometre 41" and stop moving the dot. Without that limit, a phone whose battery died would leave behind a dot that walks happily to the finish.

The same reasoning says what the feature must not claim. The organisers were tempted to use it to look for walkers in trouble. It would find them late, when it found them, and Apple's rules forbid offering location services as a means of emergency help. The walk has marshals with radios at every fifth kilometre, who count people through. The app shows their telephone number on the first screen, without needing a signal, and the page for families says in plain words that a still dot usually means a rest or a valley.

**Permission, and an end.** The walker starts the sharing at the start line, by hand, with the app open. That is good manners, and it is what the platforms demand: on Android a foreground service for location has to be started while the app is visible, and on iOS the app keeps a background activity session, which shows an indicator. "While using the app" is enough for that, so nobody is asked for permission "always". Because only the distance along the route is sent, the server never learns where anybody went after they left it. The sharing stops at the finish, when the walker says so, or after 24 hours, whichever comes first, and the last of these is a timer on the server too, in case the phone is not there to do it. Families get a link that the walker sends them. A page listing all six hundred walkers by name was in the first drawing and was taken out.

## Case: a fridge at the food bank

A food bank runs out of a church hall. Its fridge holds milk, eggs and cooked food worth perhaps £300, and twice last summer someone found it warm on a Monday morning. A volunteer who writes apps offers to help. A small battery-powered thermometer goes in the fridge and speaks Bluetooth. An app on the coordinator's phone will listen, and ring if the fridge has been above 8 degrees for half an hour. As before, people and prices are made up.

The volunteer had the app running in a weekend. It connected, drew a graph and rang when the thermometer was held in a warm hand. Then the coordinator went home, and Bluetooth reaches a few tens of metres.

Put that aside for a moment, because it hides the more instructive problem. Suppose the coordinator lived in the hall. Could the app promise to ring within half an hour? The work is to look every few minutes, for ever, at a moment when nobody is touching the phone. Everything in this chapter says that a phone will not do that. A periodic job on Android runs every 15 minutes at the soonest and may be skipped. On a phone lying still it waits for a maintenance window, which can be hours away. If the app is seldom opened, and an app that only speaks when something is wrong is seldom opened, it sinks to the bucket where jobs run once a day. On iOS there is no promise of any interval. If the coordinator closes the app by force, or lets the battery run out, or goes swimming, there is nothing.

One could go down a list of tricks: a foreground service with a permanent notification, a plea to turn off battery optimisation, an alarm that sets the next alarm. Each works on some phones for some weeks. The volunteer proposed three of them before the coordinator asked a better question: "Why is it my phone's job to stay awake?"

![Two designs side by side. In the first, a probe talks to an app on a volunteer's phone, and the same phone rings. In the second, the probe talks to a small box on the mains in the hall, the box talks to a server that judges every minute, and the server rings two people on the rota](06-fridge-watcher.svg)
<p align="center">Figure 14: The part that must be awake moves off the phone</p>

It is not. A phone is very good at making a noise in somebody's pocket and very bad at staying awake. In the hall there is a wall socket, and things plugged into it do not sleep. A small box with Bluetooth and a mobile connection costs about £40 and £2 a month. It sends a reading every five minutes, and a server decides what they mean.

```swift
struct Temperature {
    let minute: Double
    let celsius: Double
}

enum FridgeState: Equatable {
    case fine
    case warm(minutes: Double)          // above the limit, but not yet for long
    case callSomebody(minutes: Double)
    case silent(minutes: Double)        // we do not know, which is not the same as fine
}

/// What the server makes of the readings so far. It is asked every minute,
/// whether or not a reading has come.
func judge(_ readings: [Temperature], now: Double, limit: Double = 8,
           patience: Double = 30, silence: Double = 20) -> FridgeState {
    guard let last = readings.last else { return .silent(minutes: now) }
    if now - last.minute >= silence { return .silent(minutes: now - last.minute) }
    guard last.celsius > limit else { return .fine }
    let lastCool = readings.lastIndex { $0.celsius <= limit }
    let warmSince = readings[lastCool.map { $0 + 1 } ?? 0].minute
    let minutes = now - warmSince
    return minutes >= patience ? .callSomebody(minutes: minutes) : .warm(minutes: minutes)
}
```

The last of the four states is the one the first design did not have. If the box says nothing for 20 minutes, that is reported as *silent*, and somebody is told. The plug may have been pulled out for the vacuum cleaner. More likely the power has failed, in which case the fridge is warming too. An alarm that depends on the arrival of bad news cannot tell good news from no news.

Work out what the server can promise. Suppose the fridge crosses 8 degrees just after a reading. The next, five minutes later, is the first warm one, and `judge` counts from there, so with a patience of 30 minutes the call goes out up to 35 minutes after the fridge became warm. The coordinator had asked for half an hour, so the patience was set to 25. Shorter would not have been better: the door stands open for ten minutes when the Thursday delivery is put away, and an alarm that rings every Thursday is switched off by August.

Now the phone has only to ring. The server sends a notification to the two people on that day's rota, and if neither has pressed "I am dealing with it" within five minutes it telephones them, since a telephone call gets through when a notification has been silenced. Chapter 7 is about earning the right to make that noise. The app's own background work is now nothing at all. It shows the graph when opened, and lets people change the rota.

What did it cost the design to admit that the phone could not do it? One box, a small server, and a weekend's code thrown away. When you are asked for something that must happen reliably, at a given time, with nobody touching the phone, look for the wall socket.

## Four bad weeks

These are invented incidents from the radio station's app. Each is told in the order in which the team learned things, which is seldom the order in which they happened.

### The pause that was not

**Monday.** Eleven messages to support with the same complaint: the phone was full at bedtime and dead in the morning. All eleven people had updated on Friday.

**What was believed.** The Friday release had changed the nightly job, so the nightly job was blamed. It was switched off from the server on Monday afternoon. Tuesday morning brought nine more messages.

**What was found.** On Wednesday someone looked at a number that had nothing to do with the night: bytes fetched divided by seconds listened. At 128 kilobits a second it should be a little above 16 kB. For most listeners it was. For one in forty it was over 200.

**What was true.** Friday's release had also replaced the live player. In the old one, pausing stopped everything. In the new one, pausing stopped the *sound*. The part that filled the buffer went on, and because a paused live stream falls further behind every second, a well-meant rule threw away the oldest sound to stay close to live, which made room, which was filled. People who fell asleep after pausing the late programme left a radio running until morning. Eight hours of it is 460 MB, and 8 Wh, more than half the battery.

**What changed.** Pausing now leaves the buffer to fill once and then stops the network. After five minutes the audio session is released too, and the app is suspended like any other. The test that would have caught it is short: press pause, wait two minutes, and assert that no request begins in the third. The ratio of bytes to seconds of listening went on the wall, because it finds a whole family of such faults without knowing any of them.

### The evening that went backwards

**Thursday.** A listener wrote: "I finished most of a programme on my tablet, and when I opened it again it had gone back twenty minutes. It does this every week." Support replied that both devices should be updated.

**What was believed.** The team suspected the tablet of saving its position too seldom.

**What was true.** The batcher from earlier in this chapter was doing what it was built to do. Figure 15 shows the evening. At 18:20 the phone, in a train and in aeroplane mode to save its battery, noted the position 31:00. Nothing could be sent, so the report was kept. At a quarter to seven, at home, the listener carried on with the tablet, which knew 25:30 from an earlier report. They found their place, listened on, and paused at 19:05 at 52:00, which the tablet reported at once. At 19:40 somebody took the phone out of aeroplane mode, and it delivered its batch. The server wrote down the last position in it, 31:00, because it was the last to arrive.

![Three lanes for phone, server and tablet. The phone notes minute 31 at 18:20 while offline. The tablet reports minute 52 at 19:05. At 19:40 the phone's old report arrives and the server goes back to minute 31. The tablet opens there at 20:10](06-rewound.svg)
<p align="center">Figure 15: The newest message carries the oldest news</p>

The bug had been there since batching was introduced. It took two devices, one of them offline for an hour, and somebody patient enough to write.

**The repair.** A report now says how long ago it was true, measured by the phone at the moment of sending. The server subtracts that from its own clock, and a report counts only if it is newer than what the server has.

```swift
/// One position report as it reaches the server: where the listener was, and
/// how long before the report was sent that was true.
struct Heard {
    let position: Double        // seconds into the episode
    let secondsAgo: Double
}

/// Where a listener is in one episode, for all of that person's devices.
struct Bookmark {
    private(set) var position = 0.0
    private(set) var heardAt = -Double.infinity     // server time at which that was true

    /// A batch can arrive long after a newer report from another device. Each
    /// report counts from when it was heard and not from when it came.
    mutating func take(_ batch: [Heard], receivedAt now: Double) {
        for report in batch where now - report.secondsAgo > heardAt {
            position = report.position
            heardAt = now - report.secondsAgo
        }
    }
}
```

The phone sends an age and not a time of day because phones have wrong clocks; Chapter 4 showed how to measure an age that survives somebody changing the date. In the batch of 19:40, the report for 31:00 is 4,800 seconds old. That puts it at 18:20, which is before 19:05, and the bookmark stays at 52:00.

Within a batch the reports may come in any order, and one that arrives twice changes nothing the second time. Neither was needed that evening. Both are true because the rule compares when things were heard, and pays no attention to how they travelled.

**What changed.** In every review of something batched, one question is now asked first: what happens if this arrives an hour late, after something newer?

### The episode that never came

**A Tuesday in May.** Field reports showed the app's stored files growing by about 120 MB a day on 3,000 phones. Finished episodes were not being deleted.

**What was believed.** The deletion step was tested again. It worked.

**What was true.** On 2 May the station had withdrawn an episode, number 187, over a question of music rights. The nightly job on phones that wanted it had the steps: refresh the list, hand over 187, hand over the rest, delete finished, rebuild the index. The hand-over asked the server for the file's size and was told 404, not found. `perform` returned false, and the job stopped, as designed, "so the next run tries it again". The next run tried it again. So did the system, which treats a failed job as one to be retried. Every step after 187 waited behind an episode that did not exist, for eleven nights.

`ResumableJob` had kept its word. It has one word for failure, and the world has two: *not now*, and *never*. No signal is "not now", and trying again is right. A 404 is "never", and trying again is a way of standing still. The type did not have to change. The function handed to it did:

```text
perform(step):
    answer = do(step)
    if answer is success:              return true
    if answer is "never":              note it for the listener and the log; return true
    if step has failed on 5 nights:    note it, treat as "never"; return true
    return false                       # not now: stop, and try again next time
```

To the job, "done" now means "needs no more work", which includes steps that will never succeed. The fifth-night rule is there for failures that nobody classified. A listener sees "Episode 187 is no longer available" in the list, which was the honest message all along.

**What changed.** The team began to report the step at which each job stopped, and not only whether it finished. A bar chart of that would have shown one step holding up 3,000 phones on the first morning.

### The desk where everything worked

**September.** A survey said that episodes were "often not there" in the morning. The team had measured: on all nine test phones, downloads had been ready every day for a month.

**What was believed.** Listeners were closing the app by force, and the system was punishing them for it. A help page was written asking them not to.

**What was true.** The nine test phones lay on a desk. They were on the office Wi-Fi. They were plugged into computers, so they were always charging. They were opened every day by people paid to open them, so they were in the best bucket. And two of the Android ones had been put into the active bucket by a command, for some earlier test, and left there. Every limit in this chapter was switched off on that desk.

From the field, once somebody asked, came the number that mattered: at 7:45 on a weekday, on how many phones were the wanted episodes there? It was 74 per cent, and the reasons fell into three groups. Most of the missing ones had no charger overnight: people charged their phones at work, or in the car. The next had no Wi-Fi at home. Only one missing night in twenty followed a forced close.

**What changed.** The plan with three rungs from earlier in this chapter replaced "Wi-Fi and charging", and the share rose to 91 per cent, with those who refuse mobile data making up most of the rest. Four of the nine phones left the desk. They live in people's pockets now, on their own contracts, and are not charged at night. The help page was withdrawn. It had blamed the listeners for a condition the team had chosen.

## Measure it

Use the tools from the platform makers to record energy use during ordinary sessions, including an hour in a pocket. Compare versions before release. Look at how many background wake-ups each user gets per day, because that number tends to creep up as teams add features.

Both platforms provide two kinds of tool. On a test phone, profilers record power, radio activity, location use and processor time while you use the app: the Power Profiler in Instruments on iOS, and Android Studio's Power Profiler and system traces on Android. From real users, the platforms collect reports in the field. On iOS, Xcode's Organizer shows battery use by version, split into foreground and background and by cause, such as networking, processing, audio or location; and MetricKit gives the app itself a daily report with processor time, location time and bytes sent over Wi-Fi and mobile. Android vitals, in the Play Console, flags apps with excessive wake-ups or wake locks held too long. At the end of 2026, its line for wake locks is two hours or more in a day, not counting those held for sound and a few other exempt uses, and an app for which that is true in more than 5 per cent of sessions may be shown less in the store. The field reports matter more, because test phones sit on fast Wi-Fi next to a charger.

| Metric | Why it matters | A budget for the station app |
| --- | --- | --- |
| Background wake-ups per user per day | Each costs radio, processor and a tail | Under 10 |
| Processor seconds in the background per day | Work nobody is watching | Under 30 |
| Bytes on mobile data per day, excluding streaming | The person pays for them | Under 2 MB |
| Minutes of location use per day | A sensor that is easily left running | 0 for most users |
| Battery share during an hour of playback with the screen off | What the person compares | Close to the platform's own player |

The budgets are this app's choices, not universal numbers. What matters is having them, checking each release against the last, and giving every feature that adds background work a line in the budget.

### Reading a gauge that moves in steps

Many figures about battery life in reviews and in teams' own notes come from reading the percentage before and after. It is a fair method if you know how coarse the gauge is.

Suppose a phone draws a steady 0.34 W while it plays. With 15 Wh in the battery that is 2.27 per cent an hour. Now read the gauge at the start and after two hours. The charge begins at 80.4 per cent. The gauge shows whole numbers and rounds up, so it says 81. Two hours later the charge is 75.9 and the gauge says 76. Five per cent in two hours, says the notebook: 0.375 W, a tenth too much.

```swift
/// What a battery gauge shows, in whole per cents, read once a minute while
/// the phone draws a steady `watts`.
func gauge(watts: Double, capacity: Double, startAt percent: Double, hours: Double) -> [(hour: Double, shows: Int)] {
    (0...Int(hours * 60)).map { minute in
        let hour = Double(minute) / 60
        return (hour, Int((percent - watts * hour / capacity * 100).rounded(.up)))
    }
}

/// Average draw from the first and the last reading.
func wattsFromEnds(_ readings: [(hour: Double, shows: Int)], capacity: Double) -> Double? {
    guard let a = readings.first, let b = readings.last, b.hour > a.hour else { return nil }
    return Double(a.shows - b.shows) / 100 * capacity / (b.hour - a.hour)
}

/// Average draw from the first and the last moment at which the gauge moved.
/// Nil until it has moved twice.
func wattsFromSteps(_ readings: [(hour: Double, shows: Int)], capacity: Double) -> Double? {
    let moves = zip(readings, readings.dropFirst()).filter { $0.shows != $1.shows }.map(\.1)
    guard let a = moves.first, let b = moves.last, b.hour > a.hour else { return nil }
    return Double(a.shows - b.shows) / 100 * capacity / (b.hour - a.hour)
}

/// How many runs of each version it takes to see a `difference` when runs of
/// the same version scatter by `noise`, both as shares. The factor stands for
/// the usual bargain: one false alarm in twenty, and four real changes in
/// five found.
func runsNeeded(noise: Double, difference: Double) -> Int {
    guard difference > 0 else { return .max }
    return max(2, Int((2 * 2.8 * 2.8 * (noise / difference) * (noise / difference)).rounded(.up)))
}
```

The trouble is at the ends. The first reading may be anything up to a whole per cent away from the truth, and so may the last. But there are moments when the gauge tells the truth exactly: when it *moves*. In Figure 16 it moves to 80 after 11 minutes and to 76 after 117. Four per cent in 106 minutes is 0.340 W.

![A falling dashed line and a staircase above it over two hours. The staircase touches the line only where it steps down. The first step is at 11 minutes and the last at 117](06-gauge-steps.svg)
<p align="center">Figure 16: The gauge is exact only at the moments when it moves</p>

Repeating this for a thousand starting charges shows how wrong each method can be:

| Length of the run | Worst error, first and last reading | Worst error, first and last step |
| --- | --- | --- |
| 1 hour | 32% | 2.0% |
| 2 hours | 12% | 0.8% |
| 4 hours | 10% | 0.4% |
| 8 hours | 5% | 0.2% |

The right-hand column is for a perfectly steady draw, read once a minute, on a gauge that is honest. Real gauges are themselves estimates, and they are least steady near full and near empty, so work between about 80 and 30 per cent. But the rule costs nothing. Start the clock when the figure changes, and stop it when it changes.

### How many runs?

Then there is the scatter between runs. The same version on the same phone, played for an hour on Monday and on Tuesday, will not use the same energy: the signal differs, the room is warmer, another app has something to do. Say that runs scatter by 5 per cent. `runsNeeded` uses a standard formula to say how many runs of each version you need in order to see a given difference four times out of five, with a false alarm no more than once in twenty.

| Difference to be seen | Scatter 3% | Scatter 5% | Scatter 10% |
| --- | --- | --- | --- |
| 2% | 36 runs of each | 98 | 392 |
| 5% | 6 | 16 | 63 |
| 10% | 2 | 4 | 16 |
| 20% | 2 | 2 | 4 |

Nobody will do 98 runs of an hour each. So a claim such as "the new version uses 2 per cent less" from three runs on someone's desk says nothing. Either reduce the scatter, by keeping the phone in the same place, at the same brightness, with the same episode, and running the two versions by turns so that both get the good days and the bad ones. Or do not measure the battery at all for small things. A new feature that adds one wake-up a day costs perhaps 15 joules, a thirtieth or so of one per cent, and no gauge will ever show it. The count of wake-ups shows it on the first day, exactly. Use the battery to check that your model of the costs is right, and use counts to watch the releases.

## A night in a pocket

Most of this chapter's subject happens hours after the last tap, so testing it by using the app does not work. There are three ways to bring the night closer.

**Test the decisions as plain functions.** Everything important in the listings above, when to send, what may run, what to do with three lists, is a function from facts to an answer. A test can run 20,000 nights in a second. This is the reason for keeping the decisions out of the code that talks to the system, as Chapter 2 argued for screens.

**Order the system to act.** Both platforms have commands for developers that force what would otherwise take all night. On Android, from a computer connected to the phone:

```text
adb shell dumpsys battery unplug                      # pretend the charger is gone
adb shell dumpsys deviceidle force-idle               # enter Doze now
adb shell dumpsys deviceidle unforce                  # leave it
adb shell am set-inactive <package> true              # treat the app as unused
adb shell am get-standby-bucket <package>             # which bucket is it in?
adb shell cmd jobscheduler run -f <package> <job id>  # run a job, conditions or not
adb shell cmd jobscheduler timeout <package> <job id> # stop it as if time were up
adb shell dumpsys battery reset                       # give back the real battery
```

On iOS, a task in the background can be launched and cut short from the debugger while the app runs on a real device, with two private commands that Apple's documentation gives for the purpose. They must not be in the app you ship.

```text
e -l objc -- (void)[[BGTaskScheduler sharedScheduler]
    _simulateLaunchForTaskWithIdentifier:@"org.example.station.morning"]
e -l objc -- (void)[[BGTaskScheduler sharedScheduler]
    _simulateExpirationForTaskWithIdentifier:@"org.example.station.morning"]
```

The commands that stop a job are worth more than the ones that start it. Anyone tries the launch. Stop the job at each of its steps, one run for each, start it again, and see that the result is the same as without the stop.

**Let real nights happen.** Commands show that the code works when it is called. They cannot show whether it is called. For that, phones have to lie on bedside tables. The station keeps a page of nights that a release must have been through, on phones that belong to people:

| The night | What must be true in the morning |
| --- | --- |
| Charger and Wi-Fi | Both episodes there, fetched after midnight or whenever the charger went in |
| Wi-Fi, no charger | Both there; battery down no more than on a night without the app, within the scatter |
| No Wi-Fi, mobile data refused | Nothing fetched; the list says why |
| Phone off until 7:30 | Streams at once; downloads catch up while the app is open |
| App closed by force in the evening | Nothing fetched; the app copes without a word of blame |
| Low Power Mode, on the charger, no Wi-Fi | Nothing fetched over mobile data |
| Storage full | One line in the list; older episodes untouched |

A phone that has been connected to a computer for any of it does not count. The cable charges it, the debugger keeps it from being suspended, and the night it lived through is one that no listener will have.

## After the release

A release that drains batteries does not crash, so nothing alerts anybody. The first sign is usually a review in the store, a week late. These are the figures the station watches in the first days of each release, split by version and platform. The values are its own, chosen for this app.

| Figure | Normal | Look into it when | Why this one |
| --- | --- | --- | --- |
| Bytes fetched per second listened, live | 16 to 18 kB | Above 25 for 1 listener in 100 | Finds streams that run with nobody listening |
| Background wake-ups a day, 95th percentile | 9 | Above 12 | An average hides the phone that wakes 300 times |
| Episodes ready at 7:45, of those wanted | 91% | Below 85% | The reason for most of the background work |
| Step at which the nightly job stopped | Spread thinly | More than 5% at any one step | Finds the step that never succeeds |
| Unexplained wake-ups | 0 | Any, on 1 phone in 100 | Something is walking past the doorman |
| Energy per hour of listening, from the platforms' reports | Within 5% of the last release | More than 10% above it | Catches what the others miss |

Notice what each one is divided by. "Battery used per day" rises when people listen more, which is what the station wants. In the week of a general election it went up by a third with no change to the app. Energy *per hour listened* stayed flat. A figure for the background needs the opposite treatment: count it per phone per day, and look separately at the phones on which nobody listened that day. An app that uses power on those has nothing to say in its defence.

When a line is crossed, the person on duty follows a page that was written on a calm day:

1. Compare with the previous version on the same day, not with last week. If both have risen, the cause is outside the app: an election, a change on the server, a new version of the system.
2. Stop the release from spreading. Chapter 8 describes releasing to a small share of people first, which is what makes this step worth anything.
3. Look at the shape before the cause. If every phone is a little worse, suspect playback or a library. If one in fifty is far worse, suspect something that fails to stop.
4. Switch off, from the server, the background work that is not needed: artwork first, then recommendations, then the index. Playback and downloads stay. The switches exist, and were tried out this month.
5. Tell support what to say, in words that a listener can use.

The last step matters more than it seems to. "We are looking into it" leaves people with a phone that dies at noon. The station's reply in the week of the pause that was not said: "Until the update, please close the player with the X after pausing at night. The fault is ours and your battery is fine." Two of those three facts were things the listeners had been worrying about.

There is one reply never to send, which is to tell people to change their system's settings so that your app may run more. It may help one person. It also asks them to judge a trade that you understand and they do not, on behalf of every other app on their phone.

## What people are owed

**Those who listen to their phone rather than look at it.** A blind listener may have the screen off all day while a screen reader speaks. Audio is not optional decoration for them, and an app that releases its audio session at the wrong moment, or lowers the station's sound for a second whenever the reader speaks and then forgets to raise it, has broken the phone. "Turn down animations in Low Power Mode" is harmless, and often welcome. Turning down contrast to save power is not, since people with low vision may need every bit of the brightness that costs so much. And nothing important may be carried by a control that vanishes after a few seconds to let the screen sleep.

**Those with an old phone.** All the arithmetic here used a new 15 Wh battery. A battery loses capacity as it ages, and a cheap phone's was smaller to begin with. If a phone has 8 Wh left, the sending of each report at once, which cost 4.3 per cent of a new battery with the rest of the day, takes 8 per cent. The people with the oldest phones are the ones for whom careful work makes the most difference, and are the least likely to have one of the team's test phones resemble theirs.

**Those who pay by the megabyte.** Both platforms let a person say that data is precious, with Low Data Mode on iOS and Data Saver on Android. On iOS, a session can be told not to use a connection marked that way, and to wait for another. On Android, Data Saver stops an app's background use of metered networks and asks it to use less in front of the person. The station app treats both as an answer to a question it would otherwise have to ask: no artwork, no guesses, and streaming at the lower of its two rates.

**Everybody, about what they listened to.** A position report every 30 seconds, tied to an account, says when somebody went to bed, that they were awake at four, which illness they have begun to listen to programmes about, and which faith's service they hear on Sunday. The station needs two things: to carry on from the same place on another device, and to count listeners. They need different data, so they were separated. For carrying on, the server keeps one position per episode and overwrites it. For counting, the phone sends "programme 14, 22 minutes" once a day without an account, and the server adds it up and discards it. The log of 120 reports an hour, which had been kept "because it might be useful", was deleted. What is not stored cannot leak, and cannot be demanded by a court or looked up by a jealous partner.

Batching has a small part in this. A batch waits on the phone for up to 15 minutes, or for days without a signal, and it is a diary while it waits. It belongs in the app's private storage with the platform's file protection on, and it is deleted when the person signs out, sent or not.

**A plain account of what happens when they are not looking.** Most of what this chapter describes is invisible, which makes it easy to misuse and hard to trust. The app has a page called "What this app does when it is closed". It is made from the doorman's book, so it cannot flatter:

```text
Yesterday, while the app was closed
  Looked for new episodes        2 times, last at 18:04
  Downloaded                     Harbour News, The Long Wave (120 MB, Wi-Fi)
  Tidied up                      once, at 23:12
  Used your location             never
  Mobile data                    0.4 MB
```

Few people open it. The team does, whenever a new feature is proposed, and asks how the line for it would read.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| Sending each analytics event as it happens | The radio's tail is paid for every event | Batch, with an age limit, and piggyback |
| Timers in the background to "check for updates" | The system stops them, or the battery pays | Conditions for the system, and pushes from the server |
| A long job that saves only at the end | It is cut off at the same point every night | Small steps, saved by time, safe to repeat |
| A step that can fail for ever, retried for ever | Everything behind it waits as well | Tell "not now" from "never" |
| Precise location when the town would do | A costly sensor runs for nothing | The lowest accuracy that works, and stop |
| Forgetting to stop location, audio or a stream | Hours of cost after the person has finished | Stop when the activity ends, and test the stopping |
| Ignoring Low Power Mode and heat | The app works hardest when the phone can least afford it | One policy, checked for "worse phones do less" |
| One flag per download, kept correct by hand | It drifts from the truth and stays wrong | Compare what is wanted, in transit and on disk |
| Treating the last message to arrive as the latest news | A delayed batch overwrites something newer | Send how old each report is, and compare that |
| Testing only on Wi-Fi, on the charger | Costs and refusals that appear only in a pocket | Real nights, and the field reports |

## In the interview

Battery questions test whether you see the phone as a shared, limited machine. Name the four costs and give a rough number for each. Then show how your design spends them: what is gathered and sent together, what is deferred to the system with which conditions, what the person can see running, and what you will measure. The strongest answers say "this can wait" and "the system decides when" without being prompted.

**"Our app is at the top of the battery list. How do you find out why?"** Start from the field reports: background time, processor time, location minutes, wake-ups and network bytes, split by app version. Compare with the release before the complaints began. Then reproduce on a test phone with a profiler, in a pocket for an hour, not on the desk. The usual causes are a feature that polls, location left on, a background task that never finishes and is retried, or a wake lock that is never released.

**"The product team wants analytics in real time."** Ask what decision needs seconds-old data. Usually none does: dashboards are read hourly. Offer batching with a 15-minute age limit, piggybacking on other requests, and urgent sending for the few events that need it, such as a failed payment. Show the cost of the alternative in battery per hour of use.

**"A feature must run every 15 minutes in the background. How?"** It cannot, reliably, on either platform, and that is deliberate. Find out what it is for. If it reacts to something on the server, the server should push. If it reacts to place, use regions. If it reacts to time for the person, such as a reminder, schedule a local notification. If the person is actively doing something, such as a workout, it can be visible work they can see and stop.

**"How do you make sure tomorrow's episodes are downloaded before the commute?"** Schedule the download with conditions that suit the deadline: Wi-Fi and charging if they will be met overnight, Wi-Fi alone if the episode arrives in the morning. Hand the transfer itself to the system's transfer service. Use a background push as a hint when episodes are published. And design for failure: show what is downloaded, offer to stream the rest, and measure how often episodes are ready in time.

## A mock interview: two old phones and a sleeping child

This is an invented interview of about forty minutes, shortened. The notes in italics say what the interviewer was weighing at that point.

**Interviewer:** Design an app that turns two phones into a baby monitor. One stays in the child's room and the other is with the parent. The parent should hear the child cry.

**Candidate:** May I ask about the setting first? Are both phones in one home, on the same Wi-Fi? And how long does it run?

**Interviewer:** Same home, same Wi-Fi. From seven in the evening until the morning. The child's phone can be plugged in. The parent's moves around: kitchen, garden, bed.

**Candidate:** Then the two phones have different problems. The child's phone has power, so its problem is to stay running. The parent's phone is on battery, in a pocket, for perhaps twelve hours, and its problem is to stay reachable without being flat by midnight. One more question. Is this a convenience, or will people rely on it as they would on a bought monitor?

**Interviewer:** They will rely on it, whatever the store page says.

**Candidate:** Then the most important screen is the one that says "I can no longer hear the room". A monitor that has stopped looks exactly like a quiet baby.

*A strong start. Most candidates begin with how to stream the sound. This one has seen that the two phones differ and has named the dangerous failure within two minutes.*

**Interviewer:** Go on with the parent's phone. What does it cost?

**Candidate:** Rough figures. Wi-Fi awake is half a watt and playing sound is 0.2. If I stream all night, that is 0.7 watts for twelve hours, 8.4 watt-hours, of a battery of 15. More than half, and the phone is used in the evening as well. If instead the child's phone listens, and sends only when it hears something, the parent's phone is quiet nearly all night. When there is a cry, the child's phone sends a push notification, and the parent's phone wakes up and starts to stream.

**Interviewer:** How does the push get there?

**Candidate:** From the child's phone to our server, to the platform's push service, to the parent's phone.

**Interviewer:** The two phones are ten metres apart.

**Candidate:** Yes. That's not good, is it. If the broadband goes down at two in the morning, the phones are still on the same Wi-Fi and could talk to each other, and my design has gone silent. And even with the broadband up, a push is a request. It can be delayed, and if the parent has closed the app by force, some kinds are not delivered at all. I have put the one message that matters on the least certain path. Let me start again from the direct connection.

*The mistake is a common one: reaching for the tool that suits a server and a million phones. The candidate was not told it was wrong, only shown a distance, and found three consequences alone. That is worth more than having avoided it.*

**Candidate:** So the phones keep a connection to each other over the local network for the whole night. The parent's phone must then be allowed to run all night, and the only honest way is as something the person can see: a foreground service with a notification on Android, and audio playback in the background on iOS.

**Interviewer:** Most of the night there's nothing to play. Isn't that the silent-audio trick?

**Candidate:** It would be, if I played silence to stay alive and did something else behind it. I would play the room. A parent who turns the volume up hears the child breathing. That is what the audio permission is for, and it has a second benefit: people notice when the hiss stops. But it means sending sound all night, which I've just said is too expensive.

**Interviewer:** So?

**Candidate:** Two levels. While the room is quiet, send very little: a low-rate stream, gathered into a burst every ten seconds or so. While there's noise, send good sound at once. Sound at 16 kilobits a second is 20 kilobytes in ten seconds, a few milliseconds of Wi-Fi. What the radio does between bursts depends on the phone and on the access point, so I would measure instead of claiming a number. If I assume that it is awake for one second in ten, it costs 0.05 watts, plus 0.2 for playing. A quarter of a watt for twelve hours is 3 watt-hours, a fifth of the battery.

*The candidate marks an assumption as an assumption, and says it needs measuring. Interviewers can work with that. A confident invented figure would have been a black mark.*

**Interviewer:** You are playing ten seconds late, then.

**Candidate:** In quiet, yes. When the child's phone hears a rise in volume, it stops waiting for the ten seconds and sends straight away, so the cry itself arrives within a second. It is the urgent flag on a batcher.

**Interviewer:** Now the screen that says "I can no longer hear the room".

**Candidate:** The bursts double as a heartbeat. One is due every ten seconds. After how many missing ones do I raise the alarm? If I alarm after one, then each time somebody uses the microwave the parent leaps out of bed, and in the second week they turn the app off. If I wait for too many, the child cries unheard.

**Interviewer:** Pick a number and defend it.

**Candidate:** Say one burst in fifty is lost at random. A night of twelve hours has 4,320 bursts. Alarm after one missing: about 86 false alarms a night. After two in a row: 4,320 over 2,500, so nearly two a night. After three in a row: one every 29 nights. After four: one in four years. So four, which is 40 seconds of not knowing. But losses on Wi-Fi are not independent. They come in clumps, so the true figure would be worse, and I would look at real homes before fixing it. In the meantime I would show something gentler at two, on the screen only, and make a noise at four.

*Arithmetic done aloud, then its weakest assumption named without a prompt. The two-stage warning shows that the candidate is thinking of the parent and not only of the packet.*

**Interviewer:** Who raises the alarm?

**Candidate:** The parent's phone, about itself: "I have heard nothing for 40 seconds." It cannot depend on a message, because the message is what is missing. And the other way round, if the child's phone stops hearing answers, it can do nothing for the parent, but it can light its screen, so that someone walking past sees it.

**Interviewer:** What if the parent's phone is the one that dies? Battery at one per cent, at three in the morning.

**Candidate:** Then nobody is told, so it has to speak before that. It knows how fast the figure is falling and when the night is meant to end, so it can warn as soon as the charge will not last until then, while the parent is still awake to do something. A fixed warning at 10 per cent would come at the worst hour. And at seven in the evening, when they press start, the app does the sum: "Your battery is at 40 per cent. This needs about 20. Plug it in by the bed if you can." That is the cheapest reliability there is.

**Interviewer:** A phone call comes in.

**Candidate:** The call takes the audio, on both platforms. The connection can go on, but playing cannot. I would show "monitor silent during the call", keep counting the heartbeats, and vibrate on a cry if the system lets me. After the call the system says the interruption has ended, and I start the sound again at once. That restart is the piece I would test most, because if it fails, it fails quietly.

**Interviewer:** What about the child's phone? You said its problem is to stay running.

**Candidate:** It records all night, visibly, on the charger. On Android it must be started while the app is on the screen, since a service that uses the microphone can't normally be started from the background. It gets warm, charging and working under a blanket perhaps, so I would listen to the thermal state: below serious, carry on; at serious, drop to the low-rate stream and tell the parent. And the sound goes nowhere but the other phone. It is encrypted with a key that the two exchange when they are paired, by one scanning a code on the other. We store nothing, because a recording of someone's bedroom is not a thing to have on a server.

**Interviewer:** Last question. How would you know, after release, that it works?

**Candidate:** The figure I care about is minutes of a night during which the parent was neither connected nor warned. Each phone can count its own and compare in the morning. It should be zero. Not the average: I want the share of nights on which it was not zero, and the reason for each. After that, false alarms per night, and battery used per hour. And in the store text I would write that it is a convenience and does not replace a monitor made for the purpose, and I would design as though nobody had read it.

*What decided it: the candidate treated silence as the main failure, moved the critical message off the uncertain path once its weakness was visible, and gave numbers with their assumptions attached. What was missing: pairing on a network that keeps devices apart, as some guest networks do, and what happens when there are two parents. Neither was held against them.*

## Questions and answers

**Would a more compact format for the position reports save battery?** Almost nothing. A report of 100 bytes occupies a link of 8 Mbit/s for a ten-thousandth of a second, and the tail then lasts ten. Halving the bytes halves the ten-thousandth. Compactness is worth having for large transfers and for people who pay by the megabyte. For small ones, reduce how many trips there are.

**Then does compressing a large answer cost more in processor time than it saves on the radio?** No, by a wide margin. Take an episode list of 400 kB that shrinks to 60. The 340 kB saved are 0.34 seconds of radio, about a third of a joule. Unpacking takes a few thousandths of a second of processor time, perhaps a hundredth of a joule. Compression pays whenever there is more than a packet or two to send.

**Can the app keep a connection to the server open in the background, so that news arrives at once?** On iOS the app is suspended soon after it leaves the screen, and the connection dies with it. Where it is possible, count what it costs. Such a connection needs a small message now and then so that nothing on the way closes it. One every 30 seconds has the same pattern as the station's position reports, 1,260 joules an hour, and nobody is even listening: more than half the battery in a day. The platform's push service keeps one such connection for all the apps on the phone. Use that.

**When is an exact alarm justified?** When a person has asked for a moment and would notice a difference of ten minutes: an alarm clock, a medicine reminder, a calendar. Android's documentation says much the same, and makes the permission depend on it. "Refresh the data at 6:00" is not such a case, since nobody will notice 6:20. If thousands of phones do it in the same second, the server will.

**Should the app ask to be exempted from battery optimisation?** Google Play's policy forbids asking for it directly unless the core function of the app breaks without it, and a podcast app has no such claim. Leave the policy aside and the answer is the same. The request puts the cost of your design on the listener's battery, and it hides the design fault that made you want it. The team in "The desk where everything worked" would have asked for it, had somebody not looked at the data first.

**What happens to scheduled work when the phone restarts?** WorkManager keeps its jobs in a small database and schedules them again after a restart. Alarms on Android are lost and must be set again. On iOS, the simple habit is to submit the request for the next refresh each time the app runs, whether it was opened or woken: a second request for the same task replaces the first, so nothing piles up. Whatever the platform, let every launch put the schedule right, as `reconcile` does for downloads.

**Our background task finishes in five seconds in testing. In the field it is cut off at thirty. Why?** The test phone is new, warm, awake and charged, with everything it needs already in memory. In the field the same code is started cold, from slow storage, on the phone's low-power cores, perhaps in Low Power Mode, and it waits for a radio that must first wake up on a weak signal. Record how long the task takes in the field and look at the slowest twentieth. Then make it stoppable, and stop worrying about how long it takes.

**Would a lower bit rate for the stream save battery?** Less than people expect, once the player works in bursts. With two minutes of sound in each burst, a burst at 128 kbit/s keeps the radio awake for 1.9 seconds of transfer and 10 of tail. At half the rate it is 1 and 10. That is 8 per cent less radio, for sound that is audibly worse. It halves the data, which is the reason to offer it.

**Is it better to download over Wi-Fi on a low battery, or to wait for the charger and risk mobile data tomorrow?** A 60 MB episode costs about 12 joules over Wi-Fi, a fortieth of one per cent. If the battery is at 15 per cent, that will not decide anything. Fetch it. The rule "not when the battery is low" is meant for heavy work, and for work without a deadline. The station's policy still refuses, to respect a signal the person can see, and the ladder puts the download back when the charger goes in. That is a decision about manners. It should be made knowingly, because the joules do not demand it.

**The listener plays the stream on a loudspeaker in the kitchen. What should the phone do?** Hand the speaker the address of the stream and get out of the way. If the phone fetches the sound and passes it on, it keeps its processor and Wi-Fi awake for as long as the music lasts, for a speaker that is on the mains and has Wi-Fi of its own. The phone remains the remote control. It needs to know what is playing when somebody looks at it, and at no other time.

**Rebuilding the search index takes 150 seconds of a phone's time. Is saving it in pieces the best answer?** It is the best answer to the question as asked. A better question is why 200,000 phones each build the same index. The server can build it once and put it beside the episode list as a file of a few hundred kilobytes, to be fetched with the nightly job. Then the phone indexes only what is peculiar to it, such as the person's own notes. Before making background work cheaper, ask whether it could be done once, elsewhere.

**Two people have the same phone and the same version. One sees the app at 3 per cent, the other at 19. Is one of them mistaken?** Probably neither. The page shows each app's share of the battery *used*, so the same work is a larger share on a day when little else was done. One may have a weak signal at work, which makes every transfer dearer. And one may have listened for four hours. Ask for hours of listening before anything else, then for the figure for background use, which should be small for both.

**How many settings about batteries and data should the app have?** The station has one: "Download over mobile data if I would otherwise go without". Low Power Mode, Data Saver, Low Data Mode and dark mode have been answered already, in the system's settings, and asking again means that the two answers will disagree one day. A setting is a decision you could not make. Most of the ones proposed for this app were decisions nobody wanted to make.

**How do I tell a product manager that a morning download cannot be guaranteed?** With a number and a picture of the failure. "On 91 mornings in 100 the episodes are there. On the other nine the listener sees this screen, which streams at the first tap. We can raise the 91 by using mobile data, and that costs these people about 120 MB on such a day." That is a choice somebody can make. "The operating system doesn't let us" is not.

**We have one week for battery work. Where do we start?** Look at bytes and wake-ups per hour of listening in the field reports. Then press pause, lock the phone, and watch its network traffic for ten minutes, because what an app does after people think it has stopped is where the largest faults are. Then list every timer and every job with its interval, and ask of each who would notice if it were gone. In most apps the first two days find more than the other three can fix.

## Try it

1. An app sends a small usage report after every tap. What would you change?
2. A step counter needs data all day. How can it avoid running all day?
3. Using `firstChance` and the day in Figure 6, when could a job that needs charging, created at 23:30, start? And one that needs Wi-Fi, created at 17:40?
4. A `ReportBatcher` with the defaults receives a report every 60 seconds from 0, and nothing else happens. When does it first send, and how many reports go?
5. A nightly job of 200 steps of one second each is given 30 seconds a night and saves its count every 50 steps. How many nights does it take? What if it saved after every step?
6. Four timers are due at 0, 3, 5 and 8 seconds, with tolerances of 4, 6, 1 and 4 seconds. Find the fewest wake-ups by hand. Then prove that fewer is impossible without mentioning any algorithm.
7. A railway line has a tunnel that takes two minutes. Choose the two marks for `BurstPlayer` so that the tunnel is never heard and the radio is awake for at most 150 seconds an hour. How much sound is wasted, on average, when somebody stops?
8. An import has 500 records. Each takes 0.4 seconds, saving takes 1 second, and the system gives 20 seconds a night. Which numbers of records between saves let it finish at all? Which is the fastest, and why would you not choose it?
9. Three rules are proposed for an eighth kind of work: (a) `phone.wifi || !phone.lowPower`, (b) `phone.heat < 2 || phone.charging`, (c) `phone.batteryLow == phone.lowPower`. Which would `unfairPairs` complain about? Which would you complain about?
10. In the case of the frogs, find the chance that one recording of 48 minutes catches some calling, without a simulation. Calling lasts 15 minutes on average and silence 180, and the length of a silence tells you nothing about how much of it is left.
11. A colleague suggests a simpler cure for the evening that went backwards: the server keeps the *largest* position it has heard for each episode. What does it fix, and what does it break?
12. A library's app should renew loans automatically at midnight on the day they are due, and warn people two days before if a book cannot be renewed because someone else is waiting for it. What runs on the phone?

### Answers

**1.** Keep reports on the device in a batcher, and send them together: when 50 have gathered, when the oldest is 15 minutes old, when the app is already using the network, and at once only for the rare events that cannot wait. If the app is closing, include the batch in its last request or let the system send it later. On a busy session of 100 taps over 10 minutes, this replaces a radio that never sleeps with one that is woken once or twice.

**2.** It should not run at all. Phones count steps in a low-power motion chip that works all the time, whatever apps do, and keeps a history. The app reads the history when it is opened and shows the day so far. If it needs to react during the day, for example to congratulate someone on 10,000 steps, it can ask the system for occasional background time or use a notification scheduled for the evening, accepting that the moment will not be exact.

**3.** The first job can start at 23:30: the phone is charging from 23:00, and `notBefore` moves the start to 23:30. The second needs Wi-Fi from 17:40, but the phone is on the mobile network until 18:15, so the earliest is 18:15.

**4.** Reports arrive at 0, 60, 120 and so on. The rule "the oldest has waited 900 seconds" first holds at 900 seconds, after the report added then, so the first send carries the reports from 0 to 900, which is 16. Without anything else happening, the batcher sends every 16 minutes, 16 reports at a time: the next batch begins with the report at 960.

**5.** Each night it does 30 steps, but it saves only at multiples of 50, so the first night saves nothing and the next night starts again at step 0. It never finishes. Saving after every step, it finishes in 200 / 30, so 7 nights. Even every 10 steps would work: 30 steps a night, all saved, also 7 nights.

**6.** The windows are 0 to 4, 3 to 9, 5 to 6 and 8 to 12. Take the one that closes first and wake at 4: that serves the first two. The next to close ends at 6, so wake at 6. The last needs a third, at 12 at the latest. For the proof, look only at the windows 0 to 4, 5 to 6 and 8 to 12. No two of them overlap, so no moment lies in two of them, and three separate moments are needed whatever the plan. Whenever the rule "wake at the end of the window that closes first" gives $n$ moments, the $n$ windows that caused them are separate in the same way, which is a second proof that it cannot be beaten.

**7.** The low mark has to cover the tunnel, because the train may enter it just as the player is about to fetch. That is 120 seconds, and a few more, since the player acts only once the mark has been passed: say 125. If the marks are $d$ seconds apart, a burst takes $d/62.5$ seconds to fetch and has a tail of 10, and there are $3600/d$ of them in an hour. That makes $57.6 + 36000/d$ seconds of radio, which is at most 150 when $d$ is at least 390. So the marks are 125 and 515. The buffer goes up and down between the two, so on average 320 seconds are thrown away at a stop, 5 MB. If that is too much for people who dip in and out, start with a small buffer and move to the large one after five minutes of listening.

**8.** A block of $k$ records takes $0.4k + 1$ seconds, which must fit into 20, so $k$ may be at most 47. With 47, one block fits in a night, and 500 records need 11 nights. That is the fastest, one night more than the 10 that the work alone would take. It also fills 19.8 of the 20 seconds. On a phone that is 2 per cent slower it never finishes. With 10 records between saves, four blocks fit, and the import takes 13 nights on this phone, and still finishes on one that is three times slower. Two nights are a good price for that.

**9.** Only (c). A phone with a low battery and Low Power Mode on is allowed the work; turn Low Power Mode off, which makes it better off, and it is refused. Rule (a) is fair: Wi-Fi and the absence of Low Power Mode both help. Rule (b) also passes, and it is a bad rule, because it lets a very hot phone work as long as it is on the charger, and charging heats it further. The check finds rules that contradict themselves. It cannot find a rule that is consistently unwise.

**10.** The recording misses only if the frogs are silent when it starts and stay silent for all of its 48 minutes. They are silent at a random moment with probability 180 / 195 = 0.923. Because a silence has no memory, the chance that it goes on for another 48 minutes is $e^{-48/180}$, or 0.766. Multiplied, 0.707, so the recording catches something with probability 0.293. The simulation's 20,000 nights gave 0.289.

**11.** It fixes the incident: 31:00 can no longer replace 52:00. It breaks going back. A listener who falls asleep, wakes at 52:00 and moves back to 20:00, or who starts an episode again from the beginning, will be thrown forward each time they change device. The largest position answers "how far has this person ever got?", which is a useful thing to show as a mark on the bar. It is another question than "where are they now?", and only the time of each report can answer that.

**12.** Hardly anything. The renewal is a change to the library's records, it must happen at a given time, and it must happen even if the phone is in a drawer. All three say "server". Whether somebody else is waiting is also known only there, so the warning two days before is a push from the server. What the phone may do for itself is to keep the list of loans from the last visit, so that it can be read without a signal, and to schedule a local reminder for each due date, so that something is said even if the push never arrives. When the loan is renewed, the app moves the reminder the next time it runs, and the reminder's wording has to allow for being out of date: "Due today, unless it has been renewed".

## Summary

Every background action is paid for from a battery the person shares with every other app. Put rough numbers on the four costs, the screen, the radio, location and the processor, and look first at the overhead around the work that was asked for, which is often larger than the work itself. Gather small transfers, and send them when a batch is big enough, old enough or urgent, or when the radio is awake anyway. Fetch sound in large bursts, and choose the low mark from the gaps in the signal and the distance to the high mark from the battery.

Describe deferred work by its conditions and let the system choose the moment. Take the conditions from when the result is needed, let them loosen as the time comes near, and design the screen for the morning when nothing ran. Write jobs as steps that can be stopped, saved and repeated, save by time, and tell "not now" from "never". Hand large transfers to the system, and compare what is wanted, in transit and on disk whenever the app gets a turn.

Ask for the least precise location that works, and stop. Let no rule allow a worse-off phone more than a better-off one. Push from the server instead of polling, and give every feature that wants the background a place in one book. When something must happen on time with nobody touching the phone, move it off the phone.

Measure per hour of listening and per silent day, from the field and not only from the desk. Then press pause, lock the phone, and see whether it has really stopped.
