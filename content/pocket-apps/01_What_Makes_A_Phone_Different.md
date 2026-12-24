# 01. What Makes a Phone Different

A phone is a computer that gets put in a pocket, dropped into a tunnel and closed halfway through a sentence. Most of what makes mobile design its own subject follows from that.

A server lives in a cool room with steady power, a wired network and code you can change ten times a day. A phone has none of that. It runs on a battery about the size of a biscuit, talks over a radio link that changes every few metres, shares a small memory with a dozen other apps, and belongs to someone who will update your app when they feel like it. The same feature, built by the same team, needs different decisions on each side.

This chapter sets out those differences with numbers you can reason with, and shows how each one changes a design. Later chapters supply the solutions; here the goal is to see the constraints first.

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

## Fact two: the app can be stopped at any time

On a laptop, a program runs until you close it. On a phone, the system decides. Figure 2 shows the states an app moves through.

![The app lifecycle: not running, active, inactive, background and suspended, with a dashed arrow from suspended back to not running labelled removed without warning](01-lifecycle.svg)
<p align="center">Figure 2: The dangerous edge is the silent one from suspended to not running</p>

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

Now a worked example. A reading app sends each analytics event the moment it happens. Over ten minutes of reading, the person triggers 12 events, about one every 50 seconds. Each transfer takes 0.5 s and leaves a 10 s tail. None of them overlap, so the radio is awake for 12 × 10.5 = 126 s. If the app instead keeps the events and sends them together in a single 2-second transfer at the end of the ten minutes, the radio is awake for 12 s. Figure 3 shows both.

![Two timelines over ten minutes: twelve separate transfers each followed by a ten-second tail, compared with a single transfer and one tail at the end](01-radio-tail.svg)
<p align="center">Figure 3: The same data, sent at once or kept and sent together</p>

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

## Fact five: attention is short

People open apps in the gaps of their day, and many sessions last well under a minute. The person may be walking, holding a coffee or using one thumb, and a notification can pull them away at any moment.

- **Know the most common task, and time it from a cold start.** For a ferry app it is "show my ticket". Count the seconds from tapping the icon to the answer, on a mid-range phone with a mediocre signal.
- **Show the last known content at once, then refresh.** A spinner over an empty screen wastes the first seconds of a twenty-second visit. Label the content with its age if age matters.
- **Let every flow be interrupted at any step.** This is Fact two seen from the person's side.
- **Make targets large and text resizable.** Platform guidelines ask for touch targets of at least about 44 points on iOS and 48 density-independent pixels on Android, and many people use the largest text setting.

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

## Privacy: the person holds the keys

Location, camera, microphone, photos, contacts and notifications all need the person's permission. The system shows the request, usually once; after a refusal, the only way back is through settings, which few people visit. Systems also offer partial answers: location only while the app is open, or only approximately; a few chosen photos instead of the whole library.

- **Ask in context.** Ask when the person tries the feature, after a sentence of your own explaining why. A request on first launch, before the person has seen anything, is the one most often refused.
- **Design the refusal first.** A food delivery app without location asks for a postcode. A photo app without library access offers the system's photo picker, which needs no permission.
- **Ask for the least that works.** "Nearest branch" needs approximate location, not the exact spot.
- **Keep data on the device unless the feature needs it on the server.** What is never sent cannot leak.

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

What takes too long? Decoding a photo is the classic case. A 12-megapixel picture is 4000 × 3000 pixels at 4 bytes each: 48 MB once decoded. Shown as a 100-point thumbnail on a screen with three pixels per point, it needs only 300 × 300 pixels, or 360 KB. Decode at the size you show, away from the main thread, and do the same with large JSON and disk reads.

### Launch

A *cold start* begins from nothing; a *warm start* resumes a suspended app. Measure cold starts, because after Fact two they are common, and aim for the first useful screen in about a second on a mid-range phone. The system stops an app that takes far too long to launch, so a launch that waits for the network can turn a slow signal into a crash. Read the last screen from the device, set up analytics after the first frame, and never block on a request.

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

## Putting it together: an island ferry app

A small ferry company runs four crossings a day to an island. Its app shows the timetable, sells tickets, shows the ticket at the gangway and warns of delays. Every fact in this chapter shapes it.

**The network.** The pier has weak coverage, and halfway across there is none. Tickets are downloaded at purchase, as a code the gangway scanner can read with no network on either side. The timetable is stored with the time it was fetched, and the app says "timetable as of 08:10" when it cannot refresh.

