# 03. Talking to the Server

Every trip to the server costs time, battery and sometimes money. The shape of the conversation matters more on a phone than anywhere else.

Chapter 1 put numbers on the costs: four round trips before a new connection can ask anything, a radio that stays awake for seconds after each transfer, and answers that can be lost on the way back. This chapter is about the conversation itself. What should one request ask for? How do you page through a long list when it keeps changing? When is it safe to try again? How does the app hear about news? And how does a server keep talking to apps that were built two years ago? The examples come from a cinema chain's app, which shows films, sells tickets and keeps a list of the person's bookings.

## How to read this chapter

The chapter follows a conversation from its first question to its last promise. It starts with what to ask and how to read the reply, moves on to lists, then to failures and to money, then to what the phone may remember. The second half is about time: news that arrives by itself, apps that grow old, sign-ins that run out. Three case studies then give three different answers to the same questions, and four stories show how good designs went wrong.

| Reading | What to read |
| --- | --- |
| First | From "Ask for a screen" to "Pages of a long list", then "When a request fails", "Retrying without paying twice", "Old apps never die" and "Tokens that expire" |
| Second | Everything you skipped, with a compiler open. The Swift uses only Foundation, runs on the command line, and builds up in order |
| The night before an interview | The tables on retries and on changes that break old apps, "Common mistakes", the mock interview and the questions after it |

The cinema chain, the other organisations, their people and their bad days are invented, and so are all business figures. Numbers said to come from a simulation were produced by the listings, with inputs chosen for illustration. Statements about HTTP, sign-in standards, certificates, iOS, Android and the OkHttp library were checked in December 2026 against the specifications, the platform documentation or the library's source. Look a limit up again before you build on it.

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

GraphQL solves the same problem from the other side. The app writes a query naming exactly the fields it wants from several kinds of object, and gets them in one answer. It saves round trips and bytes without a server change for each screen. The costs are on the server: queries can be expensive in ways that are hard to predict, so servers limit their depth and cost, and since most requests go to one address with the query in the body, ordinary HTTP caching helps far less. One detail surprises app developers. A GraphQL answer may carry `data` and `errors` side by side, so a status of 200 does not mean that every part arrived. Code that checks only the status will show an empty list where the server said "I could not read the bookings".

## One slow part

That problem is not peculiar to GraphQL. Behind the cinema's single answer stand six services: member, bookings, films, offers, news and the café. The answer can leave only when the last of them has replied. Each of them is good. It answers in 30 to 110 ms, and once in a hundred times something goes wrong and it takes between 0.6 and 2.4 seconds (illustrative).

One in a hundred sounds like nothing. But the screen is quick only when all six are quick, and the chance of that is 0.99⁶, or 94.1%. Nearly six home screens in a hundred are slow, although no single team has a problem it can see. A screen made of thirty parts would be slow 26 times in a hundred. The more helpful the screen layer is, the worse this gets.

The way out is to ask a question that the services cannot answer: which parts is the screen useless without? For the cinema, those are the name and the bookings, because people open the app at the door to show a ticket. Offers, news, films and the café are pleasant. So the server waits for the first two and gives the others a deadline.

```swift
/// Chance that can be repeated: the same seed gives the same numbers everywhere.
struct Luck: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: UInt64) { state = seed == 0 ? 1 : seed }
    mutating func next() -> UInt64 {                // the xorshift64* generator
        state ^= state >> 12
        state ^= state << 25
        state ^= state >> 27
        return state &* 2_685_821_657_736_338_717
    }
    mutating func part() -> Double { Double.random(in: 0..<1, using: &self) }
}

/// How long one service takes, in milliseconds: usually 30 to 110, and once in
/// a hundred times somewhere between 600 and 2,400.
func serviceTime(_ luck: inout Luck) -> Double {
    luck.part() < 0.01 ? 600 + 1_800 * luck.part() : 30 + 80 * luck.part()
}
```

```swift
/// One part of a screen's answer: which service holds it, whether the screen is
/// useless without it, and how long the service took this time.
struct ScreenPart {
    let name: String
    let required: Bool
    let ms: Double
}

/// The server asks all services at once. Required parts are waited for; the
/// others only until `deadline`. Returns when the answer can leave, and which
/// parts must be marked as late.
func gather(_ parts: [ScreenPart], deadline: Double) -> (ms: Double, late: [String]) {
    let mustWait = parts.filter(\.required).map(\.ms).max() ?? 0
    let cutOff = max(deadline, mustWait)            // no reason to drop a part that is there in time
    let late = parts.filter { !$0.required && $0.ms > cutOff }
    let inTime = parts.filter { $0.ms <= cutOff }.map(\.ms).max() ?? 0
    return (late.isEmpty ? inTime : max(inTime, cutOff), late.map(\.name))
}
```

![Bars for six services. Member, bookings, films, news and cafe finish between 48 and 103 milliseconds. Offers is still running at 900 milliseconds. A dashed line at 150 milliseconds marks the moment the answer leaves without it](03-one-slow-part.svg)
<p align="center">Figure 2: The answer leaves at 150 ms, and says that one part is late</p>

