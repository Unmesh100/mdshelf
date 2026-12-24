# 02. Layers That Stay Apart

Screens change often. The rules behind them change less, and the data changes least. If all three are mixed in one file, each small redesign risks breaking the login.

## Three layers

![A screen sends actions to a screen model, which uses a repository that reads the local store and the server](app-layers.svg)
<p align="center">Figure 1: Actions go right, and state comes back left</p>

- **The screen** draws a state and reports what the person did. It makes no decisions.
- **The screen model** holds the state, receives actions and decides what happens.
- **The repository** offers data in the app's own terms. It hides whether something came from memory, the device or the server.

The rule that makes this useful is that each layer knows only the one below it. The repository has never heard of buttons.

## One state, not five flags

A screen with separate values for *loading*, *error* and *items* can end up showing a spinner over an error message. Describe the screen as one value that is always in exactly one condition.

### Swift
```swift
enum ScreenState<Item: Equatable>: Equatable {
    case loading
    case showing([Item], refreshing: Bool, notice: String?)
    case failed(String)
}

enum ScreenEvent<Item> {
    case refresh
    case loaded([Item])
    case broke(String)
}

func next<Item>(_ state: ScreenState<Item>, _ event: ScreenEvent<Item>) -> ScreenState<Item> {
    switch (state, event) {
    case (.showing(let items, _, _), .refresh):
        return .showing(items, refreshing: true, notice: nil)
    case (_, .refresh):
        return .loading
    case (_, .loaded(let items)):
        return .showing(items, refreshing: false, notice: nil)
    case (.showing(let items, _, _), .broke(let reason)):
        return .showing(items, refreshing: false, notice: reason)
    case (_, .broke(let reason)):
        return .failed(reason)
    }
}
```

Read the fourth case. If a refresh fails while there is already something to show, the old items stay and a small notice appears. Replacing useful content with an error page is one of the most common mistakes in apps.

The function is pure: the same inputs give the same output. Every rule for the screen can be tested without a phone.

## State goes down, events go up

Data moves in one direction. The person taps, an event goes to the model, a new state comes out, and the screen redraws. When something looks wrong, there is one place to look.

## How much structure?

A settings page with four switches does not need three layers and an interface for each. Start with a screen and a model. Add a repository when a second screen needs the same data, or when it must be stored.

For large apps, split by *feature* before splitting by layer. A folder called "Checkout" that holds everything about paying is easier to work on than a folder with sixty view models.

## Try it

1. Add a state for "loaded, but there is nothing here". Is it a new case, or an empty list?
2. Two screens show the same unread count. Where should it live?
