# 03. Talking to the Server

Every trip to the server costs time, battery and sometimes money. The shape of the conversation matters more on a phone than anywhere else.

Chapter 1 put numbers on the costs: four round trips before a new connection can ask anything, a radio that stays awake for seconds after each transfer, and answers that can be lost on the way back. This chapter is about the conversation itself. What should one request ask for? How do you page through a long list when it keeps changing? When is it safe to try again? How does the app hear about news? And how does a server keep talking to apps that were built two years ago? The examples come from a cinema chain's app, which shows films, sells tickets and keeps a list of the person's bookings.

## Ask for a screen, not for tables

If the home screen needs a profile, five orders and a banner, three requests over a slow network could take a second each. One request that returns what the screen needs is better. Some teams run a small server layer for each kind of app that puts these answers together.

The cinema app's home screen shows the person's name, their next two bookings and a banner for this week's films. Suppose a round trip takes 250 ms, as on a mediocre mobile signal, and each answer takes the server 60 ms to prepare. There are three ways to fetch it, shown in Figure 1.

![Three timelines: three requests one after another take 930 milliseconds, three requests side by side take 310 milliseconds, and one request for the whole screen takes 370 milliseconds](03-three-vs-one.svg)
<p align="center">Figure 1: The same screen fetched three ways on a 250 ms round trip</p>

**One after another** is what happens when the requests depend on each other: the app needs the profile to learn the member number, and the member number to ask for bookings. Three round trips plus three server times make 3 × 310 = 930 ms. This pattern is called a *waterfall*, and it is the most common reason mobile screens feel slow.

**Side by side** is faster, 310 ms, when the requests do not depend on each other and share one HTTP/2 connection. But the app now has three answers to wait for and combine, and three ways to fail. What should the screen show if the profile and the banner arrive but the bookings time out? Every combination needs a decision, and each one is a branch to test.

**One request for the screen** takes one round trip plus the server's time to gather the parts, say 120 ms, which makes 370 ms. The server does the gathering over its own fast network, where a round trip takes a millisecond. The app gets one answer, which either arrives or does not.

| Style | Strength | Cost |
| --- | --- | --- |
| Plain REST | Simple, easy to cache | Several trips, extra fields |
| GraphQL | The app picks its fields | More work to cache and to protect |
| gRPC | Compact, supports streams | Harder to inspect |
| An answer built for each screen | One trip | The server changes with the screens |

The last row is often called a *backend for frontend*: a thin server layer owned by the app team, which calls the general services and shapes their answers for one app. Its cost is real. When the home screen changes, the server changes too, and because old apps never die, the layer must keep serving the old shape as well as the new one. Teams that use it keep it thin: gathering and shaping only, with the business rules left in the services behind it.

GraphQL solves the same problem from the other side. The app writes a query naming exactly the fields it wants from several kinds of object, and gets them in one answer. It saves round trips and bytes without a server change for each screen. The costs are on the server: queries can be expensive in ways that are hard to predict, so servers limit their depth and cost, and since most requests go to one address with the query in the body, ordinary HTTP caching helps far less.

## Reading answers you did not expect

Answers built for screens tend to become lists of *cards*: a banner, a booking, an offer, each with a `kind`. This lets the server rearrange the home screen without a release. It also means that one day the server will send a kind of card that an old app has never heard of. The old app must skip it, not crash, and not refuse to show the rest.

