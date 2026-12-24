# 07. Notifications Worth Reading

A notification interrupts someone's dinner. Send a useful one and you are welcome back. Send three that are not, and you are switched off for good, along with the one that mattered.

A notification is the only way an app can speak while it is closed, and the person decides, with one switch, whether you keep that voice. Sending one takes a few lines of code. The real work is deciding which messages deserve to exist, when to deliver them, how to merge them, and what happens when one is lost, late, or tapped by the wrong person.

The examples follow a regional railway's app. It sells tickets, shows live departures and keeps the person's saved journeys. Its messages range from vital to optional: a platform change four minutes before departure, a delay that grows from 5 to 25 minutes, a refund that has been paid, a sign-in code and a weekly offer. Each needs different treatment.

## The path of a message

1. The app asks the person for permission and the system for an address, called a token.
2. The app sends the token to your server, together with the user and device.
3. Something happens, and your server sends a message to the platform's push service.
4. The push service delivers it to the phone, usually within seconds.

Why a push service at all? Because twenty apps each holding a connection open in the background would keep the radio awake and drain the battery by lunchtime, as Chapter 1 showed. Instead the operating system keeps *one* connection to its maker's service: the Apple Push Notification service (APNs) for iOS, Firebase Cloud Messaging (FCM) for Android. Your server never talks to the phone. It hands the push service a token and a payload, and the push service finds the phone.

A *token* is an opaque string that identifies this app on this device: not a person, and not permanent. A *payload* is the message itself, a small JSON document with the text to show and the data needed when it is tapped. Both platforms limit it to about 4 KB, so it carries a summary and an identifier, never a whole document. Figure 1 shows the pieces.

![The app gets a token from the system and registers it with your server's device registry. An event reaches the decision step on the server, which sends to the push service, which delivers to the phone over the system's single connection. A dashed line shows the app asking the server for the truth when it opens.](07-message-path.svg)
<p align="center">Figure 1: Four steps, and the one you do not control</p>

You control the first three steps. The fourth can fail silently. The phone may be off, or the message may be dropped or grouped with others. So a push must never be the only record of something important. The app always checks with the server when it opens.

"Fail silently" surprises people. If the phone is off or out of signal, the push service stores the message for a while, but not for ever and not in full. Apple's service, at the time of writing, keeps only the *newest* message for each app while a phone is unreachable, so of three messages sent while someone is in a tunnel, two vanish. Messages also expire. And a delivered message may never be seen, because of a Focus mode or a switch in settings. Your server hears about none of this.

| The push service promises | It does not promise |
| --- | --- |
| It accepted a well-formed message for a valid token | That the phone was reachable |
| It will try to deliver until the message expires | That every message sent while the phone was offline will arrive |
| It will say when a token is no longer valid | That the person saw the message |
| Delivery usually takes seconds | Any upper bound on how long it takes |

So the railway shows a platform change on the journey screen and in an in-app list of messages, the *inbox*, whether or not the push arrived. The push is a shortcut to news that already lives on the server: "go and look", never "here is the only copy".

## Tokens wander

Tokens change when an app is reinstalled or restored to a new phone. Send the current one each time the app starts. Delete a token when the push service says it is dead, and unlink it at sign-out. Otherwise the next owner of a shared tablet gets someone else's messages.

The server keeps these facts in a *device registry*. Keying it by token is tempting and wrong: every new token adds an entry, and the old ones linger. Key it instead by an *installation identifier*, a random value the app makes on first launch and keeps, so each launch updates one entry.

### Swift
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

When the push service says a token is no longer registered (Apple answers with HTTP status 410), `tokenIsDead` removes it at once, since sending to it again only fails again. `forget` clears installations that go quiet, such as a phone in a drawer: an entry not seen for 60 days is removed. Each check-in also records whether notifications are switched on for the app, which the app can read from the system, so that devices where they are off are not counted as reachable.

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

The last column maps onto the platforms. On iOS a notification has an *interruption level*: passive ones arrive silently in the list, active ones (the default) make a sound, time-sensitive ones may break through some Focus modes, and critical ones, which need Apple's permission, override even the silent switch. On Android every notification belongs to a *channel* that the app creates, and the person can switch each channel off separately.

That argues for several channels: if offers and platform changes share one called "General", switching off offers loses platform changes too. The app's own settings should offer the same split.

Some messages should not be pushes at all. Ask three questions. Is it about *this* person? Do they need it *now*, or can they act on it? Would they mind learning it next time they open the app? A message that fails all three belongs in the inbox, where it waits politely.