The simulation below builds 200,000 home screens from such services, under three rules. (Add about 20 ms for the layer's own work.)

| The server waits for | Half of all answers within | 99 in 100 within | Slower than half a second | With a part missing |
| --- | --- | --- | --- | --- |
| Everything | 102 ms | 2,091 ms | 5.8% | 0% |
| Member and bookings; the rest until 150 ms | 102 ms | 1,491 ms | 2.0% | 3.9% |
| Nothing beyond 150 ms | 102 ms | 150 ms | 0% | 5.8% |

The last row has the best numbers and is the wrong design. It would sometimes tell a person at the door that there are no bookings to show. The middle row leaves 2% slow, and it also tells you where to spend money: on the two services that everyone waits for. If a second copy of each is asked whenever the first has said nothing after 150 ms, and the two copies are slow for unrelated reasons, the 2% shrink to about 0.02%.

Now the detail on which the whole idea stands or falls. What does the answer say about the part that did not come?

```text
{
  "member":   { "state": "ready", "name": "Ana" },
  "bookings": { "state": "ready", "items": [ ... ] },
  "offers":   { "state": "late" },
  "cafe":     { "state": "ready", "items": [] }
}
```

`"offers": []` would be shorter, and it would be a lie. An empty list means that the server looked and there was nothing. The phone would believe it, clear yesterday's offers from its storage and show a blank space. *Late* means that nobody knows. The phone then keeps the offers it already has, draws the screen, and asks for that one part by itself a few seconds later. The café, by contrast, really has nothing ready today, and its empty list should replace whatever was there.

## Reading answers you did not expect

Answers built for screens tend to become lists of *cards*: a banner, a booking, an offer, each with a `kind`. This lets the server rearrange the home screen without a release. It also means that one day the server will send a kind of card that an old app has never heard of. The old app must skip it, not crash, and not refuse to show the rest.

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

One thing still throws: an answer with no list of cards in it. That is not a card this version is too old for, it is an answer from somewhere else, and the app should go on showing the screen it had.

The `skipped` count is worth sending to your analytics. If 8 per cent of home screens skip a card, then 8 per cent of people are on versions too old for this week's campaign, which is useful to know before you plan the next one.

## Missing, empty or gone

Ana opens her details in the cinema app, deletes her phone number and taps Save. The screen says "Saved". The next morning the number is back.

Nothing failed. The app put `nil` into an optional property and turned the change into JSON, and Swift's encoder leaves an empty optional out. What travelled was `{}`. The server read "no changes" and answered 200.

A field in a message can say three things, and an optional can hold only two of them.

| The JSON | What it means | In an update from the phone | In an answer to the phone |
| --- | --- | --- | --- |
| `{}` | The field is not mentioned | Leave it as it is | Keep what is stored: this server may be older, or the part was late |
| `{"phone": null}` | There is none | Remove it | Remove it |
| `{"phone": "0113 496 0000"}` | This is the value | Set it | Store it |

The meaning of `null` in an update is a convention, and a well-known one: the standard for JSON merge patches defines it in just this way. But the convention is worth nothing until both ends can express it. This type gives the third state a name.

```swift
/// What a message says about one field. "Not mentioned" and "there is none"
/// are different news, and an ordinary optional cannot tell them apart.
enum Told<Value: Codable & Equatable>: Equatable {
    case notMentioned
    case cleared
    case value(Value)
}

extension KeyedDecodingContainer {
    func told<V>(_ type: V.Type, _ key: Key) throws -> Told<V> {
        guard contains(key) else { return .notMentioned }
        return try decodeNil(forKey: key) ? .cleared : .value(decode(V.self, forKey: key))
    }
}

extension KeyedEncodingContainer {
    mutating func tell<V>(_ told: Told<V>, _ key: Key) throws {
        switch told {
        case .notMentioned: break
        case .cleared: try encodeNil(forKey: key)
        case .value(let value): try encode(value, forKey: key)
        }
    }
}

/// A change to the member's details. Only what is mentioned is changed.
struct MemberChange: Codable, Equatable {
    var phone: Told<String> = .notMentioned
    var homeCinema: Told<String> = .notMentioned

    private enum Keys: String, CodingKey { case phone, homeCinema = "home_cinema" }

    init(phone: Told<String> = .notMentioned, homeCinema: Told<String> = .notMentioned) {
        self.phone = phone
        self.homeCinema = homeCinema
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Keys.self)
        phone = try c.told(String.self, .phone)
        homeCinema = try c.told(String.self, .homeCinema)
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: Keys.self)
        try c.tell(phone, .phone)
        try c.tell(homeCinema, .homeCinema)
    }
}
```

`MemberChange(phone: .cleared)` becomes `{"phone":null}`, and `MemberChange()` becomes `{}`. The compiler now asks about the third case wherever the value is used, which is the real gain. The person who writes the settings screen has to decide what an unmentioned phone number should look like.

Four more kinds of value go wrong between two correct programs. Each row names a form that survives the trip.

| Value | Send | Avoid | What goes wrong otherwise |
| --- | --- | --- | --- |
| Money | `1250` and `"GBP"`: whole pence and a currency | `12.5` | In binary, 4.35 × 100 is 434.99999999999994, and cutting that to a whole number gives 434 pence |
| A moment | `"2026-12-25T18:30:00Z"`, plus the cinema's time zone by name | `"18:30"` | A person abroad gets the reminder an hour early. A time with no zone is also refused outright by Foundation's `iso8601` decoding |
| A day | `"2026-12-25"` | Midnight on that day, as a moment | Seen from further west, that midnight belongs to the 24th, and so does the voucher's last day |
| An identity | `"9007199254740993"`, as text | The same digits as a number | Some readers keep every JSON number as a floating-point value. That one comes out ending in 2, and it is somebody else's booking |

The last row is not a curiosity. The JSON standard warns that whole numbers are dependable between programs only up to 2⁵³ − 1, and database keys pass that limit sooner than people expect if they are built from a time and a machine number. Decoding the row's example as `Int` in Swift gives the right digits. Decoding it as `Double` gives the wrong ones, in silence.

Text prepared by the server is a different matter. The card on the home screen may well say `"starts": "18:30"`, since the server knows the cinema's zone and the app only prints it. Send words for what will be read, and exact values for what will be calculated with.

## Pages of a long list

A list of past bookings, or a feed of cinema news, can be thousands of items long. Nobody fetches it all. The app asks for a *page*, perhaps 20 items, and asks for more as the person scrolls.

Asking for "items 20 to 40" breaks when a new item arrives at the top: everything shifts, and one item shows up twice. Ask instead for "20 items after *this one*". The marker is called a cursor.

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
        var known = Set(items.map(\.id))
        items += page.items.filter { known.insert($0.id).inserted }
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

Take a feed of six news posts, newest first, three to a page. Figure 3 follows what happens when a seventh post arrives between page one and page two.

![Page one shows posts 6, 5 and 4. A new post 7 arrives at the top. Asking for offset 3 returns posts 4, 3 and 2, repeating post 4. Asking for the posts after post 4 returns 3, 2 and 1](03-offset-vs-cursor.svg)
<p align="center">Figure 3: A new post at the top pushes everything down by one</p>

With offsets, the app asks for "skip 3, take 3". The list now starts with post 7, so skipping three lands on post 4, which the person has already seen. A deletion does the opposite. If post 5 is deleted instead, "skip 3" lands on post 2, and post 3 is never shown at all. Duplicates are visible and annoying; skipped items are invisible, which is worse.

With a cursor, the app asks for "the three after post 4". New posts above post 4 and deletions above it make no difference. The `Feed` above still removes duplicates, as a second line of defence.

Here is how a server can build such pages. The cursor records the position of the last item sent, as its time and its id. The id is there to break ties: two posts published in the same second must still have a definite order, or a page boundary falling between them could repeat or lose one.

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
    Array(newestFirst(posts).dropFirst(max(0, offset)).prefix(max(1, limit)))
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
    let items = Array(ordered[start...].prefix(max(1, limit)))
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

People who use a screen reader or a keyboard meet an endless list differently. It has no end to reach, and anything placed below it, such as "Contact us", can never be arrived at. Give the list a real last row, a button that says "Show 20 more", which loads by itself for those who scroll and can be pressed by those who do not. When the page comes, leave the focus on the first new row.

## Coming back after a week

`Feed` starts afresh at each launch. A good app shows the stored list at once and then looks for news, and that raises a question the cursor does not answer.

On Monday the news feed has 40 posts, and the phone stores the newest 20, posts 40 down to 21. The person comes back the next Monday, when there are 75. The app asks for the newest page and receives posts 75 to 56. What should it do with the 20 it already has?

If it puts the new page on top of the old list, post 56 is followed by post 40. Fifteen posts are missing between two rows that touch, and nothing on the screen or in the code says so. If it throws the old list away, it is honest, and somebody who was reading at post 30 loses their place. The third way is to store the hole.

```swift
/// A row as the screen shows it: a post, or a place where posts are missing.
enum FeedRow: Equatable {
    case post(Post)
    case missing(below: Post)       // scroll here to ask for the page after this post
}

/// The posts kept on the phone, newest first, and the places where the phone
/// knows that it does not know what comes next.
struct StoredFeed {
    private(set) var posts: [Post] = []
    private(set) var openBelow: Set<String> = []    // ids of posts with a possible hole under them

    /// Stores a page that was asked for below `upper`, or from the top if `upper`
    /// is nil. The page speaks for everything from there down to its last post.
    mutating func store(_ page: Page<Post>, below upper: Post?) {
        if page.items.isEmpty && page.next != nil { return }        // it says nothing at all
        let end = page.next == nil ? nil : page.items.last          // nil: down to the oldest post
        let inside = { (p: Post) -> Bool in
            let under = upper.map { (p.time, p.id) < ($0.time, $0.id) } ?? true
            let notPast = end.map { (p.time, p.id) >= ($0.time, $0.id) } ?? true
            return under && notPast
        }
        // The page's end joins up if what the phone held there was already unbroken.
        let above = end.flatMap { end in posts.last { ($0.time, $0.id) >= (end.time, end.id) } }
        let unbroken = above.map { !openBelow.contains($0.id) && $0 != posts.last } ?? false
        openBelow.subtract(posts.filter(inside).map(\.id))
        if let upper { openBelow.remove(upper.id) }
        if let end, !unbroken { openBelow.insert(end.id) }
        let fresh = Set(page.items.map(\.id))
        posts = newestFirst(posts.filter { !inside($0) && !fresh.contains($0.id) } + page.items)
    }

    var rows: [FeedRow] {
        posts.flatMap { openBelow.contains($0.id) ? [.post($0), .missing(below: $0)] : [.post($0)] }
    }
}
```

The important sentence is the comment on `store`: *the page speaks for everything from there down to its last post*. Two consequences follow. First, a stored post inside that range which the page does not contain has been withdrawn by the editors, and goes. An app that only ever adds pages keeps withdrawn posts for ever. Second, the page says nothing at all about what lies under its last post. That is a hole, unless the list already held something at that place and was unbroken there.

![Three columns of posts. On Monday the phone holds posts 40 to 21. A week later it holds 75 to 56, a hole, and 40 to 21. After asking for the page after 56 it holds 75 to 21 without a hole, and only the bottom remains open](03-week-away.svg)
<p align="center">Figure 4: The phone knows where it does not know</p>

For the returning reader, `store` leaves 40 posts and two open places: under post 56, and under post 21, which is simply the end of what has been loaded so far. The bottom of a list and a hole in its middle turn out to be the same thing, handled by the same code. When the person scrolls to post 56, the app asks for the page after it and gets posts 55 to 36. They overlap with 40 to 36, the hole closes, and the phone holds 55 posts in a row.

When is the simpler answer better? If the news is worthless after a week, replace the list whenever the new page does not reach the old one. Keep holes when people read long lists over days, as with a club's minutes or a reader's own bookings. In either case remember the reading position as "post 30, 12 points from the top" and never as "row 11", because rows move.

There is one change that neither version notices: a post added with an *old* date, below everything the page covers. A list ordered by date cannot report that. If it matters, the server needs a history of changes, and Chapter 4 builds the phone's half of that.

## One narrow road

The person opens "This week" and eight film posters start to load, 90 KB each. After 0.4 seconds they tap one film, and the app asks for its details: times, prices, a description, 15 KB in all. The link carries 1 Mbit/s, or 125 KB a second. How long until the details are there?

By themselves, 15 KB would take 0.12 seconds. But there are nine answers on the road now, and if the server sends them all at the same rate, each gets a ninth of it. The thing the person asked for travels at the speed of the things they did not.

```swift
struct Transfer {
    let name: String
    let kilobytes: Double
    var asked = 0.0                 // seconds
    var urgent = false
}

enum RoadRule { case share, urgentFirst, twoPicturesAtOnce }

/// When each answer has fully arrived, if all of them share one link that
/// carries `speed` kilobytes a second. Time to the first byte is left out.
func arrivals(_ transfers: [Transfer], speed: Double, _ rule: RoadRule) -> [String: Double] {
    var left = transfers.map(\.kilobytes)
    var done: [String: Double] = [:]
    var now = 0.0
    while done.count < transfers.count {
        let open = transfers.indices.filter { left[$0] > 0 && transfers[$0].asked <= now }
        let nextAsk = transfers.map(\.asked).filter { $0 > now }.min() ?? .infinity
        guard !open.isEmpty else { now = nextAsk; continue }
        let urgent = open.filter { transfers[$0].urgent }
        let moving: [Int] = switch rule {
        case .share: open
        case .urgentFirst: urgent.isEmpty ? open : urgent
        case .twoPicturesAtOnce: urgent + open.filter { !transfers[$0].urgent }.prefix(2)
        }
        let each = speed / Double(moving.count)
        let step = min(moving.map { left[$0] / each }.min()!, nextAsk - now)
        now += step
        for i in moving {
            left[i] = max(0, left[i] - each * step)
            if left[i] < 1e-9 { left[i] = 0; done[transfers[i].name] = now }
        }
    }
    return done
}
```

`share` divides the link equally. `urgentFirst` sends nothing else while something urgent is open. The third rule is one the app can enforce without anybody's help: never ask for more than two pictures at once.

| Posters loading when the film is tapped | Equal shares | Urgent first | Two pictures at once |
| --- | --- | --- | --- |
| 0 | 0.12 s | 0.12 s | 0.12 s |
| 4 | 0.60 s | 0.12 s | 0.36 s |
| 8 | 1.08 s | 0.12 s | 0.36 s |
| 16 | 2.04 s | 0.12 s | 0.36 s |

![Curves of the time until the film details arrive against the number of posters already loading, from 0 to 16. Equal shares rise in a straight line to 2 seconds. Two pictures at once stay flat at 0.36 seconds. Urgent first stays at 0.12](03-narrow-road.svg)
<p align="center">Figure 5: What the person waits for, and what they pay for posters they are not looking at</p>

In every column the last poster arrives at the same moment, because the link carries the same bytes. Only the order changes, and with it which of the bytes somebody is waiting for.

Asking the server to put urgent things first is possible and not guaranteed. HTTP has a `Priority` header for it, with an urgency from 0, the most urgent, to 7, and 3 when nothing is said. The older scheme that came with HTTP/2 has been withdrawn. On Apple's platforms each task has a `priority`, which the documentation calls a hint. Whether the bytes really change places depends on the server and on every machine in between, and nothing tells the app what happened. Hence the third column. A limit on the phone needs no cooperation. OkHttp on Android has one already, five running requests for each host by default, and a separate, smaller limit for posters takes a few lines.

The model leaves out one thing that makes matters worse. Bytes already queued in the mast cannot be called back, so on a real network even "urgent first" waits for whatever is ahead of it in that queue. Asking for less in the first place is the only measure that always works. It is also what some people have asked for explicitly. iOS has a Low Data Mode, and a session with `allowsConstrainedNetworkAccess` set to false will not use a network where it is switched on. Android has Data Saver, and an app can read the setting with `getRestrictBackgroundStatus()`. Give the posters to a session that respects these, and let the tapped film use the ordinary one.

## A question that changes while you type

The search field looks for films while the person types. They want *Eleven Umbrellas*, sixteen characters, and with a short pause after the first word they take 3.18 seconds to type it. The first version of the app asks the server after every letter. Sixteen questions are sent, and here is when the answers come back, with times that are illustrative in size but not in shape:

```text
1.14  ele            1.75  e              2.97  eleven umbre
1.22  el             2.29  eleven u       3.16  eleven umbrel
1.23  elev           2.47  eleven um      3.28  eleven umbrell
1.34  eleve          2.60  eleven umb     3.43  eleven umbrella
1.45  eleven         2.81  eleven umbr    3.62  eleven umbrellas
1.66  "eleven "
```

Look at 1.75. The answer to the very first letter arrives after the answers to the six questions that followed it. It is no accident of the network. "e" matches almost every film the chain has ever shown, so it is the most work to answer and the longest list to send. In a search field, the oldest question is systematically the slowest, and the older the question, the more useless its answer. In this version the right list appears at 1.66, is replaced by a list of everything containing an "e", and is put right only half a second later. If the person was about to tap, they tap the wrong film.

![A time line of three seconds. Letters are typed along the top. Below, answers arrive as dots. The answer to the single letter e lands at 1.75 seconds, after the answer to the whole first word, and its list stays on the screen until 2.29](03-typing.svg)
<p align="center">Figure 6: The first letter's answer comes after the first word's</p>

Two separate decisions repair it.

```swift
struct Question: Equatable {
    let at: Double                  // seconds
    let text: String
}

/// Which texts are sent, and when, if the app waits until nobody has typed
/// for `quiet` seconds.
func questionsSent(_ typed: [Question], quiet: Double) -> [Question] {
    typed.indices.compactMap { i in
        let sendAt = typed[i].at + quiet
        if i + 1 < typed.count && typed[i + 1].at < sendAt { return nil }
        return Question(at: sendAt, text: typed[i].text)
    }
}

enum Showing { case whateverArrives, onlyTheNewestQuestion, newerThanShown }

/// The result lists that appear on the screen, in order. `answer` is the time a
/// question takes to be answered.
func listsShown(_ sent: [Question], answer: (String) -> Double, _ rule: Showing) -> [Question] {
    let arriving = sent.indices.map { (order: $0, at: sent[$0].at + answer(sent[$0].text)) }.sorted { $0.at < $1.at }
    var shown = -1
    return arriving.compactMap { arrival in
        let newestAsked = sent.lastIndex { $0.at <= arrival.at } ?? 0
        switch rule {
        case .whateverArrives: break
        case .onlyTheNewestQuestion: if arrival.order != newestAsked { return nil }
        case .newerThanShown: if arrival.order < shown { return nil }
        }
        shown = arrival.order
        return Question(at: arrival.at, text: sent[arrival.order].text)
    }
}
```

**How long to wait before asking.** Each letter restarts a clock, and the question goes out only when the clock runs down. This is *debouncing*.

| Quiet time | Questions sent | Right list, after the last letter |
| --- | --- | --- |
| 0 | 16 | 0.44 s |
| 0.1 s | 16 | 0.54 s |
| 0.2 s | 6 | 0.64 s |
| 0.3 s | 2 | 0.74 s |
| 0.5 s | 2 | 0.94 s |
| 0.8 s | 1 | 1.24 s |

A tenth of a second does nothing, since hardly anyone types faster than that. Between 0.2 and 0.3 the questions collapse from sixteen to a handful, and beyond that each step only makes people wait. The right number sits just above the usual gap between two letters, and people who type slowly or with one finger have longer gaps. Measure it in your own app before copying 0.3 from here.

**Which late answers to show.** Chapter 2 numbered its refreshes and ignored every answer but the newest question's. For a refresh that is right. For typing it is too strict. If someone types steadily and answers take longer than the gap between letters, there is always a newer question, and the screen stays empty until they stop. With a quiet time of zero, that rule shows two lists in all, the first of them during the pause. The better rule is *newer than what is shown*: a list for "eleve" is worth seeing while "eleven u" is on its way, but never after the list for "eleven". It drops exactly two of the sixteen, "el" and "e".

There is a third measure that costs the server nothing. Let the answer say whether it is complete: `"complete": true` when fewer films matched than the limit. If the answer for "eleven" was a complete list of four, everything longer that begins with "eleven" can be answered by filtering those four on the phone. The remaining nine questions are never sent, and results follow the finger with no delay at all, on a train as well as at home.

When a newer question makes an old one pointless, cancel it. HTTP/2 has a message for this, so the server stops sending and the link is free for the answer that matters. But read cancelling as a wish. The question may already have been answered, counted or acted on. For a search that hardly matters. For anything that changes data, a cancelled request belongs with the timeouts: nobody knows whether it happened.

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
        if let retryAfter { return .retry(after: max(0, min(retryAfter, longestDelay))) }
        let ceiling = min(longestDelay, firstDelay * pow(2, Double(attempt - 1)))
        return .retry(after: ceiling * random)          // anywhere up to the ceiling
    }
}
```

The phone-specific part is the first case. With no network at all, there is nothing to gain by retrying in 0.5 s, then 1 s, then 2 s; the attempts would all fail and the budget would be spent by the time the person walks out of the tunnel. The platform can report when a route to the internet appears, and that is the moment to try again. The `random` value is a parameter rather than a call to a random number generator inside, so a test can check the exact waits: with `random: 1` the ceilings are 0.5, 1 and 2 seconds, and the fourth failure gives up.

Retries also have limits that the policy cannot see. A retry is only worth sending if someone still wants the answer; if the person has left the screen, cancel instead. And retries multiply load: if every layer between phone and database retries three times, one failing request can become dozens. Many teams keep retries in one place, usually the app's networking client, and nowhere else on the phone.

### When the server names the time

`Retry-After` comes in two forms, a number of seconds or a date, and an app that knows only the first will one day meet the second.

```swift
/// Reads a `Retry-After` header, which is either a number of seconds or a date.
/// A date is compared with the server's own `Date` header, never with the
/// phone's clock. Nil means that there was nothing usable.
func secondsToWait(retryAfter: String?, serverDate: String?) -> Double? {
    guard let text = retryAfter?.trimmingCharacters(in: .whitespaces) else { return nil }
    if !text.isEmpty, text.allSatisfy({ $0.isASCII && $0.isNumber }) { return Double(text) }
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.timeZone = TimeZone(identifier: "GMT")
    format.dateFormat = "EEE, dd MMM yyyy HH:mm:ss 'GMT'"
    guard let until = format.date(from: text), let now = serverDate.flatMap(format.date(from:)) else { return nil }
    return max(0, until.timeIntervalSince(now))
}
```

A date is awkward on a phone, because phones' clocks are sometimes wrong, and occasionally wrong on purpose. The server sent its own time in the `Date` header of the same answer, so the function subtracts one from the other and never looks at the phone's clock. "Until 18:02:00" in an answer dated 18:00:30 means 90 seconds, whatever the phone believes. Anything unreadable gives `nil`, and the policy falls back on its own waits.

`RetryPolicy` cuts the server's number down to its own ceiling of 30 seconds. That is defensible for a server that says 40 and wrong for one that says 600: the phone comes back twenty times too early, and the person has watched a spinner for half a minute for nothing. When the server asks for more patience than a screen can offer, the screen should stop, say when to try again, and leave the rest to work in the background. Exercise 6 makes that change.

### Retries you did not write

"We never retry a purchase" may be true of your code and false of your app. HTTP libraries repeat some requests by themselves. OkHttp, unless told otherwise, silently recovers from a pooled connection that turns out to be dead, by sending the request again on another one, and it repeats a request once after a 408. For reading, this is a kindness. Its documentation says to switch it off with `retryOnConnectionFailure(false)` where repeating is destructive.

The HTTP standard draws the line by method. A client should not automatically repeat a `POST` unless it knows that repeating is safe, or can tell that the first one was never applied. The second condition sounds impossible and has one good answer. When a server shuts down an HTTP/2 connection in an orderly way, it says which was the last request it may have processed; and it can refuse a single request with a code that means "not even looked at". Requests that fall outside are guaranteed untouched, and may be sent again whatever they contain. Everything else that breaks belongs to the uncertain kind. For those, a purchase needs protection that does not depend on the library's good manners, and the section after next provides it.

### Half an answer

The cinema lets people download trailers for the train. A trailer is 24 MB, and at 14 MB the train enters a tunnel. Starting again from nothing costs 14 MB of somebody's allowance.

HTTP can continue. The app sends `Range: bytes=14000000-` and hopes for a 206 with the rest. *Hopes*, because a server is free to ignore the header, and many do for some of their files. It then answers 200 and sends the whole trailer from the start. The app that appends those 24 MB to its 14 has a file of 38 MB that plays normally for a while and then falls to pieces. This is one of the most common bugs in home-made download code, and it never shows up against the test server, which supports ranges.

```swift
enum RestStep: Equatable { case append, startAgain, finished, tryLater }

/// What to do with the answer to "send me the file from byte `have` on".
/// `contentRange` looks like "bytes 300-999/1000", or "bytes */1000".
func restOfFile(have: Int, status: Int, contentRange: String?) -> RestStep {
    let parts = (contentRange ?? "").replacingOccurrences(of: "bytes ", with: "").split(separator: "/")
    let first = parts.first?.split(separator: "-").first.flatMap { Int($0) }
    switch status {
    case 206: return first == have ? .append : .startAgain
    case 200: return .startAgain                        // the server sent the whole file, from byte 0
    case 416: return parts.count == 2 && Int(parts[1]) == have ? .finished : .startAgain
    default: return .tryLater
    }
}
```

The function believes the status and the `Content-Range` header, and nothing else. A 206 that starts where the file ends may be appended. A 416 means that there is nothing from that byte on, which is good news if the file already has its full length: the last answer had arrived completely, and the app was removed before it could write that down.

One case gets past it. Between the first half and the second, the distributor replaced the trailer. Both halves are correct, and they belong to different films. HTTP's label for a version of a file, the `ETag`, prevents it. Send the label of the first half in an `If-Range` header, and the server sends the rest only if the file is still the same one, and otherwise the whole new file with a 200.

Small answers get cut as well. An API answer that stops in the middle is usually noticed by the library, because the length announced and the length received differ, and by the JSON reader, because the brackets do not close. A streamed answer without a length, or a plain list with one item to a line, has no such guard. If you design one, end it with a last line that says how many lines there were. The phone can then tell the end of the list from the end of the signal.

## Everybody at the same second

Random waits separate phones that *failed* together. Phones also do things together without any failure, because they share a clock, a push message and a mast.

The cinema publishes the new week's timetable on Thursdays at 18:00. A developer writes a job: fetch it on Thursdays at 18:00. About 200,000 people use the app every week, and the clocks of their phones agree to within a second or two. A simulation of that evening puts 100,467 requests into the busiest second. For the other 604,798 seconds of the week, the machines bought to survive it do nothing.

Nobody needs the timetable at 18:00:00. Give every phone its own moment in the ten minutes that follow.

```swift
/// A delay between 0 and `seconds` that belongs to this installation: the same
/// phone always gets the same one, and many phones are spread evenly.
func ownDelay(_ installation: String, within seconds: Double) -> Double {
    var hash: UInt64 = 14_695_981_039_346_656_037          // FNV-1a
    for byte in installation.utf8 { hash = (hash ^ UInt64(byte)) &* 1_099_511_628_211 }
    hash ^= hash >> 32                                      // mix, since the inputs are alike
    hash = hash &* 0x9E37_79B9_7F4A_7C15
    return seconds * Double(hash >> 11) / Double(1 << 53)
}