**Being stopped.** Paying sends the person to their bank's app, and the ferry app may be removed meanwhile. Before leaving, it saves the purchase's identifier. On every launch it looks for an unfinished purchase and asks the server what happened to it: paid, failed or still waiting.

**The battery.** The app does not poll for delays. The server sends a push notification to people with a ticket for a delayed crossing, and the app refreshes the timetable only when opened.

**Slow updates.** The ticket code is read by scanners the company replaces every few years, so its format is fixed and versioned. Fares come from the server, so a price change needs no release, and a server switch can turn off buying in the app if payments go wrong.

**Attention.** At the gangway, the person has a bag in one hand and a queue behind them. Opening the app goes straight to today's ticket, even with no signal, with the screen brightness turned up.

**Storage and privacy.** Tickets live in the support folder, never the cache. Location is asked for only when the person taps "nearest port", and only approximately; without it, they pick from a list of two ports.

Nothing here is clever: it is the five facts, applied in turn.

## Common mistakes

| Mistake | What happens | Better |
| --- | --- | --- |
| Testing only on office Wi-Fi and a new phone | The app feels fast to the team and slow to everyone else | Test on a mid-range phone with a throttled network |
| Saving state only when told the app will close | A suspended app is removed without being told | Save as you go and when moving to the background |
| Treating "network available" as "requests will work" | Captive portals cause confusing failures | Try the request, and use the hint only to retry |
| Storing tickets or drafts in the cache folder | The system clears it when storage is low | Use the support folder for anything that cannot be fetched again |
| Shipping without a remote off switch | A bad feature stays live for weeks | Ship flags and a minimum-version check early |

## In the interview

A mobile design question often sounds like a server question: "Design a ticket app". The interviewer wants to see whether you notice what is different. Start with the questions above, and say why you are asking. Then, as you draw the design, name the fact each choice answers: "The ticket is stored on the device because the pier has no signal." That shows you are designing for the phone, not just drawing boxes.

Follow-up questions you may hear, with the kind of answer that works:

**"The system removed the app during payment. What does the person see when they come back?"** The app saved the purchase's identifier before handing over to the bank. On launch it finds the unfinished purchase, shows "Checking your payment" and asks the server. Paid: show the ticket. Failed: say so and offer to try again. Still waiting: keep checking briefly, then promise a notification. The server judges what happened, not the app's memory.

**"Why not keep everything in memory and save when the app is about to close?"** A suspended app is not told that it is being removed, and a crash skips every goodbye. Saving as you go, with a pause and an upper limit, bounds what can be lost.

**"A tap takes two seconds to reach the server. How do you make it feel fast?"** Change the screen at once, send the request in the background, and remember what the server last agreed to so you can put it back if it refuses. Only for actions that are cheap to undo; for payments, show progress instead.

**"Six per cent of your users never update. You need to change an API. What do you do?"** Add, don't change. Introduce the new field alongside the old one and keep both until the old version's traffic, measured from the version each request carries, is small enough to drop. Keep a minimum-version response for the day you finally cut off, and make sure old apps already know how to show it.

**"Your app feels slow, but only on older phones. How do you find out why?"** Measure on an older phone, not in the simulator. Profile a launch and look at what runs on the main thread before the first frame; count dropped frames while scrolling. The usual causes are work at launch that could wait, pictures decoded at full size, and large JSON parsed on the main thread.

## Try it

1. Pick an app you use and turn on flight mode. What still works? What should?
2. For a note-taking app, sort ten pieces of data into the table above.
3. A weather app refreshes its forecast every 30 seconds while open. Each refresh is a 0.5-second transfer with a 10-second tail. How long is the radio awake during a 5-minute visit, starting with a refresh at 0? What if it refreshed only on opening and when pulled?
4. With the default `DraftKeeper`, someone types one character every half second from 0 to 24.5 seconds and then stops. A tick runs each whole second, just after any keystroke at the same moment. When is the draft written?
5. A list cell takes 9 ms to lay out. Is that a problem? Does the answer depend on the phone?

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

## Summary

A phone is not a small server. Its network is slow, changeable and sometimes absent, so every request needs a timeout and a failure plan, and anything that matters needs a copy on the device. A suspended app can be removed without notice, so the move to the background is the last safe moment to save, and important flows must survive a restart halfway. The radio's tail makes scattered transfers expensive, so batch them. Updates spread slowly and never reach everyone, so the server must speak to old versions and remote switches must ship early. Attention is short, so show the last known content at once and make taps feel instant. Storage is partly borrowed, and the person holds the keys to their data.

For every piece of data, decide whether it must survive the app closing and whether it must survive a new phone. Decide what "fast" means in numbers. Then say out loud which fact each choice answers.