### Swift
```swift
import Foundation

/// One card on the home screen. The server may add kinds this version has
/// never heard of; those are skipped, never fatal.
enum HomeCard: Equatable {
    case banner(title: String)
    case upcoming(film: String, starts: String)
    case offer(code: String, percent: Int)
}

struct HomeScreen: Decodable {
    let cards: [HomeCard]
    let skipped: Int          // worth reporting: a rising number means old apps are missing out

    private enum Keys: String, CodingKey { case cards }

    init(from decoder: Decoder) throws {
        var list = try decoder.container(keyedBy: Keys.self).nestedUnkeyedContainer(forKey: .cards)
        var cards: [HomeCard] = []
        var skipped = 0
        while !list.isAtEnd {
            if let card = try list.decode(RawCard.self).card { cards.append(card) } else { skipped += 1 }
        }
        self.cards = cards
        self.skipped = skipped
    }
}

/// Reads whatever is there. A field of the wrong type counts as missing, and
/// decoding never throws, so one odd card cannot break the screen.
private struct RawCard: Decodable {
    var kind, title, film, starts, code: String?
    var percent: Int?

    private enum Keys: String, CodingKey { case kind, title, film, starts, code, percent }

    init(from decoder: Decoder) throws {
        guard let c = try? decoder.container(keyedBy: Keys.self) else { return }
        kind = try? c.decode(String.self, forKey: .kind)
        title = try? c.decode(String.self, forKey: .title)
        film = try? c.decode(String.self, forKey: .film)
        starts = try? c.decode(String.self, forKey: .starts)
        code = try? c.decode(String.self, forKey: .code)
        percent = try? c.decode(Int.self, forKey: .percent)
    }

    var card: HomeCard? {
        switch kind {
        case "banner":
            return title.map { .banner(title: $0) }
        case "upcoming":
            guard let film, let starts else { return nil }
            return .upcoming(film: film, starts: starts)
        case "offer":
            guard let code, let percent, (1...100).contains(percent) else { return nil }
            return .offer(code: code, percent: percent)
        default:
            return nil
        }
    }
}
```

The decoding happens in two steps, and the split is the important idea. `RawCard` reads anything without complaint: every field is optional, a field of the wrong type is treated as missing, and something that is not an object at all, such as a stray number, simply has no kind. Because decoding a `RawCard` can never fail, the loop always moves on to the next element. The second step, `card`, decides whether the raw fields make a card this version understands. An unknown kind, a missing field or a nonsense value, such as an offer of 400 per cent, gives `nil`, and the card is counted and skipped.

There is a trap here that catches many people. If the loop called `try? list.decode(SomeStrictType.self)` and the decode failed, the container would not move on to the next element, and the loop would spin for ever on the same bad card. Making the first step unable to fail avoids that.

The `skipped` count is worth sending to your analytics. If 8 per cent of home screens skip a card, then 8 per cent of people are on versions too old for this week's campaign, which is useful to know before you plan the next one.

## Pages of a long list

A list of past bookings, or a feed of cinema news, can be thousands of items long. Nobody fetches it all. The app asks for a *page*, perhaps 20 items, and asks for more as the person scrolls.

Asking for "items 20 to 40" breaks when a new item arrives at the top: everything shifts, and one item shows up twice. Ask instead for "20 items after *this one*". The marker is called a cursor.

### Swift
```swift
struct Page<Item> {
    let items: [Item]
    let next: String?  // nil when there is nothing more
}

struct Feed<Item: Identifiable> {
    private(set) var items: [Item] = []
    private(set) var cursor: String?
    private(set) var isComplete = false

    mutating func add(_ page: Page<Item>, askedWith asked: String?) {
        guard !isComplete, asked == cursor else { return }  // an answer to an old question
        let known = Set(items.map(\.id))
        items += page.items.filter { !known.contains($0.id) }
        cursor = page.next
        isComplete = page.next == nil
    }

    func shouldLoadMore(showing index: Int, ahead: Int = 5) -> Bool {
        !isComplete && index >= items.count - ahead
    }
}
```

Comparing the cursor that was asked for with the current one deals with a real problem. Two quick scrolls can send the same request twice, and the second answer must be ignored.

### Offsets and cursors, traced

Take a feed of six news posts, newest first, three to a page. Figure 2 follows what happens when a seventh post arrives between page one and page two.

![Page one shows posts 6, 5 and 4. A new post 7 arrives at the top. Asking for offset 3 returns posts 4, 3 and 2, repeating post 4. Asking for the posts after post 4 returns 3, 2 and 1](03-offset-vs-cursor.svg)
<p align="center">Figure 2: A new post at the top pushes everything down by one</p>

