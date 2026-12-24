# 07. Notifications Worth Reading

A notification interrupts someone's dinner. Send a useful one and you are welcome back. Send three that are not, and you are switched off for good, along with the one that mattered.

A notification is the only way an app can speak while it is closed, and the person decides, with one switch, whether you keep that voice. Sending one takes a few lines of code. The real work is deciding which messages deserve to exist, when to deliver them, how to merge them, and what happens when one is lost, late, or tapped by the wrong person.

The examples follow a regional railway's app. It sells tickets, shows live departures and keeps the person's saved journeys. Its messages range from vital to optional: a platform change four minutes before departure, a delay that grows from 5 to 25 minutes, a refund that has been paid, a sign-in code and a weekly offer. Each needs different treatment.

## How to read this chapter

The chapter follows one message from the moment something happens to the moment somebody acts on it. First comes the road: addresses, the push service, and what is lost on the way. Then the decision, where most of the value lies: what to send and when, how often a changing number deserves a word, and how to ask for permission. Then the making and moving of a message, with a look at group chats, where most of these rules change. Then its life on the phone: the tap, the buttons, several devices, private words.

Three case studies follow in which the railway's answers would be wrong. In a cheese cellar with no signal, the phone has to do the reminding by itself. On a trout farm, somebody must wake up at three in the morning. In a newsroom, the message is typed by a person who may have made a mistake. The last third is about bad days, measuring, testing, running the thing, and practice for interviews.

On a first reading, take "The path of a message", "What waits while a phone is away", "Tokens wander", "Should this one be sent?", "Group and replace", "Where does a tap lead?" and "Private words". Together they are a complete, modest design. On a second, read the rest with a compiler open: all the Swift runs on the command line, and every number that the text says came from a program came from this one. The night before an interview, read the table of promises in the next section, the tables in "Group and replace", "Common mistakes", the mock interview and the summary.

People, companies, incidents and business figures are invented, and so are the chances used in simulations. What the text says about Apple's and Google's systems was checked against their documentation in December 2026. Both change every year, so check again before you build on a detail.

## The path of a message

1. The app asks the person for permission and the system for an address, called a token.
2. The app sends the token to your server, together with the user and device.
3. Something happens, and your server sends a message to the platform's push service.
4. The push service delivers it to the phone, usually within seconds.

Why a push service at all? Because twenty apps each holding a connection open in the background would keep the radio awake and drain the battery by lunchtime, as Chapter 1 showed. Instead the operating system keeps *one* connection to its maker's service: the Apple Push Notification service (APNs) for iOS, Firebase Cloud Messaging (FCM) for Android. Your server never talks to the phone. It hands the push service a token and a payload, and the push service finds the phone.

A *token* is an opaque string that identifies this app on this device: not a person, and not permanent. A *payload* is the message itself, a small JSON document with the text to show and the data needed when it is tapped. Both services limit it to 4,096 bytes, so it carries a summary and an identifier, never a whole document. Figure 1 shows the pieces.

![The app gets a token from the system and registers it with your server's device registry. An event reaches the decision step on the server, which sends to the push service, which delivers to the phone over the system's single connection. A dashed line shows the app asking the server for the truth when it opens.](07-message-path.svg)
<p align="center">Figure 1: Four steps, and the one you do not control</p>

You control the first three steps. The fourth can fail silently. The phone may be off, or the message may be dropped or grouped with others. So a push must never be the only record of something important. The app always checks with the server when it opens.

| The push service promises | It does not promise |
| --- | --- |
| It accepted a well-formed message for a valid token | That the phone was reachable |
| It will try to deliver until the message expires | That every message sent while the phone was offline will arrive |
| It will say when a token is no longer valid | That the person saw the message |
| Delivery usually takes seconds | Any upper bound on how long it takes, or that messages arrive in the order you sent them |

A delivered message may never be seen either, because of a Focus mode or a switch in settings, and your server hears nothing about it.

So the railway shows a platform change on the journey screen and in an in-app list of messages, the *inbox*, whether or not the push arrived. The push is a shortcut to news that already lives on the server: "go and look", never "here is the only copy".

## What waits while a phone is away

Ana goes swimming. From 17:30 to 18:20 her phone is in a steel locker with no signal. She has a ticket for the 18:04 from Fernhill, and it is not a good evening for the railway.

| Sent | Message | Useful until |
| --- | --- | --- |
| 17:41 | Your 18:04 is 10 minutes late | 18:14 |
| 17:48 | Your 18:04 now leaves from platform 4 | 18:14 |
| 17:55 | Your 18:04 is 25 minutes late | 18:29 |
| 18:02 | Refund of £14.20 paid | Some days |

When she takes the phone out at 18:20, the train will be in the station for nine more minutes. What does the phone tell her?

It depends on how the push service stores what it cannot deliver. Apple's documentation says that APNs keeps *one* message for each app, in most cases the latest, for up to 30 days. A second message pushes out the first, whatever the two are about. Google's service stores more for an Android phone: up to 100 messages, and if that limit is passed it throws all of them away and tells the app so. Messages marked with the same *collapse key* replace each other there, and it stores at most four different keys at a time. By default it waits four weeks.

The difference is large enough to be worth modelling, in a simplified form.

```swift
/// A message as it lies in a push service while the phone is away.
struct Parcel: Equatable {
    let key: String             // the collapse key
    let text: String
    let sent: Int               // minutes on a running clock
    let expires: Int
}

/// Two ways in which a push service may store what it cannot deliver.
enum Storage {
    case oneForTheApp           // each new message pushes out the one before
    case all(upTo: Int)         // newest for each key; past the limit, everything goes
}

/// What reaches a phone that was away while `parcels` were sent, oldest first.
func delivered(_ parcels: [Parcel], by storage: Storage, backAt now: Int) -> [Parcel] {
    var stored: [Parcel] = []
    for parcel in parcels {
        switch storage {
        case .oneForTheApp:
            stored = [parcel]
        case .all(let limit):
            stored.removeAll { $0.key == parcel.key }
            stored.append(parcel)
            if stored.count > limit { stored = [] }
        }
    }
    return stored.filter { $0.expires > now }
}
```

Run Ana's four messages through it. With one place for the app, she gets one notification: *Refund of £14.20 paid*. Everything about her train is gone, pushed out by the least urgent message of the day. With storage for all, she gets two: the delay of 25 minutes and the refund. The platform is missing here too, for a quieter reason. When that message was written, the train was expected to leave at 18:14, so it was given that time to expire. The train then became later, and the message did not.