/// The most requests that fall into any one second.
func busiestSecond(_ times: [Double]) -> Int {
    Dictionary(grouping: times) { Int($0.rounded(.down)) }.values.map(\.count).max() ?? 0
}
```

![Requests per second over ten minutes from 18:00. Fetching on the hour gives a single spike of about 100,000 in one second. With an own delay for each phone the line is flat at about 330 a second](03-same-second.svg)
<p align="center">Figure 7: The same 200,000 requests. Each line of the scale stands for ten times as many as the one below</p>

The busiest second now has 389. The delay is computed from the installation's identity rather than drawn at random each time, for two reasons. A phone that refreshes every fifteen minutes keeps exactly fifteen minutes between two refreshes, where a fresh random delay would sometimes give one minute and sometimes twenty-nine. And when somebody reports a problem at 18:07:12, support can work out whose turn it was. To keep the same phone from being last every week, hash the week's number along with the installation.

Clocks are one source of such crowds. Two others need different treatment.

**A push message.** "Tickets for the premiere are on sale" goes to all 900,000 phones that have the app, and 8% of the people open it within a minute. That is 72,000 openings, 1,200 a second on average and more at the start. If opening the app makes six requests, the servers see 7,200 a second; if it makes one, 1,200. Here people are waiting, so a delay on the phone is not allowed. The remedies lie elsewhere: send the push in batches over some minutes, make the first screen one request, and make that request one that many people can share. The case study about buses returns to that last point.

**The network coming back.** `waitForNetwork` is right for one phone and has a side effect for a train. When it leaves a tunnel, 300 phones find a signal in the same second, and every app on them starts to send. The mast is the bottleneck now, and the phones are in each other's way. So treat the two kinds of waiting work differently. What a person is looking at goes at once. Everything else, such as a refresh behind the scenes or a report for analytics, waits a random few seconds first. The person notices nothing, except that the thing in front of them arrives sooner.

A useful habit in review is to look for round numbers. "At midnight", "every hour", "when the app is updated" and "as soon as we are online" are all instructions for a crowd.

## Retrying without paying twice

"Timed out" is the most dangerous failure, because the app does not know which half of the trip failed. The request may never have arrived. Or it may have arrived, been processed, and only the answer was lost. For "show my bookings" this does not matter. For "buy seat F12" it matters a great deal.

The answer is an *idempotency key*. The app makes a unique key, for example a UUID, for each thing the person intends to do, and sends it with every attempt at that one purchase. The server remembers the answer it gave to each key. When the same key arrives again, it returns the remembered answer instead of selling another ticket. Figure 8 shows the exchange.

![A sequence diagram: the phone sends buy F12 with key k1, the server sells ticket 1, the answer is lost, the phone retries with the same key, and the server returns ticket 1 again without selling another](03-idempotent-retry.svg)
<p align="center">Figure 8: The same key, so the second attempt returns the first answer</p>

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

## Is it the same purchase?

The box office above gives a wrong answer in one common situation, and the phone's side has a question that no server can settle.

### Two attempts at once

Selling takes time, because the office asks a bank in the middle. On a busy evening the bank needs eleven seconds. The phone gives up after ten, waits a moment, and tries again with the same key, just as it should. The first attempt is still running.

![Two sequence diagrams with two overlapping attempts. On the left, both attempts look up the key, find nothing, ask the bank, and two tickets are sold. On the right, the first attempt claims the key before asking the bank; the second is told that the first is still working and later receives ticket 1](03-two-attempts.svg)
<p align="center">Figure 9: Remembering the answer is too late. The key has to be claimed before the bank is asked</p>

`BoxOffice` looks for a stored answer and finds none, because the first attempt has not stored one yet. So it asks the bank again. The key was right, the lookup was right, and the person has paid twice. The office must write down that it has *started*.

```swift
/// What the box office tells a phone that sent a purchase.
enum OfficeAnswer: Equatable {
    case ticket(String)
    case refused                    // the bank said no
    case stillWorking               // the first attempt with this key has not finished: ask again soon
    case keyUsedForSomethingElse    // a bug in the app: never sell on it
}

/// A box office where selling takes time, because a bank is asked in between.
/// `begin` claims the key before the bank is asked; `finish` stores the answer.
final class CarefulBoxOffice {
    private enum Entry { case working(String), done(String, OfficeAnswer) }
    private var entries: [String: Entry] = [:]
    private(set) var ticketsSold = 0

    /// Nil means: this attempt owns the key, go and ask the bank.
    func begin(key: String, order: String) -> OfficeAnswer? {
        switch entries[key] {
        case nil:
            entries[key] = .working(order)
            return nil
        case .working(let first)?:
            return first == order ? .stillWorking : .keyUsedForSomethingElse
        case .done(let first, let answer)?:
            return first == order ? answer : .keyUsedForSomethingElse
        }
    }

    /// Called once, by the attempt that owns the key. Nil if nobody owns it.
    func finish(key: String, paid: Bool) -> OfficeAnswer? {
        guard case .working(let order)? = entries[key] else { return nil }
        if paid { ticketsSold += 1 }
        let answer: OfficeAnswer = paid ? .ticket("ticket \(ticketsSold), \(order)") : .refused
        entries[key] = .done(order, answer)
        return answer
    }
}
```

`begin` and `finish` stand on either side of the bank. In a real server, `begin` inserts a row whose key must be unique, so that of two attempts on two machines only one can succeed, and the row survives a crash. A row that has been "working" for several minutes belongs to a machine that died in the middle. It must not simply be freed. Ask the bank first what became of that payment. Payment services commonly accept a key of their own for this reason, and the office should pass on the one it was given.

The second attempt needs an answer while the first is running. The internet standards group for HTTP has a draft for an `Idempotency-Key` header, still a draft at the end of 2026, which settles on three codes: 409 when the first attempt has not finished, 422 when a key arrives again with a different request, and 400 when a key was required and is missing. They mean three different things to the phone.

| The phone hears | What it does |
| --- | --- |
| The result | Shows it, and takes the purchase off its list |
| 409, still working | Shows "Checking your payment", and asks again in two seconds with the same key |
| 422, key used for something else | Sells nothing, reports a bug. The app has mixed up two purchases |
| 400, no key | The same. This must be found in testing |
| Nothing | Knows no more than before, and tries again with the same key |

The table in "When a request fails" said that a 409 is not worth repeating. In general that is so. Here the server uses it for "not yet". This is why an error needs a word as well as a number, a short code in the body such as `still_working`, and why the app should act on the word when there is one.

### When is it a new purchase?

Every guide says "one key per intent". The phone has no sensor for intents. It sees taps.

Ana taps Buy for F12. The connection hangs, the app gives up and says "No answer yet". She goes back to the seat plan, taps F12 and taps Buy again. As far as she is concerned, this is the same purchase. As far as the code is concerned, a new screen was opened, a new key was made, and she is about to own two tickets for one seat, or more likely to be told "F12 is taken" and never learn that she took it herself.

Ben buys two popcorns at the café counter in the app, and five minutes later, because the children have eaten them, two popcorns again. The orders are identical to the letter, and he wants both.

The difference between Ana and Ben is not in what they ordered. It is that Ana's first purchase has no known end. So the phone keeps a book of open purchases, and looks into it at every tap.

```swift
/// The phone's list of purchases whose result it does not know, saved to disk
/// after every change. It decides whether a tap on Buy is a new purchase.
struct PurchaseBook: Codable, Equatable {
    struct Open: Codable, Equatable { let key: String; let order: String }
    private(set) var open: [Open] = []

    enum Tap: Equatable {
        case send(key: String)              // a new purchase
        case askAbout(key: String)          // the same order is still open: find out first
    }

    mutating func tapBuy(order: String, newKey: () -> String) -> Tap {
        if let earlier = open.last(where: { $0.order == order }) { return .askAbout(key: earlier.key) }
        let key = newKey()
        open.append(Open(key: key, order: order))
        return .send(key: key)
    }

    /// The server has said what became of it: sold, refused, or never heard of.
    mutating func settled(key: String) { open.removeAll { $0.key == key } }
}

/// The same basket always gives the same text, whatever order it was filled in.
func orderText(show: String, items: [String: Int], pence: Int) -> String {
    let lines = items.filter { $0.value > 0 }.sorted { $0.key < $1.key }.map { "\($0.value) x \($0.key)" }
    return "\(show): " + lines.joined(separator: ", ") + " = \(pence)p"
}
```

| Situation | In the book | A tap on Buy gives |
| --- | --- | --- |
| Ana, no answer, taps Buy on the same order | F12, open | `askAbout`, the first key |
| Ana chooses F13 instead | F12, open | `send` with a new key, but only after F12 is settled, or she may own both |
| Ben's popcorn, paid and confirmed, ordered again | nothing: it was settled | `send` with a new key |
| Ben's popcorn, still open, ordered again | popcorn, open | `askAbout`. First find out, then ask him: "Your first order went through. Order the same again?" |
| The bank refused the card | nothing: refused is also an answer | `send` with a new key |

The order is reduced to a text that does not depend on the sequence in which the basket was filled, and contains the price. If the price has changed, it is a new order, and the person should see it as one.

The second row shows where code stops and design begins. The book can say that something is open. Whether to hold up a person who has changed their mind is a decision about the screen, and the kind one is to say what is known: "We have not heard back about F12. Checking now." Two seconds later there is usually an answer, and most of the time the person never learns that a purchase was in doubt.

## One door to the network

By now a purchase needs a key, a token, a time limit and retries. The app has forty kinds of request. If each screen adds these things for itself, thirty-seven will get them right.

The usual cure is a single client that every request passes through, built from small steps that wrap one another. Each step takes a function that sends, and returns a function that sends.

```swift
/// A request on its way through the app's one networking client.
struct Ask {
    let path: String
    var headers: [String: String] = [:]
}

/// Sends a request and returns the status. 0 means that no answer came.
typealias Send = (Ask) -> Int

/// Tries again when nothing came back or the server was in trouble. (A real one
/// asks `RetryPolicy` and waits; the waiting is left out here.)
func retrying(times: Int, _ next: @escaping Send) -> Send {
    { ask in
        var status = next(ask)
        for _ in 1..<max(1, times) where status == 0 || status >= 500 { status = next(ask) }
        return status
    }
}

/// Adds the newest access token, and renews it once if the server says 401.
func signed(token: @escaping () -> String, renew: @escaping () -> Void, _ next: @escaping Send) -> Send {
    { ask in
        var ask = ask
        ask.headers["Authorization"] = "Bearer " + token()
        let status = next(ask)
        guard status == 401 else { return status }
        renew()
        ask.headers["Authorization"] = "Bearer " + token()
        return next(ask)                    // a second 401 is an answer, not a reason to go on
    }
}

/// Gives a purchase its key.
func keyed(_ newKey: @escaping () -> String, _ next: @escaping Send) -> Send {
    { ask in
        var ask = ask
        ask.headers["Idempotency-Key"] = newKey()
        return next(ask)
    }
}
```

Written this way, the steps are easy to test one at a time. Their order is a design decision, and it is worth seeing what a wrong order does. Take a purchase whose first answer is lost, and whose second attempt finds that the access token has expired in the meantime. The outermost step comes first in each row.

| Order of the steps | Keys the server saw | Tickets sold |
| --- | --- | --- |
| `keyed`, `retrying`, `signed` | 1 | 1 |
| `retrying`, `keyed`, `signed` | 2 | 2 |
| `retrying`, `signed`, `keyed` | 3 | 2 |

All three compile, all three read well, and two of them buy twice. The rule behind the first row is to ask of every step what it belongs to. The key belongs to the person's tap, so it is made once, outside everything that repeats. The token belongs to a single attempt, since it may have changed since the last one, so it is read inside. A time limit for the person waiting belongs outside the retries, and a limit for one attempt belongs inside. If you want both, you need two steps.

Logging deserves two places as well. Outside, it records what the person experienced: one purchase, 6.2 seconds, successful. Inside, it records what the network did: a loss, a 401, a success. An app that logs only outside cannot explain slowness, and one that logs only inside will report a failure rate that no person ever felt.

One warning about composing. Put `retrying(times: 3)` around something that already retries three times, and a failing server receives nine requests for one tap. It happens when a library retries by itself, when a team adds retries in a repository "to be safe", and when the server layer retries its own services. Count the attempts for one tap from the server's side, once, with a server that always answers 503.

## Not asking twice

Some data changes rarely. The cinema's list of locations changes a few times a year, and the week's timetable once a week, yet the app checks them each time it opens. HTTP has two tools for this. `Cache-Control: max-age=3600` tells the app it may use its copy for an hour without asking at all. An `ETag` is a label for one version of a response; the app sends it back in `If-None-Match`, and if nothing has changed the server answers `304 Not Modified` with no body.

The phone's side of this is a decision with four outcomes.

```swift
/// One stored answer, with what its headers said about keeping it.
struct StoredAnswer: Equatable {
    var storedAt: Double            // seconds, by the phone's running clock
    var ageThen: Double = 0         // the Age header: how old it already was
    var maxAge: Double?             // nil: the server did not say
    var staleOK: Double = 0         // stale-while-revalidate
    var tag: String?                // the ETag

    func age(at now: Double) -> Double { ageThen + max(0, now - storedAt) }
}

enum CacheStep: Equatable {
    case use                        // no request at all
    case useAndRefresh              // show it now, ask in the background
    case ask(tag: String?)          // wait for the server; with a tag it may answer 304
}

func cacheStep(_ stored: StoredAnswer?, now: Double) -> CacheStep {
    guard let stored else { return .ask(tag: nil) }
    let age = stored.age(at: now), fresh = stored.maxAge ?? 0      // say nothing, and we ask every time
    if age < fresh { return .use }
    if age < fresh + stored.staleOK { return .useAndRefresh }
    return .ask(tag: stored.tag)
}
```

Note `ageThen`. An answer may have spent time in a shared cache on its way, and then it arrives already old. HTTP reports that in the `Age` header, and an app that builds its own cache and ignores the header keeps things longer than anyone allowed. The clock is the phone's running clock, the one that nobody can set.

How much does it save? Play one person's week: ten openings, a timetable of 120 KB, and a correction to it on Thursday at 9:00.

```swift
struct WeekCost: Equatable {
    var kilobytes = 0.0
    var waits = 0                   // openings that had to wait for the network
    var old = 0                     // openings that showed a timetable already replaced
}

/// Plays a list of opening times against a timetable that changes at the given
/// times. All times are in hours; a full answer is 120 KB, a 304 about 0.3 KB.
func week(openings: [Double], changes: [Double], maxAge: Double?, staleOK: Double = 0, tags: Bool) -> WeekCost {
    var cost = WeekCost()
    var stored: StoredAnswer?
    let version = { (hour: Double) in changes.filter { $0 <= hour }.count }
    var held = -1                                           // the version on the phone
    for hour in openings {
        let step = cacheStep(stored, now: hour)
        if step != .use {
            let same = tags && stored != nil && held == version(hour)
            cost.kilobytes += same ? 0.3 : 120
        }
        if case .ask = step { cost.waits += 1 } else if held != version(hour) { cost.old += 1 }
        if step != .use {
            held = version(hour)
            stored = StoredAnswer(storedAt: hour, maxAge: maxAge, staleOK: staleOK, tag: tags ? "v\(held)" : nil)
        }
    }
    return cost
}
```

| Headers | Downloaded | Openings that waited for the network | Openings that showed an outdated timetable |
| --- | --- | --- | --- |
| None, always fetched | 1,200 KB | 10 | 0 |
| `ETag` alone | 242 KB | 10 | 0 |
| `ETag`, `max-age` of an hour | 242 KB | 8 | 0 |
| `ETag`, `max-age` of a day | 241 KB | 4 | 1 |
| `ETag`, an hour, then a week of `stale-while-revalidate` | 242 KB | 1 | 1 |

![Ten openings in one week drawn as circles in four rows. With a label alone every circle is filled, meaning that the person waited. With an hour of freshness two are empty. With a day four are filled and one of the others is crossed. With showing first and checking behind, only the first is filled and one is crossed](03-week-of-opens.svg)
<p align="center">Figure 10: Filled circles waited for the network, empty ones did not, and a cross marks an old timetable</p>

The label alone removes four fifths of the bytes and none of the waiting. Since round trips are what a phone suffers from, the bytes were the smaller half of the problem. The last row turns that round. It shows the stored copy at once and asks in the background, so the person waits once in the week, on the first opening. The price is one opening on Thursday evening with the old timetable, for as long as the check takes. For a timetable that is a good bargain, provided that the screen updates when the new one arrives. For the price at the moment of paying it is not, and the purchase should confirm the price with the server anyway.

HTTP libraries do most of this without any code of yours. Check the last row of the table, though: OkHttp's cache, for one, has no support for `stale-while-revalidate`, and an app that wants the effect shows its stored copy itself and then asks. What the libraries do by themselves has four traps.

**Silence is not "do not keep".** If a server sends no `Cache-Control`, the standard lets a cache guess how long an answer stays fresh, and suggests a tenth of the time since it was last modified. OkHttp's cache does so for addresses without a query. A list of cinemas last changed 100 days ago may then be reused for ten days, and the new cinema is missing on some phones and present on others. Send the header on every answer, even when it says `no-cache`.

**The names mislead.** `no-cache` permits storing and demands a check before each use. `no-store` forbids storing. `private` keeps shared machines from storing an answer that belongs to one person, and the phone itself may still keep it.

**Buying a ticket does not empty the cache.** After a successful `POST` to `/orders`, a cache must stop using its copy of `/orders`. It cannot know that `/bookings` has changed as well. The app has to say so, or the ticket just bought is missing from the list for up to an hour, and people buy it again.

**Signing out does not either.** The next person on the phone sends the same address and may be given the last person's answer. Clear the HTTP cache together with everything else that belongs to an account, and mark personal answers `no-store` where the app keeps its own copy anyway.

### The label that protects a change

An `ETag` can do something more valuable than save bytes. It can prevent one person from wiping out another's work.

A school books a morning screening. Two teachers share the booking in the app: 28 children. In the staff room, Ana hears of two more and changes the number to 30. In the corridor, Ben hears of one and changes it to 29. Both phones showed 28 when they started. Both requests succeed. The booking says 29, and on the morning two children stand in the foyer without a seat.

If the phone sends back the label of the version it was looking at, in `If-Match`, the server can refuse.

```text
GET  /group-bookings/S41            200, ETag "v7",  seats 28     (both phones)