With offsets, the app asks for "skip 3, take 3". The list now starts with post 7, so skipping three lands on post 4, which the person has already seen. A deletion does the opposite. If post 5 is deleted instead, "skip 3" lands on post 2, and post 3 is never shown at all. Duplicates are visible and annoying; skipped items are invisible, which is worse.

With a cursor, the app asks for "the three after post 4". New posts above post 4 and deletions above it make no difference. The `Feed` above still removes duplicates, as a second line of defence.

Here is how a server can build such pages. The cursor records the position of the last item sent, as its time and its id. The id is there to break ties: two posts published in the same second must still have a definite order, or a page boundary falling between them could repeat or lose one.

### Swift
```swift
/// A post in a news feed, newest first. `time` is in seconds.
struct Post: Identifiable, Equatable {
    let id: String
    let time: Int
}

/// Newest first; two posts with the same time are ordered by id, so every
/// post has exactly one place in the list.
func newestFirst(_ posts: [Post]) -> [Post] {
    posts.sorted { ($0.time, $0.id) > ($1.time, $1.id) }
}

/// The old way: skip `offset` posts and send the next `limit`.
func pageAt(offset: Int, in posts: [Post], limit: Int) -> [Post] {
    Array(newestFirst(posts).dropFirst(offset).prefix(limit))
}

/// The cursor way. The cursor records the time and id of the last post sent,
/// and the next page starts strictly after that position. Nil means the
/// cursor could not be read, which a server would answer with an error.
func pageAfter(_ cursor: String?, in posts: [Post], limit: Int) -> Page<Post>? {
    let ordered = newestFirst(posts)
    var start = 0
    if let cursor {
        let parts = cursor.split(separator: ":", maxSplits: 1)
        guard parts.count == 2, let time = Int(parts[0]) else { return nil }
        let id = String(parts[1])
        start = ordered.firstIndex { ($0.time, $0.id) < (time, id) } ?? ordered.count
    }
    let items = Array(ordered[start...].prefix(limit))
    let more = start + items.count < ordered.count
    return Page(items: items, next: more ? items.last.map { "\($0.time):\($0.id)" } : nil)
}
```

The key line finds the first post that sorts *after* the cursor's position. It does not look for the cursor's post itself, so it still works if that post has been deleted in the meantime. On a real server, sorting the whole list for every page would be far too slow; the same comparison becomes a database query on an index of `(time, id)`, along the lines of "where (time, id) < (240, 'p4') order by time desc, id desc limit 20", which reads only the rows it returns. This is called *keyset pagination*. Offsets have a hidden cost here too: to skip 10,000 rows, the database usually still has to read them.

Real servers also make the cursor *opaque*, for example by encoding it in base64, so that apps treat it as a token to send back rather than something to build or parse. That leaves the server free to change what goes inside.

| | Offset | Cursor |
| --- | --- | --- |
| New items at the top | Repeats items | No effect |
| Deleted items above | Skips items silently | No effect |
| Jump to page 50 | Easy | Not possible; only "next" |
| Cost of a deep page on the server | Reads and discards every skipped row | Reads only the rows returned |
| Total count, "page 3 of 12" | Natural | Needs a separate count |

Phones scroll; they rarely jump to page 50. That is why cursors are the usual choice for mobile lists.

### How big a page, and when to ask

Two numbers need choosing. The page size should cover a screen or two: a list row of 80 points on a screen 800 points tall shows 10 rows, so 20 to 30 items per page is common. Smaller pages mean more round trips while scrolling; bigger ones waste data when the person looks at the top three and leaves.

The second number is how early to ask. `shouldLoadMore` asks when the person is within `ahead` rows of the end. If a page takes 600 ms to arrive and a quick flick scrolls 15 rows a second, the request must start at least 9 rows from the end, or the person hits the bottom and waits. The default of 5 suits slow reading, not fast scrolling. Measure the scroll speed and the response time on a mediocre network, and set `ahead` from those.

