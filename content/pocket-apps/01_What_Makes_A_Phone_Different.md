# 01. What Makes a Phone Different

A phone is a computer that gets put in a pocket, dropped into a tunnel and closed halfway through a sentence. Most of what makes mobile design its own subject follows from that.

A server lives in a cool room with steady power, a wired network and code you can change ten times a day. A phone has none of that. It runs on a battery about the size of a biscuit, talks over a radio link that changes every few metres, shares a small memory with a dozen other apps, and belongs to someone who will update your app when they feel like it. The same feature, built by the same team, needs different decisions on each side.

This chapter sets out those differences with numbers you can reason with, and shows how each one changes a design. Later chapters build the full solutions. Here the goal is to see the constraints clearly, to measure them, and to practise naming the one that decides a question.

## How to read this chapter

One small company runs through the chapter: a ferry line with four crossings a day to an island, a pier with poor signal, and an app that sells tickets and shows them at the gangway. Each fact about phones is first explained, then turned into a few lines of Swift you can run, then applied to the ferry. After that come three other apps whose constraints pull in different directions, three stories of things that went wrong, and a part on testing, releasing and measuring.

| If this is | Read | Leave for later |
| --- | --- | --- |
| Your first evening | From the five facts to "Paying while nobody is home", then the ferry app | The simulations' code; take their tables as given |
| Your second | The rest of the facts, what "fast" means, the three cases and the stories | The exercises from number 6 on |
| The night before an interview | The questions to start with, the ferry app, the mock interview and the questions after it | Everything with a listing in it |

The Swift uses only Foundation and runs on the command line, so you can paste it into one file and change the numbers. The listings build on each other in order.

A word on what is real. The ferry company, the other apps, their people and their incidents are invented, and so are the numbers marked illustrative. The outputs quoted from the listings are real: they were produced by running them. The limits, default values and named system calls of iOS and Android, the lines drawn by their stores, and the figures from internet and web standards were looked up in the published documentation in December 2026. Platforms change every year, so check a limit again before you build on it.

## Five facts of life

1. **The network comes and goes.** It is often slow, sometimes missing, and it can change in the middle of a request.
2. **The app can be stopped at any time.** The system closes apps in the background to free memory, without asking.
3. **The battery is shared.** An app that drains it gets deleted.
4. **You cannot fix it quickly.** An update needs a review, and then people have to install it. Some never do.
5. **Attention is short.** People open the app for twenty seconds while waiting for a bus.

A good answer to a mobile design question keeps coming back to these. If a design would be the same on a server, something has been missed.

Two more constraints come up in almost every design: **storage is limited and partly temporary**, and **the person decides what the app may touch**. They get their own sections later. The table shows how far apart the two worlds are, in round numbers for reasoning.

| | A server | A phone |
| --- | --- | --- |
| Network | Wired, under a millisecond to its neighbours | Radio, from 30 ms to well over a second, sometimes nothing |
| Power | From the wall | A battery of roughly 12–20 watt-hours, shared with everything else |
| Memory | Tens or hundreds of gigabytes | A few gigabytes for the whole phone, of which one app gets a share |
| Life of a process | Weeks | Minutes, and it can end without warning |
| Changing the code | Minutes, whenever you like | Days to reach most people, and some never update |
| The person's attention | Not a factor | Seconds, often with one hand |

## Fact one: the network comes and goes

### What a first request costs

Before a phone can ask a server anything over a new connection, it makes several *round trips*. A round trip is one message to the server and one back, and its length is the *latency*. A fresh HTTPS request needs four of them:

1. **DNS.** Look up the server's address from its name.
2. **TCP.** Open a connection.
3. **TLS.** Agree on encryption keys. TLS 1.3 needs one round trip; older versions need two.
4. **The request.** Send the question and receive the first bytes of the answer.

Only then does the rest of the response flow, at whatever speed the link allows. A small function makes the arithmetic explicit.

### Swift
```swift
import Foundation

/// A rough cost, in seconds, of one request over a brand-new connection:
/// four round trips (DNS, TCP, TLS 1.3, the request itself), then the time
/// to push the response through the link.
func firstRequestSeconds(roundTrip: Double, responseBytes: Double, bitsPerSecond: Double) -> Double {
    let roundTrips = 4.0
    return roundTrips * roundTrip + responseBytes * 8 / bitsPerSecond
}
```

Here is the same 200 KB response, the size of a modest screen of data with a couple of small pictures, in four places:

| Where | Round trip | Speed | Time for 200 KB |
| --- | --- | --- | --- |
| Home Wi-Fi | 30 ms | 50 Mbit/s | 0.15 s |
| Good 4G in town | 60 ms | 20 Mbit/s | 0.32 s |
| Weak signal indoors | 400 ms | 1 Mbit/s | 3.2 s |
| Edge of coverage on a train | 1 s | 0.2 Mbit/s | 12 s |

Take the third row. Four round trips cost 4 × 0.4 = 1.6 s, and 200 KB is 1,600,000 bits, which at 1 Mbit/s takes another 1.6 s. Figure 1 draws it out.

![A timeline of a first request on a weak signal: DNS, TCP and TLS each take 0.4 seconds before the request is sent, then the download takes 1.6 seconds](01-first-request.svg)
<p align="center">Figure 1: On a weak signal, a first request pays three round trips before it can even ask</p>

On a good network, size hardly matters and round trips dominate. On a poor one, both matter. And the model is generous: it ignores *slow start*, the way a new TCP connection sends small amounts at first and speeds up only once data gets through, and it ignores lost packets, which are common on weak signals.

The cure for round trips is to reuse connections, so only the first request pays for the set-up, and to ask for fewer things. HTTP/2 lets many requests share one connection; HTTP/3 can even keep a connection alive when the phone changes network. The cure for size is to send less: compressed responses, pictures scaled for the screen, and only the fields the screen needs. Chapter 3 returns to both.

### Signal that changes mid-request

People move. Someone walks out of their front door with a request in flight, the phone drops from Wi-Fi to the mobile network, and the connection opened over Wi-Fi is dead. The request fails, or hangs until a timeout. A lift or a tunnel takes the signal away for minutes.

"Connected" is also not the same as "online". A hotel's Wi-Fi may accept the phone and then answer every request with its own sign-in page, called a *captive portal*: your app asked for JSON and received HTML with a status of 200. At a concert, the phone can show full bars while the overloaded mast lets nothing through.

Four consequences follow for every design:

- **Every request needs a timeout and a plan for failure.** The person needs to know whether to wait, try again or give up; "Something went wrong" tells them none of these.
- **A failed request may still have reached the server.** Sometimes the answer was lost, not the question. Sending "pay for this ticket" again could pay twice. Chapter 3 shows how an *idempotency key*, a unique label the server uses to spot repeats, makes retries safe.
- **"Is the network up?" is a hint, not a promise.** The only real test is a request that succeeds. Use the hint to decide when to try again, never to forbid trying.
- **What the person needs at a bad moment must already be on the device.** A ticket, a boarding pass, an address.

A common rule of thumb from usability research says that a response within a tenth of a second feels instant, within a second keeps the person's train of thought, and beyond about ten seconds loses them. On a weak signal, a screen that needs two requests one after the other is past three seconds before it shows anything. That is why mobile screens show something from the device at once and update it afterwards.

## A new connection starts slowly

The simple model says that 200 KB takes 0.32 seconds on good 4G. A stopwatch says more, and the difference teaches something about how much to send.

When a server begins to answer on a new connection, it does not know how fast the path to the phone is. If it sent everything at once, it could flood a slow mast and lose most of it. So it starts carefully: the standard that TCP servers follow allows ten full packets, 14,600 bytes, before anything has been acknowledged. Then it waits. When the phone confirms that the first burst arrived, one round trip later, the server sends twice as much, and so on. This is slow start. HTTP/3, which replaces TCP with a protocol called QUIC, begins with almost the same allowance.

The function below adds those waits to the four round trips from before.

```swift
/// Seconds until the last byte arrives on a new connection. The server may send
/// ten full packets at first (14,600 bytes) and twice as many in each later burst.
/// A burst starts one round trip after the one before it, or when the link is free.
func secondsToArrive(bytes: Double, roundTrip: Double, bitsPerSecond: Double, setUpTrips: Double = 3) -> Double {
    var burst = 14_600.0
    var left = bytes
    var start = (setUpTrips + 1) * roundTrip            // when the first byte arrives
    while left > burst {
        left -= burst
        start += max(roundTrip, burst * 8 / bitsPerSecond)
        burst *= 2
    }
    return start + left * 8 / bitsPerSecond
}
```

Each pass of the loop is one full burst. The next burst can leave when the confirmation of this one has come back, which takes a round trip, or when the link has finished carrying this one, if that is longer. On a slow link the second case takes over quickly, because the pipe is always full. On a fast link the first case rules, and the link spends most of its time idle. Figure 2 shows the good 4G case.

![Two timelines on 4G. On a new connection, three set-up trips and the question take 240 milliseconds, then four bursts of 14.6, 29.2, 58.4 and 97.8 kilobytes arrive with idle gaps between them, ending at 459 milliseconds. On a warm connection the same 200 kilobytes arrive after 140 milliseconds](01-slow-start.svg)
<p align="center">Figure 2: The same 200 KB on a new connection and on one that has already found its speed</p>

| Where | Simple model, 200 KB | With slow start | A 14 KB answer |
| --- | --- | --- | --- |
| Home Wi-Fi | 0.15 s | 0.23 s | 0.12 s |
| Good 4G in town | 0.32 s | 0.46 s | 0.25 s |
| Weak signal indoors | 3.2 s | 3.65 s | 1.71 s |
| Edge of coverage | 12 s | 12.4 s | 4.56 s |

Read the first two columns as a correction. On the good networks the answer takes almost half as long again as the simple model said; on the poor ones the correction hardly matters, because the link itself is the bottleneck.

The last column is the useful one. An answer that fits in the first burst needs no extra round trips at all, and the cost does not rise smoothly after that. It rises in steps. On 4G, 14 KB takes 0.246 s and 16 KB takes 0.301 s, because two extra kilobytes need a second burst. Going from 16 KB to 40 KB then costs almost nothing, 0.310 s, until a third burst is needed at about 44 KB. The step is one round trip, so it is small in town and large on a poor signal: on the weak link the same two kilobytes take the answer from 1.71 s to 2.01 s.

So there is a budget worth writing on the wall: **what the first screen needs should fit in about 14 KB after compression**, headers included. For the ferry app that means today's four sailings, the delay notice and the list of the person's tickets, as text. It is plenty. A sailing is a time, a place and a status, perhaps 80 bytes before compression. What does not fit is a photograph of the boat, and the photograph can come afterwards.

The same function answers a question that managers like to ask: would a faster network fix it? Put the server on another continent, 180 ms away. At 20 Mbit/s, 200 KB takes 1.30 s. At 100 Mbit/s, five times the speed, it takes 1.27 s. Nearly all of the time is spent waiting for confirmations to cross the ocean. A server closer to the people, or a warm connection, or a smaller answer would each help more than any amount of bandwidth.

There are limits to this model too. It has no lost packets, and a loss makes the sender slow down again. It treats a round trip as constant, while on a real mast it swings with every phone nearby. Use it to compare two designs, and use a real phone to measure one.

## Requests that wait for each other

Four round trips are the price of one request. Screens usually make several, and what decides the total is which of them must wait for another.

Look at how the first version of the ferry app loaded its opening screen. The code asked for a session, and when that came back it asked for the person's tickets, then the sailings, then the delay notices, each `await` on the line after the last. It read well and it was slow. To see why, describe each piece of work by how long it takes and what must be finished before it can start.

```swift
/// One piece of work: how long it takes and what must be finished before it starts.
struct Step {
    let name: String
    let ms: Double
    var after: [String] = []
    var onMain = false              // the main thread does one thing at a time
}

/// When each step starts and ends, given in the order listed. Steps off the main
/// thread start as soon as what they wait for is done; steps on it also queue.
func schedule(_ steps: [Step]) -> [(name: String, start: Double, end: Double)] {
    var ends: [String: Double] = [:]
    var mainFree = 0.0
    return steps.map { step in
        let ready = step.after.map { ends[$0]! }.max() ?? 0
        let start = step.onMain ? max(ready, mainFree) : ready
        let end = start + step.ms
        ends[step.name] = end
        if step.onMain { mainFree = end }
        return (step.name, start, end)
    }
}
```

The function walks through the steps once. A step starts when the last of the things it waits for has ended. The `onMain` part is for work on the phone's main thread, which can do only one thing at a time; it is not needed here, but it will be when we look at launching.

Here are the requests on the pier, with a connection already open and a round trip of 400 ms. The times are illustrative.

```swift
/// The opening screen's requests as they were first written: one after another.
let pierInRow = [
    Step(name: "session", ms: 400),
    Step(name: "tickets", ms: 480, after: ["session"]),
    Step(name: "sailings", ms: 640, after: ["tickets"]),
    Step(name: "delays", ms: 420, after: ["sailings"]),
]

/// The same requests, each waiting only for what it needs. The tickets are read
/// from the phone, and only the check for new ones needs the session.
let pierTogether = [
    Step(name: "tickets on the phone", ms: 15),
    Step(name: "session", ms: 400),
    Step(name: "new tickets", ms: 480, after: ["session"]),
    Step(name: "sailings", ms: 640),
    Step(name: "delays", ms: 420, after: ["sailings"]),
]
```

In a row, the last answer arrives after 1,940 ms. But look at what each request truly needs. The timetable is public, so it does not need a session. The delay notices are asked for by sailing number, so they do need the timetable. The tickets were already on the phone, saved when they were bought. Written that way, the ticket is on screen after 15 ms and everything else has arrived by 1,060 ms. Figure 3 compares the two.

![Two charts of requests over two seconds. In the first, session, tickets, sailings and delays follow one another and end at 1.94 seconds. In the second, tickets are read from the phone in 15 milliseconds while session and sailings run together, new tickets arrive at 0.88 seconds and delays end at 1.06 seconds](01-waterfall.svg)
<p align="center">Figure 3: The longest chain decides the total; everything beside it is free</p>

The longest chain of waiting steps is called the *critical path*, and it has a property that saves a lot of wasted effort. Work that is not on it can be made faster for ever without changing the total. Suppose someone spends a week making the session request twice as fast. In the first version that saves 200 ms, because everything waits for it. In the second it saves nothing: the sailings and the delays together still take 1,060 ms. The only way to shorten that version further is to break its longest chain, and the server can do that. If the timetable answer carries the delay notices inside it, that chain ends after about 640 ms. The screen is then complete at 880, because the session followed by the check for new tickets has become the longest chain, and the week spent on the session would at last be worth something.

Finding such chains in a real app is easy and rarely done. Every platform's developer tools can record the network traffic of a launch as a picture like this one. Staircases in that picture are the thing to look for: a bar that begins exactly where another ends. For each one, ask whether the second request needed anything from the first, or whether it is only written on the line below.

## How long to wait

"Every request needs a timeout" is easy to say. What number should it be? There are two mistakes to avoid before choosing one.

The first is to assume that there is already a sensible limit. On Apple's platforms, a request made with `URLSession` gives up by default after 60 seconds *without any data arriving*, and the clock starts again with every piece that comes in. The limit on the whole transfer is seven days unless you change it. The widely used OkHttp library on Android waits ten seconds to connect and ten seconds for each read, also counted from the last piece of data, and has no limit on the whole call. These are reasonable defaults for a library that does not know what you are fetching. They are poor defaults for a person looking at a white screen. A connection that delivers one kilobyte every fifty seconds never goes quiet for sixty, and at that rate a 200 KB timetable would take 10,000 seconds, almost three hours, without once being called a failure.

So a request that somebody is waiting for needs a limit on the **whole** of it, and a request in the background needs both: a generous one on the whole and a short one on silence.

The second mistake is to think that waiting longer always helps. Some connections are slow and some are dead. The phone moved from Wi-Fi to the mobile network, or a box in the middle forgot about the connection, and no answer will ever come. From the phone's side the two look the same. Simulating a poor link makes the choice visible. In the listing, one request in twenty is lost for ever, and the rest take a time that is usually around a second and occasionally much more. Those numbers are illustrative; you would take your own from measurements.

```swift
/// Repeatable chance: the same seed gives the same sequence on every machine.
struct Chance: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: UInt64) { state = seed }
    mutating func next() -> UInt64 {                    // the SplitMix64 generator
        state &+= 0x9E3779B97F4A7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        return z ^ (z >> 31)
    }
    mutating func fraction() -> Double { Double.random(in: 0..<1, using: &self) }
}

/// One attempt on a poor link. Nil means the connection is dead and no answer will
/// ever come. Otherwise half the answers take under 1.2 s, and a few take far longer.
func oneReply(_ chance: inout Chance) -> Double? {
    if chance.fraction() < 0.05 { return nil }
    let u = max(chance.fraction(), 1e-12), v = chance.fraction()
    let bell = (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
    return 1.2 * exp(0.9 * bell)
}

/// Asks up to `attempts` times, giving each attempt `limit` seconds. Returns how
/// long the person waited, and whether an answer came.
func askWithin(_ limit: Double, attempts: Int, _ chance: inout Chance) -> (seconds: Double, answered: Bool) {
    var waited = 0.0
    for _ in 0..<attempts {
        if let reply = oneReply(&chance), reply <= limit { return (waited + reply, true) }
        waited += limit
    }
    return (waited, false)
}
```

The generator at the top is there so that the same seed gives the same results on your machine as on mine, which Swift's ordinary random numbers do not. After 200,000 simulated requests for each row:

| Give up after | One attempt: answered | Average wait | Two attempts: answered | Average wait |
| --- | --- | --- | --- | --- |
| 1 s | 39.6% | 0.8 s | 63.6% | 1.3 s |
| 2 s | 67.7% | 1.3 s | 89.6% | 1.7 s |
| 3 s | 80.2% | 1.5 s | 96.1% | 1.8 s |
| 5 s | 89.6% | 1.8 s | 98.9% | 2.0 s |
| 10 s | 94.1% | 2.2 s | 99.6% | 2.3 s |
| 60 s | 95.0% | 4.7 s | 99.7% | 5.0 s |

Compare two rows that ask the same patience of the person. One attempt with a limit of ten seconds succeeds 94.1 per cent of the time. Two attempts of five seconds each, ten in all, succeed 98.9 per cent of the time, and the average wait is a little shorter. Waiting on a dead connection is worth nothing, and a second attempt on a new one is worth a lot. The bottom row shows what a default of 60 seconds buys: it rescues almost nobody, and it leaves the one person in twenty whose connection is dead looking at a spinner for a full minute.

Before you copy that conclusion, look at the assumption under it. Each attempt in the simulation draws its luck afresh. If the slowness comes from the *place*, because the mast is overloaded, the second attempt is as slow as the first. Suppose the reply time stays the same for both attempts and only the dead connections are a matter of luck. Then two attempts of five seconds succeed when the reply takes under five seconds and at least one connection lives: 0.9436 × 0.9975, which is 94.1 per cent. The whole advantage has gone. Short limits with a second try help with dead connections, and they do nothing for slow places. They can even do harm, because a struggling server now receives every question twice. Chapter 3 deals with how to space the attempts and how to make repeating a request safe.

That leaves the person. They do not care about attempts; they need to know what to do. It helps to give the screen its own clock, separate from the network's.

| Time since opening | What the screen does | Why then |
| --- | --- | --- |
| 0 | Shows the copy on the phone, with its age if that matters | There is nothing to wait for |
| About half a second | Shows a small sign that it is refreshing | Any sooner and it only flickers on a good network |
| About 3 seconds | Says in words that the connection is slow; everything stays usable | The person is starting to wonder |
| The whole limit, about 10 seconds | Stops trying, says so, and offers to try again | A promise to keep trying needs a sign that it is being kept |
| The signal comes back | Tries again by itself, once, quietly | The person should not have to notice |

The times are starting points to adjust, but having all five rows is not optional. An app with only the first and the fourth shows people an old timetable for ten seconds without saying that it may be old, and at a pier ten seconds is long enough to miss a boat.

## Fact two: the app can be stopped at any time

On a laptop, a program runs until you close it. On a phone, the system decides. Figure 4 shows the states an app moves through.

![The app lifecycle: not running, active, inactive, background and suspended, with a dashed arrow from suspended back to not running labelled removed without warning](01-lifecycle.svg)
<p align="center">Figure 4: The dangerous edge is the silent one from suspended to not running</p>

- **Active.** On screen and receiving touches.
- **Inactive.** On screen but not receiving touches, for example while a call comes in or the person pulls down the notification panel. It usually lasts a moment.
- **Background.** Off screen and still running. Most apps get a few seconds here to finish what they were doing; only certain kinds of work, such as playing audio or giving directions, may stay longer.
- **Suspended.** Still in memory but frozen. No code runs.
- **Not running.** Never started, or removed.

The edge that matters is the move from suspended to not running. When the system needs memory, for the camera or a game, it removes suspended apps without waking them, so they run no code on the way out. The rule is simple: **the last moment you can count on is the move to the background.** Anything worth keeping must be saved by then, and ideally before.

The person cannot tell a suspended app from one that was removed and started again. If they left a form half filled in, they expect to find it at the same step with the same text, and only the app can make that happen, by saving enough to rebuild the screen.

### How often does it happen?

More often than people expect. On a phone with modest memory, recording a short video can push out every suspended app. Payments are a classic trap. Many card payments send the person to their banking app to approve the charge, and while they type their bank's PIN, your app may be removed. If the state of the purchase lived only in memory, they come back to the home screen with no idea whether they have paid.

Test for this on purpose. Developer tools on both major platforms can remove a backgrounded app; run every important flow that way.

### Saving as you go

What does "save by the time the app leaves" look like for text being typed? Writing to disk on every keystroke is wasteful: a fast typist makes eight a second, and if the draft is also synchronised, every write could start an upload. Waiting until the person leaves is risky, because the app may crash first. A common middle way is to save after a short pause in typing, never to let unsaved text get older than a fixed limit, and to save at once when the app leaves the foreground.

### Swift
```swift
/// Decides when the text being typed should be written to the device.
/// Times are in seconds from any fixed moment, so tests can use plain numbers.
struct DraftKeeper {
    let pause: Double     // save once typing has stopped for this long
    let longest: Double   // never leave typing unsaved for longer than this
    private(set) var text = ""
    private(set) var savedText = ""
    private var unsavedSince: Double?
    private var lastKeystroke = 0.0

    init(pause: Double = 2, longest: Double = 10) {
        self.pause = pause
        self.longest = longest
    }

    mutating func typed(_ newText: String, at now: Double) {
        text = newText
        lastKeystroke = now
        if text == savedText {
            unsavedSince = nil                 // typed back to what is already saved
        } else if unsavedSince == nil {
            unsavedSince = now
        }
    }

    /// Called by a timer about once a second. Returns the text to write, if it is time.
    mutating func tick(at now: Double) -> String? {
        guard let since = unsavedSince else { return nil }
        let quietFor = now - lastKeystroke
        let unsavedFor = now - since
        return quietFor >= pause || unsavedFor >= longest ? markSaved() : nil
    }

    /// Called when the app leaves the foreground. The last moment you can count on.
    mutating func leaving() -> String? {
        unsavedSince == nil ? nil : markSaved()
    }

    private mutating func markSaved() -> String {
        savedText = text
        unsavedSince = nil
        return text
    }
}
```

The keeper never touches the disk itself. It only says *when* to write and *what*, which keeps it free of files and clocks, so a test can drive it with plain numbers. The app's timer calls `tick` once a second, and the lifecycle code calls `leaving` when the app moves to the background.

Here is a short session with the default settings: a two-second pause, ten seconds at most.

| Time (s) | What happens | Written? |
| --- | --- | --- |
| 0.0 | types "D" | no, unsaved since 0.0 |
| 0.4 | types "De" | no |
| 0.8 | types "Dear" | no |
| 1.0 | tick | no: quiet for only 0.2 s |
| 2.0 | tick | no: quiet for 1.2 s |
| 3.0 | tick | yes, "Dear": quiet for 2.2 s |
| 3.5 | types "Dear S" | no, unsaved since 3.5 |
| 4.0 | the app goes to the background | yes, "Dear S" |

Notice the line in `typed` that clears `unsavedSince` when the text goes back to what is saved: a letter typed and deleted needs no write. The `longest` limit matters for someone who types without pausing, whose text would otherwise wait until they stopped. In the worst case a crash loses about `longest` seconds of work, a cost you chose rather than one that happened to you. One thing the keeper leaves out is a failed write, for example on a full disk; a real app would update `savedText` only after the write succeeds.

## Who is removed first

"The system removes suspended apps when it needs memory" leaves a question open: which ones? You cannot choose, but you can change your odds, and it is worth knowing by how much.

Neither platform publishes the exact rule. Android describes a list ordered mostly by how recently each app was used, and says plainly that the details are an implementation matter that may change. Apple does not describe an order at all, but its advice on being stopped less often is to shrink before you are suspended. So consider the two ends of the range: a phone that always removes the app unused for longest, and one that always removes the largest.

```swift
/// Which suspended app the system removes when it needs room. Real systems do not
/// publish their rule. These two are the ends of the range.
enum RemovalRule { case longestUnused, largest }

/// The memory a phone can give to apps, in megabytes.
struct PhoneMemory {
    let room: Double
    let rule: RemovalRule
    private(set) var kept: [(app: String, mb: Double)] = []      // longest unused first

    init(room: Double, rule: RemovalRule) {
        self.room = room
        self.rule = rule
    }

    /// The person opens an app, which needs `using` while open and shrinks to
    /// `keeping` when they leave. Returns true if it had to start from nothing.
    mutating func open(_ app: String, using: Double, keeping: Double) -> Bool {
        let cold = !kept.contains { $0.app == app }
        kept.removeAll { $0.app == app }
        while !kept.isEmpty, kept.reduce(using, { $0 + $1.mb }) > room {
            let victim = rule == .longestUnused ? 0 : kept.indices.max { kept[$0].mb < kept[$1].mb }!
            kept.remove(at: victim)
        }
        kept.append((app, keeping))
        return cold
    }
}
```

The phone makes room only when it must. It needs an experiment to say anything useful, so here is a busy phone with ten other apps, each with a rough size and a habit of being opened. All of these numbers are illustrative.

```swift
/// Another app on the phone: how often it is opened, and its size in megabytes
/// while in use and while suspended.
struct OtherApp {
    let name: String
    let weight: Double, using: Double, keeping: Double
}

let otherApps = [
    OtherApp(name: "messages", weight: 24, using: 300, keeping: 150),
    OtherApp(name: "camera", weight: 8, using: 900, keeping: 250),
    OtherApp(name: "browser", weight: 16, using: 500, keeping: 300),
    OtherApp(name: "video", weight: 10, using: 600, keeping: 250),
    OtherApp(name: "maps", weight: 6, using: 550, keeping: 350),
    OtherApp(name: "game", weight: 5, using: 1100, keeping: 700),
    OtherApp(name: "mail", weight: 12, using: 250, keeping: 120),
    OtherApp(name: "music", weight: 10, using: 200, keeping: 100),
    OtherApp(name: "shop", weight: 5, using: 400, keeping: 280),
    OtherApp(name: "news", weight: 4, using: 350, keeping: 220),
]

/// Opens 60,000 apps at random and returns the share of the ferry app's openings
/// that started from nothing, when it keeps `keeping` megabytes while suspended.
func coldShare(rule: RemovalRule, room: Double, keeping: Double) -> Double {
    let ferry = 6.0
    let total = otherApps.reduce(ferry) { $0 + $1.weight }
    var chance = Chance(3), phone = PhoneMemory(room: room, rule: rule)
    var opened = 0, cold = 0
    for _ in 0..<60_000 {
        var pick = chance.fraction() * total
        if pick < ferry {
            opened += 1
            if phone.open("ferry", using: max(keeping, 200), keeping: keeping) { cold += 1 }
            continue
        }
        pick -= ferry
        for app in otherApps {
            if pick < app.weight { _ = phone.open(app.name, using: app.using, keeping: app.keeping); break }
            pick -= app.weight
        }
    }
    return Double(cold) / Double(opened)
}
```

The question to put to it is: when a person opens the ferry app, how often was it no longer in memory? The answer depends on the rule, on how much room the phone has, and on the one thing under your control, the size to which the app shrinks when it leaves the screen. Figure 5 draws the four curves.

![A chart of the share of openings that start from nothing against the megabytes the app keeps while suspended. Under the largest-first rule the share is zero for small sizes and climbs steeply past 85 per cent; under the longest-unused rule it climbs slowly from 64 to 85 per cent on a small phone and from 17 to 40 on a larger one](01-memory-size.svg)
<p align="center">Figure 5: Four phones, one app: how often it has to start from nothing</p>

| Kept while suspended | Longest unused, 1.5 GB | Longest unused, 3 GB | Largest first, 1.5 GB | Largest first, 3 GB |
| --- | --- | --- | --- | --- |
| 40 MB | 64.0% | 17.2% | 0% | 0% |
| 120 MB | 66.5% | 18.7% | 0% | 0% |
| 200 MB | 68.8% | 21.6% | 45.4% | 0% |
| 300 MB | 71.7% | 24.7% | 86.0% | 33.0% |
| 600 MB | 79.5% | 33.8% | 91.8% | 62.6% |

Three things can be read from this. First, the phone matters more than you do. An occasionally used app on a small phone starts from nothing about two times in three whatever its size, if the phone goes by recency. Nobody at the ferry company can fix that, so the cold start is the normal case, and the launch has to be designed as if it always happens.

Second, shrinking never hurts and sometimes helps enormously. If the system looks at size at all, there is a cliff: below the size of its neighbours your app is never the one chosen, and above it you are the obvious victim. The cliff in this experiment stands between 120 and 160 MB because one of the other apps keeps 150, and a second one stands where the next group of neighbours is.

Third, real systems lie somewhere between the curves, so do not design for one of them. Release what can be rebuilt, such as decoded pictures and web views, when the app goes to the background, and keep what is small and expensive. Android calls the app at exactly that moment, with a level named `TRIM_MEMORY_UI_HIDDEN`, and again with `TRIM_MEMORY_BACKGROUND` when the app has joined the list of candidates. On iOS the move to the background is the same signal.

There is one more limit, and it applies while the app is on the screen. iOS has long terminated an app in the foreground that uses more than its allowance. Android 17 introduced something similar: a limit for each app that depends on the phone's total memory, arriving first on Google's own phones and then on others. An app that crosses it is slowed down as its memory is compressed, and is then ended. Both platforms can tell you afterwards that this was the reason, which matters because it does not look like a crash in your own code.

### Six ways an app ends

Being removed for memory is the most common ending, and there are others. They differ in what the person expects to find next time.

| How it ended | Warning | What the person expects on opening |
| --- | --- | --- |
| Removed from memory while suspended | None | Everything as they left it. They do not know that anything happened |
| Swiped away in the list of recent apps | Do not count on one | A fresh start on the first screen, with nothing they typed or bought missing |
| A crash | None | Things as they were just before, and no second crash |
| Stopped by the system for misbehaving: a frozen launch, too much memory, too much heat | None that your code can use | The same as after a crash |
| Updated by the store | None | Everything as they left it, although the code reading it is now different |
| The phone restarted | None you should rely on | Data intact, first screen acceptable |

The second row deserves care. When someone swipes your app away, both platforms treat it as a request for a clean start and throw away the saved position in the interface. So the *place* the person was at may go, and should go. The *text* they typed is different: it is their work. That is the reason to keep the draft in a file of your own and the position in the storage the system provides for it.

The third row has a trap in it. Suppose the ferry app crashes while drawing one particular sailing, because the server sent something odd about it. The app starts again, faithfully restores the person's place, draws the same sailing and crashes. iOS protects against one form of this by deleting the saved state if the app crashes while it launches. You can protect yourself on both platforms: write a small mark before restoring, remove it when the first screen has been drawn, and if the mark is already there at launch, start on the first screen without restoring.

## Coming back to the right place

Someone is booking for the 14:30. They have chosen the sailing and typed the first of two names, and then they switch to their messages to ask how the second person spells hers. The camera, the browser and a game follow, and an hour later they come back. The system has removed the ferry app. What should they see?

The answer has a part for the machine and a part for judgement. The machine part is to store enough to rebuild the screens. The judgement is about whether rebuilding them is still a kindness.

```swift
/// Where the person was: enough to rebuild the screens, and nothing that can be
/// looked up again. `format` is there from the first version.
struct SavedPlace: Codable, Equatable {
    var format = 1
    var savedAt: Double             // seconds
    var screens: [String]           // from the first screen to the one on top
    var typed: [String: String]     // field name to text
}

enum Reopening: Equatable {
    case home
    case place(screens: [String], typed: [String: String], lost: String?)
}

/// Decides what to show after the system removed the app. `stillThere` says
/// whether a screen's subject still exists, such as a sailing that can be booked.
func reopen(_ data: Data?, now: Double, keepFor: Double, stillThere: (String) -> Bool) -> Reopening {
    guard let data, let place = try? JSONDecoder().decode(SavedPlace.self, from: data),
          place.format == 1, !place.screens.isEmpty else { return .home }     // unreadable is not fatal
    let good = Array(place.screens.prefix(while: stillThere))
    let lost = good.count < place.screens.count ? place.screens[good.count] : nil
    if good.isEmpty { return .home }
    if now - place.savedAt > keepFor && place.typed.isEmpty { return .home }  // nothing typed: start afresh
    return .place(screens: good, typed: place.typed, lost: lost)
}
```

What is saved is small: about 110 bytes for this booking. It names the screens and holds what was typed. It does not hold the sailing's time, its price or how many seats are left, because those can be looked up again and will be more truthful when they are. The same rule keeps you inside the limits of the storage meant for this purpose: Android asks for no more than small, simple data in its saved state, and the wish to put a whole downloaded object in there is a sign that an identifier would do.

Three of the lines in `reopen` answer questions that are usually answered by accident.

*What if the sailing has gone?* The function follows the saved screens from the first one and stops at the first whose subject no longer exists. If the 14:30 has sold out, the person lands on the list of sailings, and `lost` names what was missing so the app can say it: "The 14:30 is now full. Your passengers' names are kept." Landing there in silence would look like a fault.

*What if a long time has passed?* After a while the old place stops being helpful. Someone who looked at Tuesday's timetable and opens the app on Friday wants Friday. The ferry app gives a place half an hour. But if there is typed text in it, the text wins over the clock, because throwing away someone's typing is worse than showing them a stale screen.

*What if the file cannot be read?* It may be cut short, or have been written by a newer version of the app that someone has since replaced with an older one. Then the function returns `.home`. A saved place is a convenience, and no convenience should be able to stop the app from opening.

Here is what it decides for the booking above, run through the code:

| When the person returns | What has changed | They see |
| --- | --- | --- |
| After 3 minutes | Nothing | The passengers screen, with the first name filled in |
| After 3 minutes | The 14:30 has sold out | The list of sailings, a sentence about the 14:30, the name kept |
| Sixteen hours later, nothing typed | The day | The first screen |
| Sixteen hours later, one name typed | The day | The passengers screen, if the 14:30 can still be booked |
| Any time | The file is damaged | The first screen |