PUT  /group-bookings/S41            If-Match: "v7",  seats 30     Ana
                                    200, ETag "v8"
PUT  /group-bookings/S41            If-Match: "v7",  seats 29     Ben
                                    412 Precondition Failed
GET  /group-bookings/S41            200, ETag "v8",  seats 30     Ben's phone, by itself
```

Ben's screen now says "Ana changed this to 30 two minutes ago. You wanted 29", and Ben, who knows that his child is not one of her two, enters 31. No rule in the software could have found that number. For data that several people edit all day, Chapter 4 has better tools than asking. For a booking changed twice a term, a refusal and a sentence are enough.

Put this together with a lost answer and something odd happens. Ana sends 30 with `"v7"`. The server stores it, the label becomes `"v8"`, and the answer is lost. Her phone tries again with `"v7"`, as it should, and is told 412. Somebody has changed the booking in the meantime, and that somebody was Ana. A careless app now shows her "This booking was changed by someone else" about her own change.

Two remedies work. The phone can read the booking after a 412 and compare: if it already says what the person wanted, that is success. The standard even allows the server to do so itself, and to answer with a 200 when the change has evidently been made. Or the request carries an idempotency key as well, and the server recognises the repeat before it looks at the label. The two mechanisms answer different questions. A key asks whether *this request* has been here before. A label asks whether *the world* has moved since the person looked.

## Getting news

Everything so far began with a question from the phone. News begins somewhere else: a seat is taken, a coffee is ready, a screening is cancelled. There are four ways for the phone to hear of it.

- **Ask when the screen opens.** Enough for most things.
- **Ask every so often** while the screen is visible. Simple, and fine for a parcel's progress.
- **Keep a connection open** for chat or live scores. Close it when the app goes to the background.
- **A push notification** when the app is closed. It may be late or never arrive, so treat it as a hint to go and look.

| Way | How fresh | Battery | Server cost | Works when the app is closed |
| --- | --- | --- | --- | --- |
| Ask on open | As of the last visit | Lowest | Lowest | No |
| Poll every N seconds | Up to N seconds old | High if N is under the radio's tail | One request per phone every N seconds | No |
| Open connection (WebSocket, server-sent events) | Within a second | The radio wakes for every message | One open connection per phone | No |
| Push notification | Seconds, usually; sometimes never | Low; the system shares one connection for all apps | One message per event | Yes |

Polling is easy to underestimate. Polling every 5 seconds is cheaper than it sounds per request, but 5 seconds is shorter than the radio's tail, so the radio never sleeps; Chapter 1 showed what that costs. With a million phones polling every 5 seconds, the server handles 200,000 requests a second, nearly all answering "nothing new". An open connection costs the server memory instead, perhaps tens of kilobytes per connection, which for 100,000 connected phones is a few gigabytes, and it needs servers built to hold many idle connections.

A good design often mixes them. The cinema's "your film starts in 30 minutes" is a push notification. The seat map while booking polls every 10 seconds, because seats change but not by the second, and it stops when the screen closes. Chapter 7 covers push notifications in depth.

Two questions settle most cases. *What does the person do differently if they learn it ten seconds later?* For a seat map the answer is "they pick another seat a little sooner", and the server refuses a taken seat anyway, so ten seconds is fine. For a coffee that is getting cold it is "they walk to the counter". *How many people want the same news?* If it is one, a line for that person is natural. If it is ten thousand, one shared answer may serve them all, and the first case study shows how much cheaper that is.

A poll can also be made polite. Let the server say in each answer when to ask again: `"next_check_seconds": 10` during the evening rush, 60 on a quiet morning, and nothing at all once the screening has started. The number then belongs to the people who see the load, and changing it needs no release. The phone still sets a floor of its own, so that a mistake on the server, such as a zero, cannot turn every phone into a hammer.

## A line that stays open

The café takes orders in the app and calls people when they are ready. The order screen shows *received*, *being made*, *ready at counter 2*, and it should change within a second or so, since the person is standing nearby and looking at it.

The simplest open line on the web is an ordinary HTTP answer that does not end. The phone asks for `/orders/88/events`, the server answers with the type `text/event-stream` and keeps writing. The format is plain text and specified to the last byte.

```text
retry: 4000

id: 7
event: status
data: {"order":88,"state":"being made"}

: still here

id: 8
event: status
data: {"order":88,"state":"ready","counter":2}

```

A blank line ends an event. A line that begins with a colon is a comment, and servers send one every fifteen seconds or so, because machines in between close connections that say nothing. `id` is the number to come back with. When the connection breaks, the phone asks again and sends `Last-Event-ID: 7`, and the server continues with event 8. `retry` tells the phone how many milliseconds to wait before that.

Browsers read this format by themselves. On a phone you use a library or write a reader, and it is a good exercise in one of the oldest traps of network programming: what arrives is a stream of bytes, and the pieces it arrives in mean nothing. A piece may end in the middle of an event, in the middle of a line, or between the two bytes of an "é".

```swift
/// One event from a `text/event-stream` answer.
struct ServerEvent: Equatable {
    var name = "message"
    var data: String
    var id: String                  // the last id seen so far, which may come from an earlier event
}

/// Turns the bytes of an event stream into events. The network may cut the
/// bytes anywhere, even inside a letter, so a line is read only when complete.
struct EventStreamReader {
    private(set) var lastId = ""    // sent back as Last-Event-ID after a break
    private(set) var retryMilliseconds: Int?
    private var line: [UInt8] = []
    private var afterReturn = false
    private var atStart = true
    private var name = "", id = ""
    private var data: [String] = []

    /// Start from a stored id after the app has been away.
    init(lastId: String = "") { self.lastId = lastId; id = lastId }

    mutating func feed(_ bytes: some Sequence<UInt8>) -> [ServerEvent] {
        var events: [ServerEvent] = []
        for byte in bytes {
            defer { afterReturn = byte == 13 }
            if byte == 10 && afterReturn { continue }       // CR LF is one line end, not two
            guard byte == 10 || byte == 13 else { line.append(byte); continue }
            if atStart, line.starts(with: [0xEF, 0xBB, 0xBF]) { line.removeFirst(3) }
            atStart = false
            let text = String(decoding: line, as: UTF8.self)
            line = []
            if let event = read(text) { events.append(event) }
        }
        return events
    }

    /// Call when the connection has ended. Half an event is thrown away, and
    /// its id with it, so that the server will send it again.
    mutating func connectionEnded() {
        (line, data, name, id) = ([], [], "", lastId)
        (afterReturn, atStart) = (false, true)
    }

    private mutating func read(_ text: String) -> ServerEvent? {
        if text.isEmpty {                                   // a blank line ends an event
            defer { name = ""; data = [] }
            lastId = id
            guard !data.isEmpty else { return nil }
            return ServerEvent(name: name.isEmpty ? "message" : name, data: data.joined(separator: "\n"), id: lastId)
        }
        let parts = text.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
        var value = parts.count == 2 ? String(parts[1]) : ""
        if value.hasPrefix(" ") { value.removeFirst() }
        switch parts[0] {
        case "event": name = value
        case "data": data.append(value)
        case "id" where !value.contains("\0"): id = value
        case "retry" where !value.isEmpty && value.allSatisfy { $0.isASCII && $0.isNumber }: retryMilliseconds = Int(value)
        default: break                                      // a comment, or a field from the future
        }
        return nil
    }
}
```

The reader collects bytes and looks at a line only when it is complete. That is why it never turns half a letter into text. The test for it is pleasantly brutal: take a stream with every oddity in it, cut it in two at every possible place, and demand the same events each time.

![A stream of bytes arrives in pieces that end at arbitrary places. Event 7 is complete, and the connection breaks inside event 8. The half event is thrown away, the phone comes back with last event id 7, and the server sends event 8 again](03-open-line.svg)
<p align="center">Figure 11: Half an event counts as no event, and the id says where to go on</p>

`connectionEnded` is the subtle part. If the line breaks after `id: 8` and before the blank line, event 8 has not happened. A reader that noted the id as soon as it saw it would come back asking for everything after 8, and the person would never hear that their coffee is ready. The id counts only when its event is complete.

### Two ways in, one order

An open line adds a second door to the phone, and news can come through both. Ana orders a coffee from the café screen, which has a line open for all her orders. The answer to her `POST` is lost, and the phone goes into her pocket. It is a quiet afternoon, and the barista is quick.

```text
14:02:10   POST /orders, key k-9            the answer is lost
14:03:04   she looks at the phone           the line is opened again, the POST repeated
14:03:05   line: ready at counter 2         the screen says "ready"
14:03:06   answer to the second POST        received
```

The last answer is correct. It is the answer that the office stored under k-9 fifty-six seconds earlier, returned faithfully, as this chapter has recommended. An app that shows whatever came last now tells Ana that her coffee has only just been ordered. She goes back to her seat.

Time of arrival says nothing about age, and here not even the time of sending does. The server has to number the states. Every change of an order raises its `version` by one, in the same transaction as the change, and every message that mentions the order carries the number: answers, events, the home screen, the push message if there is one.

```swift
/// The newest state of each thing, whichever way it reached the phone.
struct Newest<State> {
    private var held: [String: (version: Int, state: State)] = [:]

    subscript(id: String) -> State? { held[id]?.state }

    /// Keeps the state if it is newer than the one held. The result says
    /// whether the screen has to change.
    mutating func hear(_ id: String, version: Int, _ state: State) -> Bool {
        if let now = held[id], now.version >= version { return false }
        held[id] = (version, state)
        return true
    }
}
```

With that, the way a message took no longer matters, and neither does the order of arrival. A stored answer to a repeated request is recognised as old. The app may ask and listen at the same time without any rule about which wins. And polling becomes a fallback that needs no switch: if the line cannot be opened, because some hotel's network does not permit it, the app asks every ten seconds and feeds the answers into the same place.

Use one number for each thing, not one for everything, unless your server can really count all changes in a single row. And do not use the time as the number. Two servers' clocks differ by more than a barista needs.

### The line that is dead and does not know it

The person walks from the foyer to the car park. The phone leaves the Wi-Fi, and the connection is gone. Often nobody says so. No byte arrives, no error is raised, and the screen says "being made" for as long as one cares to look at it.

A quiet line and a dead line look the same from inside. The only cure is an agreement about silence. The server promises to write something at least every fifteen seconds, if only a comment, and the phone treats forty seconds without a byte as a broken line, closes it and connects again. Libraries leave this to you. OkHttp can send pings on a WebSocket or an HTTP/2 connection and closes it when one goes unanswered, but the interval is zero, meaning never, until you set it.

Also ask when *not* to have a line. When the app goes to the background, close it, since the system will soon stop the app anyway and the line with it. On return, connect again with the last id. If the server keeps events for an hour and the person comes back after three, it can no longer continue, and it should say so with an event of its own, `reset`, that means "forget what you have and ask for the whole order". Every stream needs this way out. A design that assumes the server can always replay will fail on the first long lunch.

And do not let the screen depend on having seen every event. `"state":"ready"` can be applied by a phone that missed "being made". An event such as `"advance one step"` cannot. The same goes for counts, prices and seats: send the new value, never the difference, unless you are prepared to detect and repair a gap.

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

### What the app carries for ever

A server can be corrected in ten minutes. What is compiled into the app stays on people's phones for years, so look at that list with special care.

**The address.** If the app talks to `api.example.com`, you own that name for as long as anyone opens the app, and you can move what stands behind it. An address with a supplier's name in it, such as a storage service or a hosting company, ties three years of apps to that contract. The same goes for addresses of images inside answers: let the server send complete addresses, so that it can change them, and let the app check that they lead to hosts you control.

**The check for "too old".** The advice about versions must itself be readable for ever. Give it an address and a shape so simple that nobody will ever want to change them, and serve it from somewhere that does not depend on the systems it may have to report as broken.

**Pinned certificates.** An app may insist on particular keys in the server's certificate, so that a forged one is refused. The protection is real and so is the danger: if the server's key changes and the app does not know the new one, every request fails, including the one that fetches the advice to update. Android's documentation says plainly that pinning is not recommended for Android apps, and that anyone who does it should include several backup pins and an expiry date. Since March 2026 public certificates may last at most 200 days, and the limit falls to 47 days in 2029, so keys that used to change every year or so will change more often unless they are deliberately kept. If you pin, pin a key you hold in reserve as well as the one in use, and rehearse the change before you need it.

**The limits.** Page sizes, waiting times, the number of retries and the interval of polls all look like constants. Any of them may turn out to be wrong on the busiest day of the year. Let the server send them along with the version advice, with sensible values built in and a permitted range that the app enforces.

## Changing a price, slowly

The rule "add, never change" is easy to state. Here is what following it looks like, for a cinema that has been sending `"price": 12.5` for three years and wants whole pence.

First, find out whether a change is one that old apps can feel. People are poor at judging this from a list of edited files, because the danger lies in what the server *no longer* does. A program can do it by comparing answers. Keep a few hundred real questions that old versions ask, with the answers they received, all personal details replaced by invented ones. Before each release of the server, ask the same questions again and compare.

```swift
/// Any JSON value, so that two answers can be compared without knowing their type.
indirect enum JSON: Decodable, Equatable {
    case null, yes(Bool), number(Double), text(String), list([JSON]), object([String: JSON])

    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let v = try? c.decode(Bool.self) { self = .yes(v) }
        else if let v = try? c.decode(Double.self) { self = .number(v) }
        else if let v = try? c.decode(String.self) { self = .text(v) }
        else if let v = try? c.decode([JSON].self) { self = .list(v) }
        else { self = .object(try c.decode([String: JSON].self)) }
    }

    var kind: String {
        switch self {
        case .null: "null"
        case .yes: "true or false"
        case .number: "a number"
        case .text: "text"
        case .list: "a list"
        case .object: "an object"
        }
    }
}

/// What an old app would notice if `new` came instead of the recorded `old`
/// answer to the same question about the same data. Additions are not listed.
func differences(_ old: JSON, _ new: JSON, at path: String = "") -> [String] {
    switch (old, new) {
    case let (.object(a), .object(b)):
        return a.keys.sorted().flatMap { key -> [String] in
            let here = path.isEmpty ? key : "\(path).\(key)"
            guard let value = b[key] else { return ["\(here): gone"] }
            return differences(a[key]!, value, at: here)
        }
    case let (.list(a), .list(b)):
        let short = a.count == b.count ? [] : ["\(path): \(a.count) items became \(b.count)"]
        return short + zip(a, b).enumerated().flatMap { differences($1.0, $1.1, at: "\(path)[\($0)]") }
    default:
        if old.kind != new.kind { return ["\(path): \(old.kind) became \(new.kind)"] }
        return old == new ? [] : ["\(path): the value changed"]
    }
}