## When a request fails

Requests fail for different reasons, and the right response differs.

| What happened | Try again? | Why |
| --- | --- | --- |
| No network at all | When the network returns | Retrying on a timer only wastes battery |
| Timed out | Yes, after a wait | The signal may have been weak for a moment |
| 500, 502, 503, 504 | Yes, after a wait | The server or something before it had a problem |
| 408 (request timeout), 429 (too many requests) | Yes, after a wait, honouring `Retry-After` | The server says "later" |
| 400, 404, 409, 422 | No | The request is wrong; repeating it will not help |
| 401 | Only after refreshing the token | See "Tokens that expire" below |
| 403 | No | The person may not do this |

Waits should grow, so that a struggling server is not flooded by every phone retrying at once. This is *exponential backoff*: wait 0.5 s, then 1 s, then 2 s, doubling up to a ceiling. Waits should also be random, so that a million phones that failed at the same moment do not all retry at the same moment too. Choosing a random wait anywhere between zero and the ceiling is called *full jitter*.

### Swift
```swift
/// What went wrong with one attempt.
enum Failure: Equatable {
    case offline             // no route to the internet at all
    case timedOut
    case status(Int)         // the server answered with an error code
}

enum RetryDecision: Equatable {
    case retry(after: Double)
    case waitForNetwork      // try again when the system says a route exists
    case giveUp
}

struct RetryPolicy {
    var firstDelay = 0.5     // seconds
    var longestDelay = 30.0
    var maxAttempts = 4      // including the first

    /// `attempt` counts from 1. `random` is between 0 and 1; tests pass a fixed value.
    func decide(_ failure: Failure, attempt: Int, retryAfter: Double? = nil, random: Double) -> RetryDecision {
        switch failure {
        case .offline:
            return .waitForNetwork                      // does not use up an attempt
        case .status(let code) where code < 500 && code != 408 && code != 429:
            return .giveUp                              // the request itself is wrong
        default:
            break
        }
        guard attempt < maxAttempts else { return .giveUp }
        if let retryAfter { return .retry(after: min(retryAfter, longestDelay)) }
        let ceiling = min(longestDelay, firstDelay * pow(2, Double(attempt - 1)))
        return .retry(after: ceiling * random)          // anywhere up to the ceiling
    }
}
```

The phone-specific part is the first case. With no network at all, there is nothing to gain by retrying in 0.5 s, then 1 s, then 2 s; the attempts would all fail and the budget would be spent by the time the person walks out of the tunnel. The platform can report when a route to the internet appears, and that is the moment to try again. The `random` value is a parameter rather than a call to a random number generator inside, so a test can check the exact waits: with `random: 1` the ceilings are 0.5, 1 and 2 seconds, and the fourth failure gives up.

Retries also have limits that the policy cannot see. A retry is only worth sending if someone still wants the answer; if the person has left the screen, cancel instead. And retries multiply load: if every layer between phone and database retries three times, one failing request can become dozens. Many teams keep retries in one place, usually the app's networking client, and nowhere else on the phone.

## Retrying without paying twice

"Timed out" is the most dangerous failure, because the app does not know which half of the trip failed. The request may never have arrived. Or it may have arrived, been processed, and only the answer was lost. For "show my bookings" this does not matter. For "buy two tickets for seat F12" it matters a great deal.

The answer is an *idempotency key*. The app makes a unique key, for example a UUID, for each thing the person intends to do, and sends it with every attempt at that one purchase. The server remembers the answer it gave to each key. When the same key arrives again, it returns the remembered answer instead of selling another ticket. Figure 3 shows the exchange.

![A sequence diagram: the phone sends buy F12 with key k1, the server sells ticket 1, the answer is lost, the phone retries with the same key, and the server returns ticket 1 again without selling another](03-idempotent-retry.svg)
<p align="center">Figure 3: The same key, so the second attempt returns the first answer</p>