## Should this one be sent?

Put the decision in one place on the server, not in each feature. It considers what the person has chosen, the time where they are, what was already sent and how urgent it is.

### Swift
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

Figure 2 shows the default night, 22 to 8, which passes midnight, and a daytime window, 13 to 15, which does not.

![Two 24-hour bands. In the first, hours 22 and 23 at the right end and hours 0 to 7 at the left are shaded and marked hold, and hours 8 to 21 are marked send. In the second, only hours 13 and 14 are shaded.](07-quiet-hours.svg)
<p align="center">Figure 2: Quiet hours that cross midnight, and quiet hours that do not</p>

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

### Swift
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

## From event to phone

Between "something happened" and "a phone buzzed" sits a small pipeline, shown in Figure 3.

![An event flows through stages: find who cares, write each person's message, decide, collapse and expire, then send to the push service. Held messages wait in a queue until quiet hours end and re-enter at the collapse stage. Every message is also written to the person's inbox.](07-pipeline.svg)
<p align="center">Figure 3: From one event to many phones</p>

An event such as "the 18:04 from Fernhill now leaves from platform 4" names a train, not people, so the first stage looks up ticket holders and saved journeys for that train, using an index from train to people rather than a scan. Next, each person's text is written in their language, with their station names. Then `decide`, then collapsing and expiry, described in the next section, then the call to the push service, with Chapter 3's rules for retrying temporary failures and `tokenIsDead` for permanent ones. Every message is also written to the inbox, whatever the decision.

Put numbers on a bad evening. A signal failure at 17:40 affects 60 trains and 40,000 people with tickets or saved journeys for them; the figures are illustrative. The push service accepts requests over HTTP/2, where one connection carries many at once. With 100 in flight, each taking 50 ms, one connection sends 2,000 a second, and all 40,000 leave in 20 seconds. That part is easy.

The echo is harder. If a quarter of those people open the app within two minutes, that is 10,000 launches, about 85 a second, all asking about the same 60 trains. Cache that answer for a few seconds; Systems at Scale's chapter on caching shows how. Messages nobody needs this minute, such as offers, should be spread out on purpose: two million sent over an hour, not one minute, so that the taps arrive as a slope rather than a wall.

Duplicates need one more defence. The queue that carries events may deliver one twice, as queues that promise "at least once" do, and the person would get the same platform change twice. The guard is Chapter 3's idempotency key in another form: record each pair (event, person) before sending, skip any pair already seen, and keep the record for a day.

## Group and replace

Twenty likes should be one line that says "20 people liked your photo". Give related messages the same key, so that a new one replaces the old one. If a delivery moves from "nearby" to "delivered", nobody needs both.

Two tools hide in that paragraph, and they are often confused.

| Tool | What it does | Where it is set | Railway example |
| --- | --- | --- | --- |
| Replace, with a *collapse key* | A newer message with the same key takes the old one's place, on the phone and in the push service | Apple: `apns-collapse-id`; Google: the collapse key | "Delayed 5 min" becomes "delayed 12 min" |
| Group, with a *thread* | Messages stay separate but are stacked together | Apple: `thread-id`; Android: a notification group | Everything about Saturday's trip, stacked |
| Summarise, on your server | Many messages become one new one | Your own code | "3 updates while you were asleep" |

The key is the design. One key per message, and nothing is ever replaced; one key for the whole app, and a refund notice wipes out a platform change. For the railway, the key is the train plus the kind of news, so a delay update never replaces a platform change for the same train. Because the push service honours the key too, a phone leaving a tunnel gets the newest delay, not a burst of three stale ones.

Every message also gets an expiry: in the push request, so the push service does not deliver a platform change after the train has left, and on the server, for messages it is holding. The code applies both rules to held messages.

### Swift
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

## Ask at the right moment

A permission box on first launch gets refused, and the system will not let you ask again. Wait until there is a reason. After someone books a ticket: "Shall we tell you if the platform changes?" If they agree, show the system's box.

On iOS an app must always ask, and the system's box appears once; after a refusal, only the Settings app can change the answer. iOS also offers *provisional* permission, granted without asking: notifications arrive quietly in the list, each with buttons to keep or turn them off. On Android, since version 13, apps must ask too, with the same "once, then settings" shape.

The pattern that respects this is the *soft ask*: your own screen, in your own words, at a moment when the value is obvious, with "Yes" and "Not now". Only "Yes" leads to the system's box. "Not now" costs nothing, because the system's one chance is unspent. Figure 4 shows the states.