Two things must never be in `typed`. One is a card number or its security code: keep them out of everything you write yourself, and let the payment provider's own form deal with them. The other is a password. A form that restores itself is pleasant, and a phone that is lent to a child and shows the last typed password is not. Mark such fields when you write the form, not when you write the code that saves it, or the next field someone adds will be missed.

The number `format` looks unnecessary in a first version. It is there because the second version will want to change the shape of the file, and by then thousands of phones will hold the first shape. With the number, the new code can recognise the old file and convert it. Without it, the new code has to guess.

## Paying while nobody is home

The purchase is the flow where being removed costs money, so it deserves to be worked through completely. The person taps "Buy". The app creates an identifier for the purchase, tells the company's server, and opens the person's banking app, where they approve the charge. The bank tells the server. The person comes back, the ferry app asks the server for the result, and it stores the ticket.

The phone's memory is under the greatest pressure exactly in the middle of this, with the ferry app in the background and a banking app opening its camera or its fingerprint check. So ask the unkind question at every step: if the app is removed *here*, and the person carries on as people do, what do they find when they open it again?

```swift
/// The steps of buying a ticket, in the words of the phone.
enum PayStep: String { case makeId, saveId, tellServer, openBank, askServer, saveTicket }

enum PayEnding: String, CaseIterable {
    case notPaid = "not paid, and the app says so"
    case recovered = "paid, and the ticket is there after a restart"
    case paidUnknown = "paid, and the app knows nothing"
}

/// Runs the first `stop` steps, then removes the app from memory. The person
/// finishes at the bank if it was opened, comes back, and the app starts again.
func ending(_ steps: [PayStep], stop: Int) -> PayEnding {
    var memory: String?, disk: String?                  // the purchase id, in two places
    var server: [String: Bool] = [:]                    // id: paid?
    var ticketOnPhone = false
    for step in steps.prefix(stop) {
        switch step {
        case .makeId: memory = "P-1"
        case .saveId: disk = memory
        case .tellServer: server[memory!] = false
        case .openBank: server[memory!] = true          // approved at the bank, reported to the server
        case .askServer: break                          // the answer is in memory, and memory is about to go
        case .saveTicket: ticketOnPhone = true
        }
    }
    memory = nil                                        // removed without warning
    let paid = server.values.contains(true)
    if ticketOnPhone { return .recovered }
    if let id = disk { return server[id] == true ? .recovered : .notPaid }    // asks the server on launch
    return paid ? .paidUnknown : .notPaid
}

let payOrders: [(name: String, steps: [PayStep])] = [
    ("id in memory only", [.makeId, .tellServer, .openBank, .askServer, .saveTicket]),
    ("id saved on return", [.makeId, .tellServer, .openBank, .saveId, .askServer, .saveTicket]),
    ("id saved first", [.makeId, .saveId, .tellServer, .openBank, .askServer, .saveTicket]),
]
```

The function runs a number of steps, forgets the memory, and then looks at the world as the restarted app would find it. If it still knows an identifier, it can ask the server. If it does not, it can only show its first screen. The three orders at the bottom differ in one thing: when the identifier goes to storage. Figure 6 shows the ending for every order and every stopping point.

![Three rows of steps with a circle at each point where the app may be removed. With the identifier in memory only, two points after the bank lead to a paid purchase the app does not know about. Saving on return leaves one such point. Saving first leaves none](01-pay-stops.svg)
<p align="center">Figure 6: Where the app can be removed during a purchase, and what the person finds afterwards</p>

The middle row is the one to study, because it looks careful. Someone wrote "save the purchase" and put it where it seemed to belong: when the person returns and the purchase has become real. It protects every moment except the one that matters. While the person is in the banking app, the identifier exists only in the memory of a suspended app, and this is precisely when the memory is wanted. If it goes, the person has paid, sees the first screen, and buys a second ticket.

The last row saves the identifier **before** anything leaves the phone. No stopping point is now bad. If the app is removed before the bank, the server says "not paid" and the app can say the same. If it is removed after, the server says "paid" and hands over the ticket. The rule behind it applies far beyond payments: write down what you are about to do before you do it, whenever finding out afterwards would need the note.

The code then needs three things that Figure 6 does not show.

**A place that looks.** On every launch, before the first screen is settled, the app reads the list of unfinished purchases and asks the server about each. That is a small request and usually there is nothing in the list.

**An ending for "still waiting".** The server may not have heard from the bank yet. The app shows "Checking your payment", asks again a few times, and then lets the person go with a promise: "We will tell you when the bank has answered." The server, for its part, must not wait for ever. It gives each purchase a time limit, perhaps half an hour, after which an unpaid one is cancelled and says so. Without that limit the phone would keep a doubtful purchase in its list for life.

**An ending that does not need the phone.** People run out of battery at the bank. The ticket exists on the server from the moment the bank confirms, so an e-mail with the same ticket goes out from there, and signing in on another phone shows it as well. What the first phone holds is a copy that works without a signal, which is not the same as the only one.

One technical doubt is worth settling. Is "saved" really saved, if the app is removed a moment later? Once a write to a file has been accepted by the operating system, it no longer depends on your process, and ending the process does not undo it. A sudden loss of power is a different matter, since the data may not have reached the storage chip yet. Chapter 4 builds a journal that survives even that. For the purchase, the identifier is written with an *atomic* write, which puts the new file in place of the old one in a single step so that a half-written list can never be read, and the app opens the bank only after that write has returned.

## Interruptions, drawn as timelines

The states in Figure 4 are the same idea on both platforms, but the calls your code receives are not, and a port from one to the other often fails at the edges. Figure 7 puts them side by side for four moments of the ferry app's day.

![A grid with four moments across and two platforms down. An alert covering the app calls willResignActive on iOS but only a window focus change on Android. Opening another app calls willResignActive and didEnterBackground on iOS, and onPause, onStop and onSaveInstanceState on Android. Removal calls nothing on either. Coming back rebuilds the app on both](01-callbacks.svg)
<p align="center">Figure 7: Four moments and the calls each platform makes. The full iOS names begin with "scene"</p>

The first column shows the difference that surprises people. When a system alert covers the app, iOS tells it that it is about to stop being active. On Android, a system alert or the notification panel takes the window's focus and leaves the activity running, so `onPause` is not called at all. A game that pauses itself only in `onPause` carries on under the panel. Other things that look similar do pause the activity, including the system's own question about a permission, so "paused" on Android does not mean "leaving".

It does not even mean "hidden". Since Android 10, when two apps share the screen, the visible activities of both are kept running in the resumed state, and an activity that is paused may still be in plain view. A ferry app that stopped refreshing the departures in `onPause` would show an old board to someone who is looking straight at it. The dependable line on Android is `onStop`, which means that the activity can no longer be seen. That is the place to save and to release things.

A third difference has no equivalent on iPhones. By default, Android destroys an activity and creates it again when its configuration changes: the phone is turned, a foldable is opened, the person switches to dark mode or picks another language. The process lives on, but anything stored in the screen object itself has gone. People used to avoid the matter by fixing the app to one orientation. On large screens that no longer works: for apps built for Android 16 the system ignores such restrictions there, and for Android 17 the temporary way out has been removed. A screen has to be able to be rebuilt at any moment, and once it can do that, coming back from removal is nearly the same work.

### Five seconds to save

Entering the background is the last moment you can count on, and it is a short one. On iOS, the method that announces it has about five seconds to return. If it does not, the system ends the app. If it does, the app is suspended soon afterwards, whether or not work started on other threads has finished.

Suppose the ferry app has a feature for reporting a damaged seat, with a few photographs, and that writing them all out takes six and a half seconds on an old phone. Figure 8 shows three ways to do it.

![Three bars on a time line of eight seconds after the person leaves the app. Writing everything at that moment is cut off at five seconds. Asking the system for extra time first lets the same write finish at 6.5 seconds. An app that saved as it went has a single write of 0.05 seconds left](01-save-race.svg)
<p align="center">Figure 8: The same work begun at the last moment, with extra time, and already done</p>

The first bar loses the report. The second is allowed: an app can tell the system that it has begun something it needs to finish, with `beginBackgroundTask`, and receive some extra time. It has to ask before the work starts rather than when the time is nearly up, it must say when it has finished, and the system decides how long the time is. The third bar is the one to aim for. Each photograph was written when it was taken, so on leaving there is one small file left to update.

That is the same lesson as `DraftKeeper`, applied to something heavier. Work done as you go has no deadline.

### Two ways back from the bank

When the person approves the charge, the banking app opens the ferry app again through a link that contains the purchase's identifier. There are two versions of what happens then, and a team that tests on a new phone with plenty of memory sees only the left one.

```text
             still in memory                    removed in the meantime
10:02:05     app suspended on "Paying"          app removed, no code runs
10:02:31     bank approves, opens the link      bank approves, opens the link
10:02:31     app wakes on "Paying"              app starts from nothing
10:02:31     receives the link                  receives the link with its launch
10:02:32     asks the server about P-1          reads unfinished purchases: P-1
10:02:32                                        asks the server about P-1, twice?
10:02:33     shows the ticket                   shows the ticket
```

The question mark on the right is a real bug that appears only there. The launch code finds P-1 in the list of unfinished purchases and asks about it. The link arrives with P-1 in it and asks about it as well. Both answers say "paid", and each one opens the ticket screen, so the person sees it slide in twice and has to go back twice. In a worse version the first answer removes P-1 from the list, the second finds nothing there, and the app shows "Unknown purchase" on top of a perfectly good ticket.

The repair is to give the two paths one door. Both call the same function, `settle(purchase)`, which does nothing if a question about that purchase is already on its way, and which treats "already settled" as success. It is a small piece of the idea in Chapter 3 that doing something twice should be the same as doing it once.

There is also a third way back, which is no way back at all. Some people approve the charge and never return: they lock the phone and put it away. The next launch may be on the pier the next morning, without a signal. The app should have fetched the ticket long before then, and it can, if the server sends a silent message when the payment settles or if the app schedules a background check. Neither is guaranteed to run. This is why the e-mail exists.

## Fact three: the battery is shared

The phone's settings list how much battery each app used today, and an app at the top of that list for no good reason gets deleted. Four things use most of the power: the screen, the radio, location, and the processor working while the screen is off. Chapter 6 covers each in depth. The one that surprises engineers from the server side is the radio, because of its *tail*.

### The radio's tail

A mobile radio has a low-power idle state and a high-power connected state. Moving between them takes time and its own energy, so after each transfer the radio stays in the high-power state for several seconds in case more data follows. Ten seconds is a fair round number for reasoning. A small request might take half a second to transfer, and then the tail costs twenty times as much.

The function below works out how long the radio is awake for a list of transfers. When transfers come close together, their awake periods overlap and are counted once.

### Swift
```swift
/// Seconds the radio spends in its high-power state. Each transfer starts at
/// one of `starts`, lasts `transfer` seconds, and keeps the radio awake for
/// `tail` seconds after it ends. Overlapping awake periods are counted once.
func radioAwakeSeconds(starts: [Double], transfer: Double, tail: Double) -> Double {
    var total = 0.0
    var awake: (from: Double, to: Double)?
    for start in starts.sorted() {
        let end = start + transfer + tail
        if let current = awake, start <= current.to {
            awake = (current.from, max(current.to, end))   // joins the period already running
        } else {
            if let current = awake { total += current.to - current.from }
            awake = (start, end)
        }
    }
    if let current = awake { total += current.to - current.from }
    return total
}
```

It sorts the start times, then walks through them keeping one open awake period. A transfer that starts before the period ends stretches it; one that starts later closes it, adds its length to the total, and opens a new one. This is the same idea as merging overlapping intervals.

Now a worked example. A reading app sends each analytics event the moment it happens. Over ten minutes of reading, the person triggers 12 events, about one every 50 seconds. Each transfer takes 0.5 s and leaves a 10 s tail. None of them overlap, so the radio is awake for 12 × 10.5 = 126 s. If the app instead keeps the events and sends them together in a single 2-second transfer at the end of the ten minutes, the radio is awake for 12 s. Figure 9 shows both.

![Two timelines over ten minutes: twelve separate transfers each followed by a ten-second tail, compared with a single transfer and one tail at the end](01-radio-tail.svg)
<p align="center">Figure 9: The same data, sent at once or kept and sent together</p>

To put a cost on it, assume the radio draws about one watt while awake. This is a round figure for reasoning, not a measurement. Then 126 s costs 126 joules, about 0.035 watt-hours. Over an hour of reading that is 0.21 Wh, close to 2 per cent of a 12 Wh battery, spent on analytics alone. Sent together, it is about 0.2 per cent.

A second example shows the overlap. Three requests at 0, 4 and 8 seconds each leave a tail that the next one joins, so the radio is awake from 0 to 18.5 s: 18.5 s in total, not 3 × 10.5 = 31.5 s. Requests close together share a tail; requests spread out each pay for their own. That is why batching works, why it pays to fetch everything a screen needs in one go, and why uploads that are not urgent should wait until the phone is charging and on Wi-Fi.

## Fact four: you cannot fix it quickly

When a server has a bug, you deploy a fix and ten minutes later every user has it. An app must be built, submitted, reviewed (hours to days), released, and then installed by each person. Automatic updates usually run overnight while the phone charges; some people turn them off, and some phones are too old for your new version.

A simple model shows the shape of the problem. Suppose that each day, 15 per cent of the people who update at all do so, and 5 per cent never update.

### Swift
```swift
/// A simple model of how slowly people move to a new version: each day a
/// fraction `daily` of those who update at all do so, and `never` never update.
func shareOnOldVersion(days: Int, daily: Double, never: Double) -> Double {
    never + (1 - never) * pow(1 - daily, Double(days))
}
```

| Days after release | Still on the old version |
| --- | --- |
| 1 | 85.8% |
| 7 | 35.5% |
| 14 | 14.8% |
| 30 | 5.7% |
| 90 | 5.0% |

The real curve differs by app, but its shape is typical: a fast start, then a long tail that never reaches zero. With a million users, 5 per cent is 50,000 people still running old code. So the server must understand every version still in use (Chapter 3). A bug that damages data keeps doing so for weeks, so the server must defend against bad data from old apps. And switches you can flip from the server, such as turning a feature off or telling a version "please update", only help if they were already in the app when the trouble began (Chapter 8).

| Can change from the server | Needs a new version of the app |
| --- | --- |
| Text, prices and images fetched at run time | New screens and new code paths |
| Feature flags that already exist in the app | A flag for code that is not yet written |
| Order and content of a server-built home screen | A new kind of card the app has never seen |
| The oldest version the server will accept | The screen that tells people to update |

### Many versions at once

The model above follows one release. A real app releases again before the first one has finished spreading, and people do not all behave alike. So the honest question is not "how many are on the old version?" but "which versions are out there today, all together?"

```swift
/// People who move to a new version with the same daily chance.
struct UpdateHabit {
    let share: Double       // of all the people
    let daily: Double       // chance of moving to the newest version on a given day
}

/// The share of people on each version just before the next release, newest first,
/// after `releases` releases, one every `every` days.
func versionShares(_ habits: [UpdateHabit], every: Int, releases: Int) -> [Double] {
    var shares = [Double](repeating: 0, count: releases)
    for habit in habits {
        var here = [Double](repeating: 0, count: releases)
        here[releases - 1] = habit.share                // everybody starts on the oldest
        for newest in stride(from: releases - 1, through: 0, by: -1) {
            let stay = pow(1 - habit.daily, Double(every))
            var moved = 0.0
            for v in here.indices where v > newest {
                moved += here[v] * (1 - stay)
                here[v] *= stay
            }
            here[newest] += moved
        }
        for v in shares.indices { shares[v] += here[v] }
    }
    return shares
}

/// Three kinds of people: updates arrive by themselves; updates arrive when there
/// is a reason; the version only changes with the phone, about every three years.
let updateHabits = [
    UpdateHabit(share: 0.70, daily: 0.25),
    UpdateHabit(share: 0.25, daily: 0.02),
    UpdateHabit(share: 0.05, daily: 0.001),
]
```

Three habits, with shares that are illustrative. Most phones update by themselves within days. A quarter do it now and then. One in twenty never updates an app at all and only gets a new version with a new phone.

After two years, this is what the server sees:

| A release every | On the newest | On the one before | Versions in use by more than 1 in 1,000 | More than 84 days behind | More than 168 days behind |
| --- | --- | --- | --- | --- | --- |
| 7 days | 64.0% | 11.0% | 29 | 9.2% | 5.1% |
| 14 days | 75.0% | 5.9% | 19 | 9.2% | 5.1% |
| 28 days | 80.9% | 6.3% | 15 | 9.2% | 5.1% |

![Three rows of bars showing the share of people on versions of each age, for a release every 7, 14 and 28 days. The newest version has 64, 75 and 81 per cent. A dashed line at 84 days has the same 9.2 per cent of people to its right in every row](01-versions.svg)
<p align="center">Figure 10: Releasing more often adds versions, and does not change how old people's versions are</p>

The last two columns do not move, and Figure 10 shows why. How far behind a person is, in days, depends on their habit and nothing else. Releasing every week does not leave more people on old code. It cuts the same people into thinner slices, so there are 29 versions to think about instead of 15. A rule such as "we support the last six versions" therefore means something different at every pace: 84 days with a fortnightly release and six months with a monthly one. State your promise in days, and count versions only to know what to test.

It also puts a price on cutting people off. Suppose the server stops accepting anything older than 168 days, and 8,000 people use the ferry app. Then 5.1 per cent, about 410 people, open the app one morning and read that they must update. Some of them can, with a minute on Wi-Fi. Some have a phone that is too old for the new version, and for them the message is a locked door. The company chose to let old versions go on *showing* tickets and timetables for ever, because those two requests are simple and never change, and to refuse only the purchase of new tickets. People with an old phone lose a convenience and keep what they paid for.