### Swift
```swift
/// A box office that remembers its answer to each idempotency key. A repeated
/// request gets the first answer again instead of a second ticket.
final class BoxOffice {
    private(set) var ticketsSold = 0
    private var answers: [String: String] = [:]

    func buy(seat: String, key: String) -> String {
        if let earlier = answers[key] { return earlier }
        ticketsSold += 1
        let ticket = "ticket \(ticketsSold), seat \(seat)"
        answers[key] = ticket
        return ticket
    }
}

/// The phone's side. Each request reaches the server, but `lost` says whether
/// its answer was lost on the way back. The key is made once, before the first
/// attempt, and reused for every retry.
func buyWithRetries(seat: String, key: String, office: BoxOffice, lost: [Bool]) -> String? {
    for answerLost in lost {
        let answer = office.buy(seat: seat, key: key)
        if !answerLost { return answer }
    }
    return nil
}
```

Trace a purchase where the first two answers are lost. Attempt one reaches the box office, sells ticket 1 and stores the answer under key `k-1`; the answer is lost. Attempt two arrives with `k-1`; the office finds the stored answer and returns it, selling nothing; that answer is lost too. Attempt three gets the stored answer back. The person has one ticket. Had the app made a new key for each attempt, the office would have sold three tickets, and the person would have paid three times.

Where the key is made matters as much as having one. It belongs to the person's intent, "buy F12 now", not to the request, so it is made when they tap Buy and saved on the device *before* the first attempt. Chapter 1 explained why: the app may be removed while the person is in their banking app. When it starts again, it finds the unfinished purchase and its key, and asks again with the same key. The server returns the original result, whatever happened.

The box office here is simplified. A real server must also handle two attempts with the same key arriving at the same moment, usually by locking the key while the first is processed; must refuse a key reused with a different request, such as a different seat; and can forget keys after a day or so, by which time no app is still retrying.

## Not asking twice

Some data changes rarely. The cinema's list of locations changes a few times a year, and the week's timetable once a week, yet the app checks them each time it opens. HTTP has two tools for this. `Cache-Control: max-age=3600` tells the app it may use its copy for an hour without asking at all. An `ETag` is a label for one version of a response; the app sends it back in `If-None-Match`, and if nothing has changed the server answers `304 Not Modified` with no body. If the timetable is 120 KB and the app checks it ten times a week, conditional requests turn 1.2 MB into one 120 KB download and nine answers of a few hundred bytes. The round trips remain, which is why `max-age` is worth setting when some staleness is acceptable.

## Getting news

- **Ask when the screen opens.** Enough for most things.
- **Ask every so often** while the screen is visible. Simple, and fine for a parcel's progress.
- **Keep a connection open** for chat or live scores. Close it when the app goes to the background.
- **A push notification** when the app is closed. It may be late or never arrive, so treat it as a hint to go and look.

| Way | How fresh | Battery | Server cost | Works when the app is closed |
| --- | --- | --- | --- | --- |
| Ask on open | As of the last visit | Lowest | Lowest | No |
| Poll every N seconds | Up to N seconds old | High if N is under the radio's tail | One request per phone every N seconds | No |
| Open connection (WebSocket, server-sent events) | Within a second | The radio stays awake | One open connection per phone | No |
| Push notification | Seconds, usually; sometimes never | Low; the system shares one connection for all apps | One message per event | Yes |

Polling is easy to underestimate. Polling every 5 seconds is cheaper than it sounds per request, but 5 seconds is shorter than the radio's tail, so the radio never sleeps; Chapter 1 showed what that costs. With a million phones polling every 5 seconds, the server handles 200,000 requests a second, nearly all answering "nothing new". An open connection costs the server memory instead, perhaps tens of kilobytes per connection, which for 100,000 connected phones is a few gigabytes, and it needs servers built to hold many idle connections.

A good design often mixes them. A cinema's "your film starts in 30 minutes" is a push notification. The seat map while booking polls every 10 seconds, because seats change but not by the second, and it stops when the screen closes. Chapter 7 covers push notifications in depth.