![A state machine. From "not asked", a meaningful moment leads to the app's own explanation. "Not now" leads to "wait 30 days", which returns to the start, at most twice. "Yes" leads to the system's box, which ends in "allowed" or "refused". From "refused", a meaningful moment may show a pointer to settings.](07-ask-states.svg)
<p align="center">Figure 4: The system's box is shown only to someone who has already said yes</p>

The difference is large. Suppose, as an illustration, that 40 per cent allow a box on first launch, while 75 per cent say yes to a soft ask after buying a ticket and 90 per cent of those then allow the system's box. Of 1,000 buyers, that is 675 allowed against 400, and the 325 who said "Not now" can still be asked next month.

### Swift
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

Someone who refused the *system's* box gets `.pointToSettings` instead: a sentence about what they would gain and a button to the app's page in settings, under the same limits. The app also reads the permission at every launch, because people change it in settings, and reports it with the token. Without permission, features still work: the journey screen still shows platform changes.

## Where does a tap lead?

Straight to the thing itself, even if the app was closed and the person has to sign in first. Carry the destination through those steps. If the item no longer exists, say so and show the nearest useful page.

The payload carries the destination as a link, such as `rail://journey/J8812`. Chapter 2 gave the job of opening screens to a coordinator, which can go straight to any screen. The same reader handles links from emails and web pages, which anyone could write, so it accepts only what it understands.

### Swift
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

## Private words

Notifications appear on locked screens. Use "You have a new message from your clinic" and not the result of the test.

The lock screen is only the first reader. The payload passes through the push service's servers, may appear on a watch, and a car may read it aloud.

| Approach | What is in the payload | Cost |
| --- | --- | --- |
| Full text | "Refund of £14.20 paid to card ending 4421" | Anyone near the phone learns it |
| Neutral text | "A refund has been paid" | The person must open the app for details |
| Identifier only, text filled in on the phone | `{"refund": "R77"}`; the app fetches the details | A request at delivery time, and a fallback when it fails |

The third approach uses a feature of both platforms. On iOS a *notification service extension*, a small part of the app, may change a marked notification's text in the short time before it is shown, around half a minute. On Android the app can receive a data message and build the notification itself. Either way the sensitive words never pass through the push service. The fetch can fail, so the payload still carries neutral text to fall back on.

A *silent* push is the extreme case: no text at all, only a request to wake the app briefly so it can refresh, say to remove a refunded ticket from the offline list. The system decides whether and when to wake the app and throttles apps that send many, so use them to make the next launch fresher, never for work that must happen on time; Chapter 6 explains why.

## Is it working?

*Open rate*, the share of delivered messages that were tapped, is easy to measure and rewards loud text. The harm shows elsewhere: people switching off a channel or all notifications, or deleting the app.

Take an illustrative case. The weekly offer goes to 200,000 people. Three per cent open it, and 900 buy a ticket they might not otherwise have bought. But 0.5 per cent, 1,000 people, switch off the app's notifications entirely, and that switch does not know offers from platform changes. If each would have received 20 journey alerts a year, one offer has cost 20,000 useful messages a year, and the cost grows each week it is sent.

Two practices keep this visible. Track *reachable people*, those with each channel switched on, as a number that must not fall. And keep a *holdout group*, a random 5 per cent who never get the offer; after eight weeks, compare their ticket sales with everyone else's. A small difference means the offers mostly move purchases that would have happened anyway.

## Testing notifications

The pure functions in this chapter deserve tables of cases: every hour of the day, both nights the clocks change, every kind of link. The rest needs a real device, because notifications behave differently in each state the app can be in.

| Situation | What to check |
| --- | --- |
| App open on the relevant screen | No banner by default; the app updates the screen or shows its own |
| App in the background, or removed from memory | A tap opens the right place |
| Signed out | A tap leads to sign-in, then to the destination, and never to another person |
| Permission refused, or the channel off | The feature still works; the inbox still fills |
| Time zone changed while travelling | Quiet hours follow the person after the next launch |
| The item has gone by the time of the tap | A sentence and a useful page |

Simulators can receive a push from a file, with `xcrun simctl push`, so a payload can be tested without a server. Apple's push service also has a test environment, and development builds get tokens that only it accepts. Mixing the two up is the classic cause of "notifications work for the team but nobody else".

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| The push is the only record | Lost messages mean lost information | Inbox and screen hold the truth; the push points there |
| Registry keyed by token | Old tokens pile up; duplicates | Key by installation; one token, one installation |
| Sign-out only clears local data | The next person gets the last person's messages | Unlink on the server; drop messages for someone else |
| One channel for everything | Switching off offers switches off platform changes | One channel per kind |
| Quiet hours as `from <= hour && hour < to` | Messages at 00:30 | Two forms; test both sides of midnight |
| An offset instead of a time zone | Quiet hours wrong for half the year | Store `Europe/London`, not `+01:00` |
| "Urgent" chosen by each team | Everything becomes urgent | One rule, from facts |
| No collapse key or expiry | Stale bursts after a tunnel; alerts after departure | Key by subject and kind; expire when useless |