func readJSON(_ text: String) -> JSON? { try? JSONDecoder().decode(JSON.self, from: Data(text.utf8)) }
```

Additions are left out on purpose, because old apps ignore them. What remains is what an old app could trip over. Suppose somebody has changed `price` to 1250, renamed `seats` and let `starts` become empty when a screening has no fixed time:

```text
price: the value changed
seats: gone
starts: text became null
```

The third line is the one that no reviewer would have caught. The developer added support for all-night showings, and an app from last year, whose `starts` is not optional, can no longer read the week in which one takes place. A changed value may of course be right, since prices do change. That is why the recording is replayed against fixed data, where nothing should move unless somebody meant it to.

The price itself then moves in five steps, over about a year.

![Five steps along a time line of a year. The server sends both fields. New apps read the new field. The share of requests from apps that need the old field falls from all to 1.5 percent. The minimum version is raised. The old field is removed](03-price-steps.svg)
<p align="center">Figure 12: The old field leaves when the last supported reader has left, and the count says when that is</p>

1. The server sends both, `price` and `price_pence`, computed from one number in one place, so that they cannot disagree.
2. The next version of the app reads `price_pence`, and falls back on `price` if it is missing, since the app may reach a server that has not been updated or an answer stored last week.
3. The server counts the requests that still come from versions that need the old field. It has the version header, so this is a query and not a guess.
4. When the count is small enough, the minimum version is raised, with some weeks of friendly suggestion before it.
5. The field goes. Not on a Friday.

Sending both fields to everybody has a cost only if you let such pairs pile up. When it becomes noticeable, the server can decide by version, and the function that does it should lean towards the old field when in doubt.

```swift
/// The price as this version of the app can read it. A version that cannot be
/// read is treated as old, because the old field harms nobody.
func priceFields(pence: Int, version: AppVersion?, newSince: AppVersion) -> [String: Double] {
    if let version, version >= newSince { return ["price_pence": Double(pence)] }
    return ["price": Double(pence) / 100, "price_pence": Double(pence)]
}
```

What does "small enough" mean? One and a half per cent sounds small, and at 600,000 people a month it is 9,000 people. Ask who they are before deciding. If most of them hold phones that cannot install the newer version, then "please update" is an instruction nobody can follow, and the honest message is "This phone can no longer book in the app. Here is the website, and here are your tickets." Tickets already bought must stay visible in any case. A minimum version may take away the right to buy. It should not take away something that was paid for.

The same patience applies in the other direction, to what the app sends. A new required field in a request breaks every old app, as the table says. A new *optional* field with a default is harmless. And a new meaning for an old field, such as `count` that used to be tickets and is now seats, is the pence problem again with the arrow reversed.

## Trust nothing that arrives late

A response can come back after the person has left the screen or signed out. Cancel requests that no longer matter, and check that an answer still belongs to the current user before saving it.

The second half matters most on shared phones and in family apps. Ana asks for her bookings, signs out while the answer is on its way, and Ben signs in. If Ana's bookings are then saved to the device and shown, Ben sees someone else's data. Chapter 2 numbered refreshes so that old answers were ignored; the same idea, applied to sign-ins, protects against this.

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

The gate must stand in front of the *storage*, not only in front of the screen. A common half-measure checks the session before drawing and has already written the answer to the database, where the next person's list will find it.

### Requests that overtake each other

Answers are not the only things that come late. Requests do too, and the server then does the right things in the wrong order.

Next to each film there is a heart, which puts it on the person's list. Ana taps it, changes her mind, taps again, and decides after all that she wants to see the film. Three taps in a second and a half, three requests.

```text
taps       on -------- off ------ on
server          on -------------------- on ---- off
```

The second request was unlucky. It lost a packet, or was repeated by the library over a new connection, and arrives last. The heart on the screen is full, the list on the server is empty, and no error has occurred anywhere. A single HTTP/2 connection does not prevent this. It delivers bytes in order within each request, and says nothing about the order in which a server works on several.

```swift
/// The heart next to a film. However fast it is tapped, one request at a time
/// is on its way, and only the newest wish is sent after it.
struct Heart {
    enum Answer { case stored, refused, none }

    private(set) var wanted: Bool               // what the screen shows
    private(set) var known: Bool?               // what the server has; nil if an answer was lost
    private(set) var sending: Bool?

    init(_ value: Bool) { wanted = value; known = value }

    /// Both return the value to send now, or nil if there is nothing to send.
    mutating func tap() -> Bool? {
        wanted.toggle()
        return next()
    }

    mutating func heard(_ answer: Answer) -> Bool? {
        guard let sent = sending else { return nil }
        sending = nil
        switch answer {
        case .stored: known = sent
        case .none: known = nil                 // it may have arrived or not, so send again
        case .refused:
            known = known ?? !sent
            wanted = known!                     // the screen goes back, and says why
        }
        return next()
    }

    private mutating func next() -> Bool? {
        guard sending == nil, wanted != known else { return nil }
        sending = wanted
        return wanted
    }
}
```

While a request is on its way, `Heart` sends nothing else and only remembers the newest wish. (Chapter 4 applies the same rule to a whole queue of changes.) When the answer comes, it compares: if the server now has what the person wants, it is finished, and otherwise it sends that. Ten quick taps cost two requests at the most, instead of ten, and the last wish is always the last request. If an answer is lost, the server's state is unknown, and the wish is sent again. That is safe, because "on" is a value and not "the other way round".

One gap remains. A request on which the app has given up may still be travelling, and could arrive after the next one. For a list of films that is a risk worth taking. Where it is not, send the wish with a number that grows with each tap, and let the server ignore a number lower than the last it has seen.

The pattern fits everything that has a *current* value: a switch in the settings, a rating, the quantity in a basket. It is wrong where each tap counts by itself. Three taps on "add a coffee" are three coffees.

## Tokens that expire

Most apps authenticate each request with a short-lived *access token*, valid for perhaps 15 minutes, and keep a long-lived *refresh token* in secure storage to get a new one. When a request comes back with 401, the app refreshes the access token and tries again.

The trap comes when the app opens after an hour. The home screen fires five requests, all five get 401, and all five start a refresh. Many servers issue a new refresh token with each refresh and cancel the old one, a practice called *rotation*. The first refresh succeeds; the other four present a refresh token that has just been cancelled, fail, and the person is signed out for no reason. Only one refresh must run at a time, and the others must wait for its result.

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

One more thing can go wrong: `refresh` may never call back. Then `waiting` never empties, every later request joins a queue that does not move, and the app is stuck until it is restarted. Give the refresh a time limit, and let running out count as a failure to reach the server, which is different from being refused.

### The renewal whose answer was lost

With one refresh at a time, people still get signed out for no reason, and more often the worse their signal is. The cause is this chapter's old acquaintance. The phone sends refresh token r1. The server cancels it, issues r2, and the answer is lost. The phone, knowing nothing of r2, tries again with r1.

What should the server think? A cancelled token has turned up. The security guidance for sign-in tokens says what that may mean: somebody has copied it, and since the server cannot tell the thief from the owner, it should cancel the whole sign-in. So the person in the lift is treated as a burglar.

![Two exchanges between phone and server. In both, the phone sends r1, the server issues r2 and the answer is lost. On the left the second use of r1 ends the sign-in. On the right the server sees that r2 has never been used, and sends it again](03-lost-renewal.svg)
<p align="center">Figure 13: The same repeated token, read as a theft and as a lost answer</p>

One fact separates the two cases. If the answer was lost, nobody has ever *used* r2. Once r2, or an access token that came with it, has been seen in a request, the phone evidently holds it and has no reason to send r1 again.

```swift
/// The server's side of rotation, for one person's sign-in on one phone.
final class TokenOffice {
    enum Renewal: Equatable { case fresh(String), signInAgain }

    private let forgiving: Bool
    private var number = 1
    private var newestWasUsed = true        // has the phone shown that it holds the newest token?
    private(set) var revoked = false
    var firstToken: String { "r1" }

    init(forgiving: Bool) { self.forgiving = forgiving }

    /// Each renewal replaces the refresh token. A forgiving office answers the
    /// previous token once more with the same successor, as long as nobody has
    /// used that successor yet. Any other old token means that a copy is about.
    func renew(_ token: String) -> Renewal {
        if revoked { return .signInAgain }
        if token == "r\(number)" {
            number += 1
            newestWasUsed = false
            return .fresh("r\(number)")
        }
        if forgiving, !newestWasUsed, token == "r\(number - 1)" { return .fresh("r\(number)") }
        revoked = true
        return .signInAgain
    }

    /// Called when a request arrives with an access token from the newest renewal.
    func newestSeen() { newestWasUsed = true }
}

/// How many of `phones` are signed out in a day, if each renews `times` times
/// and one answer in `oneIn` is lost. A phone that hears nothing asks again.
func signedOut(phones: Int, times: Int, oneIn: Double, forgiving: Bool, luck: inout Luck) -> Int {
    (0..<phones).filter { _ in
        let office = TokenOffice(forgiving: forgiving)
        var held = office.firstToken
        for _ in 0..<times {
            var renewed = false
            while !renewed {
                guard case .fresh(let next) = office.renew(held) else { return true }
                if luck.part() < 1 / oneIn { continue }     // the answer never arrived
                held = next
                office.newestSeen()
                renewed = true
            }
        }
        return false
    }.count
}
```

Play 100,000 phones for a day, each renewing 24 times, with one answer in 500 lost on the way.

| The office | Signed out by the end of the day |
| --- | --- |
| Every old token ends the sign-in | 4,655 |
| The previous token works until its successor has been used | 0 |

A quick check by hand gives the same size: 1 − 0.998²⁴ is 4.7%. One in 500 is a guess. The formula lets you put in your own number, and shows that short lives for access tokens multiply the harm, since every renewal is another chance to lose an answer.

Is the forgiving office less safe? A thief who copies r1 and uses it before the owner's phone has used r2 does receive r2. But then the owner's phone holds r2 as well, one of them renews first, and the other turns up with a token whose successor has been used. The theft is discovered one renewal later than it would have been. That is a price, a small one, and it should be decided by whoever is responsible for security rather than slipped in by the app team. Some sign-in services offer a similar grace as a setting. Auth0's, for example, is a number of seconds during which the previous token still works, which is simpler to build and leaves out the phone that comes back a minute later.

On the phone's side, two rules belong to this. Store r2 *before* using it. And distinguish "the server refused" from "no answer came". Only a refusal may sign anybody out. An app that treats a failed refresh in a tunnel as a refusal throws people out of their account for travelling by train. If signing out also clears the phone, as it should, their downloaded tickets go too.

## What travels, and who can read it

HTTPS protects a request between the phone and the server. It does nothing about what either end writes down.

**Logs.** A support engineer at the cinema wants to see which addresses are slow, and somebody adds a line that logs every address. Three months later the log holds member numbers, e-mail addresses from search queries, and a few sign-in links that still work. Addresses are the leakiest part of a request, since they are also recorded by servers, proxies and crash reporters. So keep personal things out of them, and reduce what you log to its shape.

```swift
/// What may be written to a log about a request: the shape of the path, the
/// names of the query items, and the values of the few that are allowed.
func loggable(_ address: String, keeping allowed: Set<String> = ["limit", "week"]) -> String {
    guard let parts = URLComponents(string: address), parts.host != nil else { return "unreadable address" }
    let path = parts.path.split(separator: "/").map { piece -> String in
        let isVersion = piece.first == "v" && Int(piece.dropFirst()) != nil         // "v2" may stay
        let isPersonal = piece.contains { $0.isNumber || $0 == "@" } || piece.count > 24
        return isPersonal && !isVersion ? "{id}" : String(piece)
    }
    let query = (parts.queryItems ?? []).map { "\($0.name)=" + (allowed.contains($0.name) ? $0.value ?? "" : "hidden") }
    return "/" + path.joined(separator: "/") + (query.isEmpty ? "" : "?" + query.joined(separator: "&"))
}
```

```text
https://api.example.com/v2/bookings/K7F2?email=ana@example.com&limit=20
/v2/bookings/{id}?email=hidden&limit=20
```

Two choices in it matter. The list names what may be *kept*, so a new query item added next year is hidden until somebody decides otherwise. And any piece of the path that contains a digit or an @, or is very long, is treated as personal. It will sometimes hide something harmless and will still miss a name written in plain letters, which is one more reason for not putting names in paths.

**Whose is it?** The app shows Ana only her own bookings, and asks for `/bookings/K7F2`. What happens if somebody changes the address to `/bookings/K7F3`? Everything an app sends can be read and changed by the owner of the phone, with ordinary tools. A server that thinks "the app only ever asks for its own" gives every customer's bookings to anyone who can count. Each request must be checked against the person in the token, for reading as well as for changing, and the answer for somebody else's booking should be the same 404 as for one that does not exist. Long random ids make guessing harder and are no replacement for the check.

**Secrets in the app.** For the same reason a key compiled into the app is public. A key that identifies the app to a map service, limited to that app and to a daily amount, is fine there. A key that can issue refunds is not. Calls that need it go through your own server.

**Signing in.** If the cinema lets people sign in through another service, the app should open the system's browser for it and not a web page inside the app. The standard for native apps says so, together with a one-time proof called PKCE, which stops another app from making use of a stolen reply. People have a practical benefit as well. In the browser they are often signed in already, their password manager works, and they can see whose page is asking for their password.

**Asking for less.** Every field the phone receives is stored somewhere, backed up and shown in a debugging tool. The home screen needs "Ana", and has no use for her date of birth, though the member service returns it. The layer that builds the screen is the right place to leave it out. That is the cheapest privacy measure there is, and it makes the answer smaller too.

## One evening, minute by minute

The pieces of this chapter have been introduced one at a time. In use they meet. Here is an invented evening, in which Ana buys a ticket for *Paper Lanterns*, starting at 18:30.

```text
18:04:10  platform  opens the app. The stored home screen appears at once
18:04:10            GET /home. The access token ran out at 17:35: 401
18:04:11            one renewal, r11 becomes r12. GET /home again: 200, offers "late"
18:04:20            opens the film, picks F12
18:04:41  train     taps Buy. Order and key k-8 go into the book, then POST /orders
18:04:42            the server sells F12 as booking K7F2. The train enters the tunnel
18:04:51            time limit. "No answer from the cinema yet"
18:05:05            opens a game. A minute later the system removes the app
18:09:30            the train leaves the tunnel. Nothing happens: the app is not running
18:21:00  foyer     opens the app. The book holds one open purchase
18:21:00            GET /home, and POST /orders with key k-8, side by side
18:21:01            /home: 200, bookings: K7F2, F12
18:21:01            /orders: 200, booking K7F2, sold at 18:04:42
```

Everything worked, and the listing hides three questions that a careful reviewer would ask.

**What does the screen show at 18:21:01, between the last two lines?** The home answer already contains the booking, and the book still says that the purchase of F12 is open. A naive screen shows both: a ticket for F12, and below it "Checking your purchase of F12". Ana now believes that she has bought it twice. The two entries can be recognised as one only if they share something. So the server returns the key with the booking, and the app drops an open purchase from its book as soon as *any* answer shows a booking with that key.

**What if the request at 18:04:41 had never arrived?** Then the one at 18:21 would be the first, and would sell the ticket then. Here that is welcome. Had the train stood in the tunnel until 18:50, Ana would be charged for a film that has been running for twenty minutes, in a purchase she had long given up. An intent does not last for ever. The order therefore carries the moment until which it is meant, here the start of the film, and the server refuses a first attempt that comes later. A *repeat* of a completed purchase must still be answered, however late it is, since Ana needs to know that she has paid. The order of the checks matters: first the key, then the time.

**What if the renewal at 18:04:11 had been the one that was lost?** The phone would have sent r11 again a second later. With a strict server, Ana would now be looking at a sign-in page on the platform, with a minute left until the train and her password in a drawer at home. With a forgiving one she would not have noticed, and the purchase would have gone on.

Write such an evening for your own app, with real screens and real requests, and read it aloud with somebody from the server team. It takes an hour, and it finds the questions that fall between two teams.

## Case study: the next bus

A city's bus company wants an app with one important screen. You stand at a stop, and it says when the next buses leave. The city has 4,000 stops. In the evening rush 60,000 people have that screen open. A bus reports its position every fifteen seconds or so.

**Requirements.** The minutes should be right to within about half a minute. The screen must work for people who are not signed in, on cheap phones, in the rain, with one bar of signal. The company has two servers and one person who looks after them.

The first proposal in the meeting was an open line for every phone, since the data is live. Put it to the two questions from "Getting news". What does a person do differently if they learn ten seconds later that the bus is delayed by a minute? Nothing. How many people want the same news? Everybody at that stop, and at a big stop that is hundreds. So the open line is solving a problem nobody has, and it has to send each change to each phone separately. If the prediction for a stop changes every ten seconds, that is 6,000 messages a second, over 60,000 connections that must be kept alive.

**The design** is a question that has no person in it: `GET /stops/2207/departures`, with no token, no member number and no list of favourites. Because the answer is the same for everybody, any machine on the way may keep it for a few seconds and hand it to the next person. The phone asks every 20 seconds while the screen is visible. The server says `Cache-Control: public, max-age=10`.

How much does ten seconds of sharing save? The simulation has 60,000 screens spread over the stops, a few of which are much busier than the rest, and shared copies at six sites of a delivery network, each of which must fetch its own.

```swift
struct BoardTraffic: Equatable {
    var asked = 0                   // requests from phones
    var reachedServer = 0           // those that no shared copy could answer
    var ageSum = 0.0                // seconds, how old the answers were on arrival
}