## Old apps never die

Someone will open a two-year-old version tomorrow. The server must still understand it.

- Add fields, and do not rename or remove them.
- Make the app ignore what it does not know. An unknown kind of card is skipped, not a crash.
- Send the app's version with each request.
- Keep a way to say "this version is too old, please update", and test it before you need it.

Some changes are safe and some only look safe.

| Change on the server | Safe for old apps? | Why |
| --- | --- | --- |
| Add a field | Yes | Old apps ignore it |
| Add a kind of card | Yes, if old apps skip unknown kinds | As `HomeScreen` does |
| Add a value to a status, such as "partly refunded" | Only if old apps have a fallback | A `switch` with no default case cannot handle it |
| Rename or remove a field | No | Old apps read nothing, or fail to decode |
| Change a unit, such as pence to pounds | No | Nothing fails, and every price is wrong |
| Require a new field in requests | No | Old apps do not send it |

The worst rows are the ones where nothing fails. A price that silently becomes 100 times too small does not appear in any crash report. The rule is to add a new field, `price_pence`, keep the old one, and remove it only when no supported version reads it.

The version check needs care too. The obvious comparison of version strings is wrong, because as text "2.10" comes before "2.9".

### Swift
```swift
/// "2.10.1" style versions, compared number by number. Comparing the text
/// would put "2.10" before "2.9".
struct AppVersion: Comparable, CustomStringConvertible {
    let parts: [Int]

    init?(_ text: String) {
        let pieces = text.split(separator: ".", omittingEmptySubsequences: false)
        let numbers = pieces.compactMap { Int($0) }
        guard numbers.count == pieces.count, numbers.allSatisfy({ $0 >= 0 }) else { return nil }
        parts = numbers
    }

    var description: String { parts.map(String.init).joined(separator: ".") }

    /// Missing parts count as zero, so "2.1" and "2.1.0" are the same version.
    private static func order(_ a: AppVersion, _ b: AppVersion) -> Int {
        for i in 0..<max(a.parts.count, b.parts.count) {
            let x = i < a.parts.count ? a.parts[i] : 0
            let y = i < b.parts.count ? b.parts[i] : 0
            if x != y { return x < y ? -1 : 1 }
        }
        return 0
    }

    static func < (a: AppVersion, b: AppVersion) -> Bool { order(a, b) < 0 }
    static func == (a: AppVersion, b: AppVersion) -> Bool { order(a, b) == 0 }
}

enum UpdateAdvice: Equatable { case fine, suggest, require }

/// The server sends `minimum` and `recommended` with every response, so the
/// rule can change without a release.
func advice(running: AppVersion, minimum: AppVersion, recommended: AppVersion) -> UpdateAdvice {
    if running < minimum { return .require }
    if running < recommended { return .suggest }
    return .fine
}
```

`==` is written by hand for a reason. The automatic version would compare the `parts` arrays, so `[2, 1]` and `[2, 1, 0]` would be unequal, while `<` says neither comes first. A type whose `==` and `<` disagree breaks sorting and searching in quiet ways. The parser refuses anything it does not fully understand, such as "2..1" or "v2.1", rather than guessing.

With a minimum of 2.9 and a recommendation of 3.1, version 2.8.3 must update, 2.9 sees a gentle suggestion, and 3.1.0 and anything newer are left alone. Because both numbers come from the server, raising the minimum after a serious bug needs no release, but the screen that says "please update" must already exist in every version that might be told to show it. Ship it in the first version, and test it on every release.

## Trust nothing that arrives late

A response can come back after the person has left the screen or signed out. Cancel requests that no longer matter, and check that an answer still belongs to the current user before saving it.

The second half matters most on shared phones and in family apps. Ana asks for her bookings, signs out while the answer is on its way, and Ben signs in. If Ana's bookings are then saved to the device and shown, Ben sees someone else's data. Chapter 2 numbered refreshes so that old answers were ignored; the same idea, applied to sign-ins, protects against this.