## In the interview

Draw Figure 1 early, point at step four and say it can fail without telling you, then design around that: the inbox, the check on open, collapse keys and expiry. Then show judgement about the person at the other end: kinds of message, quiet hours on their clock, and permission asked at the right moment.

**"How do you make sure a platform change reaches people, even if the push is lost?"** You cannot make the push reliable, so make it unnecessary. The change lives on the server and on the journey screen, which the app refreshes on every launch and on returning to the foreground. The push is the fast path. For news whose loss causes real harm, offer a second channel, such as a text message, for that kind alone.

**"How would you send a delay message to 40,000 people within a minute?"** An index from train to people, so finding them is a lookup. A queue of per-person jobs worked by several senders, each with HTTP/2 connections carrying many requests at once. Backoff for temporary failures, dead tokens removed. Then prepare for the echo: thousands of launches asking about the same trains, answered from a short-lived cache.

**"A user got the same notification three times. Why?"** Three suspects. The registry, with one phone under several entries because it is keyed by token or a moved token was never removed. The pipeline, with an event delivered twice by the queue and no (event, person) record. Or a retry after a timeout whose first attempt had succeeded. Check the registry first; it is the most common. A collapse key hides all three from the person while you fix the cause.

## Try it

1. Choose the grouping key for a chat app: per message, per chat or per person?
2. Quiet hours run from 22 to 8, and the person flies across six time zones. What should happen?
3. A delay grows from 5 to 12 to 25 minutes while the phone is in a tunnel. With a collapse key and without one, what does the person see when they come out?
4. The weekly offer gets a 6 per cent open rate, and 1 per cent of recipients switch off notifications within a day. Should it be sent next week?
5. Ana taps a refund notification on the shared tablet, which is signed out. She is interrupted, and Ben signs in. What does Ben see?

### Answers

**1.** For *grouping*, per chat: the family chat stacks together and the work chat separately, as people think of them. Per person mixes a colleague's direct messages with their messages in a group; per message is no grouping at all. For *replacing*, usually nothing, since a later chat message does not make an earlier one wrong. The exception is an edited or deleted message, which replaces its own notification, keyed by the message's id.

**2.** Quiet hours follow the person's clock, so after landing they apply in the new zone from the app's next launch, when it reports the new identifier. Until then the server may send at what is now 03:00 for the person. To narrow the gap, report the zone whenever the system announces a change, or schedule some messages on the device as local notifications, which follow the phone's clock.

**3.** Without a collapse key, Apple's service keeps only the newest message, so the person sees "delayed 25 minutes" and the other two are silently lost; Google's may deliver all three in a burst, two of them out of date. With the train's delay key as the collapse key, both services keep only the newest, and each replaces the last on the phone. The person sees one notification, by design rather than by accident.

**4.** Not as it stands. One per cent switching off everything means losing, for good, the ability to tell those people about their trains. Move offers to their own channel, so that switching them off costs only offers, measure their value against a holdout group, and agree a switch-off rate above which they are sent less often or stopped.

**5.** The normal home screen, not the refund. When Ana tapped, nobody was signed in, so `TapRouter` kept the destination together with the person it was for. When Ben signs in, `signedIn(as: "ben")` finds that it belongs to Ana, returns nil and clears it. Had the app kept only the destination, Ben would have landed on Ana's refund.

## Summary

A notification travels through a push service that promises to try, not to deliver, so it must point to information that already lives on the server and in the app. Keep a registry keyed by installation, so changing tokens update one entry; remove dead tokens, and unlink tokens at sign-out so shared devices never show one person's messages to another. Give each kind of message its own channel, lifetime, collapse key and level of interruption, and decide centrally whether each is sent, held or dropped, using quiet hours on the person's own clock and a strict, factual meaning of urgent. Collapse before you expire, and summarise what piles up overnight. Ask for permission after a meaningful moment, through your own explanation first. Route taps straight to their destination, through sign-in but never to the wrong person, and keep sensitive words out of the payload. Measure notifications by the people who stay reachable, not only by those who tap.
