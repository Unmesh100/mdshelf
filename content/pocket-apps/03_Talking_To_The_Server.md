# 03. Talking to the Server

Every trip to the server costs time, battery and sometimes money. The shape of the conversation matters more on a phone than anywhere else.

## Ask for a screen, not for tables

If the home screen needs a profile, five orders and a banner, three requests over a slow network could take a second each. One request that returns what the screen needs is better. Some teams run a small server layer for each kind of app that puts these answers together.

| Style | Strength | Cost |
| --- | --- | --- |
| Plain REST | Simple, easy to cache | Several trips, extra fields |
| GraphQL | The app picks its fields | More work to cache and to protect |
| gRPC | Compact, supports streams | Harder to inspect |
| An answer built for each screen | One trip | The server changes with the screens |

## Pages of a long list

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

## Getting news

- **Ask when the screen opens.** Enough for most things.
- **Ask every so often** while the screen is visible. Simple, and fine for a parcel's progress.
- **Keep a connection open** for chat or live scores. Close it when the app goes to the background.
- **A push notification** when the app is closed. It may be late or never arrive, so treat it as a hint to go and look.

## Old apps never die

Someone will open a two-year-old version tomorrow. The server must still understand it.

- Add fields, and do not rename or remove them.
- Make the app ignore what it does not know. An unknown kind of card is skipped, not a crash.
- Send the app's version with each request.
- Keep a way to say "this version is too old, please update", and test it before you need it.

## Trust nothing that arrives late

A response can come back after the person has left the screen or signed out. Cancel requests that no longer matter, and check that an answer still belongs to the current user before saving it.

## Try it

1. A list is sorted by price, and prices change. What goes wrong with a cursor, and what could you do?
2. Which way of getting news suits a taxi on its way to you?
