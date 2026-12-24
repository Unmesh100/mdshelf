# 04. Working Without a Signal

There are two ways to think about being offline. One treats it as an error and shows a sad cloud. The other treats the device as the place where work happens, and the network as something that catches up later. The second is more effort and a much better app.

## Read from the device, always

The screen shows what is in the local database. The network's only job is to update that database. The screen then follows, because it watches the data and not the request.

This gives instant opening, a single path for showing data and offline reading, all at once.

## Write to a list of intentions

When someone ticks a task, change the local copy straight away, and add "tick task 12" to a stored list called an outbox. A sender works through the list whenever there is a connection.

### Swift
```swift
struct Change: Equatable {
    let id: String      // sent to the server, so repeats can be ignored
    let item: String
    let field: String
    let value: String
}

struct Outbox {
    private(set) var waiting: [Change] = []
    private var sending: Set<String> = []

    /// A newer edit to the same field replaces one that has not been sent yet.
    mutating func add(_ change: Change) {
        waiting.removeAll { old in
            old.item == change.item && old.field == change.field && !sending.contains(old.id)
        }
        waiting.append(change)
    }

    /// The next change to send. Changes to one item go out in order.
    mutating func takeNext() -> Change? {
        let busy = Set(waiting.filter { sending.contains($0.id) }.map(\.item))
        guard let change = waiting.first(where: {
            !sending.contains($0.id) && !busy.contains($0.item)
        }) else { return nil }
        sending.insert(change.id)
        return change
    }

    mutating func finished(_ id: String) {
        sending.remove(id)
        waiting.removeAll { $0.id == id }
    }

    mutating func failed(_ id: String) {
        sending.remove(id)  // still waiting, so it will be tried again
    }
}
```

In a real app the list is saved in the same database transaction as the local change. If they were saved apart, a crash in between could lose the intention.

## Two kinds of failure

- **Try again:** no network, a timeout, a busy server. Keep the change and wait longer each time.
- **Do not try again:** the server refused, because the task was deleted or permission was removed. Take the change off the list, restore the server's version and tell the person.

Mixing these up either loses work or blocks the list for ever.

## When both sides changed

Decide for each kind of data. The latest change can win for a tick box. Two sets of additions can be joined. For a long text, keep both versions and let the person choose. Asking is annoying, so save it for things that took effort to write.

## Show the truth, quietly

A small "not sent yet" beside an item is enough. People need to know in two cases: when something has waited for a long time, and when something failed for good. Do not cover the screen with a warning because a lift door closed.

## Try it

1. Someone creates a project offline and adds three tasks to it. What do the tasks use as the project's identity?
2. The outbox holds 400 changes after a week abroad. How should the sender behave?