![Four messages are sent while Ana's phone is in a locker. In the first row each one replaces the last in a single slot, and at 18:20 only the refund arrives. In the second row each message about the train repeats the whole state, but the refund still pushes it out. In the third row the refund is held back, and the phone shows a delay of 25 minutes and platform 4](07-while-away.svg)
<p align="center">Figure 2: One slot for the app, and three ways of filling it</p>

Three rules follow, and they shape everything later in the chapter.

**Write each message as the whole state, not as the latest change.** "18:04: platform 4, 25 min late" makes sense to somebody who has read nothing before it. "Now 25 minutes late" needs its predecessors, and they may not exist. A complete message also brings a fresh expiry each time.

**Protect the slot.** The refund did not need to go out at 18:02. While somebody has a journey in the next two hours, hold every optional message to them, as if it were night. The rule costs nothing, and without it your own marketing deletes your own warnings.

**Let the app ask.** With both rules in place, a message can still be lost, so the journey screen fetches the truth when it opens.

The slot matters even when the phone is on. Apple's advice on troubleshooting explains that the service holds one message at a time for a device until the device confirms it, so that several sent in quick succession may overwrite each other. If one event has two things to say, say them in one message. A burst of two is a race between them.

What about the expiry itself? It belongs to the subject and not to the message kind: a platform change is good until the train leaves, and the train's own departure moves. Both services also accept zero, meaning "deliver now or not at all". That is right for "your taxi is outside" and wrong for nearly everything else, because a lift ride would lose it.

## Tokens wander

Tokens change when an app is reinstalled or restored to a new phone. Send the current one each time the app starts. Delete a token when the push service says it is dead, and unlink it at sign-out. Otherwise the next owner of a shared tablet gets someone else's messages.

The server keeps these facts in a *device registry*. Keying it by token is tempting and wrong: every new token adds an entry, and the old ones linger. Key it instead by an *installation identifier*, a random value the app makes on first launch and keeps, so each launch updates one entry. Google has moved in this direction itself: its service now recommends sending to an installation id, which its library hands to the app, and treats the older registration tokens as the way out. On either platform the shape of the registry is the same.

```swift
import Foundation

/// One installation of the app, as the server sees it.
struct Installation: Equatable {
    let id: String          // made by the app on first launch, and kept
    var token: String       // from the system; may change at any launch
    var user: String?       // nil while nobody is signed in
    var lastSeen: Int       // day number of the last check-in
}

/// The server's record of where each person's messages can go.
struct DeviceRegistry {
    private(set) var installs: [String: Installation] = [:]

    /// Called at every launch and every sign-in. One entry per installation,
    /// and a token belongs to one installation only.
    mutating func checkIn(install id: String, token: String, user: String?, today: Int) {
        installs = installs.filter { $0.key == id || $0.value.token != token }
        installs[id] = Installation(id: id, token: token, user: user, lastSeen: today)
    }

    mutating func signedOut(install id: String) {
        installs[id]?.user = nil
    }

    /// The push service said this token will never work again.
    mutating func tokenIsDead(_ token: String) {
        installs = installs.filter { $0.value.token != token }
    }

    /// Installations silent for `days` are probably gone: deleted apps, lost phones.
    mutating func forget(silentFor days: Int, today: Int) {
        installs = installs.filter { today - $0.value.lastSeen < days }
    }

    func tokens(for user: String) -> [String] {
        installs.values.filter { $0.user == user }.map(\.token).sorted()
    }
}
```

`checkIn` first removes any *other* installation holding the same token, then writes this one. That first line covers a rare, painful case: a phone restored from a backup, where the same token turns up under what looks like a new installation. Without it, one token could sit under two people, and each would get the other's messages.

Trace a family's tablet, installation `T` with token `t1`, and Ana's phone, `P` with `p1`.

| Step | Call | `tokens(for: "ana")` | `tokens(for: "ben")` |
| --- | --- | --- | --- |
| Ana uses both devices | `checkIn(T, t1, ana)`, `checkIn(P, p1, ana)` | `[p1, t1]` | `[]` |
| Ana signs out of the tablet | `signedOut(T)` | `[p1]` | `[]` |
| Ben signs in on the tablet | `checkIn(T, t1, ben)` | `[p1]` | `[t1]` |
| Ana's phone gets a new token | `checkIn(P, p2, ana)` | `[p2]` | `[t1]` |

If the app skips the second row, as it does when sign-out only clears local data, Ben's sign-in repairs it, because it rewrites entry `T`. The gap between them is the danger: an evening when Ana's refunds and journey alerts appear on a tablet anyone can pick up. So sign-out must reach the server; if the tablet is offline, it waits in the outbox from Chapter 4 like any other change.

When the push service says a token is no longer registered (Apple answers with HTTP status 410), `tokenIsDead` removes it at once, since sending to it again only fails again. `forget` clears installations that go quiet, such as a phone in a drawer. Google counts a registration as stale after a month without contact and declares an Android one dead after 270 days. The railway removes entries not seen for 60 days, since a person who has not opened the app for two months has no journey in it either. Each check-in also records whether notifications are switched on for the app, which the app can read from the system, so that devices where they are off are not counted as reachable.

### Two reports that arrive late

Both removals have a race in them, and both races end in silence, which is the kind of fault that nobody reports.

At 19:02 Ana signs out of the tablet in the kitchen, where the Wi-Fi is poor. The request reaches the server's front door and gets stuck. The tablet gives up waiting, and will try again. At 19:04 Ben signs in, and `T` belongs to him. At 19:06 the repeated sign-out arrives. `signedOut(install: "T")` does what it was told, and from that moment Ben's tablet receives nothing until he next opens the app, which may be tomorrow, after the train.

![A timeline of the tablet and the server. Ana's sign-out request leaves at 19:02 and is delayed. Ben signs in at 19:04, and the entry for the tablet becomes his. At 19:06 the sign-out arrives. Without a name in it, it empties Ben's entry. With Ana's name in it, the server sees that the entry is no longer hers and leaves it alone](07-late-sign-out.svg)
<p align="center">Figure 3: A sign-out must say who is leaving</p>

The second race is between a send and a launch. A message goes to Ana's old token, and the answer 410 comes back. Meanwhile the app has started again and checked in, with the *same* token, now valid once more. Deleting it on the word of an answer about the past cuts off a live phone. Apple's answer carries a timestamp for this reason: the time at which the service knew that the token was dead.

```swift
/// Two reports that can arrive late, and must not undo something newer.
extension DeviceRegistry {
    /// Unlinks the installation only if it still belongs to the person who left.
    mutating func signedOut(install id: String, user: String) {
        if installs[id]?.user == user { installs[id]?.user = nil }
    }

    /// The push service has known since `day` that the token was dead. An
    /// installation that has checked in with it since then is alive after all.
    mutating func tokenIsDead(_ token: String, since day: Int) {
        installs = installs.filter { $0.value.token != token || $0.value.lastSeen >= day }
    }
}
```

Both functions compare before they remove. The first asks whether the entry still belongs to the person who left; the second, whether the installation has been in touch since. The registry counts in days, so a token that died and checked in on the same day is kept. That is the right way to be wrong. Keeping a dead token costs one wasted request, and the next answer will remove it. Dropping a live one costs a person their messages.

Look for this shape elsewhere: any instruction to *remove* that can be delayed should name what it expects to find. "Unlink the tablet" is dangerous an hour later. "Unlink the tablet if it is still Ana's" is not.

## Reading the push service's answers

Each send gets an answer at once. It does not say whether the message was seen, or even delivered, but it says a good deal about your own system, if you sort it properly.

| Answer | From | What it means | What to do |
| --- | --- | --- | --- |
| 200 | Both | Accepted for delivery | Record it |
| 410, `Unregistered` or `ExpiredToken` | Apple | This address is dead | Forget the token |
| 404, `UNREGISTERED` | Google | The same | Forget the token |
| 400, `BadDeviceToken` | Apple | Not a valid token here; perhaps a test token at the production address | Forget it, with suspicion |
| 400, `INVALID_ARGUMENT` | Google | Either the token or the message is malformed | Stop and look |
| 403, 413 and the other 400s | Both | Wrong key, message too large, wrong app | Stop and look |
| 429, 500, 503 | Both | Too fast, or the service is unwell | Later |

```swift
enum Verdict: Equatable {
    case accepted
    case forgetToken            // this address will never work again
    case tryLater               // the push service is busy or unwell
    case ourFault               // no other token would do better: stop and look
}

/// What one answer from a push service means. The names are Apple's and
/// Google's; an answer that we have never seen counts as our own fault.
func verdict(status: Int, reason: String = "") -> Verdict {
    switch (status, reason) {
    case (200, _): return .accepted
    case (410, _), (404, "UNREGISTERED"), (400, "BadDeviceToken"): return .forgetToken
    case (429, "TooManyProviderTokenUpdates"): return .ourFault
    case (429, _), (500, _), (503, _): return .tryLater
    default: return .ourFault
    }
}

/// Refuses to forget tokens when suspiciously many are reported dead at once.
struct TokenBrake {
    var window = 1_000          // how many answers to look back on
    var limit = 50              // how many of them may be dead
    private(set) var recent: [Bool] = []

    /// Call this for every answer. True if this token may be forgotten.
    mutating func mayForget(after verdict: Verdict) -> Bool {
        recent.append(verdict == .forgetToken)
        if recent.count > window { recent.removeFirst() }
        return verdict == .forgetToken && recent.filter { $0 }.count <= limit
    }
}
```

The dangerous answers are the ones that make you delete something. Suppose a release sends production tokens to Apple's test address by mistake. Every answer is `BadDeviceToken`, and the code above, taken alone, would obediently forget 200,000 tokens in a few minutes. One of the four bad days later in this chapter begins like that.

`TokenBrake` is the defence. On a normal day perhaps two or three answers in a thousand report a dead token, because a few people delete the app each day. If more than 50 of the last 1,000 do, something is wrong with the sender and not with the phones. The brake lets the first 50 go and refuses the rest, so the damage is 50 installations, which repair themselves when their owners next open the app. It should also ring somebody's telephone, since a brake that nobody hears merely hides the fault.

"Later" needs care as well. For its 5xx answers Apple asks senders to wait 15 minutes before trying again. Google wants at least a minute after a 429, with growing pauses, and a longer one if its `Retry-After` header says so. A platform change for a train that leaves in 12 minutes cannot wait 15. So compare the time of the next try with the message's expiry before you queue it, and if it would come too late, let it go. The journey screen has the news. What you must not do is try again at once from five machines. It keeps a service that is unwell unwell, and Apple slows down and finally disconnects a sender whose requests keep failing.

## Not every message is the same

Before deciding *when* to send, decide what kinds of message exist. Each kind has a natural lifetime, a rule for replacing earlier ones and a level of interruption.

| Message | Useful until | Replaces | During quiet hours | Interruption |
| --- | --- | --- | --- | --- |
| Sign-in code | 10 minutes | The previous code | Sent: the person asked for it | Time-sensitive |
| Platform change for your train | Departure | Earlier platform news for that train | Sent if the train leaves before they end | Time-sensitive |
| Delay or cancellation | Departure, plus the delay | Earlier delay news for that train | As above | Ordinary |
| Refund paid | Days | Nothing | Held | Quiet |
| Engineering works on a saved route | The day of the works | Earlier news of the same works | Held | Quiet |
| Weekly offer | The end of the offer | Last week's offer | Held, and counted against the daily limit | Quiet |

The last column maps onto the platforms. On iOS a notification has an *interruption level*: passive ones arrive silently in the list, active ones (the default) make a sound, time-sensitive ones may break through Focus modes and the scheduled summary, and critical ones, which need Apple's permission, sound even when the phone is muted. On Android every notification belongs to a *channel* that the app creates, and the person can switch each channel off separately.

That argues for several channels: if offers and platform changes share one called "General", switching off offers loses platform changes too. The app's own settings should offer the same split. Choose the importance of each Android channel with care on the first day. Once the channel exists the app can only lower it, and not even that if the person has changed any of its settings. The usual way out, a new channel with a new name, throws away the choices that people made about the old one, and they notice.

Some messages should not be pushes at all. Ask three questions. Is it about *this* person? Do they need it *now*, or can they act on it? Would they mind learning it next time they open the app? A message that fails all three belongs in the inbox, where it waits politely.

### What a person can say

Switches for whole kinds of message are a blunt tool, and people have finer wishes: nothing about the 07:12 today, because I am working from home; tell me about delays, but only from ten minutes; nothing at all until Monday. The best place to offer these is the message itself, in the moment of being annoyed. "Mute this train for today" under a notification saves the channel, because the alternative that everybody can find is the switch for everything.

Store such wishes with a scope and an end. A mute without an end is a trap that the person sets for themselves in January and falls into in June, on the one day the train is cancelled. When wishes disagree, the narrowest one wins: "no delays" together with "but do tell me about my 07:12" means what it says. Exercise 8 writes that rule.

## Should this one be sent?

Put the decision in one place on the server, not in each feature. It considers what the person has chosen, the time where they are, what was already sent and how urgent it is.

```swift
enum Decision: Equatable { case send, hold(untilHour: Int), drop }

struct Preferences {
    var mutedTopics: Set<String> = []
    var quietFrom = 22
    var quietTo = 8
    var dailyLimit = 5
}

func decide(topic: String, urgent: Bool, localHour: Int, sentToday: Int, _ wishes: Preferences) -> Decision {
    if wishes.mutedTopics.contains(topic) { return .drop }
    if urgent { return .send }
    let from = wishes.quietFrom, to = wishes.quietTo
    let isQuiet = from <= to ? (from..<to).contains(localHour) : localHour >= from || localHour < to
    if isQuiet { return .hold(untilHour: to) }
    return sentToday >= wishes.dailyLimit ? .drop : .send
}
```

The line for quiet hours has two forms because the night passes midnight. It is a classic source of mistakes, and worth a test for each side.

The order of the checks is the policy. A muted topic is dropped even when urgent: if the person said "no offers", nothing upgrades an offer past that. This works because the server never offers a mute for kinds that must get through, such as sign-in codes. Urgent messages go next, before quiet hours and the limit. Quiet hours *hold* rather than drop, because the message is still wanted, just not now. The daily limit comes last. Held messages count against it when they are released, by which time several may have merged into one.

Figure 4 shows the default night, 22 to 8, which passes midnight, and a daytime window, 13 to 15, which does not.

![Two 24-hour bands. In the first, hours 22 and 23 at the right end and hours 0 to 7 at the left are shaded and marked hold, and hours 8 to 21 are marked send. In the second, only hours 13 and 14 are shaded.](07-quiet-hours.svg)
<p align="center">Figure 4: Quiet hours that cross midnight, and quiet hours that do not</p>

| Quiet hours | Local hour | Which form | Result |
| --- | --- | --- | --- |
| 22 to 8 | 21 | `21 >= 22 \|\| 21 < 8` is false | Send |
| 22 to 8 | 22 | `22 >= 22` is true | Hold until 8 |
| 22 to 8 | 0 | `0 < 8` is true | Hold until 8 |
| 22 to 8 | 8 | Both false: the end hour is not quiet | Send |
| 13 to 15 | 14 | `(13..<15).contains(14)` | Hold until 15 |
| 23 to 23 | any | `23..<23` is empty | Never quiet |

The obvious single form, `from <= hour && hour < to`, asks `22 <= 0` at half past midnight, gets false, and sends. Nobody notices in testing at 3 in the afternoon. The last row is worth writing down: equal hours mean "no quiet hours", though a reader might expect "all day".

*Urgent* should be rare: a login code, a taxi that has arrived. If a sale can be marked urgent, the word has lost its meaning.

A good working definition: urgent means useless later *and* acted on now. A platform change for the train someone is about to catch passes both tests; a delay on tomorrow evening's train fails the first; a sale fails both. The railway sets the flag in one place, from facts, never from the team that wants its message seen: "about a train leaving within 90 minutes, for which this person holds a ticket".

### The hour where they are

`decide` takes `localHour` as given. The server can get it wrong by using its own time zone, by storing a fixed offset, or by forgetting that people travel. Store the person's *time zone identifier*, such as `Europe/London`, not an offset such as `+01:00`, which is right for only half the year. The identifier carries the rules for changing the clocks. The app reports it at every launch, and whenever the system says the zone has changed.

```swift
/// The hour on the person's own clock at `moment`, or nil for an unknown zone.
func localHour(at moment: Date, zone: String) -> Int? {
    guard let place = TimeZone(identifier: zone) else { return nil }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = place
    return calendar.component(.hour, from: moment)
}

/// The first moment after `moment` when the local clock shows `hour`:00.
/// If that hour is skipped when the clocks go forward, the next real moment.
func nextTime(atHour hour: Int, after moment: Date, zone: String) -> Date? {
    guard let place = TimeZone(identifier: zone) else { return nil }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = place
    return calendar.nextDate(after: moment, matching: DateComponents(hour: hour, minute: 0, second: 0),
                             matchingPolicy: .nextTime)
}
```

`nextTime` turns `hold(untilHour: 8)` into the instant a scheduler should release the message. At 21:30 UTC on 1 July, London is on summer time, so `localHour` gives 22: quiet, and `nextTime(atHour: 8, ...)` gives 07:00 UTC on 2 July, which is 08:00 in London. The same 21:30 UTC in January is 21:00 locally, and the message goes at once. A server that stored "+01:00" in July would get January wrong.

The nights the clocks change are the edges. On 29 March 2026 London's clocks jump from 01:00 to 02:00, so 01:00 never happens; asked for it, `nextTime` gives the next real moment, 02:00 local, which is 01:00 UTC. On 25 October 2026 the clocks go back and 01:00 happens twice; asked at 01:30 summer time, it returns the second 01:00. Hand-written date arithmetic usually gets at least one of these wrong, so test both. The daily limit has the same trap: "today" is the person's day, so the count resets at their midnight, not the server's.

### A trace that goes wrong

Ana has the default quiet hours, 22 to 8, and a ticket for Tuesday's 07:12. At 05:50 the railway learns that the train will leave from a different platform. Nobody marked the message urgent, so `decide` holds it until 8. At 06:20 the platform changes again; held too. At 08:00 both are released, but the train has gone, so, as the next sections show, both have expired and are dropped. Every function did its job, and Ana stood on the wrong platform.

The fix is not in `decide`, which rightly holds what is not urgent. It is in the rule that sets `urgent`: a message about a journey that happens *during* quiet hours is about what the person is doing, not noise in the night. Someone catching a 07:12 is not asleep at 06:45.

## Who used up the five?

A limit of five messages a day protects people from the app. It also protects them from the refund they are waiting for, if five trifles came first.

`decide` counts every message alike. The optional ones, such as engineering works on some route saved long ago, tend to be sent in the morning by jobs that run at night. By noon the day's places are taken, and the message that somebody would have wanted at 17:00 is dropped. Nothing is broken. The limit was simply spent by whoever came first.

The cure is borrowed from mobile telephone networks, where a cell can keep a few channels free for calls that are already under way and move in from the next cell. Let the optional kinds use only part of the limit.

```swift
/// May one more message go out today? A kind of message that can wait
/// leaves the last `keptFree` places of the day's limit to the others.
func hasPlace(sentToday: Int, limit: Int, keptFree: Int = 0) -> Bool {
    sentToday < limit - keptFree
}

/// One day of messages for one person. Each hour from 8 to 22 may bring an
/// optional message, more often before noon, and a useful one at any time.
func dayOfMessages(limit: Int, keptFree: Int, dice: inout Dice) -> (usefulLost: Int, useful: Int, sent: Int) {
    var sent = 0, useful = 0, lost = 0
    for hour in 8..<22 {
        if dice.happens(hour < 12 ? 0.5 : 0.1), hasPlace(sentToday: sent, limit: limit, keptFree: keptFree) {
            sent += 1
        }
        if dice.happens(0.15) {
            useful += 1
            if hasPlace(sentToday: sent, limit: limit) { sent += 1 } else { lost += 1 }
        }
    }
    return (lost, useful, sent)
}
```

In `dayOfMessages`, each hour of the day may bring an optional message, with a chance of 50% before noon and 10% after it, and a useful one with a chance of 15%. That is a busy person, with some two optional and two useful messages a day. Over 20,000 such days:

| Limit | Kept free for useful messages | Useful messages dropped | Messages sent a day |
| --- | --- | --- | --- |
| 5 | 0 | 24% | 4.3 |
| 5 | 2 | 10% | 4.0 |
| 5 | 3 | 5% | 3.5 |
| 7 | 0 | 5% | 4.9 |

Keeping two places free more than halves the losses, and sends *fewer* messages. Raising the limit to seven rescues more of them, and pays by letting more trifles through. The last two rows lose the same share of useful messages, with one and a half messages a day between them, all of them optional.

No new function is needed to use this with `decide`. For an optional kind, pass `sentToday + 2` instead of `sentToday`, and its places run out two messages earlier. The word *drop*, too, deserves a second look here. It means "no push". The message still goes to the inbox, and a useful message that came sixth should also show on the relevant screen the next time the app opens.

One more detail decides whether the limit works at all: count what the *person* received, over all their devices, and not what each device received. The section on several screens returns to that.

## When the number will not sit still

A platform is changed once or twice. A delay is an estimate, revised every minute by people and machines who do not know the answer either. On a bad evening the estimate for one train reads 0, 1, 11, 12, 8, 7, 6, 5, 6, 7. Which of these deserve a sound in Ana's pocket?

The three rules that teams try first are all in use somewhere.

*Tell every change.* It is accurate and unbearable.

*Tell a change of five minutes or more.* It is quiet, and wrong in an interesting way. The program compares each estimate with the one before. When a delay shrinks from 12 to 8, then to 7, then to 6, then to 5, no single step reaches five minutes, so nothing is sent. Ana still believes in the last thing she was told.

*Tell when the estimate differs by five minutes from what this person was last told.* This is the important step: the comparison is with a belief and not with a previous value. It needs a little memory, one number for each person and train.

The third rule can still be improved, because the two directions are not alike. Suppose Ana was told 11 minutes. If the truth is 15, she stands on the platform four minutes longer than she needed to. If the truth is 7, she walks in at a comfortable moment and the train has gone. *Good news is the dangerous kind.* A shrinking delay should be told sooner than a growing one.

```swift
/// Repeatable random numbers: the same seed always gives the same run.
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

    /// True with the given probability.
    mutating func happens(_ chance: Double) -> Bool { Double.random(in: 0..<1, using: &self) < chance }
}
```

```swift
/// When is a change in a train's delay worth telling to one passenger? The new
/// value is compared with what this person was last told, whatever came between.
struct DelayTeller {
    var moreDelay = 5           // minutes worse than they think
    var lessDelay = 3           // minutes better than they think: they may miss it
    private(set) var told = 0   // before any message they expect the timetable

    mutating func isNews(_ delay: Int) -> Bool {
        guard delay - told >= moreDelay || told - delay >= lessDelay else { return false }
        told = delay
        return true
    }
}

/// The estimate of one train's delay, minute by minute, from 90 minutes before
/// the timetable says it leaves until the train has gone. It never goes below 0.
func delayEstimates(dice: inout Dice) -> [Int] {
    var delay = 0, estimates: [Int] = []
    var minute = -90
    while minute <= delay {
        if dice.happens(0.02) { delay += Int.random(in: 4...15, using: &dice) }
        if dice.happens(0.015) { delay -= Int.random(in: 3...10, using: &dice) }
        if dice.happens(0.15) { delay += Bool.random(using: &dice) ? 1 : -1 }
        delay = max(0, delay)
        estimates.append(delay)
        minute += 1
    }
    return estimates
}
```

To compare the rules, let 5,000 invented trains run through each. Every train gets a stream of estimates from 90 minutes before its timetabled departure until it leaves. Passengers believe the last message and arrive three minutes before the time it implies, so they miss the train if it leaves more than three minutes earlier than they were told.

| Rule | Messages for one train | Would miss the train | Average minutes waited in vain |
| --- | --- | --- | --- |
| Every change | 17.2 | 0 | 0 |
| A step of 5 from the previous estimate | 2.6 | 8.4% | 0.9 |
| 5 away from what was last told | 2.9 | 3.7% | 0.6 |
| `DelayTeller`: 5 worse or 3 better than what was told | 3.3 | 0 | 0.6 |

![A step line of the estimated delay of one train over 100 minutes: it jumps to 11, creeps to 12, falls to 8, drifts down to 5 and ends at 7. A dashed line shows what the rule of large steps last told, 11 minutes to the end. A second line shows DelayTeller, which tells 11, then 8, then 5](07-delay-told.svg)
<p align="center">Figure 5: The train leaves 7 minutes late. The passenger who was told 11 and never corrected arrives after it</p>

The zero in the last row is no accident of the simulation. `isNews` never lets the belief run three minutes ahead of the estimate, so while messages arrive nobody can be caught out by more than the margin they allowed. The price, compared with the rule of steps, is about two thirds of a message for each train. Figure 5 follows one of the 5,000.

"While messages arrive" is the weak spot. `told` is what the server *sent*. If the push was lost, the server is wrong about Ana's belief, and will stay silent when it should speak. Two habits from earlier limit the harm: each message carries the whole state, so that the next one repairs everything, and each time the app fetches the journey, the server also sets `told` to what the screen has just shown. A person who is looking at the screen needs no push to tell them the same thing.

The numbers 5 and 3 belong to a railway with a train every half hour. For a bus every six minutes, a delay hardly matters and "two buses are cancelled" does. For a parcel with a delivery window of an hour, twenty minutes either way is no news. Find them by asking what the person would do differently, and send only what changes that.

## Ask at the right moment

A permission box on first launch gets refused, and a refusal is hard to undo. Wait until there is a reason. After someone books a ticket: "Shall we tell you if the platform changes?" If they agree, show the system's box.

On iOS the system's box appears once; after that, asking again shows nothing, and only the Settings app can change the answer. iOS also offers *provisional* permission, granted without asking: notifications arrive quietly in the list, never on the lock screen, each with buttons to keep them or turn them off. On Android, since version 13, apps must ask too. A person may refuse there, and be asked a second time; after the second refusal the box does not come back. Design for the stricter of the two, and treat Android's second chance as a gift.

The pattern that respects this is the *soft ask*: your own screen, in your own words, at a moment when the value is obvious, with "Yes" and "Not now". Only "Yes" leads to the system's box. "Not now" costs nothing, because the system's one chance is unspent. Figure 6 shows the states.

![A state machine. From "not asked", a meaningful moment leads to the app's own explanation. "Not now" leads to "wait 30 days", which returns to the start, at most twice. "Yes" leads to the system's box, which ends in "allowed" or "refused". From "refused", a meaningful moment may show a pointer to settings.](07-ask-states.svg)
<p align="center">Figure 6: The system's box is shown only to someone who has already said yes</p>

The difference is large. Suppose, as an illustration, that 40 per cent allow a box on first launch, while 75 per cent say yes to a soft ask after buying a ticket and 90 per cent of those then allow the system's box. Of 1,000 buyers, 675 end up allowed, against 400. Another 250 said "Not now" and can be asked again next month, so only 75 are lost, against 600.

```swift
/// What the system currently allows. `quiet` is the provisional permission:
/// notifications arrive silently in the list, with no box ever shown.
enum PushPermission: Equatable { case notAsked, quiet, allowed, refused }

/// What the person has just done.
enum Moment: Equatable { case launch, browsing, boughtTicket, savedJourney }

enum Invitation: Equatable { case none, explainThenAsk, pointToSettings }

/// Decides when the app shows its own one-screen explanation. The system's box
/// follows only a "yes" to ours, so its single chance goes to someone likely to agree.
struct PermissionAsker {
    var daysBetween = 30
    var maxRefusals = 2
    private(set) var refusals = 0
    private(set) var lastAsked: Int?

    func invitation(at moment: Moment, system: PushPermission, today: Int) -> Invitation {
        guard system != .allowed, moment == .boughtTicket || moment == .savedJourney else { return .none }
        if let lastAsked, today - lastAsked < daysBetween { return .none }
        guard refusals < maxRefusals else { return .none }
        return system == .refused ? .pointToSettings : .explainThenAsk
    }

    mutating func answered(yes: Bool, today: Int) {
        lastAsked = today
        if !yes { refusals += 1 }
    }
}
```

Trace one person. On day 1, launching gives `.none`: a launch is not a meaningful moment. Buying a ticket that day gives `.explainThenAsk`. "Not now" makes `refusals` 1. Another ticket on day 10 gives `.none`, as only 9 days have passed. Saving a journey on day 40 asks again; a second "Not now", and every answer from then on is `.none`. Two polite questions a month apart, then silence.

Someone who refused the *system's* box gets `.pointToSettings` instead: a sentence about what they would gain and a button to the app's page in settings, under the same limits. The app also reads the permission at every launch, because people change it in settings, and reports it with the token. Without permission, features still work: the journey screen still shows platform changes. On iOS that is also a rule of the App Store, whose guidelines say that push must not be required for an app to function. They say too that promotions may be pushed only to people who have agreed to them in the app, in plain words, and who can stop them there. "Yes, tell me about my platform" is not a yes to the weekly offer. Ask for that one separately, or do not send it.

### The words of the question

Three versions of the railway's soft ask, in the order in which they were written:

| Text | What is wrong with it |
| --- | --- |
| "Turn on notifications to get the most out of the app!" | It names no benefit, and the reader suspects advertising, correctly |
| "Stay up to date with news about your journeys and much more" | "And much more" is exactly what people are afraid of |
| "Platforms at Fernhill often change shortly before departure. Shall we tell you if that happens to your 18:04 today? About one message a week, and no advertising." | Nothing |

The third says what will arrive, for which train, how often, and what will *not* arrive. It is a promise, and it can be kept only because offers have their own question. The button does not say "OK", which people press without reading. It says "Tell me", and the other says "Not now".

The best moment for the question may even be a slightly unhappy one. Somebody who has opened the app at 17:49, seen that the platform has changed, and is now walking there quickly, understands at once what a notification would have done for them. Ask when they next open the app, though, and not while they are running.

## From event to phone

Between "something happened" and "a phone buzzed" sits a small pipeline, shown in Figure 7.

![An event flows through stages: find who cares, write each person's message, decide, collapse and expire, then send to the push service. Held messages wait in a queue until quiet hours end and re-enter at the collapse stage. Every message is also written to the person's inbox.](07-pipeline.svg)
<p align="center">Figure 7: From one event to many phones</p>

An event such as "the 18:04 from Fernhill now leaves from platform 4" names a train, not people, so the first stage looks up ticket holders and saved journeys for that train, using an index from train to people rather than a scan. Next, each person's text is written in their language, with their station names. Then `decide`, then collapsing and expiry, described below, then the call to the push service, with `verdict` to sort the answers. Every message is also written to the inbox, whatever the decision, with a few exceptions that come later.

### Who has to know?

The first stage looks trivial, and it is where the most useful messages are lost. Who cares about the 18:04? Those with a ticket for exactly this train are easily found. Then there are those who hold a season ticket and have saved "Fernhill to Harbourside, weekdays around six". There is somebody who has a ticket for the 18:41 from Quarry Halt, which waits for the 18:04. And there is the friend who will pick Ana up at Harbourside, and to whom she has sent her journey from the app.

So the index does not go from a train to its ticket holders. It goes from a train to *interests*, each with a person, a reason and an end. The entry is written when the interest arises, at the purchase or on saving the journey, and not searched for when something happens. A saved commute creates its entries each night for the following day. The 212 people who care about the 18:04 on an ordinary day are then one lookup.

The reason comes in useful twice more. It chooses the words, since the friend at Harbourside needs "Ana's train arrives at 19:07" and not a platform at Fernhill. And it answers the question "Why am I getting this?", with a button that ends exactly this interest.

Interests go stale like everything else. When Ana changes her ticket to the 18:34, the old entry must go in the same transaction that writes the new one. Otherwise she hears about a train that she is no longer taking, which is worse than hearing nothing, because she may believe it.

### A bad evening, in numbers

A signal failure at 17:40 affects 60 trains and 40,000 people with tickets or saved journeys for them; the figures are illustrative. Both push services accept requests over HTTP/2, where one connection carries many at once. How many is up to the service, and Apple advises against assuming a number. If it allows 100 in flight and each takes 50 ms, one connection sends 2,000 a second, and all 40,000 leave in 20 seconds. That part is easy.

The echo is harder. If a quarter of those people open the app within two minutes, that is 10,000 launches, about 85 a second, all asking about the same 60 trains. Cache that answer for a few seconds; Systems at Scale's chapter on caching shows how. Messages nobody needs this minute, such as the weekly offer to 200,000 people, should be spread out on purpose: over an hour, 56 a second, so that the taps arrive as a slope rather than a wall.

Duplicates need one more defence. The queue that carries events may deliver one twice, as queues that promise "at least once" do, and the person would get the same platform change twice. The guard is Chapter 3's idempotency key in another form: record each pair (event, person) before sending, skip any pair already seen, and keep the record for a day.

## Queue the reason, not the words

Twenty seconds is what the push service allows. The railway's own part is slower: finding each person's stations, language and wishes, and writing the text, runs at 500 a second on that evening. The 40,000 messages take 80 seconds to leave, and a queue forms.

Thirty seconds in, the control room corrects itself. The delays of all 60 trains were estimated too low. What should happen to the 25,000 messages still in the queue?

If the queue holds finished texts, the answer is unpleasant. Those 25,000 go out as written, already wrong, and 40,000 corrections line up behind them. If the queue holds only *who* must hear about *which train*, and the text is made at the last moment, the 25,000 simply go out with the new words, and only the 15,000 who heard the old ones need to be told again.

```swift
struct Burst {
    var sent = 0
    var oldWhenSent = 0             // messages that were already out of date as they left
    var holdingOld: [Int] = []      // each second: people whose last message is out of date
}

/// Sends news to `people` at `rate` a second, which is at least 1. After `changeAt` seconds the news
/// changes, and everyone must have the new words. The queue holds either
/// finished words, or only the person, with the words added on the way out.
func burst(people: Int, rate: Int, changeAt: Int, wordsInQueue: Bool) -> Burst {
    var queue = (0..<people).map { (person: $0, edition: 1) }
    var next = 0, latest = 1
    var has = Array(repeating: 0, count: people)        // the edition each person holds
    var result = Burst()
    var second = 0
    while next < queue.count || second <= changeAt {
        if second == changeAt {
            latest = 2
            let waiting = wordsInQueue ? [] : Set(queue[next...].map(\.person))
            queue += (0..<people).filter { !waiting.contains($0) }.map { ($0, 2) }
        }
        for (person, edition) in queue[next..<min(next + rate, queue.count)] {
            has[person] = wordsInQueue ? edition : latest
            result.sent += 1
            if has[person] < latest { result.oldWhenSent += 1 }
        }
        next = min(next + rate, queue.count)
        result.holdingOld.append(has.filter { $0 > 0 && $0 < latest }.count)
        second += 1
    }
    return result
}
```

| What waits in the queue | Messages sent | Already wrong as they left | Everybody knows after |
| --- | --- | --- | --- |
| Finished words | 80,000 | 25,000 | 160 seconds |
| A person and a train | 55,000 | 0 | 110 seconds |

![Two curves of the number of people whose last message is out of date, by second. Both jump to 15,000 at second 30. With finished words in the queue the number rises to 40,000 at second 80 and falls to zero only at second 160. With the words added on the way out it stays at 15,000 and falls to zero between seconds 80 and 110](07-two-queues.svg)
<p align="center">Figure 8: People holding out-of-date news after a correction at second 30</p>

The second design needs a line that is easy to forget: when the correction arrives, whoever is still waiting for news of that train must not be queued again. In the listing, `waiting` does this. In a real system it is a unique key on the pair of person and train, for entries not yet sent.

The same idea helps wherever time passes between deciding and sending. A message held through the night should be written at 08:00 from what is true at 08:00. A repeated try, minutes after a failure, should be written afresh. Text is a view of a fact, and views go stale.

Who should come first in the queue? Take people in the order in which their trains leave, soonest first. At 500 a second that is a matter of a minute, but a minute is what the people on the first few trains have. Systems at Scale's Chapter 5 works out what to do when even that does not fit, and some must be left out.

## Group and replace

Three delays to one train should not lie on the lock screen as three lines. Give related messages the same key, so that a new one replaces the old one. If a parcel moves from "nearby" to "delivered", nobody needs both.

Two tools hide in that paragraph, and they are often confused.

| Tool | What it does | Where it is set | Railway example |
| --- | --- | --- | --- |
| Replace, with a *collapse key* | A newer message with the same key takes the old one's place | Apple: `apns-collapse-id`. Google: the collapse key while messages wait in the service, and a *tag* for what already lies on the phone | "Delayed 5 min" becomes "delayed 12 min" |
| Group, with a *thread* | Messages stay separate but are stacked together | Apple: `thread-id`; Android: a notification group | Everything about Saturday's trip, stacked |
| Summarise, on your server | Many messages become one new one | Your own code | "3 updates while you were asleep" |

The key is the design. One key per message, and nothing is ever replaced; one key for the whole app, and a refund notice wipes out a platform change. For the railway, the key is the train plus the kind of news, so a delay update never replaces a platform change for the same train. (Once each message carries the whole state, as the locker taught us, the key can be the train alone.)

A replacement may ring again or arrive in silence, and that is your choice. On Android a flag on the notification says that only its first appearance should make a sound. On iOS, send the update with the passive level. Ring again when the person must do something different, and otherwise let the text change quietly.

Every message also gets an expiry: in the push request, so the push service does not deliver a platform change after the train has left, and on the server, for messages it is holding. The code applies both rules to held messages.

```swift
/// A message for one person, held or ready to send.
struct Note: Equatable {
    let id: String
    let replaces: String    // the collapse key: a newer note with the same key wins
    let text: String
    let created: Int        // minutes on a running clock
    let expires: Int?       // nil for never
}

/// What is still worth showing at `now`. Collapse first, then expire, so a
/// note that has been replaced stays replaced, even if its replacement expired.
func worthShowing(_ notes: [Note], now: Int) -> [Note] {
    var newest: [String: Note] = [:]
    for note in notes {
        if let kept = newest[note.replaces], (kept.created, kept.id) > (note.created, note.id) { continue }
        newest[note.replaces] = note
    }
    return newest.values
        .filter { ($0.expires ?? Int.max) > now }
        .sorted { ($0.created, $0.id) < ($1.created, $1.id) }
}

enum Release: Equatable {
    case nothing
    case each([Note])
    case digest(count: Int, latest: Note)
}

/// Releases notes held through quiet hours. A few go out one by one; more
/// than `limit` become one summary that opens the app's inbox.
func release(_ held: [Note], now: Int, limit: Int = 2) -> Release {
    let live = worthShowing(held, now: now)
    guard let latest = live.last else { return .nothing }
    return live.count > limit ? .digest(count: live.count, latest: latest) : .each(live)
}
```

The order inside `worthShowing` matters. Suppose "platform 3" was replaced by "platform 1", and the replacement has expired but, through some mistake, the original has not. Expiring first would remove "platform 1" and let "platform 3" win its key: the wrong platform. Collapsing first means "platform 3" has already lost. When two notes share a time, the larger id wins, so the result never depends on storage order.

Trace Ana's night on a clock counting minutes from Monday 00:00, so Monday 22:00 is 1320 and Tuesday 08:00 is 1920.

| Note | Created | Key | Text | Expires |
| --- | --- | --- | --- | --- |
| n1 | Mon 22:15 (1335) | `refund-881` | Refund of £14.20 paid | never |
| n2 | Mon 23:05 (1385) | `works-sat` | Saturday's 09:40 now leaves at 09:25 | Sat |
| n3 | Tue 05:50 (1790) | `platform-0712` | Your 07:12 leaves from platform 3 | 07:12 (1872) |
| n4 | Tue 06:20 (1820) | `platform-0712` | Your 07:12 now leaves from platform 1 | 07:12 (1872) |
| n5 | Tue 06:40 (1840) | `works-sat` | Saturday: buses replace trains to Harbourside | Sat |
| n6 | Tue 07:30 (1890) | `season-renew` | Your season ticket renews in 3 days | never |

At 08:00, `release(..., now: 1920)` keeps the newest note per key: n1, n5 (replacing n2), n4 (replacing n3) and n6. Then it removes n4, whose train left at 07:12. Three remain, more than the limit of 2, so the result is one digest, "3 updates while you were asleep", opening the inbox. Six messages became one buzz. n3 and n4 were exactly what Ana needed, and dropping them at 08:00 was correct; holding them was the mistake.

### Missing or twice?

A sender that stops between sending a message and recording that it was sent has to choose, when it starts again, between sending it a second time and perhaps not at all. No protocol removes the choice; it can only be made knowingly, for each kind of message.

| Message | Worse outcome | So |
| --- | --- | --- |
| Platform change | Missing | Record after sending; a repeat has the same key and replaces the first |
| Sign-in code | Missing, but the person asks again after a minute | The same, with the same code in both |
| Weekly offer | Twice: people laugh at it, or switch it off | Record before sending; a few hundred will not get it |
| "Your payment of £48 failed" | Twice, since it looks like two payments | The same key, and the payment's number in the text |

A collapse key makes a repeat almost invisible, which is why Apple's documentation suggests using the same value when the same notification is sent more than once. Almost: the phone may ring twice, for one line on the screen.

## Words that survive being cut

A phone shows two or three lines, a watch perhaps twenty characters, and a person with large text sees half of what the designer saw. The phone decides where to cut, and does not know which word matters. Newer iPhones may even summarise a pile of notifications in words of their own. So the first words must carry the meaning alone.

The first version of the railway's message was written by somebody who wanted to explain: *Due to a signal failure near Quarry Halt, your 18:04 to Harbourside will now leave from platform 4 and is 25 minutes late.* After 40 characters it reads: *Due to a signal failure near Quarry Halt*. That is an apology without a fact.

![Three cards cut at 40, 26 and 17 characters, in two versions. The sentence that begins with the cause shows only the signal failure at every width. The version that puts facts in order shows the train, platform and delay at 40 characters and still shows the train and platform on the narrowest card](07-cut-short.svg)
<p align="center">Figure 9: The same news, cut by the same screens</p>

Treat a message as a list of facts in order of importance, and let the program fit them.

```swift
/// One fact for a message, in a long form and in a short one.
struct Fact { let long: String; let short: String }

/// As many facts as fit into `width` characters, the most important first.
/// The least important are shortened before any fact is left out.
func headline(_ facts: [Fact], width: Int) -> String {
    for count in stride(from: facts.count, through: 1, by: -1) {
        for shortened in 0...count {
            let words = facts.prefix(count).enumerated()
                .map { $0.offset < count - shortened ? $0.element.long : $0.element.short }
                .joined(separator: ", ")
            if words.count <= width { return words }
        }
    }
    return String((facts.first?.short ?? "").prefix(max(0, width)))
}
```

For the 18:04 the facts are the train, the platform, the delay and the cause, in that order, each in two lengths. Here is what `headline` returns:

```text
120  Your 18:04 to Harbourside, leaves from platform 4, 25 minutes late, signal failure near Quarry Halt
 80  Your 18:04 to Harbourside, leaves from platform 4, 25 min late, signal failure
 60  18:04, platform 4, 25 min late, signal failure
 45  18:04, platform 4, 25 min late
 20  18:04, platform 4
```

The function shortens the least important fact first and drops a fact only when all the shortened ones together do not fit. The order is the editorial decision, and somebody should make it for each kind of message with a real passenger in mind. Is the platform more important than the delay? For somebody already in the station, yes.

### Bytes are not characters

The limit of 4,096 is in bytes, and scripts differ. The same sentence, *Your train now leaves from platform 4.*, in six languages:

| Language | Characters | Bytes | Characters that fit into 4,000 bytes, roughly |
| --- | --- | --- | --- |
| English | 38 | 38 | 4,000 |
| German | 35 | 36 | 3,900 |
| Polish | 38 | 42 | 3,600 |
| Greek | 46 | 82 | 2,200 |
| Japanese | 18 | 52 | 1,400 |
| Thai | 27 | 86 | 1,300 |

A test in English will not find the message that is too long in Thai. Apple answers such a request with 413, Google with `INVALID_ARGUMENT`, and the person gets nothing at all. Cutting by bytes is no answer either, since it can cut a character in half and leave something that is no longer valid text. The next function cuts only the visible words, only at whole characters, and never the link that the tap depends on.

```swift
/// The body of a push request. If it is too large for the push service, the
/// text is cut after a whole character. The link never is. Nil means that
/// there is no room even for the link.
func pushBody(text: String, link: String, limit: Int = 4096) -> Data? {
    struct Alert: Encodable { let body: String }
    struct Aps: Encodable { let alert: Alert }
    struct Body: Encodable { let aps: Aps; let link: String }
    let json = JSONEncoder()
    json.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
    func encoded(_ words: String) -> Data? {
        let data = try? json.encode(Body(aps: Aps(alert: Alert(body: words)), link: link))
        return data.flatMap { $0.count <= limit ? $0 : nil }
    }
    if let whole = encoded(text) { return whole }
    var fits = 0, tooMany = text.count                  // look for the longest text that fits
    while tooMany - fits > 1 {
        let half = (fits + tooMany) / 2
        if encoded(text.prefix(half) + "…") != nil { fits = half } else { tooMany = half }
    }
    return encoded(text.prefix(fits) + "…") ?? encoded("")
}
```

Give it 100 copies of the Japanese sentence, 5,200 bytes, and it returns a body of 4,094 bytes that still ends in a complete character and a link.

### Words that go bad on the way

*Your train leaves tomorrow at 07:12*, written at 23:50, is read at 06:30 and means the wrong day. *Leaves in 12 minutes* is wrong by the time it is read, whenever that is. A message has three moments, when it is written, when it arrives and when it is read, and relative words are true only at the first. Write "Tue 07:12". The app itself may say "in 12 minutes", since it can count, and so can a live display, described below.

### Which language, and who chooses it?

Either the server writes the finished sentence, or it sends the name of a sentence and its values, and the phone looks the sentence up in the app: `{"loc-key": "DELAY", "loc-args": ["18:04", "4", "25"]}`. Both platforms support both ways.

With names, the text follows the phone's language at the moment it arrives, and no server has to know it. But the sentence must already be in the app. A new kind of message can be sent only to people who have updated, so the registry must know each installation's version. With finished text, a new sentence can be sent an hour after somebody thinks of it, and the server must know the language of each installation, not of each person, because a family's tablet and a phone may differ. The railway does the first for the six kinds in its table, which never change, and the second for everything else.

Whoever writes the sentence, never build it from pieces. "3 updates" looks like a number and a word, and in English there are two cases. Polish has different forms for 1, for 2 to 4, and for 5, and returns to the second form at 22. Welsh distinguishes 0, 1, 2, 3, 6 and all others. The platforms' string tables have a place for each form. Translators can fill it, provided that the number arrives as a number and not already glued into a sentence.

## Forty messages in twenty minutes

Sixty people sing in a choir and share a group chat. At 19:00 on a Tuesday somebody writes that the church is locked. In the next twenty minutes forty messages follow: who has the key, whether to wait, a joke, a photo of the door, a new address. For each of them every member's phone could ring: 40 sounds for one person, 2,400 for the choir. By 19:05 most have switched the chat off, and they miss the address at 19:12.

A chat differs from the railway in three ways. A later message does not replace an earlier one, since each says something different. The sender is a friend, so neither a limit of five nor a digest in the morning will do. And reading happens in the chat and not in the notification.

So separate the *arrival* of a message from its *sound*. Each message changes the notification, "Choir: 12 new messages", with the latest words under it. Only a few of them ring.

```swift
/// Which messages of a group chat make a sound for one person. The others
/// still arrive, and change the notification in silence.
struct ChatBell {
    var ifUnread = 15           // minutes before a chat they ignore rings again
    var ifRead = 3              // the same for a chat they have read meanwhile
    private(set) var lastRing: Int? = nil
    private(set) var hasRead = false

    mutating func rings(at minute: Int, namesThem: Bool = false) -> Bool {
        if !namesThem, let lastRing, minute - lastRing < (hasRead ? ifRead : ifUnread) { return false }
        lastRing = minute
        hasRead = false
        return true
    }

    mutating func theyRead() { hasRead = true }
}
```

The first message rings. After that the chat is silent for 15 minutes, unless the person has read it. Whoever reads is taking part, so a new message may ring again, but no sooner than after 3 minutes. A message that names somebody always rings for that person.

| Forty messages from 19:00 to 19:20 | Somebody who ignores the phone | Somebody who reads after each sound |
| --- | --- | --- |
| Every message rings | 40 | 40 |
| Silent for 15 minutes, or until read | 2 | 40 |
| `ChatBell` | 2 | 7 |

The middle row is a rule that sounds fair: once they have read it, it may ring again. It punishes exactly those who react. Each look at the phone earns them the next sound.

What *has been read* is easier to store here than in the railway's inbox. Messages in a chat have numbers that only go up, so one number is enough for each person and chat: read up to 212. If two devices report 209 and 212, the larger wins, in whichever order they arrive. That number also clears the notification on the other devices, and the count on the icon is the difference between it and the newest message.

Two further cases need an answer in advance. When somebody deletes a message, the notification that quotes it must go too, on every phone, so it needs the message's identifier. And if the chat is encrypted from end to end, the server cannot write "Church is locked" into the push, because it does not know it. It sends the encrypted text, the phone's service extension opens it, and if that fails, the notification says "New message in Choir". Test that fallback. In an encrypted chat it is what people see on their worst day.

And the address at 19:12? Nobody was named, so those who have ignored their phones hear nothing before 19:15. The remedy is a button for the person who writes: "Important: ring for everybody". Allow it once a day for each group, and it will keep its meaning.

## Heard, felt and missed

Not everybody reads a notification. Some hear it: a screen reader speaks the text from start to end, and earphones or a car can do the same for people who can see perfectly well. Read your messages aloud, once. "Plat. 4, +25 min" is fine for the eye and noise for the ear. "18:04, platform 4, 25 minutes late" works for both. Emoji are usually spoken by name, each time, so three trains in a row become three words before the first fact.

Some feel it. A person who is deaf may rely on vibration or on a flashing light, which iPhones can be set to give, and somebody whose phone lies on a desk across the room gets neither. A distinctive sound for platform changes helps those who know it, and must never be the only thing that tells a platform change from an offer.

Some miss it. A banner stays for a few seconds, and that is too short for a slow reader, for somebody with shaking hands, or for a parent holding a child. So whatever a banner offers must also be in the inbox and on the relevant screen, buttons included. And an app that shows its own banner while it is open should leave it there until it is dismissed, if it concerns something the person has to do.

## A message that keeps changing

For the hour around departure, single notifications are the wrong form. The delay moves, the platform is announced, the train arrives, and each message only repairs the one before. Both platforms now have a form for this: one display that stays on the lock screen and changes in place. On iOS it is a *Live Activity*, on Android 16 and later a *Live Update*.

It suits something with a beginning, an end and a reason to glance at it, such as a journey that starts within the half hour. It is wrong for a refund and forbidden, in Android's guidance, for advertising.

| Question | What the platforms say |
| --- | --- |
| How long may it run? | On iOS, 8 hours, after which it may stay on the lock screen, finished, for up to 4 more |
| How is it updated from a server? | On iOS by push, with a payload of at most 4 KB. Urgent updates count against an hourly budget that the system sets; those sent with the lower priority do not |
| Must every phone be told separately? | From iOS 18, no: phones can subscribe to a channel, and one request reaches all who follow the 18:04 |
| What if updates stop? | On iOS, send a time after which the content counts as stale, so that the display can say so |
| Who decides? | The person, who can switch it off or, on Android, turn it back into an ordinary notification |

A display that changes in silence does not replace the ringing kind. Divide the work by one question: does the person have to *do* something different now? A delay of 25 instead of 23 minutes changes the display. Platform 4 instead of 2 changes it and rings. And end it when the journey ends, since a train that arrived an hour ago is still on somebody's lock screen, taking space from what matters now.

## Where does a tap lead?

Straight to the thing itself, even if the app was closed and the person has to sign in first. Carry the destination through those steps. If the item no longer exists, say so and show the nearest useful page.

The payload carries the destination as a link, such as `rail://journey/J8812`. Chapter 2 gave the job of opening screens to a coordinator, which can go straight to any screen. The same reader handles links from emails and web pages, which anyone could write, so it accepts only what it understands.

```swift
/// Places a notification can open.
enum Destination: Equatable {
    case journey(String)
    case refund(String)
    case inbox
}

/// Reads a link such as "rail://journey/J8812". Anything unreadable or unknown
/// opens the inbox: never a crash, never a blank screen.
func destination(of link: String) -> Destination {
    guard let url = URLComponents(string: link), url.scheme?.lowercased() == "rail" else { return .inbox }
    let parts = url.path.split(separator: "/").map(String.init)
    guard parts.count == 1, let id = parts.first,
          id.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber) }) else { return .inbox }
    switch url.host {
    case "journey": return .journey(id)
    case "refund": return .refund(id)
    default: return .inbox
    }
}

/// Carries a tapped destination through sign-in, and keeps it away from
/// anyone it was not meant for.
struct TapRouter {
    private(set) var waiting: (place: Destination, user: String)?

    /// `user` is who the message was for; `signedIn` is who is using the app.
    /// Returns where to go now, or nil to show the sign-in screen first.
    mutating func tapped(_ link: String, for user: String, signedIn: String?) -> Destination? {
        let place = destination(of: link)
        guard let signedIn else {
            waiting = (place, user)
            return nil
        }
        return signedIn == user ? place : .inbox
    }

    /// After sign-in: the waiting destination, if it belongs to this person.
    mutating func signedIn(as user: String) -> Destination? {
        defer { waiting = nil }
        guard let waiting, waiting.user == user else { return nil }
        return waiting.place
    }
}
```

`destination(of:)` falls back to the inbox at every doubt. A link from a newer server, such as `rail://ticket/T1`, means nothing to this version, and the inbox beats a crash; it is Chapter 3's rule of skipping unknown cards again. An identifier with anything but letters and digits is refused before it can reach a request URL.

`TapRouter` handles what a tap can meet.

| Signed in as | Message for | What happens |
| --- | --- | --- |
| Ana | Ana | Open the journey at once |
| Nobody | Ana | Show sign-in, keep the destination; open it if Ana signs in |
| Nobody, then Ben signs in | Ana | Ben gets the normal home screen, never Ana's journey |
| Ben | Ana | Ben's own inbox |

The last row is rare, since Ben's sign-in moves the tablet's token to him, but a message sent just before can arrive just after. The payload names its person with an opaque identifier, never an email address.

If the journey has been cancelled and removed by the time of the tap, the journey screen gets "not found" from the server, says so in a sentence and offers the list of journeys. A tap that ends in a spinner and an empty page teaches people to stop tapping.

One case remains, and it is the commonest of all: the app is already open. On iOS the system asks the app, through its notification delegate, what to do with a message that arrives in the foreground. An app with a delegate that does not implement that method shows nothing at all, which surprises many teams in their first week. The railway's rule is to update the screen in silence if the message is about the journey on it, and otherwise to show its own quiet strip at the top, which stays until it is dismissed. Never move the person to another screen because a message came. They were in the middle of something, perhaps with a finger already on its way to a button.

## The tap that beat the data

Suppose Ana had not gone swimming that evening. At 17:48 she has the phone in her hand, and taps "18:04: now platform 4". The journey screen opens, asks the server, and shows platform 2.

No line of code is wrong. The change was written to the main database, and the message was sent a moment later. The screen's request was answered by a copy of that database which was two seconds behind, or by the short-lived cache that "From event to phone" recommended. The push was *faster* than the truth it points at. This happens most with the people who react most quickly, and it does the worst thing a notification can do: it makes somebody doubt the correct news.

![Three lanes: the server's database, a read copy and Ana's phone. Platform 4 is written at 17:48:00, the push leaves at once and is tapped at 17:48:01, but the read copy still answers platform 2 with version 6 until 17:48:02. The phone compares version 7 from the message with version 6 from the answer and keeps showing platform 4](07-tap-race.svg)
<p align="center">Figure 10: The message knows more than the server's answer, and can prove it</p>

The cure is a number. The payload already has room for the fact itself, and it should also say how recent the fact is: a version that the server raises by one with every change.

```swift
/// What is known about one train's platform, and how recent it is. The server
/// adds one to the version whenever the platform changes.
struct PlatformNews: Equatable { let version: Int; let platform: String }

/// The more recent of what the message said and what the server answered.
func newer(_ a: PlatformNews?, _ b: PlatformNews?) -> PlatformNews? {
    guard let a, let b else { return a ?? b }
    return a.version > b.version ? a : b
}
```

The screen opens with what the message said, asks the server, and shows whichever is more recent. If the answer has the older version, it asks again after a few seconds. The comparison also handles the opposite case, a message from 17:48 tapped at 17:58, when the server has since gone on to version 8.

Do not use the clock for this. Two servers that disagree by a second would bring back the fault that you are curing, on some evenings and not on others.

The payload is a hint, though, and not a record. Use it for the first second of one screen, and never write it into the store from Chapter 4 as if the server had confirmed it. A payload can be old, and on a shared tablet it can belong to somebody else.

## Buttons on the message

Both platforms allow buttons under a notification: up to three on Android, while iOS shows the first two in a banner and more when the notification is opened out. "Show my ticket", "Mute this train for today", "Take the 18:34 instead". A good button saves opening the app at all.

A button is pressed at a time that you do not control, which has four consequences.

*It may be pressed late.* A notification sent at 17:55 may still lie there at 18:40. "Take the 18:34 instead" must carry the offer it refers to, and the server must check whether that offer still stands. If it does not, answer with a new notification that says so. If the app stays silent, the person will stand on platform 2 believing they have a seat.

*It may be pressed on a locked phone, by anybody who can reach it.* Both systems let you mark a button as needing an unlocked phone: `authenticationRequired` on iOS, `setAuthenticationRequired` on Android. Mark everything that spends money, reveals a fact or cannot be undone. "Mute this train" needs no lock.

*It may be pressed with no signal.* The app is woken in the background for a short time to handle the press. The action goes into the outbox of Chapter 4 with its own identifier, exactly as if it had been pressed on a screen, and the notification changes to say "Will change your seat when you are back online". It must not say "Changed".

*It may be pressed twice, or on two devices.* The idempotency key from Chapter 3 takes care of that, if it is built from the offer and not from the press.

Some deeds should never be buttons. "Cancel my ticket" next to "Show my ticket", in a list that people swipe through half asleep, will sooner or later be pressed by mistake. If a deed needs the question "Are you sure?", it needs a screen, and the button should open that.

## One person, three screens

Ana has a phone, a tablet and a computer at work. A message to all three is one message to you and three to her: three sounds, within a second of each other, and three numbers on three icons. She reads it on the phone. When she picks up the tablet in the evening, there it is again.

Four rules make several devices feel like one.

**Count per person.** The daily limit of five applies to Ana, not to each of her screens.

**Ring where she is.** The server knows which device was used last, because each launch checks in. Send there first, with sound. If nobody has seen the message two minutes later, send to the others.

**Clear everywhere.** When a message is opened, or its screen is seen, on one device, take it away from the others.

**Send whole numbers.** The number on the icon is set by each push, on iOS, to exactly the value in the payload. The phone does not add. A server that sends "1" with every message produces an icon that says 1 for ever, and an app that adds one for each push drifts as soon as a push is lost. Compute the number from the inbox each time, and send zero to remove it.

```swift
/// What one person has been told, and what they have seen on any device.
struct Inbox {
    private(set) var notes: [Note] = []
    private(set) var seen: Set<String> = []

    mutating func receive(_ note: Note) {
        if !notes.contains(where: { $0.id == note.id }) { notes.append(note) }
    }

    mutating func markSeen(_ ids: [String]) { seen.formUnion(ids) }

    private func unseen(now: Int) -> [String] {
        worthShowing(notes, now: now).map(\.id).filter { !seen.contains($0) }
    }

    /// The number for the app's icon: always the whole number, never "one more".
    func badge(now: Int) -> Int { unseen(now: now).count }

    /// Of the notifications lying on a device, those to take away.
    func toClear(from shown: [String], now: Int) -> [String] {
        let live = Set(unseen(now: now))
        return shown.filter { !live.contains($0) }
    }
}

/// Which devices make a sound at minute `now`. The one used last rings at once,
/// and the others only if the message is still unseen `patience` minutes later.
func devicesToRing(lastUsed: [String: Int], sent: Int, now: Int, seen: Bool, patience: Int = 2) -> [String] {
    guard !seen, let first = lastUsed.max(by: { ($0.value, $0.key) < ($1.value, $1.key) })?.key else { return [] }
    return lastUsed.keys.filter { now == ($0 == first ? sent : sent + patience) }.sorted()
}
```

![Three rows for Ana's phone, tablet and laptop. The phone, used last, rings at 17:48. Nobody has seen the message at 17:50, so the tablet and the laptop ring too. At 17:53 Ana opens it on the tablet, and the phone and the laptop take it away and set their number from 2 to 1](07-three-screens.svg)
<p align="center">Figure 11: One message, two waves, and one reading that clears all three</p>

`badge` uses `worthShowing`, so three delays to one train count as one, and a message that has expired unseen does not count at all. Nothing irritates quite like a red number that leads to an empty list.

Clearing has a weakness. The usual way to tell another device to remove a notification is a silent push, which the system may delay or drop, as the next section says. The reliable moment is the launch, when the app compares what is on the screen with the inbox and removes what `toClear` returns. Between the two, some old notifications will lie on a tablet for a day. That is untidy and harmless, *if* the messages were written as whole states with a time in them.

Two minutes of patience is right for a message that is useful for hours. For a platform change four minutes before departure, ring everything at once. Being told three times is a small price then. `patience: 0` does it, and the server can choose it from the time that is left.

### The inbox itself

Several sections of this chapter have now said "it is in the inbox", so it had better be a good one. It is the list behind a bell in the corner of the home screen, and four decisions make it useful.

*What goes in?* Everything that was decided about this person: what was sent, what was held, what was dropped for the daily limit, and what was meant only for the inbox. Messages for which a topic is muted stay out, since the person has said that they do not want to know. Sign-in codes stay out too. They are worthless after ten minutes and dangerous before.

*What does a line say?* The newest state of its subject, with the time of the event and not of the reading. Three delays to the 18:04 are one line, and opening it shows the history, "17:41 ten minutes, 17:55 twenty-five", for the person who wants to claim compensation later.

*When does a line go?* An expired platform change is no longer news, but it is evidence. The railway keeps every line for 60 days and shows expired ones in grey, without counting them.

*What counts as seen?* A line that was on the screen for a second, or whose subject was opened by another way. Somebody who looks at the 18:04 on the journey screen has seen its news, and the bell should know that. Most annoying numbers on icons come from forgetting this rule: the person knows everything, and the bell insists that they do not.

The inbox lives in the store from Chapter 4 and is fetched on launch, so it can be read in a tunnel. It is also the cheapest test of the whole system. When somebody complains that they were not told, the inbox shows whether the server *decided* to tell them, and the search is halved at once.

### The device used last

What does "used last" mean for somebody who has not touched any device since midnight? It is a guess, as the whole rule is. The phone in the pocket is usually a better guess than the laptop on the desk, so a real version prefers the phone unless another device was used in the last few minutes. Keep the rule simple enough to explain to somebody who asks why their tablet rang.

## Private words

Notifications appear on locked screens. Use "You have a new message from your clinic" and not the result of the test.

The lock screen is only the first reader. The payload passes through the push service's servers, may appear on a watch, and a car may read it aloud.

| Approach | What is in the payload | Cost |
| --- | --- | --- |
| Full text | "Refund of £14.20 paid to card ending 4421" | Anyone near the phone learns it |
| Neutral text | "A refund has been paid" | The person must open the app for details |
| Identifier only, text filled in on the phone | `{"refund": "R77"}`; the app fetches the details | A request at delivery time, and a fallback when it fails |

The third approach uses a feature of both platforms. On iOS a *notification service extension*, a small part of the app, may change a marked notification's text in the short time before it is shown, around half a minute. On Android the app can receive a data message and build the notification itself, though Google advises against slow work such as a network request at that moment, since the process may be stopped before the notification appears. Either way the sensitive words never pass through the push service. The fetch can fail, so the payload still carries neutral text to fall back on. A middle way avoids the request: put the text in the payload, encrypted with a key that only this installation holds, and decrypt it on the phone. Google's documentation recommends that for private content, since its own service can read what passes through.

Android has one more tool. Each notification has a visibility on the lock screen: public, private or secret. A private one shows its existence but hides its words until the phone is unlocked, and the app may supply a public version to be shown meanwhile. On iPhones the person decides, in settings, when previews are shown. So you cannot rely on it there, and the wording has to be safe by itself.

A *silent* push is the extreme case: no text at all, only a request to wake the app briefly so it can refresh, say to remove a refunded ticket from the offline list. The system decides whether and when to wake the app and throttles apps that send many, so use them to make the next launch fresher, never for work that must happen on time; Chapter 6 explains why.

### Who else might be reading?

The person holding the phone is not always the person who owns the account, and not always a friend. Someone who has left a violent partner may still be signed in on a tablet in the old house, where every message says which train she takes and when. The app cannot know that. It can do three things that cost little.

Show the list of devices that receive messages, with the time each was last used, and a button beside each to stop it. The registry already holds all of that. Tell the person when a new device is added, on the devices that were there before. And make "sign out everywhere" do what it says: remove every installation at once on the server, and not wait until each device next asks.

Sign-out also has work to do on the device itself. Unlinking stops the next message and does nothing about the four that already lie on the lock screen. The app must remove delivered notifications, cancel the local reminders that it has planned, and set the number on the icon to zero. The case of the cheese cellar shows how many such reminders there can be.

### Codes

Sign-in codes are the messages that thieves want most. Say what the code is for, never ask for it to be sent on, and put nothing else into the message: "482 913 is your code to sign in on a new phone. We will never ask you for it." Recent Android versions hide one-time codes from other apps that can read notifications, but that covers only part of the ways in which a code is stolen, and none of the ways in which a person is talked into reading it out.

Sending the code as a push has a flaw of its own. It arrives on the device that is already signed in, which proves that somebody holds that device and nothing more. For somebody signing in on a new phone because the old one was stolen, the push goes to the thief.

## Case: a cheese cellar with no signal

A cheesemaker ripens her cheese in three caves cut into a hill. Every wheel must be turned: eight times in its first two days, six hours apart, and then once each morning for four weeks. She has a phone, two helpers in summer, and no signal at all below the entrance. She wants the phone to tell her when to turn what.

Nothing in this chapter so far can help her. A push needs a server that knows and a phone that can be reached. Here the knowledge is in the phone, and the phone is in a hole.

Both platforms let an app hand the system a notification in advance, with a time: a *local notification*. The system shows it even if the app has been closed for a week. No server takes part, and no signal is needed. The app's whole task is to keep the system's list correct, and that is harder than it sounds.

### Sixty-four places

On iOS the list is short. Apple's documentation states that the system keeps the 64 notifications that are due soonest and discards the rest. It says so in one sentence, on a page that few people open. Do not count on the system to complain about the 65th.

She makes a batch every Monday, Wednesday and Friday at 10:00. At noon on Friday 23 October, 13 batches need turning, and between them they have 218 turns to come. Hand these to the system one by one, and the 64th falls on Wednesday 28 October at 08:00. After that the phone is silent. In an ordinary week nobody notices, because she enters a new batch every two or three days, and each time the list is filled again. Then she takes a week off and leaves the phone with a helper, who waits for it to ring.

The way out is to notice that at 08:00 she needs one reminder and not twelve.

```swift
/// One batch of cheese to be turned at one moment.
struct Chore: Equatable { let at: Date; let batch: Int }

/// What is still to be done for a batch: 8 turns, each 6 hours after the last
/// one was really made, and then one each morning at 8 for 28 days.
func chores(batch: Int, made: Date, turned: [Date] = [], zone: String) -> [Chore] {
    var last = turned.last ?? made
    var due: [Chore] = []
    for turn in 0..<36 where turn >= turned.count {
        if turn < 8 {
            last += 6 * 3600
        } else {
            guard let morning = nextTime(atHour: 8, after: last + 12 * 3600, zone: zone) else { break }
            last = morning
        }
        due.append(Chore(at: last, batch: batch))
    }
    return due
}

/// A reminder as the phone's own list holds it. The id depends only on the
/// moment, so planning the same thing twice gives the same id.
struct Reminder: Equatable {
    let id: String
    let at: Date
    var text: String
}

/// Chores within half an hour of each other share a reminder. The system keeps
/// only the `slots` nearest ones, so the last of them says that it is the last.
func reminders(for chores: [Chore], now: Date, slots: Int = 64) -> [Reminder] {
    var groups: [[Chore]] = []
    for chore in chores.sorted(by: { ($0.at, $0.batch) < ($1.at, $1.batch) }) where chore.at > now {
        if let first = groups.last?.first, chore.at.timeIntervalSince(first.at) <= 1800 {
            groups[groups.count - 1].append(chore)
        } else {
            groups.append([chore])
        }
    }
    var result = groups.prefix(max(0, slots)).map { group in
        Reminder(id: "turn-\(Int(group[0].at.timeIntervalSince1970) / 60)", at: group[0].at,
                 text: "Turn " + group.map { "\($0.batch)" }.joined(separator: ", "))
    }
    if groups.count > slots, !result.isEmpty {
        result[result.count - 1].text += ". Then open the app: this is the last reminder it could store"
    }
    return result
}

/// What to do to the system's list so that it becomes the wanted one.
func changes(from pending: [Reminder], to wanted: [Reminder]) -> (cancel: [String], add: [Reminder]) {
    let ids = Set(wanted.map(\.id))
    return (pending.map(\.id).filter { !ids.contains($0) }, wanted.filter { !pending.contains($0) })
}
```

Merged, the 218 turns need only 38 reminders, and the last one is due on 22 November. Everything that is known fits.

![Two bars over a calendar from 23 October to 22 November. The upper bar, one notification for each turn, uses its 64 slots by Wednesday 28 October and is empty after that. The lower bar, one notification for each moment, needs 38 slots and reaches the end on 22 November](07-cellar-slots.svg)
<p align="center">Figure 12: The same 218 turns, with 64 places to put them in</p>

It will not always fit. With only 20 places, the last stored reminder would be the one for 4 November, and it would say so itself: *Turn 10, 11, 12, 13, 14, 15, 16, 17, 18. Then open the app: this is the last reminder it could store.* The limit is not hidden any more. It is told to the one person who can do something about it. Each time the app opens, it plans again from now, and the horizon moves on.

On Android there is no such list of 64, and there are other traps. The app sets alarms, and the documentation says that they are cleared when the phone is switched off, so the app has to ask to be started after a restart and set them again. An alarm at an exact minute needs a permission that newly installed apps no longer get automatically. For cheese, ten minutes either way are fine, so this app should use the ordinary, inexact kind and ask for nothing.

### Six hours, or six o'clock?

Look at batch 18, made on the Friday at 10:00. Its first eight turns fall at 16:00, 22:00, 04:00, 10:00, 16:00, 22:00, 03:00 and 09:00. The seventh is no mistake. In the night to Sunday 25 October the clocks go back, and six hours after 22:00 it is 03:00.

The first eight turns are about the cheese, which needs *time to pass*, and the cheese does not know about clocks. The morning turns are about the cheesemaker, who gets up at 8 whatever the sun does. One rule adds seconds, the other asks the calendar, and an app that uses either rule for both is wrong for one hour twice a year. Most reminder apps contain both kinds without saying so. "Take one tablet every six hours" is the first and "take one with breakfast" is the second, and the person who types in the reminder should be asked which is meant.

The zone passed to `chores` is the *cellar's*. When she flies to a cheese fair in Canada and leaves the work to a helper, the turns do not move with her.

### When the plan meets the person

She was meant to turn batch 18 at 22:00 on Friday, fell asleep, and did it at 23:40. The next turn is six hours after the *real* one, so it moves to 05:40, and so do the five after it. The phone's list is now wrong in six places.

A simple program removes everything and adds everything again. If the app is stopped halfway, by the system or by an empty battery, she is left with no reminders at all. `changes` compares the two lists instead: cancel 6, add 6, leave the other 30 alone. The identifiers make this possible. They are built from the moment and not at random, so the same plan always yields the same identifiers, and a reminder for the same moment with different batches simply replaces the old one. Add before you cancel, and an interruption leaves one reminder too many instead of one too few.

What about the two helpers? If one of them has turned batch 18 at 22:00, the cheesemaker's phone does not know, and in a cave without a signal it cannot. The app could sync when the phones next see a network, as in Chapter 4. But the honest solution hangs on the door of the cave: a card on which whoever turns the cheese writes the time. Design the app so that it takes that card into account, with a button "Already turned, at…" that lets her enter a time in the past. A notification is a poor way of holding two people to one truth.

One more question reveals whether you have understood the setting. What if permission for notifications is refused? For the railway, the app still works. This app would be useless in a way that ruins food. So it asks on the first batch, explains in a sentence, and if the answer is no, it says on the first screen, in plain words and permanently, that it will *not* remind her.

## Case: a trout farm at three in the morning

A trout farm keeps 40,000 fish in tanks fed by a stream. If a pump stops, the oxygen in a tank falls, and the fish begin to die within about half an hour. A sensor sends a value every minute. Five people work there, and all five live within ten minutes by car. When the value falls too low, *one of the five* must wake up.

This turns the railway's problem upside down. There, one message in a hundred may be lost, because the screen holds the truth and the harm is small. Here nobody is looking at a screen. The message is the only thing that exists at three in the morning, and it has to work once every two years, for people who are asleep.

### A push is not an alarm

The team's first idea is a push to all five phones, marked as urgent. Start with a rule, not with code: Google's documentation says that its messaging is not designed for emergency alerts or other high-risk uses, where a failure could lead to death, injury or damage to the environment, and that its terms forbid such use. On iOS, a sound that breaks through a muted phone needs a special permission that Apple has to approve. So a push may be an *extra* here and never the alarm itself. If lives depended on it, a certified alarm system would have to do the work, and an app would have no place in the chain.

Suppose, for a calculation, that a sleeping person notices a push within two minutes with a chance of 0.3, and a ringing telephone with a chance of 0.6. The numbers are guesses, and a farm should replace them with its own, from trials.

Five pushes at once: the chance that nobody notices is $0.7^5 = 0.168$. One alarm in six goes unheard, and waiting longer does not help, since a push makes its sound once.

Telephone calls, one after another, two minutes each: after 10 minutes the chance that nobody has answered is $0.4^5 = 0.010$. That is far better in the end and worse at the start, since after two minutes only one person has been tried.

Both together, with the calls starting two minutes after the push, beat either.

| By minute | Push to all | Calls in turn | Push, then calls | Push, calls and a siren |
| --- | --- | --- | --- | --- |
| 2 | 0.168 | 0.400 | 0.168 | 0.168 |
| 4 | 0.168 | 0.160 | 0.067 | 0.013 |
| 6 | 0.168 | 0.064 | 0.027 | 0.005 |
| 10 | 0.168 | 0.010 | 0.004 | 0.001 |
| 15 | 0.168 | 0.010 | 0.002 | 0.0003 |

### The number that does not move

These figures assume that the phones fail independently of each other, and they do not. Why did the pump stop? Perhaps because a storm cut the power, and the same storm took the mobile mast with it. Then five pushes and five calls all fail together, and it makes no difference how many there are.

```swift
/// One try at waking somebody: the minute by which an answer would have come,
/// and the chance of getting one.
struct Attempt {
    let minute: Int
    let chance: Double
    var needsMobile = true
}

/// The chance that nobody has answered by `minute`, if people sleep or wake
/// independently of each other. `mastDown` is the chance that whatever raised
/// the alarm has silenced the mobile network as well.
func nobodyYet(by minute: Int, _ attempts: [Attempt], mastDown: Double = 0) -> Double {
    func silence(_ tries: [Attempt]) -> Double {
        tries.filter { $0.minute <= minute }.reduce(1) { $0 * (1 - $1.chance) }
    }
    return (1 - mastDown) * silence(attempts) + mastDown * silence(attempts.filter { !$0.needsMobile })
}
```

Let that happen in 3 of 100 alarms. After 15 minutes, push and calls together leave nobody awake with a chance of 0.032, not 0.002. A second round of calls, and a third, bring it to 0.030 and never below. All that remains is the common cause.

![Four curves of the chance that nobody has answered, over 15 minutes, on a scale of powers of ten and with a chance of 3 in 100 that the mobile network is down as well. Push alone stays flat at 0.19. Calls fall to 0.04. Push followed by calls falls to 0.03 and stays there. With a siren that needs no network the curve falls to 0.006](07-nobody-yet.svg)
<p align="center">Figure 13: More of the same does not get below the common cause. Something different does</p>

The siren on the roof, wired to the sensor by a cable, with its own battery, lowers the figure to 0.006. On a quiet night it is by far the most unpleasant component, and on a stormy one it is the only one that works. The general lesson is about *independence*: a second channel is worth as much as it differs from the first. An email and a push to the same phone are one channel.

### Taking it, and standing down

When somebody answers, the others need to know, or five people drive through the night. So an alarm has three states: ringing, taken by a named person, and over. "I am going" is a button on the message and a digit pressed during the call. It stops the ringing for the rest, who get one quiet message: "Marta is on her way. Tank 3, 4.1 mg/l." If Marta's phone has not confirmed at the farm's gate within 15 minutes, or if the oxygen is still falling, the ringing starts again, with a different person first.

Notice who may end the alarm: the sensor, and not a person. "Taken" means that somebody is responsible. "Over" means that the oxygen is back. A system that treats the first as the second will one night be silenced by somebody who pressed the button, turned over and slept on.

### An alarm that is never heard

The alarm runs once every two years. On an ordinary day, how do you know that it would? The most likely failure is the quietest: a flat battery in the sensor, an expired certificate, a phone replaced last spring. "No alarm" looks the same as "no alarm possible".

Turn silence into a signal. The sensor sends a value every minute, so if none comes for five minutes, *that* is an alarm. Once a week, on Mondays at 11:00, the whole chain runs with the word "Test", on every phone, with the siren. Each person confirms, and by noon somebody looks at who has not. The test costs five people ten seconds. It finds the replaced phone within a week and not at the moment when it is needed.

And count the false alarms. If a sensor cries out every second week because algae grow on it, people begin to sleep through it, and the 0.6 in the table silently becomes 0.2. Cleaning a sensor belongs to the design of a notification.

## Case: a newspaper's news desk

A regional newspaper has 90,000 readers who have asked for urgent news. Here a *person* writes the message, in a hurry, at a desk, and presses a button. No event, no rule and no facts from a database. The editor's skill is the whole content, and her mistakes are too.

### Before the button

The editor sees what she types as the readers will: cut at the width of a lock screen, a watch and a phone with large text. That small preview prevents more embarrassment than any later check, because the word "not" at position 60 disappears on a watch. "Mayor cleared of fraud charges" must not become "Mayor cleared of fr…", nor, in another word order, something worse.

A second person must approve. It is an old rule in newsrooms, and the program should make it easy instead of preaching it: one tap on the colleague's phone, with the text in full, the number of readers and the words "This will ring 90,000 telephones". If nobody answers within a minute, the editor may go ahead alone, and the record says so. A rule without that exit will be broken with a shared password.

The desk may also use only two levels, chosen by a question and not by a feeling. "Would you ring a reader's doorbell with it?" gives a sound. Everything else arrives silently.

### The stop button

At 11:20 the editor reports that the bridge at Quarry Halt has *collapsed*. It is *closed*. She notices after 40 seconds. What can still be saved?

Nothing that has already been sent can be reliably recalled. The desk can send a replacement with the same collapse key, which corrects the text wherever the message still lies unread, and it does that. It is no help for the reader who has already called his wife. The only real lever is how many readers are reached in the first 40 seconds.

```swift
/// How many readers have the message `seconds` after the button was pressed.
/// After the `first` readers, sending waits for `pause` seconds. `rate`, in
/// readers a second, is above zero.
func reached(after seconds: Double, readers: Int, rate: Double, first: Int = 0, pause: Double = 0) -> Int {
    let early = min(Double(first), seconds * rate)
    let later = max(0, seconds - Double(first) / rate - pause) * rate
    return min(readers, Int((early + later).rounded()))
}
```

| Way of sending | Reached after 40 seconds | All reached after |
| --- | --- | --- |
| 3,000 a second | 90,000 | 30 seconds |
| 300 a second | 12,000 | 5 minutes |
| 1,000 readers, a pause of a minute, then 3,000 a second | 1,000 | 90 seconds |

![Three curves of readers reached against seconds. At 3,000 a second all 90,000 are reached at second 30, before the editor notices at second 40. At 300 a second 12,000 have been reached by then. With a first wave of 1,000 and a pause of a minute, 1,000 have been reached at second 40 and all 90,000 at second 90](07-stop-button.svg)
<p align="center">Figure 14: How far a wrong sentence gets in 40 seconds</p>

The pause after a small first wave is the best of the three. It loses a minute for 89,000 readers, and it gives the desk a minute with the message on their *own* phones, which belong to the first 1,000. Mistakes that nobody saw in the editor jump out on a lock screen. During the pause the button on the editor's screen does not say "Sending…". It says "Stop", in large letters, with the seconds counting down.

Would a slower stream do as well? It punishes the readers for ever and saves less. And a race to be first, which is the usual argument against any pause, is run in seconds only in the newsroom. The reader sees the message when they next look at their phone.

Who should be in the first wave? Not always the same people. If `bucket` from the next section picks them with the message's own identifier as the purpose, each message begins with a different thousand, and nobody is permanently the reader who gets the errors.

### Correcting

A correction must reach exactly those who got the mistake, so the server records for each message who has been sent it. To the 1,000: the same key, the corrected text and the word "Correction" at the front, with a sound, because the wrong version had one. To the other 89,000: only the right version, as if nothing had happened. The article itself carries a line about the error at its foot.

What should *not* happen is a silent replacement. A reader who saw "collapsed" and now finds "closed" in the same place, without a word, doubts either their eyes or the newspaper. This is a difference from the railway, whose estimates are expected to change. A platform number is news, and a retraction is an admission. The mechanism is the same, and the manners are not.

There is one more point about the button. Two editors at two desks may write about the same bridge within a minute. Before sending, the program shows what has been sent in the last hour, and warns if a message shares two or more rare words with one of them. It does not forbid. The one time in a year when both messages are right, nobody will have the patience to argue with a program.

## Four bad days

The railway's first year with notifications had four days that nobody forgot. All are invented, and all four kinds of fault are common.

### The registry that emptied itself

On a Tuesday in March a developer moved the sending program to a new machine. At 10:05 the graphs showed a drop in delivered messages. At 10:20 it was a cliff. By 10:30 the registry had shrunk from 214,000 installations to 31,000, and nobody was receiving anything.

The new machine had been set up from the team's notes, and the notes held the address of Apple's *test* service. The tokens were real. The test service did not know them and said so, 400 with the reason `BadDeviceToken`, 183,000 times. The cleaning code did what it had been written to do.

The sending mistake was repaired in five minutes. The *forgetting* took nine days. A forgotten installation comes back only when its owner opens the app, and those who open it rarely are those for whom a notification was the only link.

With `TokenBrake` the loss would have been 50. The team drew two more conclusions. Deleting became a mark with a date, and marked tokens are swept away only after a week, so that one command can bring them back. And a program that starts with new settings first sends one message to the team's own phones, and stops if that is refused.

A pattern is worth taking from this: any automatic *removal* that is triggered by somebody else's answer needs an upper limit per hour. Ten lines of code turn a catastrophe into an alarm.

### The wall at eight o'clock

One evening in November the railway published engineering works for the whole of the next weekend, at 22:10. The messages went to 60,000 people whose quiet hours had begun, and `decide` held them, correctly, until 8.

At 08:00:00 all 60,000 were released. The sender managed 2,000 a second and was finished in half a minute. At 08:00:31 the app was being opened 203 times a second, each time with five requests. The ticket service, which had never seen more than 40 launches a second, stopped answering, at the one moment of the day when people buy tickets on the platform.

Quiet hours collect. Whatever comes in over ten hours goes out in one instant, and it is the same instant for everybody in a country, because nobody changes the default.

```swift
/// A number from 0 up to `count`, always the same for the same person and
/// purpose; `count` is at least 1. Swift's own `hashValue` changes each time a program starts.
func bucket(_ person: String, for purpose: String, of count: Int) -> Int {
    var hash: UInt64 = 14_695_981_039_346_656_037                       // FNV-1a
    for byte in (purpose + "/" + person).utf8 { hash = (hash ^ UInt64(byte)) &* 1_099_511_628_211 }
    hash ^= hash >> 32
    return Int(hash % UInt64(count))
}
```

```swift
/// App launches in each second after 8:00, when `people` get their held
/// messages. One in four opens the app, on average a minute after the message.
/// `sendRate`, in messages a second, is at least 1.
func launches(people: Int, sendRate: Int, spreadMinutes: Int, dice: inout Dice) -> [Int] {
    var perSecond = Array(repeating: 0, count: 3600)
    for person in 0..<people {
        let slot = spreadMinutes == 0 ? 0 : 60 * bucket("p\(person)", for: "morning", of: spreadMinutes)
        let sent = spreadMinutes == 0 ? person / sendRate : slot + Int.random(in: 0..<60, using: &dice)
        guard dice.happens(0.25) else { continue }
        let wait = -60 * log(1 - Double.random(in: 0..<1, using: &dice))
        let second = sent + Int(wait)
        if second < perSecond.count { perSecond[second] += 1 }
    }
    return perSecond
}
```

The cure is to release over half an hour: each person gets their own minute, from a stable number computed from who they are. A random minute would work too, on the first morning. A stable one has an advantage that shows later. The same person always gets the messages at about the same time, and if the sender has to start again in the middle, it knows who has been served.

![Two curves of app launches per second after 08:00. When everything is released at once, launches rise to 203 a second within half a minute and fall away over five minutes. Spread over 30 minutes, they stay at or below 20 a second](07-eight-wall.svg)
<p align="center">Figure 15: 60,000 held messages, released at once and over half an hour</p>

The number of launches is the same in both cases, about 14,800. The peak is a tenth as high. Two kinds of message are exempt: those that expire within the half hour, and those for a train that leaves in it. They go first, and there are few of them.

The push services have the same wall from their side. Google's advice to large senders says that its own traffic peaks in the first seconds and minutes of each hour, with smaller peaks at the quarters, and asks senders to avoid those moments and to raise their rate gradually. If your messages are not tied to the clock, start at 08:07.

Why does the comment in the listing warn against `hashValue`? Because Swift seeds its hash values anew each time a program starts. A team that used it would find, after each restart, everybody in a different minute, and nothing in their tests would have told them.

### The loudest channel

In June the marketing team had an offer that would end the same evening. The channel for offers was silent, and only 40% of people had it on. The channel for platform changes was loud, and 97% had it. Somebody found that the sending form let you choose.

The offer went to 190,000 people as a platform change. It sold well. Within a day 11,000 of them had switched off the channel, and those switches cannot be undone from outside: on Android an app may not turn on again what a person has turned off. In August a platform change at Fernhill reached 9,000 people fewer than it would have done in May.

The form was the fault, and not the team. Who may send what is a rule, and it belongs in code: each kind of message has a fixed channel, a fixed level and one owner, and the sender cannot choose them. A new kind needs a review by a person whose job is the *channel* and not the campaign. The railway also wrote down a sentence that settled many later debates: *a channel is a promise to people about what will come through it.*

### Platform 25

In October a new release of the Welsh texts went out. That afternoon 1,900 people read that their train would leave from platform 25 and was 4 minutes late. It was 25 minutes late, from platform 4. Fernhill has six platforms, so most of them laughed. A few ran.

The sentence had places for its values, filled in order: the time, the platform, the delay. In the translation the delay came before the platform, as it reads better there, and the places were still filled in the old order. Every test had passed. Most of them ran in English, and the few for Welsh compared the sentence with itself.

Two repairs were made. The places now have *numbers*, as the string tables of both platforms allow, so that a translator can put the third value before the second. And a test renders each sentence in each language with values that cannot be confused with each other, `18:04`, `4` and `25`, and checks that the platform's value stands beside the word for platform. A person who reads the language looked at the rendered list once, all 72 sentences, in a quarter of an hour. Nobody had ever made such a list before.

## Is it working?

*Open rate*, the share of delivered messages that were tapped, is easy to measure and rewards loud text. The harm shows elsewhere: people switching off a channel or all notifications, or deleting the app.

Take an illustrative case. The weekly offer goes to 200,000 people. Three per cent open it, and 900 buy a ticket they might not otherwise have bought. But 0.5 per cent, 1,000 people, switch off the app's notifications entirely, and that switch does not know offers from platform changes. If each would have received 20 journey alerts a year, one offer has cost 20,000 useful messages a year, and the cost grows each week it is sent.

Two practices keep this visible. Track *reachable people*, those with each channel switched on, as a number that must not fall. And keep a *holdout group*, a random 5 per cent who never get the offer; after eight weeks, compare their ticket sales with everyone else's. A small difference means the offers mostly move purchases that would have happened anyway.

### Nine hundred sales, or a hundred?

Why would people who open an offer buy more, if the offer does little? Because of who opens it. Somebody who travels every day opens more messages from the railway *and* buys more tickets, offer or no offer. A dashboard that counts purchases after an opening counts those people, and thanks the offer.

```swift
/// Totals since the offers began, for everybody who gets them and for those held out.
struct OfferCount {
    var afterOpening = 0        // purchases in a week when the offer was opened
    var sent = 0, held = 0      // purchases in each group

    /// Extra purchases for every 100 people who get the offer, and the
    /// standard error of that number.
    func extra(sentTo: Int, holdout: Int) -> (perHundred: Double, error: Double) {
        let a = Double(sentTo), b = Double(holdout)
        return (100 * (Double(sent) / a - Double(held) / b),
                100 * (Double(sent) / (a * a) + Double(held) / (b * b)).squareRoot())
    }
}

/// Weekly offers, counted after each week. One person in ten travels a great
/// deal: they open more offers and buy more tickets, offer or no offer. Opening
/// one makes anybody 15 per cent more likely to buy in that week.
func offerTrial(weeks: Int, sentTo: Int, holdout: Int, seed: Int) -> [OfferCount] {
    var dice = Dice(seed: seed), total = OfferCount(), history: [OfferCount] = []
    for _ in 0..<weeks {
        for person in 0..<(sentTo + holdout) {
            let keen = person % 10 == 0, getsOffer = person < sentTo
            let opens = getsOffer && dice.happens(keen ? 0.15 : 0.0167)
            guard dice.happens((keen ? 0.24 : 0.02) * (opens ? 1.15 : 1)) else { continue }
            if getsOffer { total.sent += 1 } else { total.held += 1 }
            if opens { total.afterOpening += 1 }
        }
        history.append(total)
    }
    return history
}
```

In this simulation the truth is known, since we wrote it: opening an offer makes a person 15% more likely to buy in that week. This is what a team would see.

| After | Bought after opening | Extra sales a week, from the holdout | The range that fits the data |
| --- | --- | --- | --- |
| 1 week | 857 | 453 | -338 to 1,244 |
| 4 weeks | 3,504 | 131 | -270 to 531 |
| 8 weeks | 6,886 | 228 | -53 to 509 |

![Bars for eight weeks. The purchases after opening grow by about 860 each week to 6,886. The extra purchases estimated from the holdout group are far lower, with a wide range that includes zero in every week and stays below the bars from the third week on](07-opens-extra.svg)
<p align="center">Figure 16: What the dashboard credits to the offer, and what the holdout group allows</p>

The dashboard says about 860 sales a week. The holdout says: probably somewhere between none and 500. The effect built into the program is about 110 a week, an eighth of what the dashboard claims.

Be careful with the conclusion in both directions. After eight weeks the test has *not* shown that the offer sells anything, as its range includes zero. Nor has it shown that it sells nothing. What it has shown is that 860 is wrong, and for the decision that is enough: a hundred or two extra sales a week, against 1,000 people a week who switch off everything. A wider holdout, 20% in place of 5%, would narrow the range. Learning From Data's Chapter 5 explains how to choose its size before you begin, and why you should not look every day and stop when you like the answer.

### Was it in time?

For the useful messages you cannot run the same test, since nobody would hold back a platform change from 5% of the passengers to see who misses the train. Measure them by *time* instead. A platform change is worth something if it arrives while there is still time to walk over the bridge, which takes three minutes at Fernhill. So for each message about a platform, record how many minutes were left when it was sent, and count the share that had fewer than three.

This one number leads to unexpected places. When the railway first computed it (the figures are invented), 14% of the platform messages came too late to be of use. The team expected to find a slow queue. The queue took two seconds. The controllers at Fernhill entered a change of platform into the computer *after* they had announced it on the loudspeaker, on average four minutes later, as that was the order printed on their form. A new form cut the share to 5%. No change to the app could have done as much.

The same holds for most systems that send notifications. The time between the event and somebody typing it in is usually longer than everything that happens afterwards, and no graph shows it, because each graph begins when the event reaches the server. Go and watch, once, where the news comes from.

## Testing notifications

The pure functions in this chapter deserve tables of cases: every hour of the day, both nights the clocks change, every kind of link. The rest needs a real device, because notifications behave differently in each state the app can be in.

| Situation | What to check |
| --- | --- |
| App open on the relevant screen | The app's own rule applies: the screen updates, or the quiet strip appears |
| App in the background, or removed from memory | A tap opens the right place |
| Signed out | A tap leads to sign-in, then to the destination, and never to another person |
| Permission refused, or the channel off | The feature still works; the inbox still fills |
| Time zone changed while travelling | Quiet hours follow the person after the next launch |
| The item has gone by the time of the tap | A sentence and a useful page |

Simulators can receive a push from a file, with `xcrun simctl push`, so a payload can be tested without a server. Apple's push service also has a test environment, and development builds get tokens that only it accepts. Mixing the two up is the classic cause of "notifications work for the team but nobody else".

### A day, written out

`decide`, `worthShowing` and `release` each have their tests, and each is right. Ana still stood on the wrong platform. The mistake was in how they work *together*, and tests of single functions do not see that. It becomes visible when you run a whole day through all of them and print what one person would have heard.

```swift
/// Something that happened, ready to be judged for one person.
struct Happening {
    let note: Note
    let topic: String
    var urgent = false
    var canWait = false         // leaves the last two places of the day free
}

/// What one person would have heard on some days, line by line, for somebody
/// to read. Minutes count from midnight on their own clock, on a Monday.
func diary(_ events: [Happening], days: Int, _ wishes: Preferences = Preferences()) -> [String] {
    var lines: [String] = [], held: [Note] = [], sentToday = 0
    func line(_ minute: Int, _ what: String) {
        let day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][minute / 1440 % 7]
        let hour = minute / 60 % 24, rest = minute % 60
        lines.append("\(day) \(hour < 10 ? "0" : "")\(hour):\(rest < 10 ? "0" : "")\(rest)  \(what)")
    }
    for minute in 0..<(days * 1440) {
        if minute % 1440 == 0 { sentToday = 0 }
        if minute % 1440 == wishes.quietTo * 60, !held.isEmpty {
            let live = worthShowing(held, now: minute)
            for note in held where !live.contains(note) { line(minute, "never heard: \(note.text)") }
            switch release(held, now: minute) {
            case .nothing: break
            case .each(let notes): for note in notes { line(minute, "rings: \(note.text)"); sentToday += 1 }
            case .digest(let count, _): line(minute, "rings: \(count) updates while you were asleep"); sentToday += 1
            }
            held = []
        }
        for event in events where event.note.created == minute {
            switch decide(topic: event.topic, urgent: event.urgent, localHour: minute / 60 % 24,
                          sentToday: sentToday + (event.canWait ? 2 : 0), wishes) {
            case .send: line(minute, "rings: \(event.note.text)"); sentToday += 1
            case .hold: held.append(event.note)
            case .drop: line(minute, "inbox only: \(event.note.text)")
            }
        }
    }
    return lines
}
```

```swift
let anasNight = [
    Happening(note: Note(id: "n0", replaces: "offer", text: "Two for one to the coast", created: 1080, expires: 7200), topic: "offers", canWait: true),
    Happening(note: Note(id: "n1", replaces: "refund-881", text: "Refund of £14.20 paid", created: 1335, expires: nil), topic: "refunds"),
    Happening(note: Note(id: "n2", replaces: "works-sat", text: "Saturday's 09:40 now leaves at 09:25", created: 1385, expires: 7765), topic: "works"),
    Happening(note: Note(id: "n3", replaces: "platform-0712", text: "Your 07:12 leaves from platform 3", created: 1790, expires: 1872), topic: "platform"),
    Happening(note: Note(id: "n4", replaces: "platform-0712", text: "Your 07:12 now leaves from platform 1", created: 1820, expires: 1872), topic: "platform"),
    Happening(note: Note(id: "n5", replaces: "works-sat", text: "Saturday: buses replace trains to Harbourside", created: 1840, expires: 7765), topic: "works"),
    Happening(note: Note(id: "n6", replaces: "season-renew", text: "Your season ticket renews in 3 days", created: 1890, expires: nil), topic: "tickets"),
]
```

This is Ana's night again, with an offer the evening before:

```text
Mon 18:00  rings: Two for one to the coast
Tue 08:00  never heard: Saturday's 09:40 now leaves at 09:25
Tue 08:00  never heard: Your 07:12 leaves from platform 3
Tue 08:00  never heard: Your 07:12 now leaves from platform 1
Tue 08:00  rings: 3 updates while you were asleep
```

Nobody needs to know the code to find the fault here. Read it to the person who runs the station, and she will stop you at the third line. Now mark messages about a train that leaves during the quiet hours as urgent:

```text
Mon 18:00  rings: Two for one to the coast
Tue 05:50  rings: Your 07:12 leaves from platform 3
Tue 06:20  rings: Your 07:12 now leaves from platform 1
Tue 08:00  never heard: Saturday's 09:40 now leaves at 09:25
Tue 08:00  rings: 3 updates while you were asleep
```

Is 05:50 too early? The station manager and Ana may differ about that, and it is a much better discussion than one about `if` statements. Keep a dozen such days as text files: a commuter's, a tourist's, a shift worker's, a bad evening's. When a rule changes, the difference between two printed diaries shows what it means for each of them.

The words *never heard* are the important ones in the output. A system that sends notifications is usually tested on what it sends. Its worst mistakes lie in what it does not.

### Every midnight of a year

Tests of time zones tend to use London and New York, since those are the places that programmers think of. So let the program choose. Ask `nextTime` for each midnight of 2026 in every zone that the system knows, and compare the answers with the calendar.

In five zones the check "the next midnight is at 00:00" fails on one day of the year: Cairo on 24 April, Havana on 8 March, Santiago on 6 September, Beirut on 29 March and the Azores on 29 March. In these places the clocks go forward *at midnight*, so that day begins at 01:00 and there is no 00:00. A daily limit that is reset by "is it 0 o'clock?" is not reset on that day. One that asks "is the date a different one from last time?" does the right thing everywhere. (The dates come from the time zone data on one laptop in December 2026. Governments change their rules, sometimes with a few weeks' notice, and so does the data.)

## Running it

A notification system fails quietly. When the ticket shop breaks, the telephones ring within minutes. When messages stop, people notice nothing, since you cannot miss what you never knew about. So you have to look for the silence yourself.

### Phones that only listen

The railway has a shelf with eight ordinary phones, one or two for each path that matters: an iPhone and an Android phone on the mobile network, the same on Wi-Fi, one with an old version of the app, one abroad. A program sends each of them a message every five minutes, and the app on them reports to the server when it arrives.

```swift
/// Which delivery paths look broken. `lastHeard` holds, for each path, the
/// minute at which each of its test phones last reported a message.
func quietPaths(_ lastHeard: [String: [Int]], now: Int, patience: Int = 12) -> [String] {
    lastHeard.filter { _, phones in
        2 * phones.filter { now - $0 > patience }.count >= phones.count
    }.keys.sorted()
}
```

With a patience of 12 minutes, a path is reported when at least half of its phones have heard nothing for longer than that, so with two phones on a path, one is enough. A path with *no* phones left is reported too, since a check with nothing to check must never look healthy. On one Sunday the program reported "android-wifi" and nothing else. The cause was an update to the router in the office. False alarms of this sort are the price, and they cost a quarter of an hour each.

### What to watch

| Measure | Usual value (invented) | Look when | What it probably means |
| --- | --- | --- | --- |
| From the event to accepted by the push service, for 95 in 100 | 3 s | over 20 s | The queue is growing |
| Answers that say "our fault" | 0 | any | Key, address or payload |
| Dead tokens among answers | 0.25% | over 1% | A cleaning run, or the wrong address |
| People reachable for platform changes | 200,000 | down 1% in a week | Somebody misused the channel |
| Messages per person and day, for the busiest 1 in 100 | 5 | over 8 | A loop, or a limit passed by |
| Pushes received by the listening phones | 100% | any path silent | A path is broken |

The fifth line finds the faults that annoy most. An average of 0.7 messages a day hides the person who receives 90 of them because two services answer each other. Look at the most plagued person every day, by name of the installation and not of the human being, and ask why.

Apple's developer site also has a console that shows, for your app, how many messages were delivered, stored or discarded and for what reason, such as notifications being switched off on the phone. It answers the question that your own logs cannot: what happened after 200.

### The story of one message

"I was never told." Somebody writes that every week, and the answer takes either two minutes or an afternoon. It depends on whether each message has *one* identifier from the event to the tap, which every step writes into its log together with what it did.

```text
17:48:00.120  event     E5521  18:04 Fernhill, platform 2 -> 4, version 7
17:48:00.410  people    E5521  212 people, by train index
17:48:00.433  decide    E5521/ana  send (urgent: leaves in 16 min, has a ticket)
17:48:00.450  inbox     E5521/ana  written, replaces E5498
17:48:01.020  words     E5521/ana  en, 38 characters
17:48:01.090  send      E5521/ana  phone P  200, apns-id 7c1e...
17:48:01.094  send      E5521/ana  tablet T  held back, phone used last
17:50:01.101  send      E5521/ana  tablet T  200, still unseen
17:53:12.700  seen      E5521/ana  tablet T, opened by tap
17:53:12.790  clear     E5521/ana  phone P  200
```

Read it from the bottom when somebody complains, and stop at the last line that is as it should be. If there is no `people` line for Ana, her saved journey is at fault. With no `send` line, it was a decision, and the reason stands there in words. If the answer was 200 and nothing came after it, the road or the phone swallowed it.

The reason in brackets is worth more than all the rest. `decide` returns *what* to do. The version that runs in production should also say *why*, in a form that customer service can read out: "held, because of your quiet hours from 22 to 8". Half the complaints end there, with somebody changing a setting that they had forgotten.

### When it goes wrong at night

Three switches must exist before the first bad night, and somebody who has never seen the code must be able to use them: *stop everything except platform changes and sign-in codes*, *stop one kind of message*, and *release nothing that is held*. Each takes effect within seconds, because the sender looks at it before every message and not only when a run begins. A switch without a second one behind it, "discard what is waiting", is half a switch: when sending starts again after two hours, the old messages would all go out. Expiry dates catch most of them.

### From five senders to one

In the railway's second year, five teams sent messages: tickets, live trains, refunds, marketing and customer service. Each had its own list of tokens and its own idea of night. To move them all at once to a single service would have been the largest and most dangerous release in the app's history, so nobody did it.

First, the new service got a copy of every request and *sent nothing*. It wrote down what it would have done, and a program compared that with what the old senders did. In the first week 88% agreed. The other 12% were the interesting part: refunds that went out at 03:00, and 4,100 tokens that only marketing still knew. Some of the differences were faults in the new service. Most were faults that had been there for years.

Then one kind of message moved at a time, the least important first: refunds, for 1% of the people, chosen by `bucket`, then for 10%, then for all. At each step exactly one of the two senders was responsible for each person, by the same calculation on both sides. That matters more than any other detail, since "both, to be safe" means everything twice. Marketing came last, and that took the longest, though not for technical reasons.

It took eleven weeks. The five old lists of tokens were deleted only after a month in which nobody had read them.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| The push is the only record | Lost messages mean lost information | Inbox and screen hold the truth; the push points there |
| Registry keyed by token | Old tokens pile up; duplicates | Key by installation; one token, one installation |
| Sign-out only clears local data | The next person gets the last person's messages | Unlink on the server; drop messages for someone else |
| Every 400 deletes a token | A wrong address empties the registry | Sort the answers; put a brake on forgetting |
| One channel for everything | Switching off offers switches off platform changes | One channel per kind |
| Quiet hours as `from <= hour && hour < to` | Messages at 00:30 | Two forms; test both sides of midnight |
| An offset instead of a time zone | Quiet hours wrong for half the year | Store `Europe/London`, not `+01:00` |
| "Urgent" chosen by each team | Everything becomes urgent | One rule, from facts |
| A change compared with the last value | A delay that shrinks slowly is never told | Compare with what the person was last told |
| No collapse key or expiry | Stale bursts after a tunnel; alerts after departure | Key by subject and kind; expire when useless |
| Finished words in a queue | A correction arrives after the error it corrects | Queue who and what; write the text last |
| Held messages all released at 8 | The app is overrun each morning | Spread them by a stable number |
| Success measured by opens | Frequent travellers are credited to the offer | A group that never gets it |

## In the interview

Draw Figure 1 early, point at step four and say it can fail without telling you, then design around that: the inbox, the check on open, collapse keys and expiry. Then show judgement about the person at the other end: kinds of message, quiet hours on their clock, and permission asked at the right moment.

**"How do you make sure a platform change reaches people, even if the push is lost?"** You cannot make the push reliable, so make it unnecessary. The change lives on the server and on the journey screen, which the app refreshes on every launch and on returning to the foreground. The push is the fast path. For news whose loss causes real harm, offer a second channel, such as a text message, for that kind alone.

**"How would you send a delay message to 40,000 people within a minute?"** An index from train to people, so finding them is a lookup. A queue of per-person jobs worked by several senders, each with HTTP/2 connections carrying many requests at once. Backoff for temporary failures, dead tokens removed. Then prepare for the echo: thousands of launches asking about the same trains, answered from a short-lived cache. If the interviewer asks what happens when the delay changes halfway, say that the queue holds people and trains, and not finished sentences.

**"A user got the same notification three times. Why?"** Three suspects. The registry, with one phone under several entries because it is keyed by token or a moved token was never removed. The pipeline, with an event delivered twice by the queue and no (event, person) record. Or a retry after a timeout whose first attempt had succeeded. Check the registry first; it is the most common. A collapse key hides all three from the person while you fix the cause.

### A mock interview: the bins

The candidate has forty minutes. The comments in italics are what an interviewer might write down.

**Interviewer:** Our town collects four kinds of rubbish: general waste, paper, garden waste and glass. People forget which bin goes out on which day. Design the notifications for the town's app. There are 60,000 households.

**Candidate:** May I first ask what goes wrong today? Do people put out the wrong bin, or none?

**Interviewer:** Mostly none. The paper lorry comes every two weeks. If you miss it, you have a full bin for a month.

**Candidate:** Then the message is useful from the evening before until the lorry comes, let's say at 7 in the morning, and useless after that. One message for each collection, about two a week for each household. I would send it at 19:00 on the evening before, when people are at home and awake, and let them move that hour.

*Starts from the harm and gets lifetime and frequency from it. Has not said "push" yet.*

**Interviewer:** How does the phone know when to show it?

**Candidate:** There are two ways. The phone could plan the reminders itself, as local notifications, because the calendar is known for a year. That needs no server in the evening and works without a signal. Or the server sends a push each evening. The question that decides it is how often the calendar changes after it has been published.

**Interviewer:** At Christmas and Easter everything moves by a day. That is known in autumn. And then there is snow, or a lorry breaks down.

**Candidate:** A reminder that was planned on the phone in October does not know about the snow in January. If the app has not been opened since, it would tell people to put out a bin that nobody collects. So the server sends, and the phone plans nothing. A wrong reminder costs more trust here than a missing one.

**Interviewer:** But you lose the people whose phones are off at 19:00.

**Candidate:** Those phones get it when they are switched on, if I set the expiry to 7 in the morning. Apple's service keeps one message for each app, and I send one an evening, so nothing pushes it out. If two bins go out on the same day, that is one message, "Paper and glass", and not two.

*Knows about the single slot and uses it to shape the message. Good.*

**Candidate:** And the text must survive being read late. I would not write "tomorrow". "Tue 6 Jan, before 7:00: paper and glass." That is complete on a lock screen, so hardly anybody needs to open the app, and that is fine.

**Interviewer:** The person who runs the app would like people to open it.

**Candidate:** I would measure something else. The lorries know how many bins they emptied. If more paper bins are out on the streets with the app than on those without it, the app works, even if nobody ever opens it.

*Measures the bins and not the taps.*

**Interviewer:** Let's talk about load.

**Candidate:** Sixty thousand households, perhaps 90,000 phones, each getting two messages a week. That is 36,000 on an ordinary evening if the collections are spread over five days. One connection to a push service manages, say, 2,000 a second, so we are done in 18 seconds. Few people open the app, so there is no echo worth speaking of. A single small server does it. The hard part is not size.

**Interviewer:** What is it, then?

**Candidate:** The list of who lives on which round. We need an address, or at least a street. I would ask for the street only, and for no account. An installation, a street, and an hour are all that we store. If the database leaks, it tells you that some phone cares about Mill Lane.

*Reduces the data without being asked. Did the arithmetic quickly and drew a conclusion from it.*

**Interviewer:** It is ten past six in the morning, and it has snowed. Three districts will not be collected. What do you do?

**Candidate:** How many people is that, and what happens if they are not told?

**Interviewer:** About 7,500 households. The bins stand on the street in the snow, and the lorry comes on Thursday instead.

**Candidate:** Then nobody needs to be woken. The bin is already outside. I would hold it until 8 and then send "Mill Lane: no collection today because of snow. Paper and glass will be collected on Thu 8 Jan. You can leave them outside." The last sentence is what people want to know. It has the same collapse key as yesterday's reminder, so that one disappears.

**Interviewer:** Somebody leaves for work at half past six and would have taken the bin in.

**Candidate:** That's a fair point. They lose a little. I would still not ring 7,500 phones at ten past six for it. I could send it silently straight away, so that whoever looks at the phone sees it, with sound for nobody. That is better than my first answer.

*Changes the design for a good reason, and says so.*

**Interviewer:** On a Monday evening 12,000 households get the reminder "Garden waste". It should have been "General waste". What happened, and what do you do?

**Candidate:** First I stop what is still going out. Then a correction, to exactly those who got the wrong one, with the word "Correction" and with a sound, because it is 19:20 and they may be carrying the wrong bin out right now. After that I look for the cause. I would guess that the lorry company supplied a new file with the calendar, and a column has moved.

**Interviewer:** That is what happened. How would you have prevented it?

**Candidate:** With two checks on the file before it is used. Compare it with the one before: if more than, say, 5% of the dates for the next two weeks have changed, a person has to confirm it. And a check for plausibility: garden waste in January, when it is collected only from March to November, is refused. Then I would send in two waves. The first 500 at 18:50, among them everybody who works on this, and the rest at 19:00.

*Three defences of different kinds. "Among them everybody who works on this" is a cheap and good idea.*

**Interviewer:** An old lady writes that she never gets the reminders. How do you find out why?

**Candidate:** With her permission, I look up her installation. In order: do we have it, and when did it last check in? Is the street right? Did the last send get a 200, or a 410? Does the app say that notifications are allowed? If all that is fine, the message was accepted, and it is a matter of her phone: a Focus mode, a channel switched off, the volume. I would build a page into the app that answers this for her, with a button "Send me a test reminder now".

**Interviewer:** And if she has no smartphone?

**Candidate:** Then none of this helps her. The town should keep the printed calendar. I would add a way to have the reminder as a text message or a phone call for people who ask for it. The rules are the same, and only the last step differs.

*Remembers people who do not use the app.*

**Interviewer:** Last one. The mayor wants to use the app to invite people to the summer fair.

**Candidate:** I would say no to doing it in this channel. People have allowed reminders about bins. If the fair comes that way, some will switch the notifications off, and then their bins stay full, and the mayor gets letters about that. I would offer a separate topic, "News from the town", which is off until somebody turns it on, and a line in the app itself. If he insists, I would show him the number: with half a per cent switching off for each message, ten such messages a year cost us about 4,500 of 90,000 phones, for good.

*A clear no, a reason that the mayor can follow, an alternative and a number.*

What did this candidate do well? She asked what goes wrong *before* naming a mechanism. Every technical choice came with a sentence about the person reading. She did arithmetic twice, both times to decide something. What did she leave out? She never said what happens when somebody moves house, and time zones did not come up, which is right for one town. An interviewer would not mind either. Had she spent ten minutes on tokens, HTTP/2 and queues for 36,000 messages, that would have been worse.

## Questions and answers

**Google's service can also reach iPhones. Should you use it for both?** It hands messages for iPhones to Apple's service, so you deal with one interface and one kind of address, at the price of a second party that sees the messages and a second place where something can go wrong. For a small team that is usually a good bargain. Everything in this chapter about slots, expiry and answers still holds underneath, and Apple's particular settings are passed through in a section of the message.

**Should you build all this or buy it?** Several companies sell the sending, with templates and statistics. You can hand over the road, meaning tokens, connections and retries. What you should not hand over is the *decision*: what is urgent, what was last told, which journey is meant. It needs your data, and it is where the value lies. Whichever you choose, keep the registry in your own hands, so that you can leave.

**What is the difference between priority and interruption level?** Priority speaks to the push service and the radio: send now, or when it suits the battery. The level speaks to the person: make a sound, break through a Focus, or lie quietly in the list. A platform change has both. A weekly offer has a low priority and a passive level. An offer sent with high priority and a passive level makes no sound, and still wakes 200,000 phones for something that nobody will look at before breakfast.

**Can you know that a message was shown?** Only roughly. An ordinary notification on an iPhone does not run any of your code when it arrives. A service extension does run, and can report the arrival, but not that anybody looked. On Android the app often builds the notification itself and can report the same. Taps, and the next opening of the relevant screen, are the first signs of a person. Treat everything before that as evidence about the *road*.

**Notifications do not arrive on the office Wi-Fi. Why?** Phones hold a connection to the push service on a port that company networks may block. For Apple's service it is TCP port 5223, with 443 as a fallback, and Apple publishes the address ranges that a firewall has to let through. The test is simple: switch off the Wi-Fi, and the messages come at once. Your server cannot see any of this, since every message is accepted with a 200.

**May one device belong to two people?** Two accounts in one app, such as a parent's and a child's season ticket, are common. Then an installation has a *set* of users, and the payload must say whom the message is for. The text should say so too: "Ben's 07:52 is cancelled". Signing out removes one user from the set and leaves the other. `DeviceRegistry` in this chapter keeps one user for each installation, so that is the first thing to change.

**What if somebody has refused notifications: may you send an email instead?** For a kind of message that they have asked for by email, yes. As a way round their answer, no. A refusal means "do not interrupt me", and moving to another channel hears only "not like this". The exception is what you must tell them by law or contract, such as a cancelled train for which they hold a ticket, and that should have gone by email anyway.

**When is the best time of day to send?** For most useful messages the question does not arise, since the event decides. For the rest, some teams send each person's message at the hour at which that person usually opens the app. It raises opens, and it needs a record of when everybody uses their phone. A simpler rule needs no such record: not at night, not in the first hour of the morning, and never all at once.

**Should a notification contain a picture?** Only if the picture is the news. On iOS it is fetched by the service extension, in limited time, so it fails when the signal is weak, and the message must be complete without it. A map with the way to platform 4 may be worth it. The company's logo is not. The system already shows the app's icon.

**Do you have to send every message to every phone yourself?** No. Google's service has *topics*: phones subscribe, and one request reaches all of them. For "the coast line is closed" that is convenient. It is also cruder than a list of your own. The same words go to everybody, `decide` has no say, and nobody's quiet hours count. Google describes topics as made for throughput and not for speed, and points to individual sending for urgent messages. The railway uses its own lists, since even its largest message differs from person to person.

**What if a message must reach people in the order in which it was sent?** Then do not depend on the order. The push services promise none. Put a version in each message, let the newer one win on the screen, and write each as a whole state, so that a late one can do no harm except look old. If the steps themselves matter, as in "first shut the valve, then leave the room", they belong in *one* message.

**How long should you keep the record of what was sent?** Long enough to answer a complaint, and no longer. The railway keeps the inbox for 60 days, and the technical record of each send, with token and answer, for 14. After that it keeps only counts by kind and day. A complete list of messages is a diary of where somebody travelled, and it would be asked for by people you do not want to give it to.

**What is wrong with "We miss you"?** It is about the company and not about the reader. It goes, by definition, to those who have found no reason to open the app, so it is the message most likely to make them switch you off or delete you. If something has changed that concerns *them*, say that. "Trains to Harbourside run every half hour again from Monday" is worth sending to somebody who used to travel there.

**How should the app behave during a strike or a storm, when everything changes at once?** Stop reporting single changes. When more than a certain share of the trains is affected, a message for each delay no longer helps anybody, and the totals exceed every limit. Send one message, "No trains on the coast line before 14:00", with a link to a page that is kept up to date, and then say when it is over. The rule that switches to this mode, and the person who may override it, must be settled in advance.

**Do you need all of this for a small app?** No. With one kind of message and some thousands of people, you need the registry with its three operations, an expiry and a collapse key on each message, quiet hours in the person's zone, a tap that leads to the right place, and an inbox or at least the screen that holds the truth. That is a week's work. The brake on forgetting is worth adding on the first day, since it is ten lines. The rest can wait until something hurts.

**What should you say about notifications when asked to design something else?** One sentence, at the point where the user would otherwise have to keep looking: "When the order is ready we send a push, and since that can be lost, the order screen also refreshes when it opens." It shows that you know both what a push is for and what it cannot do. Then go back to the question that was asked.

## Try it

1. Choose the grouping key for a chat app: per message, per chat or per person?
2. Quiet hours run from 22 to 8, and the person flies across six time zones. What should happen?
3. A delay grows from 5 to 12 to 25 minutes while the phone is in a tunnel. With a collapse key and without one, what does the person see when they come out?
4. The weekly offer gets a 6 per cent open rate, and 1 per cent of recipients switch off notifications within a day. Should it be sent next week?
5. Ana taps a refund notification on the shared tablet, which is signed out. She is interrupted, and Ben signs in. What does Ben see?
6. The ticket service can answer 150 requests a second above its normal load. At 8:00 there are 60,000 held messages to release, one person in four will open the app, and each launch makes 5 requests. Over how many minutes must you spread the release?
7. A program tells a delay when it differs by 5 minutes or more from the *previous* estimate. Find the shortest list of estimates, starting from a train that is on time, after which the passenger believes in a delay that is at least 10 minutes too long. What does `DelayTeller` tell for your list?
8. Write the function that decides between wishes such as "no delays", "but do tell me about the 07:12" and "nothing about the 07:12 today". The narrowest wish wins. What should happen when two are equally narrow?
9. The registry has not been cleaned for a year, and 12% of its 200,000 tokens are dead. You send to everybody. What does `TokenBrake` do, and how do you get the registry clean without taking the brake out?
10. The daily limit needs the number of messages sent "today". Write it for a person's own calendar. A colleague suggests counting the messages of the last 24 hours instead. What is better about that, and what is worse?
11. A courier app shows a parcel on a live display. Which of these should change the display, ring, do both or do neither: the van leaves the depot; the van is ten stops away; the van is nine stops away; the delivery window moves by 45 minutes; the parcel has been handed to a neighbour; how do you rate us?
12. A public library asks for notifications. Books are due after three weeks, a reserved book waits for seven days, and sometimes the library closes unexpectedly. Make a table like the first one in "Not every message is the same".
13. A colleague changes `worthShowing` so that it removes expired notes *first* and then keeps the newest of each key, "because that is faster". Give two notes for which the result is dangerous.
14. The team wants to show the number of people waiting for a table in a restaurant app, updated by a silent push every minute. What will happen?
15. Somebody proposes that every phone should report the arrival of every message to the server. What would you learn, what would it cost, and is there a cheaper way?

### Answers

**1.** For *grouping*, per chat: the family chat stacks together and the work chat separately, as people think of them. Per person mixes a colleague's direct messages with their messages in a group; per message is no grouping at all. For *replacing*, usually nothing, since a later chat message does not make an earlier one wrong. The exception is an edited or deleted message, which replaces its own notification, keyed by the message's id.

**2.** Quiet hours follow the person's clock, so after landing they apply in the new zone from the app's next launch, when it reports the new identifier. Until then the server may send at what is now 03:00 for the person. To narrow the gap, report the zone whenever the system announces a change, or schedule some messages on the device as local notifications, which follow the phone's clock.

**3.** Without a collapse key, Apple's service keeps in most cases only the newest message for the app, so the person sees "delayed 25 minutes" and the other two are silently lost; Google's may deliver all three in a burst, two of them out of date. With the train's key as the collapse key, Google's service also keeps the newest of the three, and on both systems each one replaces the last on the phone. The person sees one notification, by design rather than by accident. If a refund message had been sent after the third delay, the key would not have saved the delay on an iPhone, because the single place there belongs to the app and not to the key.

**4.** Not as it stands. One per cent switching off everything means losing, for good, the ability to tell those people about their trains. Move offers to their own channel, so that switching them off costs only offers, measure their value against a holdout group, and agree a switch-off rate above which they are sent less often or stopped.

**5.** The normal home screen, not the refund. When Ana tapped, nobody was signed in, so `TapRouter` kept the destination together with the person it was for. When Ben signs in, `signedIn(as: "ben")` finds that it belongs to Ana, returns nil and clears it. Had the app kept only the destination, Ben would have landed on Ana's refund.

**6.** There will be 15,000 launches and 75,000 requests. At 150 a second they need 500 seconds, a little over 8 minutes, if they arrive perfectly evenly. They will not. The stable minutes are filled unevenly, and people open the app some time after the message. Allow at least twice that, so 17 minutes, and round up to 20 or 30, as nothing in these messages is urgent. Those that are have been taken out of the queue before.

**7.** Four estimates are enough: 10, 6, 2, 0. The first is told, and each later step is smaller than 5, so the passenger believes in 10 minutes when the train leaves on time. Three are not enough, since each untold step can take away at most 4 minutes, and two of them only 8. `DelayTeller` tells 10, then 6, which is 4 better, then 2. It keeps quiet about 0, because the passenger who believes in 2 is within the margin.

**8.** Give each wish a scope and an end, and let the narrowest that fits decide.

```swift
/// One thing a person has said, about everything or only about some of it.
struct Wish {
    var topic: String? = nil        // nil: about every kind of message
    var train: String? = nil        // nil: about every train
    let wanted: Bool
    var until = Int.max             // the first minute at which it no longer holds
    let said: Int                   // the minute at which they said it
}

/// The narrowest wish that fits decides. Between two equally narrow ones, the
/// later does. Somebody who has said nothing gets the message.
func isWanted(topic: String, train: String?, now: Int, _ wishes: [Wish]) -> Bool {
    func narrowness(_ wish: Wish) -> Int { (wish.train == nil ? 0 : 2) + (wish.topic == nil ? 0 : 1) }
    let fitting = wishes.filter {
        now < $0.until && ($0.topic ?? topic) == topic && ($0.train == nil || $0.train == train)
    }
    return fitting.max { (narrowness($0), $0.said) < (narrowness($1), $1.said) }?.wanted ?? true
}
```

A wish about one train beats a wish about one kind of message, which beats one about everything. Between equals the later one wins, since people who change their minds do not first look for what they said in January. Note `now < until`: a mute "until midnight" no longer holds at midnight. The same function answers the question that people really ask, "why did I get this?", if it returns the wish instead of only its answer.

**9.** The first 50 dead tokens are forgotten, and then nothing more: with 12 in every 100 dead, the last 1,000 answers soon contain far more than 50, and always will. In a run with chance, 50 of 24,102 were removed. The brake cannot know whether the registry or the address is wrong, and it is right to stop. A person can tell, by looking at the *other* 88%: if they are accepted, the address and the key are good. So clean in portions, 1,000 tokens at a time, with a higher limit set for this run by a named person. Better still, remove what has not been seen for 60 days before you send. That takes away most of the dead ones without asking anybody.

**10.** Use the calendar, so that the program does not count on 24 hours in a day.

```swift
/// How many of these messages went out on the day that `now` belongs to, on
/// the person's own calendar. An unknown zone counts in UTC.
func countToday(_ sent: [Date], now: Date, zone: String) -> Int {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: zone) ?? TimeZone(secondsFromGMT: 0)!
    return sent.filter { calendar.isDate($0, inSameDayAs: now) }.count
}
```

On 25 October 2026 London's day has 25 hours, and on 24 April a day in Cairo begins at 01:00. The function handles both, as it asks only whether two moments share a date. Counting the last 24 hours needs no time zone and has no jump at midnight, when five messages at 23:50 may be followed by five more at 00:10. In exchange it can be explained less easily, "five a day" is not true of any day, and a busy evening silences the next morning. Quiet hours already protect midnight, so the calendar is the better choice here. For an app without quiet hours it would be the other way round.

**11.** The van leaves the depot: display only. Ten stops away: both, if the person can use the time to get home or to come down to the door, and it is the only step of the countdown that rings. Nine stops away: display only. The window moves by 45 minutes: both, because plans change. Handed to a neighbour: both, once, with the neighbour's name, and then the display ends. The rating: neither. Put the question into the app, on the page with the finished delivery. It asks for a favour, and nobody has allowed you to ring for that.

**12.** One possible table:

| Message | Useful until | Replaces | At night | Level |
| --- | --- | --- | --- | --- |
| Three books are due on Thu 14 May | The due date | Earlier reminders for this person | Held | Ordinary, once |
| Your reserved book is ready until Sat | The seventh day | Nothing; one key for each reservation | Held | Ordinary |
| Your book was due yesterday | It is returned | The due reminder, same key | Held | Quiet |
| Closed today because of a burst pipe | Closing time | Earlier news of this closure | Held until 8 | Ordinary, only for people who use this branch and have a book due or waiting |

Two points matter. One message lists all the books due on one day, and not one for each book. And for the closure, the natural reaction, to tell everybody, is wrong: most readers did not mean to come today. Those with books due want to know one more thing, that nothing will be charged for the extra day, so it belongs in the text.

**13.** "Platform 3", created at 05:50 and, by a mistake, with no expiry; and "platform 1", created at 06:20, which expires at 07:12. At 08:00 the changed function removes platform 1 as expired, finds platform 3 without a rival, and shows it. The published order collapses first, so platform 3 has lost before anybody looks at the time. It is not faster either: both versions look at each note once and sort what is left.

**14.** Very little, very irregularly. Google's and Apple's services promise nothing about silent pushes. Apple's documentation advises no more than two or three an hour, and the system holds back the rest. An app that the person has closed by force gets none. In tests, with the phone on a cable and the app just used, it will work splendidly. Use a live display for the time in which somebody is really waiting, or ask the server while the screen is open. When neither is the case, nobody is looking at the number.

**15.** You would learn how long the road takes and which share of messages arrives, by country, network and version of the system. You would pay with a report for each message, so 40,000 requests within a minute on the bad evening, on top of the launches; with a piece of the app that runs on each arrival, which costs battery; and with a more exact record of when each person's phone was switched on. The cheaper way is a sample. Let `bucket` choose 1% of the installations each week, and add the time of arrival to the next request that these phones make anyway. With 2,000 phones, a drop in arrivals from 98% to 90% is plain to see. For the complete outage of a path, the phones on the shelf are faster still.

## Summary

A notification travels through a push service that promises to try, not to deliver, and for a phone that is away it may keep only the latest message of the whole app. So every message must be complete in itself and point to information that already lives on the server and in the app.

Keep a registry keyed by installation, so changing tokens update one entry. Remove dead tokens, with a brake against removing too many at once, and unlink tokens at sign-out, naming the person who leaves. Give each kind of message its own channel, lifetime, collapse key and level of interruption, and decide centrally whether each is sent, held or dropped, using quiet hours on the person's own clock, a strict, factual meaning of urgent, and a few places kept free for what matters. For a number that keeps moving, compare it with what the person was last told, and be quicker with good news than with bad.

Queue who and what, and write the words last. Put the facts in order of importance, because every screen cuts. Collapse before you expire, and summarise what piles up overnight, but do not release it for everybody in the same second. Ask for permission after a meaningful moment, through your own explanation first. Route taps straight to their destination, through sign-in but never to the wrong person, and let the newer of message and server win. Treat a person's devices as one, and keep sensitive words out of the payload.

Know where these rules end. Where there is no signal, the phone has to remind by itself, within its 64 places. Where somebody must wake up, a push is only an extra, and a second channel helps as much as it differs from the first. Where a person writes the text, build in a pause and a stop button.

Measure notifications by the people who stay reachable, and by what they do better, not only by those who tap. And look for the silence yourself, since nobody complains about a message they never knew was missing.