## Fact five: attention is short

People open apps in the gaps of their day, and many sessions last well under a minute. The person may be walking, holding a coffee or using one thumb, and a notification can pull them away at any moment.

- **Know the most common task, and time it from a cold start.** For a ferry app it is "show my ticket". Count the seconds from tapping the icon to the answer, on a mid-range phone with a mediocre signal.
- **Show the last known content at once, then refresh.** A spinner over an empty screen wastes the first seconds of a twenty-second visit. Label the content with its age if age matters.
- **Let every flow be interrupted at any step.** This is Fact two seen from the person's side.
- **Make targets large and text resizable.** Platform guidelines ask for touch targets of at least about 44 points on iOS and 48 density-independent pixels on Android, and many people use a larger text setting.

## In bright sun, with large text

The team at the ferry company chose their colours in an office. The app is used on a pier, by people of every age, at noon in July.

### What sunlight does to a colour

The usual measure of whether text can be read against its background is the *contrast ratio*. It compares the brightness of the two colours and runs from 1, when they are the same, to 21, for black on white. The Web Content Accessibility Guidelines, which app teams use as well, ask at their middle level for at least 4.5 for ordinary text and 3 for large text. The formula describes a screen seen in normal indoor light. Outdoors, something else is on the glass: a reflection of the sky.

```swift
/// How bright a colour is to the eye, from 0 for black to 1 for white, by the
/// formula in the Web Content Accessibility Guidelines (WCAG).
func luminance(_ hex: UInt32) -> Double {
    let parts = [hex >> 16, hex >> 8, hex].map { part -> Double in
        let c = Double(part & 0xFF) / 255
        return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]
}

/// The contrast ratio of two colours, from 1 (the same) to 21 (black on white).
func contrast(_ a: UInt32, _ b: UInt32) -> Double {
    let (dark, light) = (min(luminance(a), luminance(b)), max(luminance(a), luminance(b)))
    return (light + 0.05) / (dark + 0.05)
}

/// The same two colours with daylight on the glass. A screen that reflects
/// `reflects` of the light falling on it (`lux`) adds a grey veil to both.
func contrastOutdoors(_ a: UInt32, _ b: UInt32, screenNits: Double, lux: Double, reflects: Double = 0.04) -> Double {
    let veil = lux * reflects / Double.pi               // light coming back, in nits
    let (dark, light) = (min(luminance(a), luminance(b)), max(luminance(a), luminance(b)))
    return (light * screenNits + veil) / (dark * screenNits + veil)
}
```

The last function adds that reflection. A screen that gives back 4 per cent of the light that falls on it adds the same grey veil to the dark parts and the light parts, and a ratio shrinks when you add the same amount to both sides. The 4 per cent and the screen brightness of 800 nits are illustrative; better screens reflect less and shine more. Daylight in the shade on a clear day is somewhere between 10,000 and 25,000 lux, and direct sun reaches 100,000.