### Swift
```swift
/// Remembers which sign-in a request belongs to. An answer that arrives after
/// sign-out, or after someone else signs in, is dropped.
final class SessionGate {
    private(set) var session = 0
    private(set) var user: String?

    func signIn(_ name: String) { session += 1; user = name }
    func signOut() { session += 1; user = nil }

    /// Wraps a completion so it runs only if the same sign-in is still current.
    func guarded<T>(_ body: @escaping (T) -> Void) -> (T) -> Void {
        let asked = session
        return { [weak self] value in
            guard let self, self.session == asked else { return }
            body(value)
        }
    }
}
```

The networking client wraps every completion with `guarded` when the request is sent. Signing out also deletes the signed-in person's data from the device, and cancels requests in flight. Cancelling saves battery and data, and the gate catches whatever was too far along to cancel.

## Tokens that expire

Most apps authenticate each request with a short-lived *access token*, valid for perhaps 15 minutes, and keep a long-lived *refresh token* in secure storage to get a new one. When a request comes back with 401, the app refreshes the access token and tries again.

The trap comes when the app opens after an hour. The home screen fires five requests, all five get 401, and all five start a refresh. Many servers issue a new refresh token with each refresh and cancel the old one, a practice called *rotation*. The first refresh succeeds; the other four present a refresh token that has just been cancelled, fail, and the person is signed out for no reason. Only one refresh must run at a time, and the others must wait for its result.

### Swift
```swift
/// Many requests can find the access token expired at the same moment. Only
/// one refresh goes to the server; everyone else waits for its result.
final class TokenRefresher {
    private let refresh: (@escaping (String?) -> Void) -> Void
    private var waiting: [(String?) -> Void] = []
    private(set) var refreshesSent = 0

    init(refresh: @escaping (@escaping (String?) -> Void) -> Void) {
        self.refresh = refresh
    }

    /// Calls `done` with a new token, or nil if the refresh failed and the
    /// person must sign in again.
    func freshToken(_ done: @escaping (String?) -> Void) {
        waiting.append(done)
        guard waiting.count == 1 else { return }    // a refresh is already on its way
        refreshesSent += 1
        refresh { [weak self] token in
            guard let self else { return }
            let callers = self.waiting
            self.waiting = []
            callers.forEach { $0(token) }
        }
    }
}
```

The first caller finds the waiting list empty, adds itself and starts the refresh. The next four add themselves and return, because a refresh is already on its way. When the new token arrives, the list is copied and emptied *before* anyone is called, so a caller that immediately needs another refresh starts a fresh one instead of being lost in a list that is about to be thrown away. This class assumes it is only used from one thread; in an app it would be an `actor`, or confined to one queue.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| A waterfall of dependent requests at launch | Seconds of blank screen on a weak signal | One request for the screen, or start what you can in parallel |
| Offset paging for feeds | Repeated and missing items | Cursors on a unique sort key |
| Retrying every failure on a timer | Battery drain offline; floods after an outage | Wait for the network; back off with jitter; never retry 4xx |
| A new idempotency key on each retry | Double purchases on poor signals | One key per intent, saved before the first attempt |
| A strict decoder for server-built screens | One new card kind breaks old apps | Read leniently, then skip what you do not understand |
| Comparing version strings as text | "2.10" treated as older than "2.9" | Compare number by number |
| Every request refreshing the token itself | Rotation signs people out | One refresh at a time; others wait |

## In the interview

Mobile interviewers often ask you to design the API alongside the app. Start from the screen: what does it show, and what is the least number of round trips that can fill it? Then work through the failure cases out loud: lost answers, retries, old versions, late responses. Numbers help: "on a 250 ms round trip, three dependent requests are nearly a second before the server has even worked".

**"The home screen makes six requests at launch. How would you make it faster?"** Find which depend on each other, since those form the waterfall. Combine what the first screen needs into one request built for that screen, show stored content while it loads, and fetch anything below the fold afterwards. Measure on a throttled network before and after.