/// One minute at rush hour. Each open screen shows one stop and asks again every
/// `every` seconds. The answers may be shared for `maxAge` seconds at each of
/// `sites` places between the phones and the server.
func boardMinute(screens: Int, every: Double, maxAge: Double, stops: Int, sites: Int, luck: inout Luck) -> BoardTraffic {
    var questions: [(at: Double, place: Int)] = []
    for _ in 0..<screens {
        let stop = Int(Double(stops) * pow(luck.part(), 3))         // a few stops are much busier
        let place = stop * sites + Int.random(in: 0..<sites, using: &luck)
        for at in stride(from: luck.part() * every, to: 60, by: every) { questions.append((at, place)) }
    }
    var copies: [Int: Double] = [:]                                 // when each place last fetched its stop
    var result = BoardTraffic()
    for question in questions.sorted(by: { $0.at < $1.at }) {
        result.asked += 1
        if let fetched = copies[question.place], question.at - fetched < maxAge {
            result.ageSum += question.at - fetched
        } else {
            copies[question.place] = question.at
            result.reachedServer += 1
        }
    }
    return result
}
```

| An answer may be shared for | Questions a second from phones | Questions a second that reach the server | Average age on arrival |
| --- | --- | --- | --- |
| Not at all | 3,000 | 3,000 | 0 s |
| 5 seconds | 3,000 | 1,459 | 1.3 s |
| 10 seconds | 3,000 | 1,076 | 3.2 s |
| 20 seconds | 3,000 | 890 | 6.3 s |

A saving of two thirds is welcome, and the table still undersells the idea. Six sites and 4,000 stops make 24,000 places that hold a copy, and with ten seconds each they can ask at most 2,400 times a second *however many people there are*. On the day it snows and ten times as many screens are open, the phones ask 30,000 times a second, and 2,237 questions reach the server.

![Two curves against the number of open screens, from 0 to 600,000. Questions from phones rise in a straight line to 30,000 a second. Questions that reach the server bend and level off just above 2,200, under a ceiling of 2,400](03-shared-copies.svg)
<p align="center">Figure 14: Snow. The crowd grows tenfold and the server's work about doubles</p>

**What must be in the answer?** The tempting one is `"in_minutes": 3`. It is right when the server computes it, and it has aged by the time it was fetched, stored, handed on and looked at for twenty seconds. Send the moment instead.

```text
Cache-Control: public, max-age=10
Date: Thu, 14 Jan 2027 17:20:04 GMT

{ "stop": "2207", "departures": [
    { "line": "14", "to": "Harbour", "leaves": "2027-01-14T17:23:30Z", "from": "position", "seen": "2027-01-14T17:19:51Z" },
    { "line": "9",  "to": "Museum",  "leaves": "2027-01-14T17:26:00Z", "from": "timetable" } ] }
```

The phone counts down by itself, and its display is right between two answers and through a short loss of signal. It needs to know what time it is, and a phone's clock may be wrong by minutes. The answer helps here too: `Date` plus `Age` is the server's time on arrival, and the phone adds the seconds that have passed since, measured with a clock that nobody can set.

`from` and `seen` carry the honesty of the screen. A prediction made from a bus that was seen 13 seconds ago is worth more than one from the timetable. If the position is more than 90 seconds old, the app shows the time in a lighter style with the word "scheduled", so that both the eye and a screen reader get the message. A countdown should not be *announced* every time it changes, though. A blind passenger wants to hear "14, Harbour, three minutes" on request, once more at one minute, and immediately if the bus is cancelled.

**Favourites** are personal and are not on the server at all. They live on the phone, and the phone asks for each stop separately, over one connection. Had the app asked for `/departures?stops=2207,2208,1130`, almost every combination would have been unique and no copy could have been shared. This is the opposite of "ask for a screen", and for a good reason: combining saves round trips, and splitting along the lines of what people have in common saves servers. With requests that go out side by side, three small shared answers cost the phone about the same time as one.

**What would change the design?** If the person had to act on the news within a second or two, as a driver does, or if each person's answer were different, the shared copy would be worthless and the open line would earn its keep. The next case is of that kind.

## Case study: the last bid

An auction house sells used musical instruments, and wants people to bid in the app against each other and against the room. Lot 31 is a cello. Bidding opens at 80 pounds and closes when the clock runs out.

**Requirements.** On a normal connection, every bidder must see the current price within a second. Nobody may be told that they are leading when they are not. A bid is binding, so a repeated bid must not raise the price twice. And the sale must be *seen* to be fair, including by those who lost.

An open line is right here: the news is urgent, and people act on it. The phone receives the state of the lot after every change, always complete, and never a difference.

```text
id: 412
event: lot
data: {"lot":31,"price":105,"leader":"you","closes":"2027-03-02T19:45:30Z","next_bid":110}
```

Several details are decided in this one message. `leader` is `you` or `someone`, so the app never has to compare names or work out by itself who is ahead. `next_bid` comes from the server, so the rule for steps exists once. `closes` is a moment on the server's clock, and the phone corrects its own clock by the `Date` of the last answer. The countdown on the screen is a picture of the server's decision and never the decision itself.

**The bid** goes the other way, as an ordinary `POST` with a key, and says `"amount": 110`. It must not say "five more". Between the tap and the arrival, somebody else may have bid 110 and then 115. "Five more" would then bind Ana to 120, a price she never saw. "110" is simply refused, with the new state in the refusal. Repeating it does no harm either: with the same key it returns the first result, and with a new one it is a bid for 110 that is no longer high enough.

**The end** is the difficult part. The first version closed each lot at a fixed second, and the auction house saw something it could not explain. Prices were low, and complaints came from good customers: "I bid in time and lost to a lower limit."

Play it. Eight people each have a limit between 100 and 500 pounds. Three in ten have a poor connection, where a message takes between half a second and two and a half seconds each way. The others need about a tenth of a second. Each needs one to six seconds to decide after seeing a new price. (All of it is invented, and all of it is in the parameters.)

```swift
struct Bidder {
    let limit: Int                  // the most this person will pay, in pounds
    let oneWay: Double              // seconds between phone and server
    let thinks: Double              // seconds from seeing a price to tapping
}

struct LotResult: Equatable {
    var winner: Int?
    var price = 0
    var tooLate = 0                 // bids tapped before the end that arrived after it
    var seconds = 0.0
}

/// Plays the sale of one lot. Everybody who is not leading bids the next price
/// if it is within their limit. With `extend`, a bid in the last seconds moves
/// the end, so that there are always at least that many seconds to answer it.
func sellLot(_ bidders: [Bidder], opening: Int, lasts: Double, extend: Double?) -> LotResult {
    var result = LotResult(price: opening, seconds: lasts)
    var end = lasts
    // Bids on their way to the server. A bid says "105 pounds", never "5 more".
    var bids = bidders.indices.filter { bidders[$0].limit >= opening }.map { i in
        (at: bidders[i].oneWay * 2 + bidders[i].thinks, from: i, amount: opening)
    }
    while let next = bids.indices.min(by: { bids[$0].at < bids[$1].at }) {
        let bid = bids.remove(at: next)
        if bid.at > end {
            if bid.at - bidders[bid.from].oneWay <= end { result.tooLate += 1 }
            continue
        }
        guard result.winner == nil || bid.amount > result.price else { continue }       // already outbid
        result.winner = bid.from
        result.price = bid.amount
        if let extend { end = max(end, bid.at + extend) }
        let step = max(1, bid.amount / 20)
        for i in bidders.indices where i != bid.from && bidders[i].limit >= bid.amount + step {
            bids.removeAll { $0.from == i && $0.at > bid.at + bidders[i].oneWay + bidders[i].thinks }
            bids.append((bid.at + bidders[i].oneWay * 2 + bidders[i].thinks, i, bid.amount + step))
        }
    }
    result.seconds = end
    return result
}
```

| A bid in the last seconds moves the end, so that there remain at least | The highest limit wins | When that person has a poor connection | Price, compared with the second-highest limit | Average length |
| --- | --- | --- | --- | --- |
| Fixed end at 45 s | 17% | 3% | 47% | 45 s |
| 5 s | 57% | 21% | 86% | 88 s |
| 10 s | 91% | 88% | 99.7% | 111 s |
| 15 s | 91% | 92% | 99.9% | 117 s |
| 30 s | 91% | 92% | 99.9% | 132 s |

![Pairs of bars for the share of lots won by the person with the highest limit, on a good and on a poor connection. With a fixed end 23 and 3 percent, with 5 seconds 72 and 21, with 10 seconds 91 and 88, with 15 seconds 91 and 92](03-soft-close.svg)
<p align="center">Figure 15: A fixed end sells the cello to the best connection. Ten to fifteen seconds sell it to the best offer</p>

With a fixed end, the person willing to pay most wins one lot in six, and the price stops at less than half of what the second bidder would have paid. The app looks like an auction and works like a reaction test, one in which people on trains start several metres behind.

Moving the end, which auctioneers call a *soft close*, takes the network out of the result. How long must the remaining time be? Long enough for the slowest honest bidder: hear of the price, decide, answer. Here that is at most 2.5 + 6 + 2.5 = 11 seconds, and the table shows that beyond that nothing changes except the length of the sale. The 9% that remain are not unfairness. In those lots the winner's price was so close to the highest limit that there was no room for another step.

**A bid that comes too late** is refused with the time at which it arrived and the time at which the lot closed. The app shows both. It must never have shown "You are leading" on the strength of its own request; until the server confirms, the button says "Sending your bid of 110 pounds", and that is all anybody knows.

**When the line breaks** in the last ten seconds, the screen must say so at once, large and in words: "Connection lost. The price shown is 8 seconds old." A person who thinks that they are watching live will not raise their bid. Because every message holds the full state, one message after reconnecting repairs everything. For people who expect to be on a poor line there is an even better answer. They can leave their limit with the server beforehand, and the server bids for them in steps. Their connection no longer matters. That feature needs no clever networking, and it protects more people than all the rest.

**Who can check it?** The auction house keeps, for each lot, every bid with its time of arrival, refused ones included. When somebody writes "I bid in time", support can see that it arrived 1.4 seconds after the end. The answer to a complaint is then a fact and an apology for the network, and not a shrug.

## Case study: the pharmacy's warning

This chapter has argued for reading leniently: skip what you do not know and show the rest. Here is a screen where that advice would be dangerous.

A chain of pharmacies lets people order repeat medicines and collect them from a locker with a code. The app shows how to take the medicine, in instructions written by the pharmacist: when, how much, what to avoid. The instructions come from the server as a list, each with a `kind`, and the app draws each kind in its own way.

In autumn the pharmacists ask for a new kind: a warning that a medicine has been replaced by one of a different strength, so that one tablet now does the work of two. The server learns to send `strength_changed`. New versions of the app show it in a red frame at the top. What do old versions do? Exactly what this chapter taught them. They count it as skipped and show the rest, neat and complete: "Two tablets in the morning".

**The question to ask of every element** is what happens if a reader leaves it out without telling anyone. For a banner about film week, nothing. For the changed strength, a person takes a double dose. The receiver cannot make that judgement, since it does not know the element. Only the sender can. So the sender must say it.

```swift
struct Instruction: Decodable {
    let kind: String
    let text: String
    let critical: Bool              // the server says: do not go on without understanding this
}

enum PickupScreen: Equatable {
    case show([String], skipped: Int)
    case askThePharmacist           // something important could not be read
}

/// Reads the instructions that come with a medicine. Unknown kinds may be
/// skipped only if the server says that they are not critical. Anything damaged
/// counts as critical, because nobody can say what it was.
func readInstructions(_ data: Data, understood: Set<String>) -> PickupScreen {
    guard let all = try? JSONDecoder().decode([Instruction].self, from: data) else { return .askThePharmacist }
    let unknown = all.filter { !understood.contains($0.kind) }
    if unknown.contains(where: \.critical) { return .askThePharmacist }
    return .show(all.filter { understood.contains($0.kind) }.map(\.text), skipped: unknown.count)
}
```

The idea is older than apps. Certificates on the web have used it for decades: each extension carries a mark that says whether it is critical, and software that meets a critical one it does not recognise must reject the whole certificate, while an unknown one without the mark may be ignored. The mark has to exist from the first version. An app that has never heard of `critical` ignores that too.

The function treats anything damaged as critical. If one instruction in five cannot be read, showing four is worse than showing none, because four look complete. "We could not load all the instructions. Please ask the pharmacist before taking this medicine: 0113 496 0321" is an ugly screen and the right one.

**The price of strictness** is paid by people with old versions, and it can be estimated beforehand. Suppose 12% of the people who collect run a version that does not know the new kind, and that a changed strength appears in 2% of all orders. Then 24 collections in 10,000 end at the counter instead of the locker. That is a number the pharmacists can say yes to. Had somebody marked "store below 25 degrees" as critical, on nearly every order, the 12% would all be at the counter every time, and the word would lose its meaning. Decide it with the people who bear the consequences, and let one person own the list of critical kinds.

**A stored copy** is needed, because people read this at home and in basements. It can also become wrong: an instruction may be withdrawn. The stored page says when it was last confirmed. The instructions travel with the order they belong to, so that last month's page is not shown for this month's box. And if the server has marked an instruction as changed since, a push message is sent, but nobody relies on it, for a message may never arrive. The locker is the point that everybody passes. It opens only after the server has recorded that this phone showed these instructions, in this version, in full. Where that record is missing, the pharmacist hands over the medicine in person.

**The text** is written by pharmacists and not assembled by the app. "Take 1 tablet(s) 2 time(s)" is a sentence a program would write, and in some languages it would be wrong as well as ugly. The server sends each instruction whole, in the person's language, together with the language's code, so that a screen reader pronounces it properly. A picture of the tablet has a description. Nothing depends on the red of the frame: the first word is "Changed".

What do the three cases have in common? Very little, and that is their use. One wanted the same answer for everybody and got it from shared copies. One wanted one truth for a few people within a second. One wanted either the whole truth or a telephone number. All three are "an app that shows data from a server".

## Four bad days

The incidents below are invented. Each combines mistakes that are easy to make, and each could have been found beforehand by a question that takes a minute to ask.

### The customers who had bought nothing

On a Monday the cinema's server team moves to a newer version of its JSON library. All tests pass. On Wednesday the marketing team wonders why hardly anyone who installed the app since Monday has bought a ticket.

The new library, as configured, leaves out lists that are empty. For most people nothing changes. For somebody without bookings, offers or anything else on the home screen, the answer used to contain `"cards": []` and now contains no `cards` at all. The app finds no list, throws, and does the sensible thing of showing the stored screen. New customers have no stored screen. They see a blank page with a button that says "Try again".

Three separate nets had the same hole. The tests used a customer with plenty of bookings. The server's error rate was zero, because it had answered every request with a 200. And the app reported crashes to its makers and said nothing about answers it could not read.

The repair was one line. The changes that followed were worth more. The recorded questions now include the person who has nothing, along with the person who has 400 of everything. And the app counts, for each request, answers that arrived and could not be read. That count is normally zero, which makes it one of the best alarms there is.

*The question:* what does each answer look like for somebody on their first day?

### The label that knew which machine it came from

The timetable is 120 KB and carries an `ETag`, so most phones should get a 304 and no body. In spring the cinema grows from three servers to twelve. The data sent for timetables goes up by more than a third, though the number of visitors is unchanged.

Each server had built its own label, from the file's size and the time at which the file was written to *that* machine's disk. The same timetable had twelve labels. A phone that came back with a label from machine 5 was understood only by machine 5. With three machines a third of the questions had met the right one by luck, and nobody had noticed the other two thirds. With twelve it was one in twelve.

No request failed, and every timetable shown was correct. The only symptom was a ratio, and nobody was looking at it. Computing the label from the content, which is the same everywhere, brought the share of 304 answers from 8% to 91%.

*The question:* what share of the answers to repeated questions is a 304, and what share did we expect?

### Locked from the inside

A ski region's app sells lift passes and pins the server's certificate. The pin is the key of the certificate then in use, and there is only one.

![A time line. In March the app ships with one pin. In November the certificate is replaced with a new key at six in the morning, and every request from every version fails, among them the one that would say please update. In the evening a corrected version reaches the store, and after a week 41 percent have it](03-locked-inside.svg)
<p align="center">Figure 16: The message "please update" was behind the door it was meant to open</p>

On the first Saturday of the season, at six in the morning, a certificate is replaced as planned, by a colleague who has never heard of pins. The new one has a new key. From that moment every request from every installed app fails. The people at the lifts see "No connection" with four bars of signal.

The team has prepared for bad versions. There is a screen that says "please update", controlled by the server. It asks the same server through the same pinned connection. Nobody can be told anything, and there is nothing to be done on the server except to go back to the old key. That turns out to be impossible, because the tool that renews certificates has already deleted it.

A corrected version reaches the store in the evening. After a week, 41% have it. In the meantime the lift staff let people through on the strength of a confirmation e-mail.

Afterwards the pins were removed, as the team could not name an attack that they prevented and that would have cost as much. A team with a better reason would have kept them with a second key in reserve, an end date after which the app stops insisting, and the version advice on an address without a pin. The last one is harmless if it can say only one thing, "please update", and leads only to the store.

*The question:* if every request fails from tomorrow, how will the people who have the app find out what to do?

### The memory that forgot

The cinema stores its idempotency keys in a fast memory store, each for 24 hours. It has worked for a year. On the evening when booking opens for an open-air premiere, where seats have no numbers, 212 people are charged twice.

The store was set to throw out its oldest entries when it was full. On ordinary days it was never full. That evening it held the answers of six times as many purchases as usual, and by nine o'clock a key survived for about ninety seconds. Phones that had lost an answer usually came back within ten seconds and were recognised. Those whose owners had walked into a lift came back after two or three minutes, with the right key, and were sold another ticket.

No alarm went off, since each of the 212 orders was a perfectly good order. They were found on Thursday by a person in customer service who thought that three such e-mails in one morning were a lot.

The keys moved into the same database as the orders, written in the same transaction, so that neither can exist without the other. They stay there for 30 days. On the phone, a purchase that is still open after a week is no longer retried but shown to the person with a telephone number. The two numbers are now chosen together, because the rule connects them: *the server must remember for longer than the phone may ask*. And as a last net, a report each morning lists people who bought the same number of tickets for the same screening twice within an hour. Most of them meant to.

*The question:* which component is allowed to forget, and what does it cost us when it does?

## Testing the conversation

An app and its server are tested apart far more often than together, and the mistakes in this chapter live between them. Four kinds of test find most of these. All of them run in seconds on a developer's machine, with no network.

### Break every value once

Take one good answer and make every version of it in which a single thing is wrong: a field missing, a text where a number belongs, an empty list, a `null`. Then read them all.

```swift
extension JSON: Encodable {
    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .null: try c.encodeNil()
        case .yes(let v): try c.encode(v)
        case .number(let v): try c.encode(v)
        case .text(let v): try c.encode(v)
        case .list(let v): try c.encode(v)
        case .object(let v): try c.encode(v)
        }
    }

    /// Every version of this value with one thing wrong somewhere inside it.
    var damaged: [JSON] {
        let wrong: [JSON] = [.null, .number(-1), .text("?"), .list([]), .object([:])].filter { $0 != self }
        switch self {
        case .list(let items):
            return wrong + items.indices.flatMap { i in
                items[i].damaged.map { var copy = items; copy[i] = $0; return .list(copy) }
            }
        case .object(let fields):
            return wrong + fields.keys.sorted().flatMap { key -> [JSON] in
                var without = fields
                without[key] = nil
                return [.object(without)] + fields[key]!.damaged.map { var copy = fields; copy[key] = $0; return .object(copy) }
            }
        default:
            return wrong
        }
    }
}