| Text and background | Indoors, by the formula | 10,000 lux | 20,000 lux | 80,000 lux |
| --- | --- | --- | --- | --- |
| Black on white | 21.0 | 7.3 | 4.1 | 1.8 |
| Mid grey (#767676) on white | 4.5 | 3.4 | 2.6 | 1.6 |
| White on the company's blue (#2F6F8F) | 5.5 | 3.9 | 2.9 | 1.6 |
| Light grey (#B0B0B0) on near-black (#1C1C1E) | 7.8 | 3.5 | 2.3 | 1.3 |

![Curves of contrast ratio against light on the screen from 1,000 to 100,000 lux. Black on white falls below the guideline of 4.5 at roughly 18,000 lux, light grey on near-black at about 7,000, and mid grey on white at about 3,300](01-sunlight.svg)
<p align="center">Figure 11: The same colours as the light on the screen grows, for a screen of 800 nits</p>

Two results are unexpected. The grey that just passes the guideline indoors is below it as soon as the person steps outside. A guideline value is a minimum for an office, and there is no margin in it. And the dark theme, which looked better than either grey or blue by the formula, comes last in the sun. A dark design has little light of its own to set against the veil. Many apps follow the system's setting for dark mode everywhere, and that is right for a timetable. The ticket screen should make an exception and always be dark on light, with the brightness raised while it is open and put back afterwards.

In direct sun nothing is saved by colour. Black on white has 1.8 left. What still works is size and shape: digits 40 points tall, a thick bar, a word instead of a tinted dot. The ticket shows the departure time in the largest letters that fit, and "VALID TODAY" as words with a heavy frame, because a green background that means "valid" is invisible at noon and was never visible to a person who cannot tell green from red.

### What large text does to a layout

On an iPhone, body text is 17 points by default, and a person can raise it in steps to 53. Android's setting goes up to twice the normal size. Many people use something in between. A layout made for the default breaks in a particular way, and the arithmetic is simple enough to test.

```swift
/// Whether a row of buttons must become a column. The width of a label is
/// estimated at 0.55 of the text size for each character; a real app measures it.
func mustStack(_ labels: [String], textSize: Double, width: Double) -> Bool {
    let padding = 32.0, gap = 12.0, margins = 32.0
    let needed = labels.map { Double($0.count) * textSize * 0.55 + padding }
    return needed.reduce(margins + gap * Double(labels.count - 1), +) > width
}
```

The factor 0.55 is a rough width for a letter in an ordinary typeface. Two buttons at the bottom of the purchase screen, "Cancel" and "Buy 2 tickets", need this:

| Text size | 320 points wide | 375 wide | 430 wide |
| --- | --- | --- | --- |
| 17, the default | Row | Row | Row |
| 23, the largest ordinary size | Column | Row | Row |
| 28, the first accessibility size | Column | Column | Row |
| 40 | Column | Column | Column |
| 53, the largest | Column | Column | Column |

![Three phone screens. At 17 points two buttons fit side by side. At 28 points the second button runs off the edge and reads Buy 2 tick. At 53 points the buttons are stacked, with Buy 2 tickets on two lines](01-large-text.svg)
<p align="center">Figure 12: The same two buttons at three text sizes on a screen 375 points wide</p>

In the middle of Figure 12, the label that lost its end is the one that costs money. The usual reaction is to limit how far the text may grow. That undoes the setting for exactly the people who chose it. The alternative is a rule: when the row does not fit, it becomes a column, and when a word does not fit a line, it wraps and the button grows. At 53 points even "Buy 2 tickets" alone needs two lines. Then the whole screen must scroll, so every screen has to be able to scroll, including the ones where "it all fits".

Teams usually find the same three failures the first time they turn the setting up: a fixed-height row that cuts letters in half, an icon that stays tiny beside huge text, and a sheet whose only button has moved below the bottom edge. A tester finds all three in ten minutes, if somebody asks.

### What the ticket says aloud

Both platforms include a screen reader that speaks what is under the finger and moves from item to item with a swipe. The ferry's ticket was first built as a picture with a code in it. The reader said "image". That is a ticket the person cannot use, and nothing on the screen gave it away to a sighted tester.

The repaired screen is described as one item, in the order in which it matters: "Ticket, today, 14:30, harbour to island, two adults, valid." The code itself is a second item: "Code for the gate scanner. Hold the phone up, facing away from you." The countdown to departure is not announced every second. It is spoken when the person asks for it, and once by itself when boarding begins. An item that chatters is as unusable as one that is silent.

Three habits cover most of the work. Give every control a name that says what it does rather than what it looks like, so "Close the ticket" and not "X". Check that nothing can be done only by a gesture, such as a swipe to delete, without another way. And use the app for five minutes with the reader on and the screen covered. It is uncomfortable, and it is the fastest way to learn which screens exist only as pictures.

## Storage: some of it is borrowed

Phones have limited storage, and people fill it with photos and video. The system protects itself by giving apps several places to store files, each with different promises.

| Place | Backed up? | May the system delete it? | Good for |
| --- | --- | --- | --- |
| The app's documents and support folders | Yes | No | Drafts, downloaded tickets, anything the person made or bought |
| The cache folder | No | Yes, when storage runs low | Pictures and responses you can fetch again |
| The temporary folder | No | Yes, whenever the app is not running | Files needed for seconds, such as a photo being resized |
| Secure storage (the Keychain on iOS) | Depends on settings | No | Tokens, passwords and keys |
| Small preferences (user defaults) | Yes | No | Settings such as "show prices in euros"; never secrets |

Two rules follow. Code that reads the cache must treat a missing file as normal. And anything the person cannot get back must not go in the cache just because it *feels* like cached data. A downloaded ferry ticket looks like a cached response, but if the system clears the cache while the person is at the pier with no signal, they have no ticket.

Writes can also fail when the phone is nearly full. Catch the error, keep the data in memory and tell the person. And keep your own footprint in check: an app whose cache grows without limit climbs the storage list in settings, which is where people look when deciding what to delete. Chapter 5 builds a cache with a byte limit.

### The app nobody has opened since spring

A cache can vanish within days. There is a slower kind of loss, and a ferry company meets it every year: someone buys a ticket in March for a trip in July and does not open the app in between.

On Android, an app that has not been used for a few months is put into *hibernation*. Its permissions are taken back, its background jobs and alarms stop, it receives no push messages, even urgent ones, and its cache is emptied. Opening the app ends this, but nothing before that moment does: a reminder the evening before the crossing will not arrive, and the message about a cancelled sailing will not either. On iPhones there is a setting under which the system removes unused apps when storage is short. The app's documents are kept, so the ticket still exists, and the icon stays in place. But the program itself has to be downloaded again before it can show anything, and the person discovers this at the pier, where there is no signal.

The team had tested "downloaded, offline, four months later" by changing the clock. That tests the ticket's dates. It does not test an app that is not there.

No code inside the app can repair this, because the app is not running. The repairs are outside it: an e-mail the day before the crossing, sent by the server, which contains the ticket itself and also prompts people to open the app while they still have Wi-Fi; and a ticket that can be added to the phone's own wallet, which does not need your app to be there. When something must work after months of silence, ask what does *not* depend on your app being alive.

### When there is no room at all

A nearly full phone is common, and the way most code fails on it is unpleasant. The app downloads a new timetable, opens the old file for writing, which empties it, and then runs out of space halfway. The old timetable is gone, the new one is not there, and the phone is on a pier.

```swift
/// Replaces a file in one step: a reader finds the whole old version or the whole
/// new one, never a mixture. Returns false if it failed, and the old file is intact.
func replaceFile(at url: URL, with data: Data) -> Bool {
    do {
        try data.write(to: url, options: .atomic)
        return true
    } catch {
        return false                    // no room, or no such folder: tell the person
    }
}
```

The option `.atomic` writes the new contents to a separate file first and then puts it in the place of the old one. If there is no room, the first step fails and the old file is untouched. The price is that both copies must fit for a moment, so a replacement needs as much free space as the whole new file. For a timetable of 60 KB that is nothing. For a timetable with 40 MB of harbour photographs in the same file, it means that the times cannot be updated on a full phone because of the pictures. Keep the small thing the person needs in a file of its own.

Then decide what the app does with the `false`. The ferry app has an order: tickets first, then the timetable, then the purchase history, and pictures last. When a ticket cannot be stored, it deletes its own cached pictures and tries once more. If that fails too, it keeps the ticket on the screen, says "Your phone is full. Take a screenshot of this ticket now", and sends the e-mail. It is not elegant. It is honest about what the phone can still do.

## Privacy: the person holds the keys

Location, camera, microphone, photos, contacts and notifications all need the person's permission. The system shows the request, usually once; after a refusal, the only way back is through settings, which few people visit. Systems also offer partial answers: location only while the app is open, or only approximately; a few chosen photos instead of the whole library.

- **Ask in context.** Ask when the person tries the feature, after a sentence of your own explaining why. A request on first launch, before the person has seen anything, is the one most often refused.
- **Design the refusal first.** A food delivery app without location asks for a postcode. A photo app without library access offers the system's photo picker, which needs no permission.
- **Ask for the least that works.** "Nearest branch" needs approximate location, not the exact spot.
- **Keep data on the device unless the feature needs it on the server.** What is never sent cannot leak.

### Is "nearly there" near enough?

"Ask for the least that works" needs a way to find out what works. Both platforms let the person give an approximate position. On Android it is an area of about three square kilometres, so a circle with a radius of about one, and from Android 17 it grows where few people live. On iPhones the radius is typically about five kilometres, smaller in cities and over ten in the countryside, and it is refreshed only a few times an hour.

The ferry company is about to take over a line that calls at six small ports along a coast. The app wants to open on the nearest one. Is an approximate position enough? Try it on people scattered along the coast.

```swift
/// Tries `people` random places near a coast with a port every `spacing` km. The
/// phone reveals only a circle of `radius` km that holds the person. Returns how
/// often the port nearest to the circle's centre is the right one, and how often
/// the right one is among the nearest two.
func nearestPort(spacing: Double, radius: Double, people: Int, _ chance: inout Chance) -> (first: Double, firstTwo: Double) {
    let ports = (0..<6).map { Double($0) * spacing }
    func byDistance(_ x: Double, _ y: Double) -> [Int] {
        ports.indices.sorted { hypot(ports[$0] - x, y) < hypot(ports[$1] - x, y) }
    }
    var first = 0, two = 0
    for _ in 0..<people {
        let x = chance.fraction() * ports.last!, y = chance.fraction() * spacing / 2
        let angle = chance.fraction() * 2 * .pi, away = radius * chance.fraction().squareRoot()
        let guess = byDistance(x + away * cos(angle), y + away * sin(angle))
        let right = byDistance(x, y)[0]
        if guess[0] == right { first += 1 }
        if guess.prefix(2).contains(right) { two += 1 }
    }
    return (Double(first) / Double(people), Double(two) / Double(people))
}
```

| Distance between ports | Circle of 1 km | Circle of 5 km | Circle of 10 km |
| --- | --- | --- | --- |
| 5 km | 91.5% | 59.1% | 36.4% |
| 10 km | 95.8% | 78.9% | 59.1% |
| 20 km | 97.9% | 89.4% | 78.9% |
| 40 km | 98.9% | 94.7% | 89.4% |

Look along the diagonals: 5 km of distance with a 5 km circle gives the same 59.1 per cent as 10 with 10, and 78.9 appears twice as well. Only the distance *divided by the radius* counts, so one curve describes every case, and Figure 13 draws it. It also shows a second curve, for an app that offers the two nearest ports instead of choosing one.

![On the left, a circle whose centre is nearest to port C while the person inside it is nearest to port B. On the right, two curves against the distance between ports divided by the circle's radius: the first guess is right 59 per cent of the time at 1 and 79 per cent at 2, while the right port is among the nearest two always from 2 onwards](01-nearly-there.svg)
<p align="center">Figure 13: An approximate position picks the wrong port often, and almost never leaves it out of the first two</p>

From a ratio of 2 onwards, the right port was among the first two for every one of 100,000 people. That is no accident, and a short argument shows why. Measure everything along the coast, put the ports $s$ apart, and let the circle's radius be at most $s/2$. The person is at most $s/2$ from their nearest port, and the circle's centre is at most $s/2$ from the person. So the right port is at most $s$ from the centre. The centre lies between two neighbouring ports, or beyond the last two, and every other port is more than $s$ away from it. The right one is therefore one of those two.

So the ferry app does not need the exact position, and it does not need to guess either. It asks for the approximate one, shows two ports with their next departures, and lets the person choose with one tap. On phones with Android 17 there is a further possibility, a button provided by the system that gives an exact position once, when it is tapped, for a person who wants it. And without any position at all, the app opens on the port used last time, which for someone who lives there is right nearly every day.

The general habit is worth more than the result. Before you ask for something, write down the decision it feeds, and test that decision with the weaker version. A map that shows where *the boat* is needs no position from the person at all.

### What other people can see

Permissions protect the person from your app. The screen, the clipboard and the log can leak to others with nobody's permission.

**The picture in the app switcher.** When an app goes to the background, iOS takes a snapshot of its screen to show in the list of recent apps, and that picture stays there after the person has left. A banking app covers its screen before the snapshot is taken. On Android, a window can be marked as secure, which keeps it out of the recent-apps picture and also blocks screenshots. Should the ferry ticket have that mark? No, and the reason is a person at a pier: taking a screenshot of the ticket is what careful people do in case the app fails, and the mark would forbid it.

**A ticket that can be copied.** If screenshots are allowed, a ticket can be sent to a friend. The ferry's first idea was a code that changes every 30 seconds. It would stop screenshots, and it would also refuse people whose phone clock is wrong, and break the printed e-mail and the wallet. The company looked at the loss instead. A ticket is for a sailing on a day, and the scanner marks it as used, so the second copy is refused at the same gate a minute later. The fixed code stayed. A concert hall with ten gates and expensive seats would have decided differently.

**The clipboard.** A "Copy booking reference" button puts the reference where the next app may read it. Android has a flag that marks clipboard contents as sensitive so that the system hides them in its preview, and it shows a message when an app reads what another one copied. For a reference that opens a booking without a password, offer a share button instead, so that the person picks who gets it.

**The log.** While hunting a bug, someone prints the whole answer from the server, with the sign-in token inside. The line stays in the release, a crash report collects the last hundred lines, and the token ends up in a system that thirty people can read. Decide once which fields may be printed, and let the logging code drop everything else by default.

**A shared tablet.** Signing out has to delete the tickets, the saved place, the drafts and the cached answers, not only the token. The check is to sign out, turn on flight mode, sign in as someone else once the network is back, and look for the first person's name.

## What the app owns

The server owns the truth about shared things. The app owns what the person is doing right now: the half-written message, the scroll position, the photo that is still uploading. Losing that feels worse than a slow page.

Ask of each piece of data: if the app is closed this second, must it still be there when it opens again?

| Data | Where it lives | Why there |
| --- | --- | --- |
| Text being typed | Saved every few moments on the device | The person cannot type it again from memory |
| The list on screen | A local database, refreshed from the server | It shows at once on launch; the server keeps the truth |
| Whether a menu is open | Memory only | Nobody minds if it closes |
| Login token | The system's secure storage | It is a key to the account and must be encrypted |
| Downloaded pictures | A cache folder that the system may empty | They can be fetched again |

A second question sorts the rest: if the person deletes the app, or moves to a new phone, must the data come back? If yes, the device is not enough, and the data must live on the server or in the system backup. Drafts usually stay on the device. Bookmarks, settings that took effort to choose, and anything bought go to the server.

## Questions to start with

Each question earns its place by changing the design.

| Question | An answer that changes the design |
| --- | --- |
| Which phones and which versions of the system? | Supporting six-year-old phones rules out some newer features and means testing on a slow device |
| What must work with no network at all? | "Show my ticket offline" means downloading the ticket at purchase |
| How fresh does the data need to be? | Bus arrivals need seconds, so push or polling; a recipe can be a day old |
| What is the most common thing people do, and how many seconds may it take? | "Next ferry in three seconds from a cold start" decides what launch shows |
| Does it need the camera, location or notifications, and what if the person says no? | Without location, ask for a port by name |

Two more are worth asking when they apply. *Who else changes the same data?* A family sharing a list needs a sync design, as in Chapter 4. *What is sensitive?* Health and money change what you store, how you encrypt it and what may appear on a locked screen.

## Decide what "fast" means

People notice three things: how long until the app is usable, whether scrolling is smooth, and how soon a tap has an effect. At 60 frames per second, each frame has about 16 milliseconds. Work that takes longer belongs away from the main thread.

### Frames

The *main thread* draws the screen and handles touches. A 60 Hz screen gives it 1000 / 60 ≈ 16.7 ms per frame; a 120 Hz screen halves that to 8.3 ms. If the main thread is busy when a refresh comes, the old picture stays up, and the person sees a stutter.

### Swift
```swift
/// Screen refreshes the person never saw. A frame that takes 40 ms on a 60 Hz
/// screen covers three refresh slots, so two of them show nothing new.
func droppedFrames(_ frameMilliseconds: [Double], refreshRate: Double) -> Int {
    let budget = 1000 / refreshRate
    return frameMilliseconds.reduce(0) { dropped, ms in
        let slots = Int((ms / budget).rounded(.up))
        return dropped + max(0, slots - 1)
    }
}
```

Take three frames of 10, 20 and 40 ms. At 60 Hz the first fits, the second spills into one extra slot, and the third into two more: 0 + 1 + 2 = 3 dropped frames. At 120 Hz the same work drops 1 + 2 + 4 = 7, because even the 10 ms frame overruns an 8.3 ms budget. A faster screen is less forgiving, not more.

A count of dropped frames grows with the length of the scroll, so two recordings cannot be compared by it. A rate can. Add up the time by which frames came late and divide it by the time the movement should have taken.

```swift
/// Milliseconds of standstill in each second of movement: the time by which
/// frames came late, divided by the time the movement should have taken.
func hitchRate(_ frameMilliseconds: [Double], refreshRate: Double) -> Double {
    let slot = 1000 / refreshRate
    let late = Double(droppedFrames(frameMilliseconds, refreshRate: refreshRate)) * slot
    return late / (Double(frameMilliseconds.count) * slot / 1000)
}
```

A ten-second scroll in which two frames took 30 ms has a rate of 3.3 ms of standstill in every second. The same two late frames in a scroll of two seconds give 16.7. Apple calls this number the hitch rate, and its current guidance treats values up to about 10 as good. Google's store counts something coarser, slow frames of more than 16 ms and *frozen* ones of more than 700 ms. A single frozen frame of 715 ms on a 60 Hz screen is 42 refreshes in which nothing moved, and to the person holding the phone that is not a stutter. The app has stopped.

What takes too long? Decoding a photo is the classic case. A 12-megapixel picture is 4000 × 3000 pixels at 4 bytes each: 48 MB once decoded. Shown as a 100-point thumbnail on a screen with three pixels per point, it needs only 300 × 300 pixels, or 360 KB. Decode at the size you show, away from the main thread, and do the same with large JSON and disk reads.

### The main thread is a queue

Frames are half of what the main thread does. The other half is listening. A tap goes into the same queue as everything else and waits its turn, and a job that has begun is never interrupted for it.

```swift
/// How long a tap waits before the main thread looks at it, in milliseconds. The
/// thread takes one job at a time and never leaves one half done. A pending
/// touch or frame is served as soon as the running job ends.
func tapWait(at tap: Double, jobs: [(start: Double, ms: Double)]) -> Double {
    for job in jobs where job.start <= tap && tap < job.start + job.ms {
        return job.start + job.ms - tap
    }
    return 0
}

/// One long job, cut into slices of `slice` ms with one slice in each frame.
func slices(of work: Double, each slice: Double, refreshRate: Double) -> [(start: Double, ms: Double)] {
    let frame = 1000 / refreshRate
    let count = Int((work / slice).rounded(.up))
    return (0..<count).map { i in
        let ms = min(slice, work - Double(i) * slice)
        return (max(Double(i) * frame, Double(i) * slice), ms)
    }
}
```

The ferry's timetable for the whole season takes 240 ms to turn from JSON into something the app can use, on a mid-range phone. The number is illustrative, and the choice it forces is common. If that work runs on the main thread in one piece, a tap that lands 55 ms after it began waits 185 ms for a sign that anybody noticed. That is past the tenth of a second that feels instant.

An obvious repair is to cut the job into slices and run one slice in each frame. How thin should they be? Drawing takes time as well, say 5 ms for each frame, and that decides the answer.

| Slice | Slices | Longest wait for a tap | Work finished after | Frames dropped, 60 Hz | Frames dropped, 120 Hz |
| --- | --- | --- | --- | --- | --- |
| 240 ms, uncut | 1 | 240 ms | 240 ms | 14 | 29 |
| 48 ms | 5 | 48 ms | 240 ms | 15 | 30 |
| 24 ms | 10 | 24 ms | 240 ms | 10 | 30 |
| 12 ms | 20 | 12 ms | 329 ms | 20 | 40 |
| 10 ms | 24 | 10 ms | 393 ms | 0 | 24 |
| 6 ms | 40 | 6 ms | 656 ms | 0 | 40 |

The fourth row is the trap. A slice of 12 ms fits into a frame of 16.7 ms, so it looks safe. With 5 ms of drawing it makes 17, and *every* frame is late. It drops more frames than doing the whole job at once. Going down to 10 ms cures it, on a 60 Hz screen. On a 120 Hz screen the frame is 8.3 ms long, and the same slices are wrong again; slices of 3 ms would do there, eighty of them, and the work would take 661 ms.

Slicing, then, is fragile. It depends on the screen, on the speed of the phone and on whatever else is drawn. Figure 14 shows it next to the alternative.

![Three time lines. In the first, one block of 240 milliseconds makes a tap at 55 wait 185. In the second, 24 slices of 10 milliseconds let the same tap wait 5 but end at 393. In the third, the work runs on another thread and only two short blocks touch the main thread](01-main-queue.svg)
<p align="center">Figure 14: A long job on the main thread, cut into slices, and moved away</p>

Moving the job to another thread leaves two short visits to the main one, to start it and to show the result. That is nearly always the better answer, and it brings three questions that slicing did not have. *Is the person still there?* The result may arrive after they have left the screen, so it must be possible to throw it away. *Who may touch the data meanwhile?* Give the other thread its own copy and take a finished value back, instead of letting both work on one object. *How big is the second visit?* If the result is a list of 2,000 rows and the main thread compares them one by one with the old list, the 240 ms have moved and not disappeared. Do the comparison over there too, and bring back only the changes.

### Launch

A *cold start* begins from nothing; a *warm start* resumes a suspended app. Measure cold starts, because after Fact two they are common, and aim for the first useful screen in about a second on a mid-range phone. The system stops an app that takes far too long to launch, so a launch that waits for the network can turn a slow signal into a crash. Read the last screen from the device, set up analytics after the first frame, and never block on a request.

"Never block on a request" sounds like advice that nobody needs. Here is how the ferry app came to break it. The launch was never designed. Each line was added by a different person for a good reason: analytics, crash reports, a call that fetches the switches for new features, a database. The functions from the section on waiting requests describe it well, because the main thread is one more thing that steps must wait for. The times are illustrative, for one mid-range phone.

```swift
/// The ferry app's launch as it was found, and as it was left. Times are for one
/// mid-range phone and are invented.
let launchBefore = [
    Step(name: "start the process", ms: 220, onMain: true),
    Step(name: "analytics", ms: 140, after: ["start the process"], onMain: true),
    Step(name: "crash reports", ms: 45, after: ["start the process"], onMain: true),
    Step(name: "fetch switches", ms: 900, after: ["start the process"], onMain: true),
    Step(name: "open the database", ms: 160, after: ["fetch switches"], onMain: true),
    Step(name: "read all sailings", ms: 310, after: ["open the database"], onMain: true),
    Step(name: "draw", ms: 90, after: ["read all sailings"], onMain: true),
]
let launchAfter = [
    Step(name: "start the process", ms: 220, onMain: true),
    Step(name: "crash reports", ms: 45, after: ["start the process"], onMain: true),
    Step(name: "stored switches", ms: 5, after: ["start the process"], onMain: true),
    Step(name: "read the front page", ms: 12, after: ["start the process"]),
    Step(name: "draw", ms: 90, after: ["read the front page", "stored switches"], onMain: true),
    Step(name: "analytics", ms: 140, after: ["draw"]),
    Step(name: "fetch switches", ms: 900, after: ["draw"]),
    Step(name: "open the database", ms: 160, after: ["draw"]),
]
```

![Two charts of launch work. Before: seven steps follow one another on the main thread and the first picture is drawn at 1,865 milliseconds, with a 900 millisecond fetch of switches in the middle. After: four short steps and the picture is drawn at 360 milliseconds, while the rest runs later off the main thread](01-launch.svg)
<p align="center">Figure 15: The same launch, as it had grown and after an afternoon of moving things</p>

Before, the first picture appeared after 1,865 ms. After, it appears at 360, as Figure 15 shows. Nothing was made faster. Three questions did all the work, put to each step in turn.

*Does the first picture need it?* Analytics does not. The switches do not either, or rather, it needs *some* values for them, and the ones stored last time will do. New values are fetched afterwards and take effect at the next launch. That has a second advantage: a feature never changes under the person's fingers while they are using it.

*Does it need all of it?* The first screen shows today's ticket and the next few departures. To get them, the old code opened the database and read a season of sailings. The new code keeps a small file with exactly what the first screen shows, about 3 KB, and writes it again whenever any of it changes. Reading it takes 12 ms, off the main thread, while the crash reporter starts.

*What if it goes wrong?* The crash reporter stays at the front, although it costs 45 ms before the first picture, because the crashes it must see include those that happen during launch.

The gain is larger where it matters more. On the oldest phone the company supports, suppose everything runs two and a half times slower, apart from the fetch, which waits for the network. The old launch takes 3.3 seconds there and the new one 0.9. Google's developer pages call a cold start excessive at five seconds. They split the other kind in two: a warm start, where the screen has to be built again, is excessive at two seconds, and a hot one, where it is only brought forward, at one and a half. Treat those as the level at which something is badly wrong. A person at a gate gives up much earlier.

Two warnings about measuring. "Launched" can mean that the first picture is drawn or that the content is there, and an app that shows an empty frame at 200 ms has gained nothing. Both platforms let you mark the second moment yourself, and that is the one to report. And iOS may prepare a process ahead of time, before the person taps the icon, and then leave it waiting. A home-made stopwatch that starts with the process reports a launch of several minutes for such a phone. Use the platform's own measurements, which know about it.

### Taps: answer at once

A tap should change something on screen at once, even if the real work takes a while. If the server later says no, put it back and explain. This *optimistic update* is a promise you might break, so the code must remember what the server last agreed to.

### Swift
```swift
/// A yes-or-no value, such as "saved to favourites", that changes on screen
/// at once and goes back if the server refuses.
struct OptimisticFlag {
    private(set) var confirmed: Bool   // what the server last agreed to
    private(set) var shown: Bool       // what the screen shows now
    private var waitingFor: Int?       // the newest request still in flight
    private var confirmedBy = 0        // the request behind `confirmed`
    private var lastRequest = 0

    init(_ value: Bool) {
        confirmed = value
        shown = value
    }

    /// The person tapped. Returns the request to send.
    mutating func tap() -> (id: Int, wanted: Bool) {
        shown.toggle()
        lastRequest += 1
        waitingFor = lastRequest
        return (lastRequest, shown)
    }

    mutating func serverAgreed(_ id: Int, value: Bool) {
        guard id > confirmedBy else { return }       // older than an answer already used
        confirmed = value
        confirmedBy = id
        if waitingFor == id {
            waitingFor = nil
            shown = value
        }
    }

    /// Returns true when the screen had to change back, so the app can say why.
    mutating func serverRefused(_ id: Int) -> Bool {
        guard waitingFor == id else { return false }  // a newer tap has taken over
        waitingFor = nil
        let changed = shown != confirmed
        shown = confirmed
        return changed
    }
}
```

Two values do the work. `shown` is what the person sees; `confirmed` is what the server has agreed to. The interesting cases come from quick double taps. Suppose a recipe is not saved, and the person taps the heart twice in a second:

| Step | `shown` | `confirmed` | Waiting for |
| --- | --- | --- | --- |
| Start | off | off | nothing |
| Tap: request 1 wants on | on | off | 1 |
| Tap: request 2 wants off | off | off | 2 |
| Server agrees to 1 | off | on | 2 |
| Server refuses 2 | on | on | nothing |

When request 1 succeeds, the screen stays "off", because only the newest request may move it. When request 2 is refused, the screen falls back to what the server last agreed to: "on". The `confirmedBy` check handles answers out of order: once the answer to request 2 is used, a late answer to request 1 changes nothing. This assumes the server handles one person's requests in order; Chapter 4 deals with servers that cannot promise that.

Not every action should be optimistic.

| Action | Optimistic? | Why |
| --- | --- | --- |
| Save to favourites, like, mark as read | Yes | Cheap to undo and rarely refused |
| Send a chat message | Yes, with a "sending" mark | The person sees it is not delivered yet |
| Pay for a ticket | No | Showing "paid" and then taking it back destroys trust; show progress instead |
| Delete an account | No | It cannot be undone; confirm, then wait for the server |

## What a phone gives you back

So far the phone has been a list of troubles. It also has things that no server and few laptops have, and a design that only defends itself misses them.

It is there. The phone is with its owner on the pier, in the kitchen and at two in the morning, so an app can be useful at the moment something happens instead of afterwards. Most of the queue at the ferry's ticket window disappeared because of this one fact. The window stayed open, for people without a phone.

It knows who is holding it. The phone checks a face or a finger in hardware that your app cannot look into, and tells you yes or no. A person who would never remember a password for a ferry can prove who they are in a second. Your server never sees the finger, only the signature of a key that the phone releases after the check.

It senses. A camera reads a code faster than a person types a reference. Movement, pressure and position answer questions the person would otherwise have to be asked. Each of these costs battery and trust, and the section on permissions applies to all of them.

It computes. A recent phone is quicker than many a small rented server, it is idle most of the day, and somebody else pays for its electricity. Work that uses only the person's own data, such as sorting their photographs or searching their messages, can be done on the phone, for nothing, without a signal, and without anyone's data leaving it. When 8,000 people each search their own hundred tickets on their own phone, the company's server does not notice.

And it can speak first. A message about a delay reaches the person before they leave home. This is the most powerful thing on the list and the easiest to ruin; Chapter 7 is about earning it.

A useful exercise when a design is nearly finished is to go through these five and ask what each could remove. In the ferry app, the camera removed typing, the hardware check removed the password, and the phone's own storage removed most of the load on the server.

## Putting it together: an island ferry app

A small ferry company runs four crossings a day to an island. Its app shows the timetable, sells tickets, shows the ticket at the gangway and warns of delays. Every fact in this chapter shapes it.

**The network.** The pier has weak coverage, and halfway across there is none. Tickets are downloaded at purchase, as a code the gangway scanner can read with no network on either side. The timetable is stored with the time it was fetched, and the app says "timetable as of 08:10" when it cannot refresh.

**Being stopped.** Paying sends the person to their bank's app, and the ferry app may be removed meanwhile. Before leaving, it saves the purchase's identifier. On every launch it looks for an unfinished purchase and asks the server what happened to it: paid, failed or still waiting.

**The battery.** The app does not poll for delays. The server sends a push notification to people with a ticket for a delayed crossing, and the app refreshes the timetable only when opened.

**Slow updates.** The ticket code is read by scanners the company replaces every few years, so its format is fixed and versioned. Fares come from the server, so a price change needs no release, and a server switch can turn off buying in the app if payments go wrong.

**Attention.** At the gangway, the person has a bag in one hand and a queue behind them. Opening the app goes straight to today's ticket, even with no signal, with the screen brightness turned up.

**Storage and privacy.** Tickets live in the support folder, never the cache. Location is asked for only when the person taps "nearest port", and only approximately; without it, they pick from a list of two ports.

### One Saturday

To see these choices work together, follow one phone for a day in August. The person is called Ida, the phone is four years old, and the day is invented.

**07:50.** Ida opens the app at home, on Wi-Fi, for the first time since Tuesday. It starts from nothing, as it nearly always does on her phone. The small file for the first screen is read, and Tuesday's timetable is there in under a second with its age beside it. Then the new one arrives, with a change: the 14:30 will leave at 14:45.

**07:52.** She buys two tickets for the 14:45. The identifier P-1 goes to storage, the server is told, and her bank's app opens and asks for her face. The ferry app is removed at this point. The bank's app was heavy, and a video had been playing before.

**07:53.** She approves and is sent back. The ferry app starts from nothing for the second time in three minutes. It finds P-1 in its list, the link brings P-1 as well, both go through one door, and one question goes to the server. Paid. The ticket is written with an atomic write, the front page is rewritten to show it, and P-1 leaves the list. Ida saw "Paying" and then the ticket.

**13:40.** She walks to the harbour with her daughter, taking photographs. The phone drops from Wi-Fi to the mobile network and later to almost nothing. The ferry app is not running and does not need to be.

**14:10.** A silent change on the server: the 14:45 has moved to pier 2. A notification goes out to everyone with a ticket for it. Ida's phone has one bar and receives it nine minutes later.

**14:31.** At the gate, in full sun. She takes out the phone with one hand and taps the notification. The app opens on the ticket: black on white, the brightness up, "14:45" in digits she can read at arm's length, "PIER 2" beneath them. The refresh that started with it hears nothing for five seconds and tries once more. After ten seconds it stops and says that the timetable is from this morning; the change of pier came inside the message. She has not looked at any of it. The scanner beeps.

**14:33.** The person behind her has a screenshot, because his phone is full and the app told him to take one. The scanner reads it just as well.

**15:05.** Halfway across there is no signal at all. Her daughter wants to know when the last boat goes back. The timetable is on the phone.

Count what the network did for Ida at the harbour: one short message, nine minutes late. Everything else she needed there had been fetched at breakfast. Most of the design work in this chapter goes into arranging that.

## Case: a stopwatch at a swimming gala

A swimming club times its junior races with volunteers. Until now that meant stopwatches, a clipboard and an hour of typing in the evening. The coach asks for an app. Here is the opening of the conversation, with an interviewer playing the coach.

**Candidate:** Before I ask what it should do: is there a signal in the hall?

**Interviewer:** Under a steel roof, next to a pool? No. There is Wi-Fi in the entrance, for the café.

**Candidate:** Then nothing in the race may need a network. How many people time one race?

**Interviewer:** One at the finishing wall. They press at the start signal and once more for each child who touches. There are 40 races in a morning, and the longest takes about ten minutes.

**Candidate:** How exact must it be?

**Interviewer:** It is a thumb on a button. A tenth of a second is flattering.

Read against the five facts, this app is unusual. The network does not matter, there is no shared data, and a slow update is no problem in a club of thirty volunteers. One fact dominates everything: the app can be stopped at any time, and here time itself is the data. The volunteer starts a race, a call comes in, they look up the next race in an e-mail, and the race goes on.

The first version was written like this:

```text
every 0.1 seconds:
    elapsed = elapsed + 0.1
    show elapsed
```

It worked on the desk. By the pool, a volunteer left the app for forty seconds in a race, and when they came back the clock had lost exactly that. A suspended app runs no code, so nobody was counting. Even in front of the person it drifted, because "every 0.1 seconds" is a request and not a promise, and each late tick was lost.

The repair is to stop counting. A stopwatch needs one fact, the moment of the start. Everything else is a subtraction.

```swift
/// A stopwatch for one race. It keeps no running count, only the moments that
/// matter, so an hour without the app costs it nothing. Times are milliseconds
/// on the phone's own running clock, which nobody can set.
struct RaceClock: Codable, Equatable {
    private(set) var gun: Int?
    private(set) var taps: [Int] = []               // every tap at the wall, in order

    mutating func start(at now: Int) { if gun == nil { gun = now } }

    mutating func wall(at now: Int) { if let gun, now > gun { taps.append(now) } }

    /// What the screen shows, worked out afresh each time it is drawn. Nil means
    /// that the running clock began again: the phone was restarted mid-race.
    func shown(at now: Int) -> String? {
        guard let gun else { return RaceClock.text(0) }
        return now < gun ? nil : RaceClock.text(now - gun)
    }

    var times: [String] { taps.map { RaceClock.text($0 - gun!) } }

    /// Tenths only: a thumb is not worth hundredths.
    static func text(_ ms: Int) -> String {
        let tenths = ms / 100
        return "\(tenths / 600):\(tenths % 600 / 100)\(tenths % 100 / 10).\(tenths % 10)"
    }
}
```

There is no timer in it. The screen may redraw ten times a second or not at all for an hour, and the answer is the same. After every tap the whole value is written to storage, which is easy because it is tiny: a race with five finishers is 64 bytes. If the system removes the app in the middle of the race, the next launch reads the file and goes on.

| Moment | Running clock | Stored | Screen |
| --- | --- | --- | --- |
| Start signal | 5,200,000 | gun = 5,200,000 | 0:00.0 |
| Pressed again by a nervous thumb | 5,200,900 | unchanged | 0:00.9 |
| Leaves for an e-mail; the app is removed | | unchanged | |
| Comes back, the app starts from nothing | 5,261,440 | read back | 1:01.4 |
| First child touches | 5,294,310 | one tap | 1:34.3 |
| Two touch together | 5,295,020 and 5,295,040 | three taps | 1:35.0 twice |

Which clock is it? Not the one on the lock screen. That one can jump when the phone corrects itself, by a second or by an hour. Phones have another that only counts upwards, for as long as the phone is running, and nobody can set it. There are two variants on each platform, and choosing the wrong one brings the first bug back: one of them pauses while the phone sleeps. Android's `elapsedRealtime` goes on counting in sleep and `uptimeMillis` does not. On iPhones, `mach_continuous_time` goes on and `mach_absolute_time` does not. A phone that is locked in a pocket for part of a race needs the first of each pair.

There is a second trap for Swift programmers. The language has a `ContinuousClock` of its own, which also goes on in sleep and looks like the obvious choice. Its documentation says that its moments can be compared only within one run of the program. That is enough for measuring how long a function takes. The start of a race has to outlive the program, which is the whole point of storing it, so the stopwatch reads the system's clock instead.

If the phone is restarted during a race, the running clock begins again. `shown` returns `nil` when the present is earlier than the start, and the app says "This phone was restarted. Use the paper times for this race." The test is not perfect. If the phone had itself been switched on only a minute before the race, the new count overtakes the old one within a minute. A stricter version also stores the difference between the two clocks, which changes at a restart. Ten minutes of thought about a case that may never come, for a feature whose whole purpose is to be trusted, is a fair price.

The rest of the design comes from the place. Wet fingers do odd things on glass, so the button for a touch is the entire lower half of the screen, and there is no way to delete a time by a swipe. Somebody asked for the volume buttons, which can be felt without looking. Apple's review rules reject apps that change what the volume and silence switches do, so that idea ended there. The screen is kept on during a race and only then, with the setting that each platform has for it, since a morning at full brightness would empty the battery. Times are shown in tenths, because hundredths from a thumb would be decoration.

And the results? The coach expected accounts and a server. The volunteers' phones each hold a file of times for their races, and at the end of the morning the app offers to share it, with whatever the person uses to share things. There is one person who needs it. A server would have needed a sign-in in a hall without a signal, a privacy notice for the names of children, and someone to run it. The right size for this system is one phone, a file and a "Share" button.

## Case: market prices on small phones

A farmers' cooperative publishes the prices paid at 14 markets for 36 kinds of produce, every morning at five. About 2,300 farmers decide by them where to drive. Most of their phones are cheap and several years old, with little free storage. Data is prepaid, bought in small amounts, and often switched off. The numbers here and below are illustrative, except for the sizes of the messages, which were measured on a made-up table of that shape.

The first design was generous: an answer in JSON with everything about every price, and a photograph of each product. An engineer looked at the answer, found 91,050 bytes for 504 numbers, and saw an opportunity. Yesterday's prices are on the phone already, and on a typical day only about a quarter of them change. So send the changes.

```swift
let goodCodes = Array("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")

/// Only the prices that changed, one line for each market: its number, then a
/// letter for each good and the difference. Both sides already hold yesterday's
/// table and the two lists of names.
func priceNews(from old: [[Int]], to new: [[Int]]) -> String {
    new.indices.compactMap { market in
        let changes = new[market].indices.compactMap { good -> String? in
            let step = new[market][good] - old[market][good]
            return step == 0 ? nil : "\(goodCodes[good])\(step)"
        }
        return changes.isEmpty ? nil : "\(market):" + changes.joined()
    }.joined(separator: "\n")
}

/// Puts the news on top of yesterday's table.
func applying(_ news: String, to old: [[Int]]) -> [[Int]] {
    var prices = old
    for line in news.split(separator: "\n") {
        let parts = line.split(separator: ":")
        let market = Int(parts[0])!
        var rest = parts[1]
        while let code = rest.popFirst() {
            let step = rest.prefix { $0 == "-" || $0.isNumber }
            prices[market][goodCodes.firstIndex(of: code)!] += Int(step)!
            rest = rest.dropFirst(step.count)
        }
    }
    return prices
}
```

For the made-up day, 120 of the 504 prices had changed, and the news was 413 bytes. It begins like this, market by market:

```text
0:A11B-2H4J18K11O4P-4V-19j10
1:D16H5P-14S5Y-11a7h19j-15
```

From 91,050 bytes to 413 is a factor of 220, and it is the sort of result that gets presented in a meeting. Then someone asked what the phone really receives. Every web server can compress its answers, and a table that repeats "marketName" 504 times compresses extremely well. Compressed, the original JSON is about 3,580 bytes, and the clever format about 310. The saving is 3.3 KB a day.

Now put that beside the rest of what the app costs a farmer.

| What | Size | How often |
| --- | --- | --- |
| Prices as compressed JSON | 3.6 KB | Daily |
| Prices as the compact news | 0.3 KB | Daily |
| Setting up a secure connection | A few KB | Each time |
| Photographs of 36 products | 1.4 MB | Once |
| One update of the app | 48 MB | Every month |

A single update weighs as much as the clever format saves in forty years. The team had been polishing the smallest number in the table because it was the one that looked like a programming problem.

So the work went elsewhere. The app shrank from 48 MB to 9, mostly by removing a mapping library that drew one map and a set of fonts nobody could tell apart. Updates came every three months instead of monthly, with the prices and the list of markets as data that needs no new version. The photographs were made for the size at which they are shown, 180 KB for all of them, and are fetched once, on Wi-Fi if there is any. For the daily prices, the plain JSON stayed. It can be read by a person looking for a fault, it does not go wrong if a day is missed, and compression had already done the work.

The compact news had one more chance. At 413 characters it fits into three text messages, and text messages reach phones whose data is switched off. Could the app read the messages and update its table? It could be written, but Google's store keeps the permission to read text messages for apps whose core purpose needs it, chiefly the one the person has chosen for messaging, and a price list is not among them. The idea still led to the most useful feature of the project. A farmer chooses up to three products and receives one message each morning *in words*: "Tomatoes: Hill Market 46 (up 3), Lower Town 41." It needs no app at all, so it also reaches the neighbours whose phones cannot run one.

What else did these phones change?

**Old numbers are dangerous.** People act on a price, and the phone may not have been online for three days. The screen shows the day of the prices in the largest type, "Monday's prices", and after two days it turns the numbers grey and says "old" beside each. That is the opposite of the ferry's timetable, where the old copy is usually still right.

**The person has asked for less.** Both platforms have a setting by which a person limits data in the background. The app respects it, and it also has its own switch, "Fetch only when I open the app", because on a prepaid phone every kilobyte is a purchase.

**Memory is small.** On a phone with little memory, the 1.5 GB columns of the ferry experiment are everyday life. The app keeps a few megabytes when it leaves the screen and expects to start from nothing each time. It draws its list from the stored table in one step.

**Phones are shared.** A household may have one. There is no account, since nothing in the app is personal except the three chosen products.

The lesson the team wrote down was about method. They now measure the total a person pays in a month, in megabytes and in money, before anybody improves a format.

## Case: cue lights in a theatre

In a theatre, the stage manager says when things happen: a curtain, a sound, a piece of scenery that flies up. The crew see small lamps, red for "stand by" and green for "go". The cables are old, and the technical director asks for an app: nine crew members, their own phones, one tablet that turns them green.

It is a tempting job. The first question decides most of it: *what happens if a "go" does not arrive?* For a sound effect, the audience notices nothing. For the platform that rises through the floor with an actor on it, and for the wall that comes down where the dancers have just left, somebody could be hurt.

Put a number on "does not arrive". Say that a message over the building's Wi-Fi reaches a phone within a fifth of a second 99.9 per cent of the time, which would be a good result in a full house with 600 other phones. A show has 180 cues. The chance that at least one is late or lost for a given crew member is $1 - 0.999^{180}$, about 16 per cent. All nine phones together receive 1,620 messages, and the chance of a clean evening is 20 per cent. Improve the network until only one message in ten thousand is late, and it still happens in 15 per cent of performances.

The other facts make it worse. A phone in a pocket has a suspended app, and a push message to wake it has no promised time of arrival. A phone that is kept awake for a three-hour show in the dark must be dim, and people will turn the screen off by accident. Someone's battery is at 20 per cent before the interval. Somebody's system decides to install an update.

So the answer for the dangerous cues was no. It took one page, and it was written with the same care as a design: what was asked for, the calculation above, and the recommendation to renew the lamps and cables for anything that moves above or beneath people. An engineer who can say "a phone is the wrong device for this, and here is the arithmetic" has saved more than any feature is worth.

That was half of the answer. The conversation about cues had shown what the crew also struggled with: a paper list of 180 cues that changes until the first night, notes about who helps with which costume, and a manager who cannot see whether people are in place. For those a phone is good. The system that was built has two parts.

The first is a cue list on everyone's own phone. It is fetched at each rehearsal, readable without a network, dark, with the next cue in large letters. If it fails, there is the paper.

The second replaces the shout of "Is everyone ready?". On the tablet, each crew member has a square that turns solid when they press "in place" for the coming cue. Here the design turns the weakness of the network into something visible. The tablet does not assume that a message has arrived. It shows a square as solid only when the answer from that phone has come back, and it lets it fade when nothing has been heard for five seconds. A lost message then looks like "not ready", the stage manager uses the headset as before, and nothing moves. A failure that shows itself as caution is one that people can work with.

For this second part the theatre bought nine phones of its own, and that changed the facts themselves. It is worth seeing how many of them depend on the phone belonging to someone else.

| Fact | On a person's phone | On a phone the theatre owns and manages |
| --- | --- | --- |
| The network comes and goes | Any network, anywhere | Its own Wi-Fi with one access point backstage; still radio, still not certain |
| Stopped at any time | Competes with fifty apps | Locked to one app, which stays on the screen |
| The battery is shared | Whatever is left | On a charger between shows, checked at the half-hour call |
| Slow to fix | Weeks, and never for some | An administrator can have the update installed as soon as it is published |
| Attention is short | Yes | Yes, and in the dark |

Locking a device to one app needs a device that is formally managed. Apple calls the mode Single App Mode and requires the device to be supervised. Android calls it lock task mode, and only apps that the organisation's management software has listed can use it properly. In the same way, Android's managed store normally waits until a phone is charging, on Wi-Fi and not in use before it updates an app, and has a high-priority setting that does not wait. None of this can be done to phones that belong to other people, and none of it should be.

In an interview, the question "Whose phones are they?" is therefore one of the most powerful you can ask. It can turn three of the five facts off.

## Three things that went wrong

All three stories are invented. Each is told in the order in which the people involved learned things, because the wrong turns are the useful part.

### The server that was slow and not down

This happened in the ferry app before its launch was reorganised, when it still fetched its switches before drawing anything. On a Sunday in August, a change to the switches service made one database query slow. The service went on answering, correctly, after about 25 seconds.

```text
09:04  slow query goes live; the service's dashboard is green: no errors
09:20  first e-mail: "app crashes when I open it"
09:40  eleven e-mails, all from iPhones; the crash reports show nothing new
10:05  belief: a bad update of the system. Someone asks for a list of phone models
10:30  an Android phone in the office: white screen, then "isn't responding"
10:34  the same phone in flight mode: opens at once
11:12  the query is found and undone
11:24  last e-mail
```

Figure 16 shows what people saw. On iPhones, the system ends an app that takes too long to show its first screen. Apple does not promise a number, but a report in its own documentation shows an app stopped after just under 20 seconds, and that is about what happened here. On Android the clock is a different one: when the main thread leaves a tap unanswered for five seconds, the system tells the person that the app is not responding and offers to close it.

![Three launches against a server that answers after 25 seconds. The iPhone app shows a white screen and is ended by the system at about 20 seconds. The Android app ignores a tap at 2 seconds, and 5 seconds later the system offers to close it. The repaired app shows the ticket at once and gives up on the fetch after 3 seconds](01-slow-server.svg)
<p align="center">Figure 16: One slow answer, three launches</p>

Two dashboards were green and both were telling the truth. The service had no errors, since a slow answer is still an answer. The crash tool had no crashes, because it lives inside the app and records failures it can see from there. An app that is ended from outside runs no more code to report anything. The evidence was with the platforms, which record such endings and hand them to the app at a later launch, and nobody had ever read them.

The clue came at 10:34, and it is worth remembering as a test: **the app that worked with no network failed with a slow one.** Code usually has a path for "offline". It seldom has one for "eventually".

Afterwards the switches were stored and read from the phone at launch, the fetch moved behind the first picture with a limit of three seconds, and the endings reported by the system were added to the weekly numbers. One more thing changed in how releases are tested. The team keeps a small server that waits 30 seconds before every answer, and each release is opened against it once. It takes a minute.

### Noon at the gate

The crew scan tickets with company phones. In the third week of July, boarding took four times as long as usual on three days out of five. The scanning app had been updated the week before, so the update was the suspect, and on Wednesday evening the old version was put back. On Thursday boarding was quick. The case was closed, and a note went to the developers about testing.

On Friday it was slow again.

A crew member solved it by saying that the phone was "too hot to hold, like the railing". The slow days were the sunny ones. Tuesday and Thursday had been cloudy. The scanning screen kept the camera running from the first passenger to the last, twenty minutes at full brightness in direct sun, in a black rubber case. Phones protect themselves from heat. Apple says that its phones are meant for surroundings between 0 and 35 °C, and that a phone that is too warm may dim its screen, slow down and switch off parts of the camera. The code was fine, and it was running on a phone that was slowing itself down.

The investigation had been misled by a coincidence: the repair and the cloud came on the same day. One question would have avoided it, "Was it slow on *every* day with the new version?", and the answer, no on Tuesday, was already in the crew's notes.

The new screen turns the camera on only while a finger is on the button. Each scan stores the phone's own heat level, which both platforms report, next to the time it took, so that the two can be compared. The gate got a small awning and a second phone in the shade that is swapped in every ten minutes. And the paper list went back into the box, for the days on which all of this is not enough.

### The boat that left at half past one

Two passengers complained that the app had shown 13:30 for a boat that left at 14:30. The server's log said that it had sent the right time. The departure was stored correctly as a moment in time, 13:30 by the world's common clock, which is half past two in a British summer. The app received it and showed it in the zone of the phone.

The passengers had arrived the day before on a cruise from another country, and their phones were set by hand to ship's time. To the app that was a perfectly good time zone. They waited an hour on the quay. Someone whose phone was wrong in the other direction would have missed the boat.

The mistake is to think of a time zone as a property of the reader. A meeting on the telephone happens in each person's own time. A ferry leaves in the time *of the harbour*, whoever is looking and wherever they are. The repair was a field: the server now sends the name of the zone with each port, and the app shows the departure in that zone. If the phone is set to a different one, the words "harbour time" appear beside it.

This is one more way in which a phone belongs to somebody else. Its language, its zone, its 12-hour clock, the size of its letters, the direction in which its text runs and the names of its days are all chosen by the owner. Every one of them is an input to your code. The team now has a list of eight such settings, and each release is opened once with all of them set to something unusual.

## Trying it on phones people own

Nobody can test on every phone. A small company can afford perhaps five in a drawer, and the question is which.

The obvious choice is the five most common models, and it is a poor one, because common phones resemble each other. A fault lives in a *property*: the oldest system you support, a small memory, a narrow screen. So list the properties, and choose phones to cover them.

```swift
/// A kind of phone in use: its share of visits, and what is special about it.
struct PhoneKind {
    let name: String
    let share: Double
    let traits: Set<String>
}

/// Chooses phones for the test drawer. Each choice adds the phone whose new
/// traits touch the most visits; ties go to the more common phone.
func pickPhones(_ kinds: [PhoneKind], _ count: Int) -> [String] {
    func visits(with trait: String) -> Double {
        kinds.filter { $0.traits.contains(trait) }.reduce(0) { $0 + $1.share }
    }
    var picked: [String] = [], covered: Set<String> = []
    for _ in 0..<min(count, kinds.count) {
        let next = kinds.filter { !picked.contains($0.name) }.max { a, b in
            let gain = { (k: PhoneKind) in k.traits.subtracting(covered).reduce(0) { $0 + visits(with: $1) } }
            return (gain(a), a.share) < (gain(b), b.share)
        }!
        picked.append(next.name)
        covered.formUnion(next.traits)
    }
    return picked
}
```

```swift
/// What the ferry company's visitors use. The last 6 per cent are spread over
/// many models. The shares and traits are invented.
let visitors = [
    PhoneKind(name: "A, new flagship", share: 0.21, traits: ["latest system", "large memory", "fast screen"]),
    PhoneKind(name: "B, last year's flagship", share: 0.17, traits: ["latest system", "large memory", "fast screen"]),
    PhoneKind(name: "C, popular mid-range", share: 0.15, traits: ["latest system", "medium memory", "tall screen"]),
    PhoneKind(name: "D, three-year-old flagship", share: 0.13, traits: ["system two back", "large memory"]),
    PhoneKind(name: "E, small old phone", share: 0.09, traits: ["system two back", "medium memory", "small screen"]),
    PhoneKind(name: "F, cheap phone", share: 0.08, traits: ["system two back", "small memory", "tall screen"]),
    PhoneKind(name: "G, oldest supported", share: 0.05, traits: ["oldest system", "small memory", "small screen"]),
    PhoneKind(name: "H, tablet", share: 0.04, traits: ["latest system", "medium memory", "wide screen"]),
    PhoneKind(name: "I, folding phone", share: 0.02, traits: ["latest system", "large memory", "changes shape"]),
]
```

`pickPhones(visitors, 5)` answers A, E, F, G and H. It skips B, D and C, three of the four most popular models, because after A they add little that is new. To compare the two choices, count the visits from phones *all* of whose properties are somewhere in the drawer:

| Phones in the drawer | The most common ones | Chosen by properties |
| --- | --- | --- |
| 1 | 38% | 38% |
| 2 | 38% | 60% |
| 3 | 53% | 83% |
| 4 | 66% | 88% |
| 5 | 75% | 92% |

The second most common phone adds nothing at all. The small old one, with 9 per cent of visits, brings the total from 38 to 60.

The method has a weakness you should know: it treats properties as independent. A fault that needs a small memory *and* a tall screen is found only if one phone has both. So the drawer is a start, and the numbers from real use, later in this chapter, are the other half.

### A walk of ten minutes

Most of what this chapter describes cannot be seen at a desk. Once for each release, somebody at the ferry company takes the cheapest phone in the drawer and goes for a walk with a card in their hand.

| Where | Do this | Watch for |
| --- | --- | --- |
| At the desk, on Wi-Fi | Open the app from nothing and start buying a ticket | Seconds until the ticket or timetable is readable |
| Through the front door | Continue, without pausing, as the Wi-Fi fades | A screen that hangs, or an error that says nothing |
| In the lift | Tap "refresh", then lock the phone | What it says when the doors open again |
| In the street, in the sun | Read the departure time at arm's length | Anything you have to guess |
| In the bank's app | Approve, with a camera and a game opened in between | Whether the purchase is found again |
| On the way back, one hand only | Open the ticket with the thumb | Buttons at the top that cannot be reached |

It has found more than any script the team owns, and for a dull reason: a script checks what somebody thought of.

### Removing the app on purpose

The system removes an app when it needs the memory, and a test cannot wait for that. On Android, a command removes the process in the way the system would, if the app is in the background. The word `kill` is the one you want.

```text
press the home button first, then:
adb shell am kill com.example.ferry          removed as the system does it
reopen from the list of recent apps          the saved place should be back

adb shell am force-stop com.example.ferry    not the same: the saved place is thrown away
```

On iOS, put the app in the background and then stop it from Xcode. Swiping it away in the app switcher tests something else on both platforms, a person's wish for a clean start. Android's developer option "Don't keep activities" is a third thing: it destroys each screen as you leave it, but the process stays, so everything held in global memory survives and hides the very faults you are looking for.

For the ferry app, the script removes it at each circle of Figure 6 and compares what appears with the word in the figure. Seven stops take about ten minutes by hand, and the purchase code changes perhaps four times a year.

## Before and after the release

### What the first version must already contain

Most things can be added later. A few cannot, because their whole purpose is to help phones that never got the later version. They cost a day in version 1.0, and no amount of money afterwards.

| In version 1.0 | Because later |
| --- | --- |
| The version and system in every request | You need to know who still uses the old answer before you remove it |
| A screen that says "please update", which the server can call for | A version without it can only fail |
| A switch for each risky feature, stored on the phone | You cannot switch off what has no switch |
| A format number in every file the app writes | The next version has to recognise the first one's files |
| Unknown values treated as "something new", never as a crash | The server will add a fourth status one day |
| A way for the person to see and send the app's version and last errors | Support begins with the question "Which version do you have?" |

The fifth row is the one that is forgotten. The first server knows three kinds of delay notice, and the app's code lists three. Two years later a fourth is added, and every old phone fails on it at the same moment. The rule for reading is simple: a value you do not know is shown in a general way, or left out, and the rest of the answer is used.

### Averages hide the people who suffer

After the release, phones report how long launching took. Ten of the reports, in seconds: 0.6, 0.7, 0.7, 0.8, 0.8, 0.9, 1.1, 1.4, 3.8 and 9.2. The average is 2.0, and not one of the ten people experienced it. Sorted values are more honest.

```swift
/// The value that a share `p` of the values do not exceed.
func percentile(_ values: [Double], _ p: Double) -> Double {
    let sorted = values.sorted()
    return sorted[max(0, Int((p * Double(sorted.count)).rounded(.up)) - 1)]
}

/// One launch, as the phone reported it.
struct Launch {
    let version: Int
    let phone: String
    let seconds: Double
}

/// How much slower version `new` is than `old`, as a fraction, two ways: all
/// phones together, and each kind of phone compared with itself.
func slower(_ launches: [Launch], new: Int, old: Int) -> (together: Double, likeWithLike: Double) {
    func middle(_ version: Int, _ phone: String?) -> Double {
        percentile(launches.filter { $0.version == version && (phone == nil || $0.phone == phone) }.map(\.seconds), 0.5)
    }
    let together = middle(new, nil) / middle(old, nil) - 1
    var sum = 0.0, count = 0.0
    for (phone, group) in Dictionary(grouping: launches, by: \.phone) {
        guard Set(group.map(\.version)).isSuperset(of: [new, old]) else { continue }
        sum += (middle(new, phone) / middle(old, phone) - 1) * Double(group.count)
        count += Double(group.count)
    }
    return (together, sum / count)
}
```

The median, the 50th *percentile*, is 0.8 seconds: half of the launches were at least that fast. The 90th percentile is 3.8: one in ten was slower. Watch both. The middle tells you about the app, and the slow end tells you about the phones and places you did not have in your drawer. A change that helps the median and hurts the 90th percentile has moved time from people with good phones to people with bad ones.

### The update that looked faster

The second function in that listing exists because of a mistake that is easy to make and hard to notice. Three days after version 2 of the ferry app came out, its median launch was 0.92 seconds, against 1.52 for version 1. The team was congratulated. Version 2 was in fact slower, by 10 per cent, on every phone.

The explanation is in who updates first. This simulation has the same shape as the real case, with invented numbers.

```swift
/// 40,000 launches on the given day after version 2 came out. Recent phones start
/// in about 0.8 s and get updates fast; old ones take 2.0 s and get them slowly.
/// Version 2 is 10 per cent slower on both. All the numbers are invented.
func launches(daysAfter day: Int) -> [Launch] {
    var chance = Chance(5)
    return (0..<40_000).map { _ in
        let recent = chance.fraction() < 0.6
        let updated = chance.fraction() < 1 - pow(1 - (recent ? 0.25 : 0.05), Double(day))
        let u = max(chance.fraction(), 1e-12), v = chance.fraction()
        let spread = exp(0.25 * (-2 * log(u)).squareRoot() * cos(2 * .pi * v))
        return Launch(version: updated ? 2 : 1, phone: recent ? "recent" : "old",
                      seconds: (recent ? 0.8 : 2.0) * spread * (updated ? 1.1 : 1))
    }
}
```

Recent phones are fast, and their owners get updates quickly. So in the first days the new version runs almost entirely on fast phones, while the old version is left with the slow ones. Comparing the versions compares the *phones*. Splitting by kind of phone first, and comparing each kind only with itself, brings the truth back. Figure 17 draws both comparisons.

| Days after the release | On version 2 | All phones together | Each kind with itself |
| --- | --- | --- | --- |
| 1 | 17% | 18% faster | 10% slower |
| 3 | 40% | 39% faster | 10% slower |
| 7 | 64% | 48% faster | 11% slower |
| 14 | 80% | 50% faster | 10% slower |
| 21 | 86% | 49% faster | 8% slower |

![Two lines over the first 21 days after a release. Comparing all phones together, the new version appears 18 per cent faster on day 1 and about 50 per cent faster from day 7. Comparing each kind of phone with itself, it is about 10 per cent slower throughout](01-like-with-like.svg)
<p align="center">Figure 17: The same launches, compared in two ways</p>

Waiting does not repair the first comparison. It gets worse, because the old version's last users have ever older phones. The second comparison has a limit too, visible in the last row and plainer a week later: on day 28 it says 1 per cent. By then only 11 recent phones out of 24,000 were still on the old version, and a median of eleven launches is luck. Compare like with like, *and* print how many launches stand behind each number, and stop trusting the comparison when one side runs dry. The best moment is early, while both versions still have plenty of every phone. Better still is a release that goes to a random part of the people first, so that chance, and not habit, decides who has it. Chapter 8 is about doing that well.

### When is it bad enough to act?

Google's store publishes lines that it applies to every app, over 28 days: 1.09 per cent of daily users meeting a crash that they notice, or 0.47 per cent meeting a freeze that the system had to report, and 8 per cent for either on any single model of phone. Beyond them the store may show the app to fewer people. They are useful as an outer fence. For your own numbers, choose lines that make you look at least a week earlier, and write next to each what you will do when it is crossed. A line without an action is a decoration.

One number is missing from every platform's list: how many people could not do what they came for. For the ferry it is the share of openings within an hour of a person's departure in which the ticket was on the screen within three seconds. It takes an afternoon to add, and it is the only number the company's owner ever asks about.

## Common mistakes

| Mistake | What happens | Better |
| --- | --- | --- |
| Testing only on office Wi-Fi and a new phone | The app feels fast to the team and slow to everyone else | Test on a mid-range phone with a throttled network |
| Saving state only when told the app will close | A suspended app is removed without being told | Save as you go and when moving to the background |
| Treating "network available" as "requests will work" | Captive portals cause confusing failures | Try the request, and use the hint only to retry |
| Storing tickets or drafts in the cache folder | The system clears it when storage is low | Use the support folder for anything that cannot be fetched again |
| Shipping without a remote off switch | A bad feature stays live for weeks | Ship flags and a minimum-version check early |
| Trying "offline" and never "slow" | A server that answers after 25 seconds freezes the launch | Put a limit on the whole request, and test against a server that waits |
| Saving the purchase when the person returns | They have paid, and the app knows nothing | Save the identifier before anything leaves the phone |
| Using the phone's time zone for a place | The right departure is shown at the wrong hour | Send the zone with the place |
| Limiting how large text may grow | The people who need it most cannot read the button | Let rows become columns, and let every screen scroll |
| Comparing a new version with an old one directly | A slower release looks faster | Compare each kind of phone with itself |

## In the interview

A mobile design question often sounds like a server question: "Design a ticket app". The interviewer wants to see whether you notice what is different. Start with the questions above, and say why you are asking. Then, as you draw the design, name the fact each choice answers: "The ticket is stored on the device because the pier has no signal." That shows you are designing for the phone, not just drawing boxes.

Follow-up questions you may hear, with the kind of answer that works:

**"The system removed the app during payment. What does the person see when they come back?"** The app saved the purchase's identifier before handing over to the bank. On launch it finds the unfinished purchase, shows "Checking your payment" and asks the server. Paid: show the ticket. Failed: say so and offer to try again. Still waiting: keep checking briefly, then promise a notification. The server judges what happened, not the app's memory.

**"Why not keep everything in memory and save when the app is about to close?"** A suspended app is not told that it is being removed, and a crash skips every goodbye. Saving as you go, with a pause and an upper limit, bounds what can be lost.

**"A tap takes two seconds to reach the server. How do you make it feel fast?"** Change the screen at once, send the request in the background, and remember what the server last agreed to so you can put it back if it refuses. Only for actions that are cheap to undo; for payments, show progress instead.

**"Six per cent of your users never update. You need to change an API. What do you do?"** Add, don't change. Introduce the new field alongside the old one and keep both until the old version's traffic, measured from the version each request carries, is small enough to drop. Keep a minimum-version response for the day you finally cut off, and make sure old apps already know how to show it.

**"Your app feels slow, but only on older phones. How do you find out why?"** Measure on an older phone, not in the simulator. Profile a launch and look at what runs on the main thread before the first frame; count dropped frames while scrolling. The usual causes are work at launch that could wait, pictures decoded at full size, and large JSON parsed on the main thread.

## A mock interview: an app for a choir

The question is "Design an app for a choir of 60 singers. They practise their part at home and read the music from the app at rehearsals." It takes 45 minutes. The comments in italics say what the interviewer is weighing.

**Candidate:** Singers will upload and download scores, so I would begin with a service behind a load balancer, storage for the files, and a database for users and pieces. For scale we can add a cache in front of—

**Interviewer:** There are sixty of them.

**Candidate:** Then one small server will do, and I started at the wrong end. Let me go back to the people. May I ask about the two situations separately? At home, what do they do?

*A poor start and a good recovery. Nobody minds the first thirty seconds. What counts is that one remark was enough, and that the candidate said plainly what was wrong instead of defending it.*

**Interviewer:** They listen to a recording of their own voice part, and sing along. There are four parts. A piece lasts up to five minutes, and there are 25 pieces in a season.

**Candidate:** And at the rehearsal?

**Interviewer:** Two hours in a church with thick walls. The conductor says "page 14, third line, from the upbeat", and everybody has to be there at once.

**Candidate:** Is there a network in the church?

**Interviewer:** There is a Wi-Fi box in the office. Some corners have no signal at all.

**Candidate:** Then reading music has to work with no network, from start to finish. What do they read on?

**Interviewer:** Their own things. Phones, and about twenty tablets. Many of the singers are over sixty.

*Four short questions, and each answer will be used. The last one was the most valuable: it gives the age of the readers, which decides about text size, and it says that the devices belong to other people.*

**Candidate:** Let me size it. A recording of five minutes at 64 kilobits a second is 300 seconds times 8 kilobytes, so 2.4 megabytes. Each singer needs one part of 25 pieces, which is 60 megabytes. Say a score is 4 megabytes, so 100 for the season. Together that's 160 megabytes, once. I'd fetch it on Wi-Fi at home as soon as a piece is announced, and show on the first screen what is still missing. A singer should see on Tuesday that they are ready for Thursday.

**Interviewer:** The conductor finds a mistake on page 9, ten minutes before a rehearsal, and uploads a corrected score.

**Candidate:** All sixty phones want it at once, through the box in the office. That's 60 times 4 megabytes, 240 in all. If the box really delivers 10 megabits a second, it needs more than three minutes with nothing else going on, and in that building it will be worse. I'd make the page the unit instead of the file. Page 9 alone is perhaps 300 kilobytes, so 18 megabytes for everybody, about 15 seconds.

**Interviewer:** And the singer in the corner without a signal?

**Candidate:** They have the old version, and nothing I do will change that. What I can do is let nobody be fooled. Each version of a score has a number, and the app shows it beside the title. If a phone hears from the server that there is a newer one it couldn't fetch, it says "Page 9 has changed" on that page, and the singer looks at a neighbour's.

*This is the best moment of the interview. The candidate did the sum before choosing, changed the unit of transfer because of it, and accepted that some phones will be out of date. Many candidates promise that they won't be.*

**Interviewer:** They also want to write in the margin. "Breathe here."

**Candidate:** Those notes are the singer's own work, so by the rule I use, they're saved on the phone at once, and copied to the server so that a new phone has them. The interesting part is the new version of the score. A note sits at a position on a page. If page 9 is replaced, the breath mark may be beside the wrong bar. I'd tie each note to the version of its page. For small corrections I'd carry the notes over and mark them as "check this". When the layout has changed altogether, I'd leave them on the old version and make that easy to open.

**Interviewer:** What happens in the two hours?

**Candidate:** The five facts again. The screen must stay on while a score is open, and only then. Two hours of a bright screen is a real part of a battery, so I'd use a plain white page without animations and say at the start if the charge is under, let's say, 30 per cent. Somebody will open a tuning app or answer a message, and mine will be removed. So the piece, the page and the zoom are saved whenever they change, and the app comes back to page 14. I also have to watch my own memory. One page at 2,000 by 2,800 pixels is 22 megabytes once it's decoded. Fourteen of those would be over 300. I'd keep the current page and its two neighbours.

**Interviewer:** I said that many are over sixty.

**Candidate:** Music can't wrap like text. If I enlarge the page, they have to push it sideways in every bar, which is impossible while singing. I'd offer a view that shows one line of music at a time, as wide as the screen allows, and moves down by a tap anywhere on the lower half. For a tablet it's a whole page or two. And everything around the music, the list and the buttons, follows the person's own text size.

*The candidate has noticed that the usual answer, "support large text", fails for this content and has replaced it with something that serves the same purpose.*

**Interviewer:** The publisher lends us the scores until the end of June. After that they must be gone.

**Candidate:** The app can store the date with each score and delete it after that, even without a network, and the server stops handing them out. I should be honest about the limits. The phone's clock can be set back, and a page can be photographed. I can make the honest singer's phone tidy by itself. I can't make copying impossible on a device that I don't own. If the publisher needs more than that, it belongs in the contract, not in the app.

**Interviewer:** Last question. What would you build first?

**Candidate:** The rehearsal, with no network. Scores on the phone, the right page, the screen on. Three pieces for one real rehearsal, with the scores put in by hand and paper copies in a box. Recordings after that, because the singers can already get those by e-mail. Notes third. I'd have the version number of the scores in there from the first day, because old copies will be out there before I notice that I need it.

*A strong end. The order follows from what fails worst, the first test is with real people in the real building, and there's a way back if it goes wrong. If I had to name a weakness, it would be that the candidate never asked who is allowed to upload a score. I would write "hire" and mention it.*

## Questions and answers

**The first screen needs data from the server. How large may the answer be?** Aim for what fits into the first burst a server may send, a little under 14 KB with headers, after compression. Up to there the answer costs one round trip, whatever the speed. Beyond it, each doubling costs another, which is 60 ms in town and 400 on a poor signal. Then give the screen something from the phone's own storage, so that even the first round trip is not waited for.

**A tester says "it loses what I typed" and nobody can reproduce it. What do you ask?** What they did between typing and looking. Whether they swiped the app away, which other apps they opened, and how much memory the phone has. The likely story is that the app was removed in the background and the text lived in memory. Try it with the command that removes a background process, at the exact field they were in. If it survives that, ask whether they typed fast and the app crashed, which points at the time between two saves.

**What timeout would you choose?** It depends on who is waiting. For a person looking at the screen, about ten seconds for everything, spent as two attempts of five on separate connections, since that rescues people from connections that have died. For a file fetched in the background, minutes for the whole, and perhaps thirty seconds of silence as the sign of a dead link. I would say that the two attempts help only if failures are independent, and I would look at real measurements before trusting it.

**Three engineers made three requests faster and the launch takes as long as before. Why?** The requests they improved were not on the longest chain. Draw the launch as bars, find the path of bars that wait for one another from the start to the first useful picture, and work only on that. Often the best change is to cut a link in the chain, for example a request that waits for a session it doesn't need.

**The product owner wants everyone on the newest version, always. What do you say?** That it cannot be bought with more releases. How far behind people are depends on their habits, so a tenth of them will be some months behind at any pace. Forcing an update stops people at the moment they need the app, and those with an old phone cannot obey. I would agree on a number of days for which old versions keep all their functions, let the harmless ones, such as showing a ticket, work for much longer, and keep the hard stop for safety and for money.

**The app calculates the price and sends it with the order. Is that a problem?** Yes. The phone belongs to somebody else, and so does the program on it: an app can be changed, and a request can be sent without any app at all. Everything that arrives from a phone is a wish. The server works out the price again, checks that the seat exists and that this person may buy it, and answers with its own figure. The price on the phone is there so that the person can decide. If the two differ, show the new one and ask again.

**Would you build this as a native app, with a shared code base for both platforms, or as a web page?** I would first look for the requirement that decides it. A web page needs no installation and is right for something people do twice a year. Reliable work without a network, exact control over what happens in the background, or close use of the camera and sensors pull towards an app. Whether the app's code is shared depends mostly on the team and on how much of the screen is special. None of these choices removes a single one of the five facts: a shared code base is also removed from memory, and also has old versions.

**What breaks first when the app meets a tablet or a folding phone?** Code that asks what kind of device this is. The window can change its size while the app is running: the phone is unfolded, or another app takes half the screen. A layout should ask how wide it is now, and be ready to be asked again. On Android the change destroys and rebuilds the screen by default, so everything typed has to survive it. The common mistakes are a purchase form that is empty after unfolding, and a ticket enlarged to fill a tablet so that its code no longer fits in front of the scanner.

**The person allowed the location last month. May the app rely on it?** No. Permission can be withdrawn in the settings at any time, it may have been given for one occasion only, it may cover only an approximate position, and Android takes it back when an app has not been used for months. Ask the system each time before using it, and have the other path ready: the list of ports. The test is to switch the permission off while the app is in the background and return to the same screen.

**When is a phone app the wrong answer?** When a message that does not arrive can hurt someone. When people need it once a year and a web page or a sign on the wall would do. When the work takes hours at a desk. And when the organisation cannot keep it alive: an app needs somebody who builds it again when the platforms change, every year, for as long as anyone has it installed. If nobody will be there in three years, something without an app will serve people better.

## Try it

1. Pick an app you use and turn on flight mode. What still works? What should?
2. For a note-taking app, sort ten pieces of data into the table above.
3. A weather app refreshes its forecast every 30 seconds while open. Each refresh is a 0.5-second transfer with a 10-second tail. How long is the radio awake during a 5-minute visit, starting with a refresh at 0? What if it refreshed only on opening and when pulled?
4. With the default `DraftKeeper`, someone types one character every half second from 0 to 24.5 seconds and then stops. A tick runs each whole second, just after any keystroke at the same moment. When is the draft written?
5. A list cell takes 9 ms to lay out. Is that a problem? Does the answer depend on the phone?
6. A server is 120 ms away over a link of 8 Mbit/s. With `secondsToArrive`, how long does a new connection take to deliver 14 KB, 40 KB and 50 KB? Explain the two gaps. Work it out by hand first.
7. A home screen needs a profile (300 ms), a picture that waits for the profile (500 ms), news (700 ms), the weather, which waits for the news (200 ms), and a badge that waits for both profile and news (150 ms). When is everything there? How much is gained by making the news twice as fast? By making the profile twice as fast?
8. In the purchase, `saveId` could stand in any of five places. Write a function that finds the bad stopping points for each. Which places are safe?
9. Your designer wants the lightest grey text on white that still has a contrast of 4.5 outdoors, on a screen of 800 nits. What is it at 10,000 lux? At 17,000? At 18,000?
10. The buttons read "Abbrechen" and "2 Fahrkarten kaufen" in German. Do they fit side by side at the default size of 17 on a screen 375 points wide? What happens to a family of ten?
11. The race clock is fooled if the phone was switched on shortly before the start and is restarted during the race. Show the case with numbers, and write the stricter check that uses both clocks.
12. For each of these, name the fact that decides the design, and one decision that follows: (a) a beekeeper records what she finds in each hive; (b) a cloakroom gives out numbers on people's phones; (c) a page shows the times of high and low tide; (d) one phone watches a sleeping baby and another one listens; (e) a village meeting votes by raising phones instead of hands.

### Answers

**1.** A good test: everything the person already saw or owns should still show, and anything they try to change should be kept for later or clearly refused. A messaging app should show past conversations and keep a new message with a "not sent" mark. A banking app should show the last known balance with its time and refuse transfers clearly. A blank screen or an endless spinner fails.

**2.** One reasonable sorting:

| Data | Where |
| --- | --- |
| The note being typed | On the device, saved every few seconds and on leaving |
| All notes | Local database, synchronised with the server |
| Which note is open and the scroll position | Saved on leaving, so the app returns to the same place |
| Search text in the search box | Memory only |
| The sign-in token | Secure storage |
| Pictures attached to notes | Support folder until uploaded |
| Thumbnails of pictures | Cache folder |
| Sort order chosen by the person | Preferences, or the server if it should follow them |
| Changes not yet sent to the server | A queue in the local database (Chapter 4) |
| Whether the formatting toolbar is open | Memory only |

**3.** Refreshes at 0, 30, 60, … 270 are 10 transfers, each awake for 10.5 s with no overlap, so 105 s of a 300 s visit, over a third of the time. With a refresh on opening and, say, one pull, the radio is awake 21 s. If the forecast changes hourly, refreshing every 30 seconds buys nothing.

**4.** At 10, 21 and 27 seconds. At 10, the ten-second limit since the first keystroke has passed; that write includes the keystroke at 10.0. The keystroke at 10.5 starts a new unsaved period, whose limit is reached at 20.5, so the tick at 21 writes. After the last keystroke at 24.5, the tick at 26 sees only 1.5 s of quiet, and the tick at 27 sees 2.5 s and writes.

**5.** On a 60 Hz screen, 9 ms fits in the 16.7 ms budget, as long as nothing else is happening in that frame. On a 120 Hz screen it does not fit in 8.3 ms, so every new cell that appears drops a frame while scrolling. Either reduce the work, for example by measuring text once and keeping the result, or move it off the main thread. So yes, it depends on the phone: measure "fast enough" on the slowest phone you support, at the fastest refresh rate you support.

**6.** Four round trips take 0.48 s before the first byte. The first 14 KB take another 0.014 s: 0.494 s. For 40 KB, the first burst of 14,600 bytes needs 0.0146 s on the link, less than a round trip, so the second one starts at 0.60 s, and its 25,400 bytes take 0.0254 s: 0.625 s. For 50 KB, the second burst is full with 29,200 bytes, a third begins at 0.72 s, and the last 6,200 bytes take 0.006 s: 0.726 s. Each gap is one round trip with a few milliseconds of sending. Ten extra kilobytes cost a tenth of a second here, and only because they cross a border.

**7.** The profile ends at 300, the picture at 800, the news at 700, the weather at 900 and the badge at 850. So 900 ms. With news in 350 ms, the weather ends at 550 and the badge at 500, and the picture at 800 is now last: a gain of 100 ms out of 350. Making the profile faster gains nothing, because the longest chain is news and weather. After the news has been improved, the profile is on the longest chain and becomes worth the effort. The critical path moves when you shorten it.

**8.** One way:

```swift
/// The stopping points after which the person has paid and the app knows nothing.
func badStops(_ steps: [PayStep]) -> [Int] {
    (0...steps.count).filter { ending(steps, stop: $0) == .paidUnknown }
}

/// The same purchase with `saveId` moved to every possible place.
func badStopsForEveryPlace() -> [[Int]] {
    let others: [PayStep] = [.makeId, .tellServer, .openBank, .askServer, .saveTicket]
    return (1...others.count).map { place in
        badStops(Array(others[..<place]) + [.saveId] + Array(others[place...]))
    }
}
```

The result is `[[], [], [3], [3, 4], [3, 4]]`. Only the first two places are safe, right after the identifier is made and right after the server has been told. In both, the identifier is stored before the bank opens. I would still choose the first. If the app is removed between telling the server and saving, the server holds a purchase that no phone will ever ask about. Nobody loses money by it, and someone will wonder later what it is.

**9.** Trying all 256 greys is quick:

```swift
/// The lightest grey, from 0 to 255, that keeps a contrast of `target` against
/// white with `lux` of daylight on the screen. Nil if not even black does.
func lightestGrey(target: Double, screenNits: Double, lux: Double) -> UInt32? {
    (0...255).last { level in
        contrastOutdoors(level << 16 | level << 8 | level, 0xFFFFFF, screenNits: screenNits, lux: lux) >= target
    }
}
```

At 10,000 lux the answer is `#585858`, clearly darker than the `#767676` that passes indoors. At 17,000 lux it is `#1c1c1c`, which nobody would call grey. At 18,000 there is no answer: not even black reaches 4.5. For anything that must be read outdoors the discussion about shades of grey is over, and size takes its place.

**10.** They fit, with five points to spare. "Abbrechen" has 9 letters, so 9 × 17 × 0.55 + 32 = 116.2 points. "2 Fahrkarten kaufen" has 19 characters and needs 209.7. With the gap of 12 and the margins of 32 that is 369.8 of 375. For ten tickets the label has one more character, the row needs 379.2, and it must become a column. A layout that has been checked in one language with one number has hardly been checked. Because the rule is already in the code for large text, translation costs nothing extra.

**11.** The phone is switched on, and 40 seconds later the race starts: `gun` is 40,000. Two minutes into the race it is restarted. When the app opens again, the running clock says 25,000, which is before the start, and `shown` returns `nil`: correct. But if the volunteer opens it only when the clock says 60,000, the screen shows 0:20.0, which is nonsense and looks fine. The gap between the wall clock and the running clock gives it away.

```swift
/// Whether two readings of both clocks, in milliseconds, belong to one run of the
/// phone. The gap between the clocks stays the same until a restart changes it.
func sameRun(wall: Int, running: Int, laterWall: Int, laterRunning: Int, slack: Int = 5_000) -> Bool {
    abs((laterWall - laterRunning) - (wall - running)) <= slack
}
```

Store both clocks at the start, and compare at each opening. Before the restart, the wall clock is ahead by, say, 960,000; afterwards, if restarting took 20 seconds, by 1,140,000. The slack of five seconds allows for small corrections of the wall clock. The check can be wrong in the other direction, if someone sets the wall clock by hand during a race. Then the app asks for the paper times without need, which is the cheaper mistake.

**12.** (a) The network: hives are in fields. Records are written on the phone and sent later. The gloves decide the size of the buttons. (b) The app can be stopped, and batteries die: at midnight two hundred people want their coats. The number must be readable without a network, and there must be a way for people whose phone is off, for example the name and the peg on a list at the counter. (c) Attention, and storage: tides are known a year ahead, so a year of them fits on the phone and the network is hardly needed. Ask whether it should be an app at all. (d) The app can be stopped and the battery is shared, and the failure is silent. Both phones on chargers, the screen or sound kept alive in a way the platform allows, and the listening phone must raise an alarm when it hears *nothing*, because silence from a dead connection sounds exactly like a sleeping baby. (e) The phone belongs to somebody else. One person may hold three phones, some have none, and nobody can check what the program on them does. For a show of opinion it is fun. For a binding vote, raise hands.

## Summary

A phone is not a small server. Five facts make the difference, and each has its own way of being met.

**The network comes and goes.** A new connection pays round trips before it can ask, and its answer arrives in growing bursts, so a small first answer matters more than a fast link. Only the longest chain of waiting requests counts. Give each request a limit on the whole, and test with a server that is slow as well as one that is absent.

**The app can be stopped at any time.** The move to the background is the last safe moment, and work saved as you go does not need it. Shrink before you are suspended. Write down what you are about to do before you do it, and ask at each step of a purchase what the person finds if the app is removed there.

**The battery is shared.** Scattered transfers cost far more than their size, so send things together.

**You cannot fix it quickly.** How far behind people are is a matter of days and habit. What old versions need to stay useful has to be in the first one.

**Attention is short.** Show the last known content at once, answer every tap at once, and keep the main thread free. Design for full sun, one hand, large letters and a voice.

Storage is partly borrowed, and an app may sleep for months. Ask for the weakest permission that still supports the decision. The time zone, the language and the text size belong to the owner, like the phone itself.

Choose test phones by their properties. When two versions are compared, compare each kind of phone with itself. And before drawing anything, ask whose phones they are, where they will be used, and what happens when the message does not arrive.