**"How do you make 'Place order' safe to retry?"** An idempotency key made when the person taps the button, saved on the device with the pending order, and sent with every attempt. The server stores its answer per key and returns it for repeats. If the app is removed mid-order, it resumes with the same key on the next launch.

**"A new order status shipped and old apps crashed. How do you stop it happening again?"** Old apps need a fallback for unknown values: decode statuses leniently and show something generic, such as "See details", for values they do not know. On the server, treat new enum values as a breaking change for versions without the fallback, and send them only to app versions that understand them, using the version header.

**"How do you page through a feed ordered by popularity, which changes every minute?"** A cursor on popularity alone does not work, because items move past the cursor in both directions. Options: freeze the ranking for a session by giving the first page a snapshot identifier that later pages refer to; or accept some movement, page by a cursor on `(score, id)`, and let the app's de-duplication hide repeats. A snapshot gives the cleanest experience; the cost is keeping each snapshot on the server for a while.

## Try it

1. A list is sorted by price, and prices change. What goes wrong with a cursor, and what could you do?
2. Which way of getting news suits a taxi on its way to you?
3. With the default `RetryPolicy`, a request times out after 10 seconds on every attempt. What is the longest the person could wait before the app gives up? What should the screen show meanwhile?
4. The person taps Buy, goes to their banking app, and the system removes your app. When they reopen it, what does the app do with the idempotency key?
5. The server sends a minimum version of "3.0-beta". What does `AppVersion` do with it, and what should the app do?

### Answers

**1.** The cursor records a position, say "after £7.50, id 812". If item 900 drops from £9 to £6, it moves from after the cursor to before it, and the person never sees it. If an item rises past the cursor, it appears twice; the `Feed` hides the repeat. For a shop, missing a reduced item may be acceptable; if it is not, give the first page a snapshot of prices that later pages use, so the order cannot change mid-scroll, and refresh the snapshot when the person pulls down.

**2.** It changes with the stage. While the person watches the map, the car's position should be seconds old: keep a connection open, or poll every few seconds, and stop as soon as the screen closes. The screen is on and the person is looking at it, so the radio's cost is small next to the screen's. When the app is in the background, send push notifications for the moments that matter: driver assigned, two minutes away, arrived.

**3.** Four attempts of 10 seconds each, with waits of at most 0.5, 1 and 2 seconds between them: 40 + 3.5 = 43.5 seconds. That is far too long to stare at a spinner. The screen should show stored content at once, add a quiet notice after the first failure, and offer "Try again" so the person can retry sooner.

**4.** Before handing over to the bank, the app saved the pending purchase, including its key. On launch, it finds the purchase and asks the server again with the same key, or asks for the status of that key. Either way the server returns the result of the original purchase: one ticket, or a clear failure. The person never pays twice, and never wonders whether they paid at all.

**5.** "0-beta" is not a number, so `AppVersion("3.0-beta")` returns `nil`. The app must not lock people out because the server sent something it cannot read: treat an unreadable minimum as "fine", report it, and fix the server. If you need pre-release versions, define how they sort, for example "3.0-beta" before "3.0", and teach the parser and its tests that rule.

## Summary

Shape requests around screens, because round trips dominate on mobile networks and waterfalls of dependent requests are the usual cause of slow screens. Read server-built screens leniently, skipping what an old version does not understand. Page long lists with cursors on a unique sort key, so that new and deleted items neither repeat nor vanish, and ask for the next page early enough for real scrolling speeds. Retry only what can succeed, wait for the network rather than retrying offline, back off with jitter, and make anything that changes data safe to repeat with an idempotency key made once per intent. Choose how to hear about news by how fresh it must be and what it costs, and remember that old apps never die: add rather than change, compare versions as numbers, and ship the "please update" screen before you need it. Finally, distrust answers that arrive late, for a different screen or a different person, and refresh tokens one at a time.