/// The strict way to read the same screen: every field must be as expected.
struct StrictHome: Decodable {
    struct Card: Decodable { let kind: String; let title, film, starts, code: String?; let percent: Int? }
    let cards: [Card]
}
```

From a home screen with a banner, a booking and an offer, `damaged` makes 74 broken versions. Compare two ways of reading them.

| Reader | Whole screen lost | Screen read |
| --- | --- | --- |
| `StrictHome`, every field as expected | 55 of 74 | 19 |
| `HomeScreen`, in two steps | 10 of 74 | 64 |

The ten are those in which the list of cards itself is gone or is no list. In 59 cases `HomeScreen` shows two of the three cards, and in no case does either reader crash. What a test like this mostly finds is something else: a screen that decodes happily and then shows "Offer: %", or "-1 seats". So run the damaged answers through the code that *draws* as well, and look for `nil`, for empty labels and for negative numbers.

### Play every short sequence of failures

A person will write tests for "timeout, then success", and perhaps for "401, then success". The bugs sit in "timeout, then 401, then timeout again". Do not choose. Play them all.

```swift
/// Stands in for the server in tests: gives the prepared answers in order, then
/// 200, and remembers everything it was asked.
final class ScriptedServer {
    private var script: [Int]
    private(set) var asked: [Ask] = []

    init(_ script: [Int]) { self.script = script }

    func send(_ ask: Ask) -> Int {
        asked.append(ask)
        return script.isEmpty ? 200 : script.removeFirst()
    }
}

/// All lists of `length` answers that can be made from `choices`.
func everyScript(_ choices: [Int], length: Int) -> [[Int]] {
    (0..<max(0, length)).reduce([[]]) { lists, _ in lists.flatMap { list in choices.map { list + [$0] } } }
}
```

Six answers in a row, each a loss, a success, a 401 or a 503, make 4,096 scripts. For each of them, send one purchase through the client from "One door to the network" and look at what the server saw. With the right order of steps there is exactly one key in every script, and never more than six requests. With `retrying` outside `keyed`, 2,560 of the scripts show the server two keys or more. Nobody would have picked the right example by hand, and no one has to: *one tap, one key* is a rule that can be checked for everything.

Other rules worth checking in this way are that a 403 is never repeated, that a refused renewal signs the person out exactly once, that a lost one never does, and that no sequence at all makes the app send more than so many requests a minute.

### Ask the old questions again

The recording from "Changing a price, slowly" belongs in the server's tests, so that a change which old apps would feel stops the release. Two habits keep it useful. Add new recordings with each app release, together with its version number, and delete those of versions that are no longer supported. And include odd customers: the one who has nothing, the one who has four hundred of everything, the one whose name is a single letter, the one with a booking for a screening that was cancelled.

The other direction needs a test too. Today's app will meet *last* month's server, whenever a release is rolled back. Fields that the app has just learned to read may disappear again for an afternoon.

### On real devices

Three things only show on a phone in the hand.

- **The slow start and the long tail.** Apple's Network Link Conditioner and the `-netdelay` and `-netspeed` options of the Android emulator slow a connection down on purpose. Use the app for a quarter of an hour on the worst setting that still works. It is unpleasant, and it changes what you want to build next.
- **Changes of network.** Start a purchase and switch the Wi-Fi off. Start one and enter a lift. Turn on airplane mode while the payment page is open.
- **Wrong clocks.** Set the phone's time a day ahead, and then a year back. Certificates will seem expired, stored answers will seem fresh for ever, and countdowns will be absurd wherever somebody trusted the phone's clock.

## Changing over, and watching

The cinema's app has shipped with three requests for the home screen, and the team has built the single answer. Moving to it is a release like any other, except that the risk sits in two programs at once. One approach costs little and removes most of the fear.

For a week, a small share of phones asks for *both*. They show the old result, compare it with the new one in the background, and report only whether the two agreed and, if not, which part differed. Nobody sees the new answer yet. In an invented but typical week, the comparison finds that the new layer sorts bookings by the time of purchase, that it drops past bookings at midnight in the wrong time zone, and that 0.4% of answers differ for no better reason than that a seat was sold between the two requests. The first two are repaired before anybody has been shown them.

After that, a switch on the server decides who gets which, and the old path stays in the app for at least one more version. Chapter 8 describes how to widen such a switch and when to stop. What belongs here is what to look at meanwhile, and it is a number that the server does not have.

### Two counts that do not agree

The server's dashboard says that 99.95% of requests succeed. It is correct, and it counts only the requests that arrived and only as far as its own door. Ask the phones.

![A row of bars that get shorter. Of 1,000,000 questions that phones wanted to ask, 988,000 left the phone, 981,000 reached the server, 980,500 were answered with success, 972,000 answers arrived, 971,000 could be read and 964,000 were still wanted](03-two-counts.svg)
<p align="center">Figure 17: One day of questions, in illustrative numbers. The server can see one of the six steps</p>

Of a million questions, the server failed 500 and the person was left without a useful answer 36,000 times. Each step has its own cause and its own remedy.

| Lost between | Share of all | Typical cause | Who can do something |
| --- | --- | --- | --- |
| Wanted and sent | 1.2% | No network. The app knew it | The app: show what is stored |
| Sent and arrived | 0.7% | Signal lost, address not found, a network that asks for a sign-in first | The app: retry |
| Arrived and answered well | 0.05% | The server | The server's team, who will be woken for it |
| Answered and received | 0.85% | Signal lost, a time limit too short for a large answer | Both: smaller answers, idempotency keys |
| Received and read | 0.1% | An old version, a changed field | Both, today |
| Read and still wanted | 0.7% | The person had left | The designers: it was too slow |

To get such a picture, the phone counts, and sends its counts later, in one small report on Wi-Fi. For each kind of request it needs the outcome, the time from tap to display, the app's version, and the kind of connection. It does not need the person. Both platforms hand you the parts of a request's duration. On Apple's, `URLSessionTaskTransactionMetrics` gives the moments of looking up the name, connecting, securing, asking and answering, and says whether the answer came from the cache. OkHttp has an `EventListener` for the same.

To follow a single request, the phone makes up a random id, sends it along, and shows it in small print with an error: "Ask support about K7Q-4419". The server writes the same id into its log. There is a web standard for carrying such an id through several services, the `traceparent` header, and your server's tools probably read it already. A person who reads out seven characters on the telephone saves an hour of searching by time and city.

### When the alarm goes

| What the numbers show | Ask first | Then |
| --- | --- | --- |
| Unreadable answers rise, for all versions | What changed on the server in the last hour? | Go back. Compare recordings afterwards |
| Unreadable answers rise, for one version | What does only this version read? | Let the server treat it as an older one |
| Requests rise, people do not | Has a poll lost its pause, or does something retry inside something else? | Raise the interval from the server |
| 401s rise | Is one server's clock wrong? Has a signing key been changed? | Do not sign people out while you look |
| Purchases fall, errors do not | What do phones report between tap and answer? | Try to buy a ticket yourself, on mobile data |
| 304s fall | Do all machines give the same label? | See the second bad day |

### What the person sees meanwhile

All these measures end on a screen, and somebody is waiting in front of it.

In the first half second, show nothing new; a spinner that flashes makes a quick answer feel slower. After that, show what is stored with a quiet sign that it is being checked, or empty shapes where there is nothing stored. After about five seconds, say in words what is happening, and offer a way out: "This is taking longer than usual. Keep waiting, or see your saved tickets." After a failure, say what is known and what the person can do. "Something went wrong" says neither.

| Instead of | Say |
| --- | --- |
| "Request timed out" | "No answer from the cinema yet. We are checking whether your seat was booked" |
| "Error 409" | "We are still checking your payment. You will not be charged twice" |
| "Invalid session" | "Please sign in again. Your downloaded tickets still work" |
| A greyed-out Buy button | "You need a connection to buy. These times are from 17:40" |

People who use a screen reader get none of this from a spinner. Announce the change of state once, politely, without moving the focus: "Loading films", "12 films", "Could not refresh. Showing films from 17:40". Do not announce every retry. Where a list is replaced by a newer one while somebody is moving through it, keep their place, or hold the new list back behind a button that says "3 new posts".

And promise only what the request can keep. "You will not be charged twice" is true if there is an idempotency key behind it, kept for long enough. If there is not, the sentence is a lie in a friendly tone, and it is better to repair the server than the wording.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| A waterfall of dependent requests at launch | Seconds of blank screen on a weak signal | One request for the screen, or start what you can in parallel |
| Waiting for every part of a combined answer | One slow service slows every screen | A deadline, and "late" for what is missing |
| `[]` for "we do not know" | The phone deletes good data | Three states: ready, empty, late |
| Offset paging for feeds | Repeated and missing items | Cursors on a unique sort key |
| Putting a new first page on top of a stored list | A gap nobody can see | Remember where the hole is |
| Retrying every failure on a timer | Battery drain offline; floods after an outage | Wait for the network; back off with jitter; of the 4xx, repeat only 408 and 429 |
| A new idempotency key on each retry | Double purchases on poor signals | One key per intent, saved before the first attempt |
| Remembering only finished purchases | Two overlapping attempts both pay | Claim the key first |
| A strict decoder for server-built screens | One new card kind breaks old apps | Read leniently, then skip what you do not understand |
| A lenient decoder where omission is dangerous | A warning disappears | Let the sender mark what must be understood |
| Comparing version strings as text | "2.10" treated as older than "2.9" | Compare number by number |
| Every request refreshing the token itself | Rotation signs people out | One refresh at a time; others wait |
| Signing out when a renewal gets no answer | People lose their tickets in a tunnel | Sign out only on a refusal |
| "Every hour, on the hour" | 200,000 requests in two seconds | A delay of its own for each phone |
| Trusting the server's success rate | One loss in seventy is seen | Let the phones count |

## In the interview

Mobile interviewers often ask you to design the API alongside the app. Start from the screen: what does it show, and what is the least number of round trips that can fill it? Then work through the failure cases out loud: lost answers, retries, old versions, late responses. Numbers help: "on a 250 ms round trip, three dependent requests are nearly a second before the server has even worked".

**"The home screen makes six requests at launch. How would you make it faster?"** Find which depend on each other, since those form the waterfall. Combine what the first screen needs into one request built for that screen, show stored content while it loads, and fetch anything below the fold afterwards. Measure on a throttled network before and after.

**"How do you make 'Place order' safe to retry?"** An idempotency key made when the person taps the button, saved on the device with the pending order, and sent with every attempt. The server stores its answer per key and returns it for repeats. If the app is removed mid-order, it resumes with the same key on the next launch.

**"A new order status shipped and old apps crashed. How do you stop it happening again?"** Old apps need a fallback for unknown values: decode statuses leniently and show something generic, such as "See details", for values they do not know. On the server, treat new enum values as a breaking change for versions without the fallback, and send them only to app versions that understand them, using the version header.

**"How do you page through a feed ordered by popularity, which changes every minute?"** A cursor on popularity alone does not work, because items move past the cursor in both directions. Options: freeze the ranking for a session by giving the first page a snapshot identifier that later pages refer to; or accept some movement, page by a cursor on `(score, id)`, and let the app's de-duplication hide repeats. A snapshot gives the cleanest experience; the cost is keeping each snapshot on the server for a while.

### A longer one, with comments

The task takes 45 minutes and fits on a card: *a national blood service wants an app in which donors find a session, book a time, and are called when their blood group runs short. Design the conversation between the app and the server.* Comments on the conversation are in italics.

**Interviewer:** Where would you like to start?

**Candidate:** With the three things people do, since I expect them to need three different kinds of conversation. Finding a session is reading, and the answer is the same for everyone in an area. Booking changes something, and two people can want the same slot. Being called starts on the server. May I ask for some sizes?

**Interviewer:** A million donors, about 400 sessions a week, each with 60 to 120 slots. An urgent call goes to perhaps 80,000 people.

**Candidate:** Then ordinary days are easy. If everybody opens the app twice a month, that is under one opening a second. The urgent call is the only moment when load matters: if a tenth of the 80,000 tap within two minutes, that is 8,000 people, about 70 openings a second, times the number of requests per opening. I will come back to that. Most of my time should go into booking and into being correct.

*A good start. Three short sums have shown where the difficulty is not. Many candidates now draw a load balancer for a service that receives one request a second.*

**Interviewer:** Take finding a session.

**Candidate:** The first screen shows the next sessions nearby, and above them my own next appointment. I would keep those apart. The list of sessions is a question with a place in it and no person, so it can be shared and kept for a few minutes. The appointment is personal and must never be kept by a shared cache. The app asks for both side by side, shows the stored copy of each at once, and updates them separately.

**Interviewer:** You could send one answer for the whole screen.

**Candidate:** I could, and for a screen with six dependent parts I would. Here there are two independent parts, and one of them becomes much cheaper if it is alone. I would round the position, too. The server does not need to know the street somebody is standing in, and with positions rounded to a couple of kilometres, neighbours ask the same question.

*The candidate knows the rule and why it does not apply. Rounding the position helps privacy and sharing at the same time, and few people think of it.*

**Interviewer:** Now somebody books 10:20 on Thursday.

**Candidate:** The app shows free slots, which may be out of date by a minute. The person picks one, and the app makes a key, writes it down with the request, and sends "session 212, 10:20, key". The server either gives the slot or says that it has gone and includes the slots that are still free, so that the person can choose again without another round trip. If no answer comes, the app says that it is still checking and asks again with the same key.

**Interviewer:** The answer is lost. The person gets impatient, goes back, and picks 10:40.

**Candidate:** Then the first request may have succeeded, and they would hold two slots. I see two protections. The app keeps a list of open requests, and before it sends a different one it settles the first. And the server has a rule that a donor has at most one appointment. With that rule the second request could *move* the appointment, which is probably what the person means.

**Interviewer:** Probably?

**Candidate:** It is what they mean if both requests are for this week. If they had booked this week on purpose and wanted another date in spring, moving would lose the first. How often may one donate?

**Interviewer:** There is a waiting time between donations. The server knows the date from which each donor may give again.

**Candidate:** Then the server should decide it, and the app should only show that date. I would not put the rule in the app, because rules like that change, and an old app would go on applying the old one. So there is at most one appointment at a time, booking another moves it, and the app says so before the person confirms: "This replaces Thursday, 10:20."

*An honest "probably", then a question that settles it. The rule stays on the server for the right reason.*

**Interviewer:** There is also a health questionnaire that is filled in on the morning of the appointment.

**Candidate:** That is the place where I would not read leniently. If the medical team adds a question and an old version of the app skips it, somebody donates who should not. So each question carries a mark that says whether it must be understood. If an app meets a kind of question it does not know and the mark is set, it does not show the rest. It says that the questions will be asked at the session. And the answers are sent with the version of the questionnaire, so that the server can see that a question was missing.

**Interviewer:** How many people would that affect?

**Candidate:** I do not know, and I would want the version counts before the change goes live. If 15% are on old versions, the staff at each session of 100 have to ask 15 people. They should hear that from us beforehand and not find out on the day.

*A consequence for people at a desk, with a number. Interviewers remember such sentences.*

**Interviewer:** Let us do the urgent call.

**Candidate:** The service sends a push message to donors of the group who may give again, in the areas where it is needed. The message itself says nothing about the blood group, as it appears on a locked screen. "The blood service has a message for you" is enough. When it is opened, the app asks for the call and gets the sessions with room.

**Interviewer:** You said 8,000 people in two minutes.

**Candidate:** Yes. With one request per opening, that is 70 a second, or perhaps 200 at the peak. That is not much, and if the sessions come from the shared list it is less. The slots are the difficulty: 8,000 people and maybe 600 places in the area. Whatever I do with the network, most of them will be told that there is no room.

**Interviewer:** So what do you do?

**Candidate:** I would not call 80,000. I would call 2,000, wait ten minutes, see how many book, and call more. The server can do that by itself. It makes the load disappear, but the reason is another one: people who come to help and are turned away three times will switch the messages off.

*The best moment of the interview. The candidate solved a load problem by asking what the message is for.*

**Interviewer:** What if the push does not arrive?

**Candidate:** Then somebody else is called. But for the person's own appointment I would not rely on it. If a session is cancelled, the app learns it when it opens, and the server sends a text message too if the app has not confirmed that it has seen the cancellation.

**Interviewer:** A donor changes phones. What happens?

**Candidate:** They sign in, and everything comes from the server. The old phone still holds a refresh token, which should run out after some months without use, and the person can end it from a list of devices. One thing I would check is that signing in on the new phone moves the push registration, or the old one in a drawer keeps receiving the calls.

**Interviewer:** Is there anything you would change in what you have said?

**Candidate:** The key. I said that the app makes one when the person taps. With the rule of one appointment per donor, a repeated booking of the same slot is harmless even without a key, because the second one finds that this donor already has it. I would still send the key, since the *moving* case is not safe: a late repeat of the first request could move the appointment back to 10:20. So the server must also refuse a request that is older than the last change. The app can send the number of the appointment's version it was looking at.

*The candidate went looking for a hole in their own design, found a real one, and closed it with a label. If you have five minutes left, this is the best use for them.*

What did not come up? Certificates, the format of the messages, GraphQL. Nobody asked, and the candidate did not volunteer them. Time in an interview goes to the parts that could hurt somebody.

## Questions and answers

**"When would you choose a WebSocket and when server-sent events?"** Ask who talks. If only the server has news, an event stream is an ordinary HTTP answer, passes through ordinary servers, and has ids for going on after a break. If both sides talk often and quickly, as in drawing together, a WebSocket saves the cost of a request for each message, and you build the going-on yourself. A phone that sends one bid a minute can use an event stream for listening and plain requests for speaking.

**"Each of our services answers 99% of requests within 100 ms. Why is the home screen slow?"** Because it needs all of them. With eight services, one screen in thirteen waits for at least one slow answer. Decide which parts the screen can do without, give those a deadline, and say in the answer which ones are late.

**"Would you use GraphQL for a mobile app?"** It pays when many screens need different slices of the same objects and the app team would otherwise wait for a server change each time. It costs work on limits, on caching, and on telling partial failures from empty results. With five screens and one app, five answers built for those screens are less machinery. If the company already runs it well, use it.

**"How do you version an API?"** Mostly by not doing so. Added fields need no version. For the rare real break, a new address for that one question, such as `/v2/departures`, is easy to see in logs and easy to count, and the rest stays where it is. Raising the version of everything at once means running two of everything for years.

**"People on trains are signed out at random. Where do you look?"** At the renewal of tokens. Does the app take "no answer" for "refused"? Do several requests renew at once? Does the server treat a repeated refresh token as theft even if its successor was never used? Count sign-outs by cause and by quality of connection, and the train will be visible in the numbers.

**"The phone's clock may be wrong. What breaks, and what do you do?"** Anything that compares a server's time with the phone's: countdowns, freshness, expiry dates of tokens. Use the `Date` header to learn the difference, use a clock that cannot be set for measuring durations, and let the server decide what has expired. Show times in words that survive a small error, such as "about 3 minutes".

**"What should an error look like?"** A status that machines on the way understand; a short fixed word that the app can act on, such as `seat_taken`; a sentence for people, in their language, which the app may show if it does not know the word; whether and when to try again; and the id of the request. The app must never look for meaning inside the sentence. Someone will correct a comma in it.

**"Should filtering and sorting happen on the phone or on the server?"** On the phone if it has the complete set and the set is small: this week's 40 films, sorted by time or name without a request. On the server if there are pages, because sorting the 20 you have by price does not give the 20 cheapest. The mistake to watch for is the mixture: a filter on the phone over a list of which only the first page is loaded shows "No results" when there are plenty.

**"HTTP/2 can carry many requests at once. Why still combine them?"** Sending side by side removes the waiting in line, not the dependence. If the second question needs the first answer, there are still two round trips. Combining also gives one thing that succeeds or fails. The argument for keeping them apart is reuse: separate answers can be stored for different times and shared between people.

**"How long should the app go on trying?"** As long as the person still wants the result, and that differs. For a search, until the next letter. For a screen, some ten seconds, then stored content and a button. For a payment, until the outcome is known, through restarts, but with the person told at every stage. Give each an overall limit, because "three retries" says nothing about time.

**"The server is overloaded. What can the app do to help?"** Honour `Retry-After`, spread its own timers, stop polling on screens nobody looks at, and drop what is optional first: posters, recommendations, analytics. It helps if the server can say so in a word, such as `"calm": true` in its answers, and apps then double their intervals. That needs to be in the app before the bad day.

**"How would you find out that a new server version broke an old app?"** Before the release, by replaying recorded questions from every supported version. After it, by the count of unreadable answers for each app version, which the phones report. The server's own error rate will look perfect.

**"Can the app cache a personal answer?"** On the phone, yes, and mostly it should. The answer must be marked `private`, stored under the account it belongs to, and deleted when that person signs out. The error to avoid is a shared machine that keeps it. An address without the person in it, such as `/me/bookings`, is the same for everybody, and a badly configured cache will give the first person's bookings to the second.

## Try it

1. A list is sorted by price, and prices change. What goes wrong with a cursor, and what could you do?
2. Which way of getting news suits a taxi on its way to you?
3. With the default `RetryPolicy`, a request times out after 10 seconds on every attempt. What is the longest the person could wait before the app gives up? What should the screen show meanwhile?
4. The person taps Buy, goes to their banking app, and the system removes your app. When they reopen it, what does the app do with the idempotency key?
5. The server sends a minimum version of "3.0-beta". What does `AppVersion` do with it, and what should the app do?
6. `RetryPolicy` never waits longer than 30 seconds, even if the server asks for ten minutes. Write a function that decides between waiting on the screen and telling the person to come back.
7. A screen is made of twelve parts, each slow once in a hundred times. At most 2% of screens may be slow. How many parts may the screen wait for? What if a second copy is asked after a short time?
8. A phone holds posts 12 to 8 in a `StoredFeed`, with more to come below 8. It asks for the newest page of five and gets 20 to 16, then for the page after 16 and gets 15 to 11. Where are the holes after each step?
9. Choose the caching headers for: a film poster at an address that contains its version; the week's timetable; the number of free seats; Ana's bookings; a one-time code for the café.
10. A phone is restored from last week's backup. Its refresh token is r7, and the server has long been at r40. What happens at each kind of `TokenOffice`, and what should the person see?
11. The cinema sends a push about a premiere to 900,000 people. One in twenty opens it within two minutes, and the app makes four requests at opening. How many requests a second is that? Name three ways of halving it, and say what each costs.
12. An event stream carries `data: {"seats_left": -1}` to mean "one seat fewer". The connection is lost for ten seconds and continues with `Last-Event-ID`. When is the number on the screen wrong, and how would you change the message?
13. Your server's list of cinemas has no `Cache-Control` header, only `Last-Modified`, 60 days ago. A cinema closes today. How long may some phones go on showing it, and what do you do for the future?

### Answers

**1.** The cursor records a position, say "after £7.50, id 812". If item 900 drops from £9 to £6, it moves from after the cursor to before it, and the person never sees it. If an item rises past the cursor, it appears twice; the `Feed` hides the repeat. For a shop, missing a reduced item may be acceptable; if it is not, give the first page a snapshot of prices that later pages use, so the order cannot change mid-scroll, and refresh the snapshot when the person pulls down.

**2.** It changes with the stage. While the person watches the map, the car's position should be seconds old: keep a connection open, or poll every few seconds, and stop as soon as the screen closes. The screen is on and the person is looking at it, so the radio's cost is small next to the screen's. When the app is in the background, send push notifications for the moments that matter: driver assigned, two minutes away, arrived.

**3.** Four attempts of 10 seconds each, with waits of at most 0.5, 1 and 2 seconds between them: 40 + 3.5 = 43.5 seconds. That is far too long to stare at a spinner. The screen should show stored content at once, add a quiet notice after the first failure, and offer "Try again" so the person can retry sooner.

**4.** Before handing over to the bank, the app saved the pending purchase, including its key. On launch, it finds the purchase and asks the server again with the same key, or asks for the status of that key. Either way the server returns the result of the original purchase: one ticket, or a clear failure. The person never pays twice, and never wonders whether they paid at all.

**5.** "0-beta" is not a number, so `AppVersion("3.0-beta")` returns `nil`. The app must not lock people out because the server sent something it cannot read: treat an unreadable minimum as "fine", report it, and fix the server. If you need pre-release versions, define how they sort, for example "3.0-beta" before "3.0", and teach the parser and its tests that rule.

**6.** The function needs to know how much waiting a screen can bear.

```swift
enum Patience: Equatable {
    case waitHere(seconds: Double)          // the screen may keep its spinner
    case askAgainLater(minutes: Int)        // say so, and let the background take over
}

/// A short wait is spent on the screen, plus a little of its own for each phone.
/// A long one is told to the person, in whole minutes, rounded up.
func patience(serverSays seconds: Double, atMost limit: Double = 10, random: Double) -> Patience {
    guard seconds.isFinite, seconds >= 0 else { return .waitHere(seconds: 0.5 + random) }
    if seconds <= limit { return .waitHere(seconds: seconds + 2 * random) }
    return .askAgainLater(minutes: Int((min(seconds, 86_400) / 60).rounded(.up)))
}
```

A wait of 4 seconds becomes 4 to 6, because phones that were refused together would otherwise come back together. A wait of 600 becomes "try again in 10 minutes". An unreadable number gives a short wait and not an endless one. Keep `RetryPolicy` for failures in which the server named no time.

**7.** The chance that all of k parts are quick is 0.99ᵏ. For k = 2 it is 98.01%, so 1.99% of screens are slow, and for k = 3 it is 2.97%. Two parts, then, and the other ten need a deadline. With a second copy asked after a short time, a part is slow only if both copies are, once in 10,000 if they are independent. Then even all twelve together are slow in only 0.12% of screens. *If they are independent* carries the whole sum. Two copies that wait for the same database are slow together.

**8.** After the first page the phone holds 20 to 16 and 12 to 8, with a hole under 16 and the open end under 8. The second page runs from 15 to 11 and overlaps the old list at 12 and 11. Its last post, 11, was already held, with 10 directly beneath it in an unbroken run. So the hole under 16 closes, no new one opens under 11, and the phone holds 20 to 8 with only the end below 8 open. Had the second page been 15 to 13, there would now be a hole under 13, although 12 follows it on the server too. The phone cannot know that, and one more request will tell it.

**9.** The poster: `public, max-age` of a year, and `immutable` if you like, for the address changes whenever the picture does. The timetable: an `ETag` and an hour, showing the old one while checking. Free seats: `no-cache`, or a few seconds if a crowd is looking, and the server decides at the purchase anyway. Ana's bookings: `private, no-cache` with an `ETag`, or `no-store` if the app keeps its own copy. The café's code: `no-store`. Each answer follows from two questions, whose it is and what a stale one would cost.

**10.** Both offices see a token that is neither the newest nor the one before, and end the sign-in. That is right, for the server cannot distinguish a restored phone from a stolen copy. The person should read "Please sign in again, since this phone was restored from a backup or has been away for a long time", and should find their downloaded tickets still there. Better still is to avoid it: tokens can be stored so that they stay on the device and are left out of backups. Then a restored phone holds no token at all, and the sign-in of the old phone, if it still exists, is not ended by the new one.

**11.** 45,000 people in 120 seconds are 375 openings a second, and with four requests 1,500 a second on average. The first half minute will be several times worse. Two requests instead of four halve it, and cost work on the server and one more answer that changes with the screen. Sending the push in four batches five minutes apart brings it to a quarter for each batch, and costs fairness if tickets are scarce, as the last batch arrives late. Making the premiere's answer the same for all and shareable for ten seconds removes nearly all of that part, and costs the greeting by name, which must be asked for separately or not at all.

**12.** If the server keeps every event and continues exactly after the last id, the number stays right. It is wrong if the server has thrown away old events, if the app applied an event and was stopped before it stored the id, or if the first full number was fetched before the stream began and one sale fell in between. All three disappear if the message says `{"seats_left": 41}`. An event that is applied twice or skipped then does no lasting harm.

**13.** With no explicit lifetime, a cache may guess, and the usual guess is a tenth of the time since the last change: six days. Some phones will show the closed cinema until next week, and others, whose libraries do not guess, will not. Nothing sent today can reach a phone that is not going to ask. For the future, send an explicit lifetime with every answer, short enough for the news that matters most. And for this cinema, let the server refuse the sale and say why, since the phone with the old list will meet the server at that point at the latest.

## Summary

Shape requests around screens, because round trips dominate on mobile networks and waterfalls of dependent requests are the usual cause of slow screens. When one answer is gathered from many services, wait only for the parts the screen cannot do without, and say of the others that they are late, never that they are empty. Read server-built screens leniently, unless leaving something out could hurt somebody; then let the sender mark what must be understood.

Page long lists with cursors on a unique sort key, remember where the stored list has holes, and ask for the next page early enough for real scrolling speeds. Give the narrow road to what the person is waiting for.

Retry only what can succeed, wait for the network rather than retrying offline, back off with jitter, and give each phone its own moment instead of the full hour. Make anything that changes data safe to repeat with an idempotency key made once per intent, claimed by the server before the work begins, and remembered for longer than the phone may ask. A label protects a change against somebody else's.

Choose how to hear about news by how fresh it must be, how many people want the same thing, and what it costs. Send whole values and moments in time, not differences and minutes.

Remember that old apps never die: add rather than change, replay old questions before each release, compare versions as numbers, and ship the "please update" screen, on a path that nothing else can block, before you need it. Distrust answers that arrive late, for a different screen or a different person. Refresh tokens one at a time, and sign people out only when the server has refused.

Finally, let the phones count. The server sees one step of the six between a question and a useful answer.
