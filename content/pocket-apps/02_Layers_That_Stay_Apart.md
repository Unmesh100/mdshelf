# 02. Layers That Stay Apart

Screens change often. The rules behind them change less, and the data changes least. If all three are mixed in one file, each small redesign risks breaking the login.

This chapter builds one screen properly, the "My loans" screen of a public library's app. It lists the books the person has borrowed, says when each is due, and lets them renew a loan. The library allows three renewals, and none if someone else has reserved the book. It is a small screen, but it has everything that makes structure worth having: data from a server, a copy on the device, rules, dates, a button that changes something, and failures of several kinds.

The library belongs to a town with five branches. It is invented, and so are its figures: 26,000 readers use the app, a reader may have up to 40 loans at a time and usually has about four, and a book that comes back late costs 20 pence a day. Those numbers matter now and then. A wrong date on this screen is not a cosmetic fault, because somebody pays for it.

## How to read this chapter

The chapter starts with the screen and works downwards: its state, the words the app uses, the repository, the model that joins them. Then it goes back over the finished design and looks for trouble, and finds some, including one bug that the first version keeps in plain sight. The second half is about everything around a screen: who keeps an object in memory, forms, the cost of drawing, navigation, modules, tests, moving an old app to this shape, and what to watch after a release.

| Reading | What to read | What you can do afterwards |
| --- | --- | --- |
| First | From "What goes wrong in one file" to "Stale answers", then "Dependencies come from outside" and "Testing the layers" | Build one screen with a single state, a repository and tests that need no phone |
| Second | The rest in order, with a compiler open | Find races between requests, plan modules, take an old screen apart without breaking it |
| The night before an interview | "Three layers", the table of named patterns, "Common mistakes", the mock interview and the questions after it | Draw the design, defend it, and say when it is too much |

All the Swift uses Foundation alone and runs on the command line. The listings follow on from each other, so you can paste them into one file. Counts and tables described as measured come from running that code. The library, the other apps, the people and the bad weeks are invented, and business figures are illustrative. What is said about iOS, Android, Swift, Gradle and the Unicode plural rules was looked up in their documentation in December 2026; check again before you depend on a detail.

## What goes wrong in one file

The quickest way to build the screen is to put everything in the screen's own code. The button's handler sends a request, parses the JSON, checks the renewal rules, formats "Due in 3 days" and flips three flags to show a spinner. It works on the first day. Over the next year, the problems arrive one by one.

| Problem | How it shows up |
| --- | --- |
| Nothing can be tested without a phone | Checking "no renewal when reserved" means tapping through the app on a test account |
| Rules are copied | The loans screen and the book details screen each check the renewal limit, and one is updated when the limit changes |
| Flags contradict each other | A spinner turns forever over an error message |
| Answers arrive after the screen has gone | A response updates a screen that was closed, or one that now shows a different list |
| A redesign touches everything | Moving the due date to a badge means editing the file that also does networking |
| The server's names leak everywhere | A field renamed from `due_date` to `due_on` means changes in twelve screens |

None of these is about elegance. Each one costs time, and some cost trust when a person sees the wrong due date and pays a late fee.

## Three layers

![A screen sends actions to a screen model, which uses a repository that reads the local store and the server](app-layers.svg)
<p align="center">Figure 1: Actions go right, and state comes back left</p>

- **The screen** draws a state and reports what the person did. It makes no decisions.
- **The screen model** holds the state, receives actions and decides what happens.
- **The repository** offers data in the app's own terms. It hides whether something came from memory, the device or the server.

The rule that makes this useful is that each layer knows only the one below it. The repository has never heard of buttons.

| Layer | Owns | Must not know about | Changes when |
| --- | --- | --- | --- |
| Screen | Layout, colours, animation, accessibility labels | Where data comes from, rules | The design changes |
| Screen model | The screen's state, what each action does, formatting | Views and fonts; JSON and URLs | The behaviour of the screen changes |
| Repository | Fetching, storing, mapping server data into app types | Screens and their states | The API or the storage changes |

The last column is the point. Each layer changes for one kind of reason, so a change of one kind touches one layer. A designer's new layout does not risk the renewal rule, and the server's renamed field does not reach the screen.

### Twelve lines looking for a home

The table is easy to agree with and harder to apply at four in the afternoon with one line of code in your hand. A question that settles most cases: who would ring you to have this line changed? If it is the designer, it belongs to the screen. If it is the librarian, it belongs to the model or to the app's own types. If it is the people who run the server, it belongs to the repository.

| The line | Its home | Why there |
| --- | --- | --- |
| The title is drawn in bold | Screen | Only the designer cares |
| Overdue loans stand out | Split: the model says `overdue`, the screen picks red and an icon | "Overdue" is a fact, red is a choice, and red alone says nothing to someone who cannot see it |
| At most three renewals | The `Loan` type | Every screen with a loan on it needs the same answer |
| Sort by due date, then by title | Model | The order is part of what this screen means; another screen may sort by author |
| Scroll back to the top after a refresh | Screen | It is about a position in pixels |
| Which branch is chosen in the filter | Model | It decides which loans are shown, and a test should be able to set it |
| Is the keyboard open? | Screen | Nothing below the screen would do anything differently |
| Ask again after two seconds if the request times out | Below the repository, in the networking client | Every request wants it, and Chapter 3 shows how to do it safely |
| The text `"due_date"` | The transfer type inside the repository | It is the server's word |
| The words "Can't reach the library" | Model, or a table of phrases it uses | The librarian may want them changed, and so may a translator |
| Show the introduction once | The model asks a small settings repository; the flow decides what opens | Two layers are involved, because a stored fact leads to a decision |
| Note in the log that a renewal was refused | Repository | Only there is the library's own reason code still known |

Two rows are split between layers, and that is normal. When a line refuses to sit in one place, it usually contains a fact and a way of showing it, and the cut goes between them.

The two mistakes are not equally bad. A layout detail that has slipped down into the model is a nuisance: a test breaks when a margin changes. A rule that has slipped up into the screen is worse, because the next screen will not have it, and nobody will notice until a reader is charged for a book that the other screen said was fine.

## One state, not five flags

A screen with separate values for *loading*, *error* and *items* can end up showing a spinner over an error message. Describe the screen as one value that is always in exactly one condition.

Count the possibilities to see why. Three yes-or-no flags (`isLoading`, `hasError`, `isRefreshing`) allow 2 × 2 × 2 = 8 combinations, and only about four of them mean anything. The other four are bugs waiting for a code path to reach them. An `enum` with associated values allows exactly the conditions you list, and the compiler checks that every `switch` handles each one.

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

The order of the cases matters, because Swift takes the first that matches. A refresh while showing keeps the items; a refresh from anywhere else means there is nothing to show, so the screen goes to `loading`. Figure 2 draws the main transitions.

![A state diagram with five states: loading, failed, showing, refreshing and showing with a notice, connected by refresh, loaded and broke events](02-screen-states.svg)
<p align="center">Figure 2: The transitions that next allows</p>

Here is a morning in the life of the screen, one event at a time.

| Event | State afterwards | What the person sees |
| --- | --- | --- |
| (opened, nothing stored) | `loading` | A spinner |
| broke("No connection") | `failed("No connection")` | A full-screen message with a Try again button |
| refresh | `loading` | A spinner |
| loaded([a, b]) | `showing([a, b], refreshing: false, notice: nil)` | Two loans |
| refresh | `showing([a, b], refreshing: true, notice: nil)` | Two loans and a small spinner at the top |
| broke("Timed out") | `showing([a, b], refreshing: false, notice: "Timed out")` | Two loans and a quiet notice |
| refresh | `showing([a, b], refreshing: true, notice: nil)` | The notice disappears; the small spinner returns |
| loaded([a, b, c]) | `showing([a, b, c], refreshing: false, notice: nil)` | Three loans |

Notice that a refresh clears the notice. Old news about a failed refresh is not worth keeping once a new attempt starts.

### Every order the flags allow

"Bugs waiting for a code path" is a claim, and it can be tested. Here is the loans screen as it is often written first. Read the three handlers and look for the mistake.

```swift
/// The loans screen as it is often written first: four separate variables, and
/// a handler that looked right, for each event, on the day it was written.
struct FlagScreen: Hashable {
    var isLoading = false
    var isRefreshing = false
    var hasError = false
    var hasItems = false

    mutating func handle(_ event: ScreenEvent<Int>) {
        switch event {
        case .refresh:
            if hasItems { isRefreshing = true } else { isLoading = true }
        case .loaded:
            hasItems = true
            isLoading = false
            isRefreshing = false
        case .broke:
            hasError = true
            isLoading = false
        }
    }
}

/// Tries every order of events, shortest first. Returns each state that can be
/// reached, with the first path that leads to it.
func everyState<State: Hashable, Event>(from start: State, events: [Event],
                                        step: (State, Event) -> State) -> [(state: State, path: [Event])] {
    var found: [(state: State, path: [Event])] = [(start, [])]
    var seen: Set<State> = [start]
    var at = 0
    while at < found.count {
        let (state, path) = found[at]
        for event in events {
            let after = step(state, event)
            if seen.insert(after).inserted { found.append((after, path + [event])) }
        }
        at += 1
    }
    return found
}
```

Each handler does what its name suggests. `loaded` stops both spinners. `broke` raises the error and stops the big spinner. In a review you would probably let it through.

A screen receives only three kinds of event, so there is no need to guess which orders are dangerous: try them all. `everyState` starts from the first state, applies each event, and does the same from every new state it finds, until nothing new turns up. Because it goes breadth first, the path it records for each state is the shortest one.

Four flags allow 16 combinations. From an empty screen, these handlers reach eight of them, and Figure 3 shows how.

![Eight circles for the combinations of four flags that can be reached, joined by arrows named refresh, loaded and broke. Blank, loading, list, list refreshing and error are drawn plainly. Loading with error, list with error, and list with error and refreshing are shaded as contradictions](02-flag-map.svg)
<p align="center">Figure 3: What three careful handlers can reach. The shaded states contradict themselves</p>

The shortest story of a contradiction has two steps. The first request fails; the person taps "Try again". `isLoading` and `hasError` are now both true. Whether you see a spinner, an error page or both depends on which `if` the drawing code asks first, and that was never decided by anyone.

The next is three steps long: the list is there, a refresh starts, the refresh fails. `broke` stopped the big spinner, which was not turning, and forgot the small one, which was. That one turns until the next successful refresh.

The worst is harder to see in the picture. The state "list with error" can be reached by *loaded, broke*, where it means "the last refresh failed". It can also be reached by *broke, loaded*, where it means nothing at all: the loans arrived safely and `hasError` was never put back. The same four flags stand for two different histories. No drawing code can tell them apart, so whichever picture it draws is wrong for one of them.

You could repair the handlers, and each repair would be one line. The trouble is how the repairs scale. With *n* flags and *m* handlers there are *n* × *m* places where a line may be missing, here 12, and every new flag adds a place to each existing handler. With one enum, a new case makes the compiler list the places for you.

### Four promises, and their proof

`next` can be put through the same machine. This time there is something to check at every step. Four promises say what a person may rely on:

1. What is shown stays, until newer items replace it.
2. There is never a notice and a small spinner at the same time.
3. An answer with items always ends the waiting.
4. Only a refresh starts a spinner.

```swift
extension ScreenState: Hashable where Item: Hashable {}

/// Checks four promises on every transition out of every reachable state, and
/// names the ones that some transition breaks.
func brokenPromises(_ rule: (ScreenState<Int>, ScreenEvent<Int>) -> ScreenState<Int>) -> [String] {
    let events: [ScreenEvent<Int>] = [.refresh, .loaded([]), .loaded([1]), .loaded([1, 2]), .broke("x"), .broke("y")]
    var broken: Set<String> = []
    for (state, _) in everyState(from: .loading, events: events, step: rule) {
        for event in events {
            let after = rule(state, event)
            if case .showing(let before, _, _) = state {
                guard case .showing(let now, _, _) = after else { broken.insert("1. what is shown stays"); continue }
                if case .loaded = event {} else if now != before { broken.insert("1. what is shown stays") }
            }
            if case .showing(_, refreshing: true, let notice) = after, notice != nil {
                broken.insert("2. no notice beside a spinner")
            }
            if case .loaded(let items) = event, after != .showing(items, refreshing: false, notice: nil) {
                broken.insert("3. an answer always ends the waiting")
            }
            let waiting = { (s: ScreenState<Int>) -> Bool in
                if case .showing(_, let refreshing, _) = s { return refreshing }
                return s == .loading
            }
            if case .refresh = event {} else if waiting(after) { broken.insert("4. only a refresh starts a spinner") }
        }
    }
    return broken.sorted()
}
```

The function takes the rule as an argument, so it can judge any version of `next`. With events that carry no items, one item or two, and two different reasons, there are 15 reachable states and 90 transitions. `next` breaks none of the promises.

A check that never complains proves little, so plant faults and see whether it does. Each of these is a slip somebody could make in a hurry.

| The planted fault | What the check reports |
| --- | --- |
| Any failure goes to the error page | Promise 1 |
| A refresh keeps the old notice | Promise 2 |
| A failed refresh leaves the small spinner turning | Promises 2 and 4 |
| New items leave the spinner and the notice as they were | Promises 3 and 4 |

Is it fair to test with lists of at most two items when a reader may have 40 loans? Look at the first line of `next`. It works for *any* type of item, so it cannot open an item or behave differently for a long title. It never asks how many there are and never compares two of them. It only carries the array from one state to another. A function like that treats 40 loans exactly as it treats one, and the 15 states stand for all the others. The same is true of the reason: it is passed along and never read.

That is a good argument for writing such functions generically even when the app has only one kind of item. The narrower the view a function has of its data, the more a small test says about it. When someone later adds "if there are more than 20 items, show a hint" to `next`, the argument falls, and so should the change: that decision belongs to the screen.

## State goes down, events go up

Data moves in one direction. The person taps, an event goes to the model, a new state comes out, and the screen redraws. When something looks wrong, there is one place to look.

The screen never changes the state itself, not even "just to show the spinner quicker". If it did, there would be two writers, and the state would sometimes disagree with what the model believes. With one direction, the screen is a function of the state: give it the same state and it draws the same picture. That also makes screenshots in tests possible, because a test can hand the screen any state it likes.

## The app's own words

The repository speaks in the app's own types, not the server's. For the library, the central type is a loan.

### Swift
```swift
import Foundation

/// A borrowed book, in the app's own terms. It knows nothing of JSON or screens.
struct Loan: Equatable {
    let id: String
    let title: String
    let due: Date
    let renewals: Int            // times already renewed
    let reservedByOthers: Bool   // someone is waiting for this copy

    static let maxRenewals = 3

    /// The app's guess. The library's server has the final word.
    var mayRenew: Bool { renewals < Loan.maxRenewals && !reservedByOthers }
}

/// "Due today", "Due in 3 days", "2 days overdue". Counts calendar days in the
/// calendar's time zone, not blocks of 24 hours.
func dueLabel(due: Date, today: Date, calendar: Calendar) -> String {
    let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: today),
                                       to: calendar.startOfDay(for: due)).day ?? 0
    switch days {
    case 0: return "Due today"
    case 1: return "Due tomorrow"
    case 2...: return "Due in \(days) days"
    case -1: return "1 day overdue"
    default: return "\(-days) days overdue"
    }
}
```

`mayRenew` repeats a rule the server enforces. That is deliberate: it lets the screen grey out the button instead of letting the person tap and be refused. But the comment says who decides. If the library changes its limit to five, the server is right and the app is merely cautious until it is updated.

`dueLabel` looks too simple to need care, and that is where bugs hide. The obvious version divides the seconds between now and the due date by 86,400. At 23:30 on Saturday 28 March 2026, a book due on Monday 30 March is 24.5 hours away on the clock, but the clocks in London go forward that night, so only 23.5 real hours remain. Dividing gives 0, and the screen says "Due today" on the Saturday. Counting calendar days from midnight to midnight, as the function does, gives "Due in 2 days", which is what a person means. The time zone comes from the `calendar` argument, so the library can use its own zone even for a reader on holiday abroad.

This is why formatting lives in the screen model's world, in plain functions, rather than in the view. It is logic with edge cases, and logic deserves tests.

## The repository

A *repository* is the one place that knows where data lives. For the loans screen it has two sources: a copy on the device, which is fast and may be old, and the server, which is slow and may be unreachable. The screen model asks for loans and gets them, first from the device and then from the server, without knowing which is which except for a label.

First, the server's shape. It is decoded into a *data transfer object*, a type that mirrors the JSON exactly, and then mapped into a `Loan`. Keeping the two apart is what stops a renamed field from reaching twelve screens.

### Swift
```swift
/// The server's shape. Names and types follow the API, not the app, and every
/// field is optional here so that the mapping below decides what is required.
struct LoanDTO: Decodable {
    let loanId: String?
    let title: String?
    let dueDate: String?          // "2026-03-30", a day in the library's time zone
    let renewCount: Int?
    let holdQueue: Int?

    enum CodingKeys: String, CodingKey {
        case loanId = "loan_id", title, dueDate = "due_date"
        case renewCount = "renew_count", holdQueue = "hold_queue"
    }

    /// Nil when the record makes no sense, so one bad loan does not hide the rest.
    func toLoan(calendar: Calendar) -> Loan? {
        guard let loanId, let title, let dueDate else { return nil }
        let parts = dueDate.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3,
              let due = calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])),
              calendar.component(.day, from: due) == parts[2]      // rejects "2026-02-31"
        else { return nil }
        return Loan(id: loanId, title: title, due: due,
                    renewals: renewCount ?? 0, reservedByOthers: (holdQueue ?? 0) > 0)
    }
}

struct LoanListDTO: Decodable {
    let loans: [LoanDTO]
}

func decodeLoans(_ data: Data, calendar: Calendar) throws -> [Loan] {
    try JSONDecoder().decode(LoanListDTO.self, from: data).loans.compactMap { $0.toLoan(calendar: calendar) }
}
```

Three details are worth a second look. Every field of the DTO is optional, so a loan with no title does not make the whole list fail to decode; the mapping drops just that loan. The date check catches a subtle trap: `Calendar` quietly turns 31 February into 3 March, so the code checks that the day it got back is the day it asked for. (It is not airtight: a month of 13 becomes January of the next year with the same day, and passes. The form for ringed birds later in this chapter compares all three parts.) And fields the app does not know, such as a `branch` the server adds next year, are ignored by the decoder, which is exactly what an old app should do. Chapter 3 goes further, with lists that mix kinds of item the app has never seen.

Now the repository itself, with the two places data can come from hidden behind small protocols.

### Swift
```swift
enum Freshness: Equatable { case stored, fresh }

enum RenewResult: Equatable {
    case renewed(Loan)
    case refused(String)    // the library said no, and why
    case unknown            // no clear answer; the renewal may or may not have happened
}

/// What screen models may ask for, in the app's own words.
protocol LoanRepository {
    /// Delivers what is stored on the device at once, if anything, then what the
    /// server says. Calls `failed` if the server could not be asked.
    func loans(deliver: @escaping ([Loan], Freshness) -> Void, failed: @escaping (String) -> Void)
    func renew(_ id: String, done: @escaping (RenewResult) -> Void)
}

protocol LoanStore: AnyObject {
    var saved: [Loan]? { get set }
}

enum ServerError: Error, Equatable {
    case unreachable
    case refused(String)
}

protocol LibraryServer {
    func fetchLoans(done: @escaping (Result<Data, ServerError>) -> Void)
    func renew(_ id: String, done: @escaping (Result<Data, ServerError>) -> Void)
}

/// The only code that knows both where loans are kept and where they come from.
final class CachedLoanRepository: LoanRepository {
    private let store: LoanStore
    private let server: LibraryServer
    private let calendar: Calendar

    init(store: LoanStore, server: LibraryServer, calendar: Calendar) {
        self.store = store
        self.server = server
        self.calendar = calendar
    }

    func loans(deliver: @escaping ([Loan], Freshness) -> Void, failed: @escaping (String) -> Void) {
        if let saved = store.saved { deliver(saved, .stored) }
        server.fetchLoans { [store, calendar] result in
            switch result {
            case .success(let data):
                guard let fresh = try? decodeLoans(data, calendar: calendar) else {
                    failed("The library sent something this version cannot read.")
                    return
                }
                store.saved = fresh
                deliver(fresh, .fresh)
            case .failure(.unreachable):
                failed("Can't reach the library.")
            case .failure(.refused(let reason)):
                failed(reason)
            }
        }
    }

    func renew(_ id: String, done: @escaping (RenewResult) -> Void) {
        server.renew(id) { [store, calendar] result in
            switch result {
            case .success(let data):
                guard let loan = (try? decodeLoans(data, calendar: calendar))?.first(where: { $0.id == id }) else {
                    done(.unknown)
                    return
                }
                store.saved = store.saved?.map { $0.id == id ? loan : $0 }
                done(.renewed(loan))
            case .failure(.unreachable):
                done(.unknown)
            case .failure(.refused(let reason)):
                done(.refused(reason))
            }
        }
    }
}

final class MemoryLoanStore: LoanStore {
    var saved: [Loan]?
}
```

The pattern in `loans` is often called *stale while revalidate*: hand over the stored copy at once, then fetch, save and hand over the fresh one. On a good day, the person sees their loans instantly and the list updates a moment later, usually with no visible change. On a bad day, in a lift, they still see their loans, with a notice that they could not be refreshed.

Two choices here protect the person. A response that cannot be decoded, such as a hotel Wi-Fi sign-in page, never overwrites the stored copy; it becomes a failure. And `RenewResult` has a case called `unknown` rather than "network error". If the connection drops after the request was sent, the library may well have renewed the book. The honest answer is "we don't know", and the app should say so rather than claim failure.

The callbacks keep the code runnable anywhere. In an app you would more likely write `func loans() async throws -> [Loan]`, or return a stream of values for the stored-then-fresh pair. The shape of the logic is the same, and "Layers that wait for each other" shows it.

### When nothing is not nothing

`decodeLoans` has a weakness that no test of a good answer will reveal. It drops what it cannot read, and tells nobody.

Dropping one odd record out of 40 is right. Now let the server change the format of every date. Each record on its own is "one bad loan", each is dropped, and the function returns an empty array without an error. The repository saves the empty array over the good copy. The screen says "You have no books on loan", in friendly type, with a picture of a shelf. A reader with six books at home believes it.

There is a second hole next to the first. Making every field optional protects against a field that is *missing*. It does not protect against one of the wrong *type*. If a single record says `"renew_count": "2"`, with quotation marks, decoding that record throws, and the exception carries the entire list away with it.

```swift
/// Decodes a value, or remembers that it could not. One odd record then cannot
/// take the whole list down with it.
struct Attempt<Value: Decodable>: Decodable {
    let value: Value?
    init(from decoder: Decoder) throws { value = try? Value(from: decoder) }
}

/// What came out of an answer: the loans that could be read, and for each of
/// the others the reason, naming fields and never their contents.
struct LoanReading: Equatable {
    var loans: [Loan] = []
    var skipped: [String] = []

    /// An answer full of records of which none can be read is not an empty list.
    var isBelievable: Bool { skipped.isEmpty || !loans.isEmpty }
}

func readLoans(_ data: Data, calendar: Calendar) throws -> LoanReading {
    struct Envelope: Decodable { let loans: [Attempt<LoanDTO>] }
    var reading = LoanReading()
    for record in try JSONDecoder().decode(Envelope.self, from: data).loans {
        if let loan = record.value?.toLoan(calendar: calendar) {
            reading.loans.append(loan)
        } else if let raw = record.value {
            reading.skipped.append(raw.loanId == nil ? "no loan_id" : raw.title == nil ? "no title"
                                   : raw.dueDate == nil ? "no due_date" : "due_date not understood")
        } else {
            reading.skipped.append("a field has the wrong type")
        }
    }
    return reading
}
```

`Attempt` closes the second hole. The failure is caught inside the element, so the decoder moves on to the next one and only that record is lost. `LoanReading` closes the first, because it returns the losses beside the loans. Give it five records, of which one is good, one has no title, one has a number in quotation marks, one has an unexpected date and one is just the number 7, and the old function throws while the new one returns one loan and four reasons.

What should the repository do with the reasons? Three cases, and three answers.

| Records read | Records skipped | What it means | What the app does |
| --- | --- | --- | --- |
| Some | None | A normal day | Show them |
| Some | Some | A few odd records | Show what there is, with a line saying "1 loan could not be shown", and report the reasons |
| None | Some | The format has changed, or this is not our server | Treat it as a failure: keep the stored copy and say so |

`isBelievable` separates the last row from the first two. It is deliberately modest. A stricter rule, such as "refuse if more than a tenth is unreadable", needs a number that somebody has to choose and defend. "All of it unreadable" needs none.

A reader who really has no loans gets an empty list with nothing skipped, which is believable. And the line on the screen matters more than it looks: a reader who sees four books and "1 loan could not be shown" will ring the library. One who sees four books will take four books back.

The reasons name fields and never contents. "due_date not understood" can go into a report that a developer reads. The title of the book cannot, because what somebody borrows from a library is their own business. A later section returns to that.

## Whose words are these?

`CachedLoanRepository` contains a shortcut that will hurt later. When something fails, it hands up a sentence: "Can't reach the library." The sentence is good. The trouble is who wrote it. The lowest layer has decided what the highest layer will say, in English, in one length, for a screen it knows nothing about.

It shows as soon as there is a second reader of the same failure. The widget has room for three words. The screen that renews all loans wants "Two were not checked" and no sentence about the network. The Polish version needs the text in Polish. And the model may want to *do* something that depends on the cause: offer "Sign in" in one case and "Try again" in another. Having only a sentence, it starts to compare strings, and then somebody corrects a comma.

A failure should cross each boundary in the language of the layer that receives it. Follow one bad evening from the bottom up.

| Layer | What it knows | What it passes on |
| --- | --- | --- |
| Networking client | Connection open, status 503, `Retry-After: 120`, body is a web page | Those facts |
| Repository | The library's servers are overloaded or being repaired | `notNow(tryAfter: 120)` |
| Screen model | There are four stored loans on screen, from 9:10 this morning | Keep them, add a notice, allow a refresh in two minutes |
| Phrases | The reader uses the app in Polish | One sentence, and a shorter one for the widget |
| Screen | The notice goes under the title bar and is read aloud once | Pixels and speech |

The repository's word for the problem is an ordinary enum, and one function turns the wire's facts into it.

```swift
/// Why the library could not do something, in the app's terms and in no human
/// language. Whoever draws the screen turns it into words.
enum LibraryFault: Equatable {
    case noConnection
    case notNow(tryAfter: Int?)      // seconds, if the library said
    case signInAgain
    case appTooOld
    case unreadable
    case refused(code: String)       // the library's own reason, such as "reserved"
}

/// The one function that knows what the server's numbers mean. Nil is success.
func fault(status: Int?, isJSON: Bool, retryAfter: Int? = nil, code: String? = nil) -> LibraryFault? {
    guard let status else { return .noConnection }
    guard isJSON else { return (200..<300).contains(status) ? .noConnection : .notNow(tryAfter: retryAfter) }
    switch status {
    case 200..<300: return nil
    case 401: return .signInAgain
    case 409, 422: return .refused(code: code ?? "unknown")
    case 426: return .appTooOld
    case 429, 500...: return .notNow(tryAfter: retryAfter)
    default: return .unreadable
    }
}
```

Look at the `isJSON` line. A page that is not JSON with a success status is almost never the library: it is the hotel's sign-in page or a café's. So it counts as having no connection, which is what the reader would say. A page that is not JSON with status 503 may well be the library's own load balancer explaining that it is busy. The same content type leads to two different conclusions, and only this layer has both facts in hand to draw them.

`refused` carries a code, "reserved" or "limit_reached", rather than the server's sentence. If the server's text were shown as it comes, a member of the server team fixing a typo would be editing the app's screen, in every language at once and without knowing it.

How many cases should there be? One for each thing the app does differently. A 500 and a 503 lead to the same behaviour here, so they share a case. If the app offered to ring the reader back after a 503, they would part. Twelve finely named errors that all end in "Something went wrong" are twelve chances to forget one in a `switch`.

### The same trouble with dates

`dueLabel` has the same fault in miniature. It counts days, which is a rule, and builds an English sentence, which is a phrase, in one breath. To add Polish, somebody would copy the function, and with it the counting that was so easy to get wrong. The cut goes between the two.

```swift
/// How far away a due date is, before it is put into anybody's language.
enum Due: Equatable {
    case today, tomorrow
    case ahead(days: Int)
    case overdue(days: Int)
}

func dueIn(_ due: Date, today: Date, calendar: Calendar) -> Due {
    let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: today),
                                       to: calendar.startOfDay(for: due)).day ?? 0
    return days == 0 ? .today : days == 1 ? .tomorrow : days > 0 ? .ahead(days: days) : .overdue(days: -days)
}

func inEnglish(_ due: Due) -> String {
    switch due {
    case .today: return "Due today"
    case .tomorrow: return "Due tomorrow"
    case .ahead(let days): return "Due in \(days) days"
    case .overdue(let days): return days == 1 ? "1 day overdue" : "\(days) days overdue"
    }
}

/// Polish has three forms for whole numbers: 1 książka, 2 książki, 5 książek.
func booksInPolish(_ n: Int) -> String {
    let last = n % 10, lastTwo = n % 100
    if n == 1 { return "1 książka" }
    return (2...4).contains(last) && !(12...14).contains(lastTwo) ? "\(n) książki" : "\(n) książek"
}
```

`dueIn` holds the arithmetic with its edge cases and is written once. `inEnglish` holds words and no arithmetic. `inEnglish(dueIn(...))` gives the same text as `dueLabel` for every date, which a test checks for four years of days, so `dueLabel` can stay for the English-only version of this chapter.

`booksInPolish` is there because of a common shortcut, `count == 1 ? "book" : "books"`. That is English grammar dressed as a rule. The Unicode project publishes plural rules for more than two hundred languages and regional variants, with up to six forms each. Polish needs three for whole numbers. One book is *książka*. Numbers ending in 2, 3 or 4 take *książki*, except those ending in 12, 13 or 14, which take *książek* like everything else. So 22 books and 25 books need different words, and so do 2 and 12. Arabic uses all six forms.

You should not write such functions by hand for a real app. Both platforms read these rules for you if the phrase is stored as a translatable text with a count in it. The function is here to show what that machinery needs: the *number*. A repository that hands up "5 books" has made it impossible.

There is one more reason to pass facts instead of phrases, and it concerns time. "Due tomorrow" is true for at most a day. A fact, due on 5 May, stays true. One of the bad weeks later in this chapter began with a sentence that was stored.

## The screen model in full

The model joins everything: it receives actions, asks the repository, and turns loans into rows that the screen can draw without thinking.

### Swift
```swift
/// One line of the list, ready to draw. Every string is already formatted.
struct LoanRow: Equatable {
    let id: String
    let title: String
    let due: String
    let overdue: Bool
    let canRenew: Bool
    let renewing: Bool
}

enum LoansAction {
    case appeared
    case pulledToRefresh
    case renewTapped(String)
    case messageShown
}

final class LoansModel {
    private(set) var state: ScreenState<LoanRow> = .loading { didSet { onChange?() } }
    private(set) var message: String? { didSet { onChange?() } }
    var onChange: (() -> Void)?

    private let repository: LoanRepository
    private let calendar: Calendar
    private let now: () -> Date
    private var loans: [Loan] = []
    private var renewing: Set<String> = []
    private var generation = 0

    init(repository: LoanRepository, calendar: Calendar, now: @escaping () -> Date) {
        self.repository = repository
        self.calendar = calendar
        self.now = now
    }

    func send(_ action: LoansAction) {
        switch action {
        case .appeared, .pulledToRefresh: refresh()
        case .renewTapped(let id): renew(id)
        case .messageShown: message = nil
        }
    }

    private func refresh() {
        generation += 1
        let asked = generation
        state = next(state, .refresh)
        repository.loans(deliver: { [weak self] loans, freshness in
            guard let self, asked == self.generation else { return }   // answer to an older refresh
            self.loans = loans
            let shown = next(self.state, .loaded(self.rows()))
            self.state = freshness == .stored ? next(shown, .refresh) : shown
        }, failed: { [weak self] reason in
            guard let self, asked == self.generation else { return }
            self.state = next(self.state, .broke(reason))
        })
    }

    private func renew(_ id: String) {
        guard let loan = loans.first(where: { $0.id == id }), loan.mayRenew,
              !renewing.contains(id) else { return }
        renewing.insert(id)
        redraw()
        repository.renew(id) { [weak self] result in
            guard let self else { return }
            self.renewing.remove(id)
            switch result {
            case .renewed(let fresh):
                self.loans = self.loans.map { $0.id == id ? fresh : $0 }
                self.message = "Renewed. " + dueLabel(due: fresh.due, today: self.now(), calendar: self.calendar) + "."
            case .refused(let reason):
                self.message = reason
            case .unknown:
                self.message = "Couldn't confirm the renewal. Pull down to check."
            }
            self.redraw()
        }
    }

    /// Rows are worked out from the loans, never edited by hand.
    private func rows() -> [LoanRow] {
        let today = calendar.startOfDay(for: now())
        return loans.sorted { ($0.due, $0.title) < ($1.due, $1.title) }.map { loan in
            LoanRow(id: loan.id, title: loan.title,
                    due: dueLabel(due: loan.due, today: today, calendar: calendar),
                    overdue: loan.due < today,
                    canRenew: loan.mayRenew,
                    renewing: renewing.contains(loan.id))
        }
    }

    private func redraw() {
        guard case .showing(_, let refreshing, let notice) = state else { return }
        state = .showing(rows(), refreshing: refreshing, notice: notice)
    }
}
```

Walk through it from the top.

**`state` and `onChange`.** The screen reads `state` and is told when it changes. In a SwiftUI app, an observable model would play the part of `onChange`; the model itself would not change.

**`send`.** Every action comes through one door. Reading this `switch` tells you everything the screen can ask for.

**`refresh` reuses `next`.** The model does not invent its own transitions; it feeds events to the pure function. Stored loans are shown as `loaded` and then put straight back into `refreshing`, because the server has not answered yet. The person sees the list with a small spinner, which is the truth.

**The `generation` number** is explained in the section on stale answers below.

**`rows` derives, `redraw` repeats.** The model keeps two sources of truth, `loans` from the repository and `renewing` for requests in flight, and works the rows out from them every time. It never edits a row in place. If it did, a refresh that arrived during a renewal would replace the rows and lose the spinner. Because the spinner is derived from `renewing`, it survives any number of refreshes.

**`renew` guards before acting.** A second tap on the same row while the first renewal is in flight does nothing, and so does a tap on a loan that may not be renewed. When the answer comes, the row is rebuilt from the fresh loan, and because rows are sorted by due date, the renewed book moves down the list to its new place.

**`message` is a one-off.** "Renewed. Due in 17 days." should appear once, as a short banner, and not come back when the screen redraws. The model holds it as state, the screen shows it, and then sends `messageShown` to clear it. This sounds fussy, but the alternative, firing a "show banner" event at a screen that might not be listening, loses messages whenever the screen is being rebuilt. Navigation requests can work the same way.

Figure 4 follows a renewal through every layer.

![A sequence diagram: the screen sends renewTapped to the model, the model shows a spinner and asks the repository, which calls the server, saves the renewed loan in the store and returns it, and the model sends a new state to the screen](02-renew-sequence.svg)
<p align="center">Figure 4: One renewal, from tap to new due date</p>

## Stale answers

The person pulls to refresh, and pulls again a second later because nothing seemed to happen. Two requests are in flight. The network does not promise to answer them in order. If the first, older answer arrives last, it overwrites the newer one, and the screen shows yesterday's due dates.

The model numbers each refresh. `generation` goes up on every refresh, and each callback remembers the number it was created with. An answer whose number is not the current one is ignored.

| Moment | `generation` | What arrives | Accepted? |
| --- | --- | --- | --- |
| First pull | 1 | | |
| Second pull | 2 | | |
| | 2 | Answer to pull 2: due 19 May | Yes |
| | 2 | Answer to pull 1: due 5 May | No, 1 ≠ 2 |

The test below plays exactly that story. It uses a fake repository that records each request and lets the test answer them in any order, which a real network would only do by luck.

### Swift
```swift
/// A repository for tests. It records each request and lets the test decide
/// when, and in what order, the answers arrive.
final class FakeLoanRepository: LoanRepository {
    var stored: [Loan]?
    private(set) var loads: [(deliver: ([Loan], Freshness) -> Void, failed: (String) -> Void)] = []
    private(set) var renewals: [(id: String, done: (RenewResult) -> Void)] = []

    func loans(deliver: @escaping ([Loan], Freshness) -> Void, failed: @escaping (String) -> Void) {
        if let stored { deliver(stored, .stored) }
        loads.append((deliver, failed))
    }

    func renew(_ id: String, done: @escaping (RenewResult) -> Void) {
        renewals.append((id, done))
    }
}

/// Two pulls in quick succession, answered in the wrong order. The older answer
/// must not replace the newer one.
func lateAnswerIsIgnored() -> Bool {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/London")!
    let day = { (d: Int) in calendar.date(from: DateComponents(year: 2026, month: 5, day: d))! }
    let repo = FakeLoanRepository()
    let model = LoansModel(repository: repo, calendar: calendar, now: { day(4) })
    let old = Loan(id: "a", title: "Old news", due: day(5), renewals: 0, reservedByOthers: false)
    let new = Loan(id: "a", title: "Old news", due: day(19), renewals: 1, reservedByOthers: false)

    model.send(.pulledToRefresh)          // first pull
    model.send(.pulledToRefresh)          // second pull, before the first is answered
    repo.loads[1].deliver([new], .fresh)  // the second answer arrives first
    repo.loads[0].deliver([old], .fresh)  // then the first, late

    guard case .showing(let rows, refreshing: false, notice: nil) = model.state else { return false }
    return rows.map(\.due) == ["Due in 15 days"]
}
```

Remove the `asked == self.generation` check from the model and this test fails: the screen says "Due tomorrow". The `[weak self]` in the callbacks covers the other kind of late answer, one that arrives after the person has left the screen. The model has been released, `self` is `nil`, and the answer is dropped instead of keeping a dead screen alive in memory. Cancelling the request as well saves the battery the work of receiving it; Chapter 3 covers cancellation.

## The bug that is still there

The model above numbers its refreshes, guards its buttons and has a test for late answers. It still shows wrong due dates now and then. The way to find out how is to ask what the numbers do *not* cover. They order refreshes among themselves. Nothing orders a refresh against a renewal.

Halina, a reader, pulls to refresh. The library's server reads her list from its database: *Old News*, due 5 May. The answer is slow, because it passes through a train tunnel. Meanwhile she taps Renew. That request goes through quickly, the library sets the date to 19 May, and the row says so. Then the list arrives, from before the renewal. It is the answer to the newest refresh, so `generation` lets it in, and the row goes back to 5 May. The store on the phone is overwritten as well, so the wrong date is still there the next morning.

![Timeline of phone and library. The phone asks for the list and the library reads it with 5 May. The phone then asks for a renewal, which is confirmed as 19 May. The older list arrives last and the row returns to 5 May. A second version numbers both and ignores the old date](02-renewal-lost.svg)
<p align="center">Figure 5: A question overtaken by a change. Every single step is correct</p>

What does Halina do now? She renews again, and it works, and she has used two of her three renewals on one book. Or she believes the row and takes the book back two weeks early. Neither will appear in a crash report.

### Counting the orders

How often can this go wrong? The two requests have six moments between them: asking for the list, the library reading it, the list arriving, and the same three for the renewal. Each request's own three moments keep their order. The two sets can interleave in $\binom{6}{3} = 20$ ways. That is few enough to play them all.

The cure is to give both kinds of request a number from *one* counter, and to keep it in one place that owns the loans. I call it a shelf.

```swift
/// The one place in the app that holds the loans. Screens watch it and keep no
/// copy. Questions and confirmed changes draw their numbers from one counter,
/// so the answer to an older question can never undo a newer change.
final class LoanShelf {
    private(set) var loans: [Loan] = []
    private var counter = 0
    private var lastList = 0                       // the number of the newest list accepted
    private var changed: [String: Int] = [:]       // loan id: the number of its last confirmed change
    private var watchers: [Int: ([Loan]) -> Void] = [:]

    /// Tells `tell` about the loans now and after every change. Call the
    /// returned function to stop.
    func watch(_ tell: @escaping ([Loan]) -> Void) -> () -> Void {
        counter += 1
        let me = counter
        watchers[me] = tell
        tell(loans)
        return { [weak self] in self?.watchers[me] = nil }
    }

    /// Take a ticket when asking for the list, and hand it in with the answer.
    func ticket() -> Int {
        counter += 1
        return counter
    }

    func received(_ list: [Loan], ticket: Int) {
        guard ticket > lastList else { return }                         // a newer list is already here
        lastList = ticket
        let newer = { (id: String) in self.changed[id, default: 0] > ticket }
        let kept = loans.filter { newer($0.id) }                        // confirmed after the question
        store(list.filter { !newer($0.id) } + kept)
        changed = changed.filter { $0.value > ticket }                  // settled by this list
    }

    /// The library confirmed a renewal, or lent a new book.
    func confirmed(_ loan: Loan) {
        change(loan.id)
        store(loans.filter { $0.id != loan.id } + [loan])
    }

    /// The library confirmed that a book is back.
    func returned(_ id: String) {
        change(id)
        store(loans.filter { $0.id != id })
    }

    private func change(_ id: String) {
        counter += 1
        changed[id] = counter
    }

    private func store(_ new: [Loan]) {
        let sorted = new.sorted { ($0.due, $0.id) < ($1.due, $1.id) }
        guard sorted != loans else { return }
        loans = sorted
        watchers.values.forEach { $0(sorted) }
    }
}
```

A screen that wants the list takes a ticket when it asks and hands the ticket in with the answer. Every confirmed change is stamped with the next number. When a list arrives, each loan is judged by itself: if the loan was changed after the ticket was taken, the shelf keeps its own version, otherwise the list's. Three situations come out right without further code. A renewed loan keeps its new date. A book returned while the list was on its way does not come back to life, because its stamp is newer and the shelf has no version of it to keep. A book borrowed at the desk in the meantime stays, although the old list has never heard of it.

The stamps do not pile up either. A list that is accepted settles every change made before it was asked for, so those stamps are thrown away.

Now play all 20 orders, once with a plain variable that takes whatever arrives and once with the shelf.

```swift
/// The six moments of one refresh and one renewal that overlap.
enum Moment: String, CaseIterable {
    case askList, libraryReadsList, listArrives
    case askRenewal, libraryRenews, renewalArrives
}

/// Every order in which the six moments can happen: a question is always asked,
/// then dealt with, then answered, but the two may interleave in any way.
func everyOrder() -> [[Moment]] {
    func mix(_ a: [Moment], _ b: [Moment]) -> [[Moment]] {
        if a.isEmpty || b.isEmpty { return [a + b] }
        return mix(Array(a.dropFirst()), b).map { [a[0]] + $0 } + mix(a, Array(b.dropFirst())).map { [b[0]] + $0 }
    }
    return mix([.askList, .libraryReadsList, .listArrives], [.askRenewal, .libraryRenews, .renewalArrives])
}

/// Plays one order. True if the phone ends up showing the date the library holds.
func endsRight(_ order: [Moment], old: Loan, renewed: Loan, numbered: Bool) -> Bool {
    let shelf = LoanShelf()
    shelf.received([old], ticket: shelf.ticket())
    var plain = [old]                              // what a phone without numbers would hold
    var library = old, answer = old, ticket = 0
    for moment in order {
        switch moment {
        case .askList: ticket = shelf.ticket()
        case .libraryReadsList: answer = library
        case .listArrives:
            shelf.received([answer], ticket: ticket)
            plain = [answer]
        case .askRenewal: break
        case .libraryRenews: library = renewed
        case .renewalArrives:
            shelf.confirmed(renewed)
            plain = [renewed]
        }
    }
    return (numbered ? shelf.loans : plain) == [library]
}
```

| How the phone treats answers | Orders that end with the wrong date |
| --- | --- |
| Each answer replaces what was there | 3 of 20 |
| One counter for questions and changes | 0 of 20 |

In all three bad orders the library reads the list before it renews the book, and the list arrives after the renewal's answer. The only thing that varies is where the tap falls: after the library has read the list, just before that, or even before the list was asked for. Three in twenty is not the chance of its happening to Halina, since the orders are not equally likely. On fast Wi-Fi they are rare. On a phone that is changing between Wi-Fi and a mobile network they are common, and that is where people pull to refresh.

### The model does not change

Here is the reward for the layers. The fix lives entirely in a repository that keeps the same protocol. `LoansModel` is not touched.

```swift
/// The same promises to the screen models as before, kept with one shelf that
/// every screen shares.
final class ShelfLoanRepository: LoanRepository {
    let shelf: LoanShelf
    private let store: LoanStore
    private let server: LibraryServer
    private let calendar: Calendar

    init(shelf: LoanShelf, store: LoanStore, server: LibraryServer, calendar: Calendar) {
        self.shelf = shelf
        self.store = store
        self.server = server
        self.calendar = calendar
    }

    func loans(deliver: @escaping ([Loan], Freshness) -> Void, failed: @escaping (String) -> Void) {
        let ticket = shelf.ticket()
        if let saved = store.saved { deliver(saved, .stored) }
        server.fetchLoans { [shelf, store, calendar] result in
            switch result {
            case .success(let data):
                guard let reading = try? readLoans(data, calendar: calendar), reading.isBelievable else {
                    failed("The library sent something this version cannot read.")
                    return
                }
                shelf.received(reading.loans, ticket: ticket)
                store.saved = shelf.loans
                deliver(shelf.loans, .fresh)
            case .failure(.unreachable): failed("Can't reach the library.")
            case .failure(.refused(let reason)): failed(reason)
            }
        }
    }

    func renew(_ id: String, done: @escaping (RenewResult) -> Void) {
        server.renew(id) { [shelf, store, calendar] result in
            switch result {
            case .success(let data):
                guard let loan = (try? readLoans(data, calendar: calendar))?.loans.first(where: { $0.id == id }) else {
                    done(.unknown)
                    return
                }
                shelf.confirmed(loan)
                store.saved = shelf.loans
                done(.renewed(loan))
            case .failure(.unreachable): done(.unknown)
            case .failure(.refused(let reason)): done(.refused(reason))
            }
        }
    }
}

/// A library for tests. It keeps every request until the test answers it, in
/// whatever order the test likes.
final class ScriptedLibrary: LibraryServer {
    private(set) var lists: [(Result<Data, ServerError>) -> Void] = []
    private(set) var renewals: [(id: String, done: (Result<Data, ServerError>) -> Void)] = []
    func fetchLoans(done: @escaping (Result<Data, ServerError>) -> Void) { lists.append(done) }
    func renew(_ id: String, done: @escaping (Result<Data, ServerError>) -> Void) { renewals.append((id, done)) }

    static func answer(_ id: String, due: String, renewals: Int = 0) -> Result<Data, ServerError> {
        .success(Data(#"{"loans":[{"loan_id":"\#(id)","title":"Old News","due_date":"\#(due)","renew_count":\#(renewals)}]}"#.utf8))
    }
}

/// A list is asked for, the book is renewed, and the older list arrives last.
/// Returns what the row says at the end.
func rowAfterLateList(_ make: (LoanStore, LibraryServer, Calendar) -> LoanRepository) -> String {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/London")!
    let today = calendar.date(from: DateComponents(year: 2026, month: 5, day: 4))!
    let library = ScriptedLibrary()
    let model = LoansModel(repository: make(MemoryLoanStore(), library, calendar), calendar: calendar, now: { today })
    model.send(.appeared)
    library.lists[0](ScriptedLibrary.answer("b7", due: "2026-05-05"))
    model.send(.pulledToRefresh)                                              // the library reads its list now
    model.send(.renewTapped("b7"))
    library.renewals[0].done(ScriptedLibrary.answer("b7", due: "2026-05-19", renewals: 1))
    library.lists[1](ScriptedLibrary.answer("b7", due: "2026-05-05"))         // and its answer comes last
    guard case .showing(let rows, _, _) = model.state else { return "nothing" }
    return rows.map(\.due).joined()
}
```

`rowAfterLateList` plays Halina's evening with whichever repository it is given. With `CachedLoanRepository` the row ends as "Due tomorrow". With `ShelfLoanRepository` it ends as "Due in 15 days". Notice too that the new repository reads answers with `readLoans`, so the two holes of the earlier section are closed in the same place.

One case remains open, and it should be said. Suppose the library reads the list *after* it renewed the book, and a member of staff also changed the date to 12 May in between. The shelf keeps 19 May from the renewal, because its stamp is newer than the ticket, and the list's 12 May is ignored until the next refresh. A counter on the phone can order what the phone has seen. It cannot order what happened at the library. For that, the server would have to number its own changes and send a version with every loan. The library's staff change dates a few times a week, so the phone's counter is enough here. Chapter 4 deals with data that several people change all day.

### Three readers of one shelf

The loans screen is not alone. The details screen shows one loan, with its own Renew button. The first tab carries a badge with the number of books due within two days. Suppose each keeps its own copy.

![Two arrangements of a list, a details screen and a badge. On the left each holds a copy, and after a renewal on the details screen the list still says 5 May and the badge still counts it. On the right all three watch one shelf and agree](02-one-shelf.svg)
<p align="center">Figure 6: A renewal made on the details screen, with three copies and with one shelf</p>

On the left of Figure 6 the details screen knows that the book was renewed and the other two do not. The usual repair is for the details screen to tell the list. Then the list should tell the badge, and the widget should be told by whoever comes last. With *n* places that show loans there are up to *n* × (*n* − 1) such messages to remember: 6 for three places and 20 for five.

On the right nobody tells anybody. A renewal goes to the repository, the repository tells the shelf, and the shelf tells everyone who watches. The number of connections equals the number of watchers, and a new screen adds one.

`watch` returns a function that stops the watching. Keep it, and call it when the model goes away. The shelf outlives every screen, so a watcher that is never removed goes on being told about loans for as long as the app runs. The next section is about exactly that kind of leftover.

A shelf is also a temptation. Once there is a place that everyone can reach, other things move in: the chosen filter, whether the banner has been shown, the text in the search field. Keep them out. The test is whether two screens would be *wrong* if they disagreed about the value. If two screens disagree about a due date, one of them is wrong. If two screens have different filters, each is right.

## Who keeps whom alive

Every object in the design is held in memory by something. The screen holds its model, because it reads the state. The model holds the repository, because it asks it for things. Those holds point downwards, like the knowledge in the three layers. Trouble starts when one points up.

Swift frees an object when the last *strong* reference to it goes. Two objects that hold each other strongly keep each other alive with nobody else interested in them. Here is the easiest way to build such a circle by accident: the screen gives its model a closure to call after each change, and the closure mentions the screen.

```swift
/// Stands in for a screen: it owns its model and is told when to draw.
final class LoansScreen {
    let model: LoansModel
    private(set) var drawings = 0

    init(model: LoansModel, holdingBack: Bool) {
        self.model = model
        if holdingBack {
            model.onChange = { self.drawings += 1 }                  // the model now owns the screen
        } else {
            model.onChange = { [weak self] in self?.drawings += 1 }
        }
    }
}

/// Opens and closes the loans screen `visits` times and counts the models that
/// are still in memory afterwards.
func modelsLeftAlive(after visits: Int, holdingBack: Bool) -> Int {
    struct Weakly { weak var model: LoansModel? }
    let repository = FakeLoanRepository()
    var seen: [Weakly] = []
    for _ in 0..<max(0, visits) {
        let screen = LoansScreen(model: LoansModel(repository: repository, calendar: Calendar(identifier: .gregorian),
                                                   now: { Date() }), holdingBack: holdingBack)
        screen.model.send(.appeared)
        repository.loads.last?.deliver([], .fresh)
        seen.append(Weakly(model: screen.model))
    }                                                                // the screen is closed here
    return seen.filter { $0.model != nil }.count
}

/// Taps Renew, leaves the screen, and lets the library answer afterwards.
/// Returns whether the model is gone and what the stored copy says.
func leaveDuringRenewal() -> (modelIsGone: Bool, storedRenewals: Int?) {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/London")!
    let store = MemoryLoanStore(), library = ScriptedLibrary()
    let repository = CachedLoanRepository(store: store, server: library, calendar: calendar)
    let today = calendar.date(from: DateComponents(year: 2026, month: 5, day: 4))!
    weak var watched: LoansModel?
    do {
        let model = LoansModel(repository: repository, calendar: calendar, now: { today })
        watched = model
        model.send(.appeared)
        library.lists[0](ScriptedLibrary.answer("b7", due: "2026-05-05"))
        model.send(.renewTapped("b7"))
    }
    let gone = watched == nil
    library.renewals[0].done(ScriptedLibrary.answer("b7", due: "2026-05-19", renewals: 1))
    return (gone, store.saved?.first?.renewals)
}
```

`modelsLeftAlive` opens the loans screen 25 times and closes it 25 times. With `holdingBack` true, 25 models are still in memory at the end. With `[weak self]` in the closure, none.

![Two versions of the same four objects. Above, the navigation holds the screen, the screen holds the model, and the model's onChange holds the screen again, so closing the screen frees nothing. Below, the arrow from the model back to the screen is dashed, for a weak reference, and closing the screen frees both](02-who-holds.svg)
<p align="center">Figure 7: One closure decides whether closing a screen frees it</p>

What does a leaked loans screen cost? The rows are a few kilobytes. If the screen also keeps 40 book covers at 200 KB each, every visit leaves 8 MB behind, and 25 visits leave 200 MB (illustrative figures). The system then removes the app from memory sooner, and the person sees it as "the app always starts from the beginning". No one connects that with a missing word in a closure.

Not every object that stays too long is a leak. It helps to separate the ones that are *late* from the ones that are *lost*.

| What holds the model after the screen has closed | For how long | What it costs |
| --- | --- | --- |
| A circle through `onChange` | As long as the app runs | One more model for every visit |
| A request in flight whose closure holds the model strongly | Until the answer, or the time limit | Little, once |
| A watcher that was not removed from the shelf | As long as the shelf lives | Memory, and work: every change wakes models that nobody can see |
| A repeating timer | Until somebody stops it | The same, every second |

On Android the first row is harmless, because a garbage collector finds circles that nothing else refers to. The third and fourth are leaks there too, since the shelf and the timer are reachable from something that lives long. So "remove what you added" is the habit that carries over between platforms, and "write `weak`" is the one that does not.

A test for this is short and worth having for each screen: open it, close it, and check that the model has gone. `modelsLeftAlive` is that test. It fails on the day someone adds a closure carelessly, instead of three months later in a memory graph.

### Work that must outlive the screen

Now the opposite mistake. Halina taps Renew and, being in a hurry, goes straight back to the home screen. The model is released as designed. Should the renewal stop as well?

`leaveDuringRenewal` plays it. The model is gone while the request is still in the air. When the library answers, the stored copy shows one renewal. It works because the closure that saves the result belongs to the repository and holds the *store*, while the closure that updates the rows belongs to the model and holds it weakly. The part that matters to the library's records completes, and the part that matters to a screen nobody is looking at is dropped.

That is the general rule. Asking for data is done for the screen, and may end with it. Changing something is done for the person, and must not. Whoever owns the work decides how long it lives, so a change belongs to the repository or to something that lives as long.

The convenient tools do the opposite unless you think about it. On Android, work started in a view model's `viewModelScope` is cancelled when the view model is cleared. In SwiftUI, a task attached to a view with the `task` modifier is cancelled when the view goes away. Both are right for loading a list. Start a renewal in either of them, and a quick Back can cancel it on the phone while the library carries it out, and then nothing on the phone knows. Inside the repository, start changes in something with a longer life.

And if the app itself is ended in the middle? Then only what was written down beforehand survives. For a renewal, the next refresh tells the truth. For a payment, Chapter 1 shows what has to be saved first.

## Layers that wait for each other

Real code on both platforms has moved from callbacks to functions that wait: `async` in Swift, `suspend` in Kotlin. The layers stay as they are and the seams get shorter. The callback repository can be given an `async` face without changing it.

```swift
enum LoanUpdate: Equatable {
    case got([Loan], Freshness)
    case failed(String)
}

extension LoanRepository {
    /// The stored copy and then the server's, as a stream that ends by itself.
    func updates() -> AsyncStream<LoanUpdate> {
        AsyncStream { stream in
            loans(deliver: { loans, freshness in
                stream.yield(.got(loans, freshness))
                if freshness == .fresh { stream.finish() }
            }, failed: { reason in
                stream.yield(.failed(reason))
                stream.finish()
            })
        }
    }

    func renew(_ id: String) async -> RenewResult {
        await withCheckedContinuation { waiting in
            renew(id) { waiting.resume(returning: $0) }
        }
    }
}
```

`renew` gives one answer, so it becomes an ordinary `async` function. A *continuation* is the ticket for waking the waiting code, and it must be used exactly once. The checked kind enforces that: use it twice and the program stops, never use it and the caller waits for ever, with a warning in the log. So before wrapping a callback, make sure that every path through the old function calls it. In `CachedLoanRepository.renew` all four do.

`loans` gives one or two answers, stored and then fresh, so a single return value does not fit. A stream does. It ends after the fresh list or after a failure, and the model reads it with a loop:

```text
for await update in repository.updates() {
    switch update {
    case .got(let loans, let freshness): ...      // as in deliver
    case .failed(let reason): ...                 // as in failed
    }
}
```

What happens to `generation` in this form? It is still needed. A loop that is waiting when a second refresh starts has to be cancelled or ignored, and cancelling is a request, which the code on the other end may notice late. Keep the number until you have a test that shows you can do without it.

### Which thread does each layer run on?

Callbacks leave a question open that `async` code makes you answer: where does each part run? Decide it once for every layer.

| Layer | Runs on | Reason |
| --- | --- | --- |
| Screen | The main thread | The drawing system requires it. SwiftUI's `View` protocol is bound to the main actor |
| Screen model | The main thread | Its state is read by the screen, and with one thread there is nothing to lock |
| Repository, as seen from above | May be called from the main thread and answers there | The caller should not have to know that the work is slow |
| Decoding, mapping, sorting long lists | Any other thread | A frame lasts 16.7 ms at most, or 8.3 on a fast screen |
| Files and databases | One queue or actor of their own | One writer at a time |

The third row is where teams differ and where bugs live. If a repository answers on whichever thread the network used, every model has to hop back by itself, and one of them will forget. If the repository promises to come back, the hop is written once. Android's architecture guide asks for the same and calls such a type *main-safe*: safe to call from the main thread without blocking it.

### The gap inside an actor

Swift's *actor* protects its data by letting only one piece of code touch it at a time. It is natural to conclude that code inside an actor has no races. Here is one that does, and a repaired version.

```swift
/// Fetches a value once and keeps it, or so its author believed.
actor HastyFetch<Value: Sendable> {
    private var kept: Value?
    private let work: @Sendable () async -> Value
    init(_ work: @escaping @Sendable () async -> Value) { self.work = work }

    func value() async -> Value {
        if let kept { return kept }
        let new = await work()          // while this waits, the actor serves others
        kept = new
        return new
    }
}

/// The first caller starts the work, and everybody waits for the same task.
actor SharedFetch<Value: Sendable> {
    private var running: Task<Value, Never>?
    private let work: @Sendable () async -> Value
    init(_ work: @escaping @Sendable () async -> Value) { self.work = work }

    func value() async -> Value {
        if let running { return await running.value }
        let task = Task { await work() }
        running = task                  // before the first wait, so nobody slips in
        return await task.value
    }
}

actor CallCounter {
    private(set) var calls = 0
    func note() { calls += 1 }
}

/// Lets `callers` tasks ask at once for something that takes `ms` milliseconds,
/// and returns how often the work was really done.
func timesFetched(callers: Int, ms: UInt64, sharing: Bool) async -> Int {
    let counter = CallCounter()
    let work: @Sendable () async -> Int = {
        await counter.note()
        try? await Task.sleep(nanoseconds: ms * 1_000_000)
        return 42
    }
    let hasty = HastyFetch(work), shared = SharedFetch(work)
    await withTaskGroup(of: Int.self) { group in
        for _ in 0..<max(0, callers) {
            group.addTask { if sharing { return await shared.value() } else { return await hasty.value() } }
        }
        for await _ in group {}
    }
    return await counter.calls
}
```

Suppose that opening the app asks for the list of branches in five places at once: the map, the filter, the opening hours, the details screen and the widget's data. Run `timesFetched` with five callers and a request that takes 60 milliseconds. `HastyFetch` does the work five times. `SharedFetch` does it once.

![Five callers reach an actor within a few milliseconds. In the hasty version each finds nothing kept, starts a request and waits, so five requests run side by side. In the shared version the first caller leaves a task behind and the other four wait for the same one](02-actor-gap.svg)
<p align="center">Figure 8: While one caller waits, the actor serves the next</p>

The explanation is in the word `await`. An actor runs one piece of code at a time, but a function that waits is not running. While the first caller waits for the network, the actor is free, and it lets the second caller in, who finds `kept` still empty. The proposal that brought actors to Swift calls this *reentrancy*. It is deliberate: if an actor stayed locked while it waited, two actors waiting for each other would never move again.

So the rule for reading actor code is to treat each `await` as a gap in which anything may have changed. Whatever you checked before it, check again after it, or arrange that the check is no longer needed. `SharedFetch` does the second. It leaves the *task* behind before the first wait, and whoever comes next finds that, not an empty hand.

The same gap exists in every model in this chapter, with callbacks as well. Between asking and answering, the screen may have been closed, refreshed, or had its loan renewed. `generation`, `[weak self]`, `renewing` and the shelf's ticket are four answers to one question: what may have changed while I was waiting?

`SharedFetch` has a limit that you should know before using it for something that can fail. It remembers the task for good, so a failed result would be handed to everyone from then on. For values that can fail or grow old, clear `running` when the task ends and decide separately how long a result stays good.

## Forms remember more than they show

A list is mostly read. A form is mostly written, and it needs a different kind of state. A ringing centre, which keeps records of birds that wear a numbered ring, has an app for the public. Someone finds a dead gull on a beach, sees the ring on its leg, and reports it: the ring's number, the place and the date. In this example a ring has two letters and five digits.

Write down what the form must remember, and the usual mistakes appear beside it.

| What it holds | Why | The usual mistake |
| --- | --- | --- |
| The text exactly as typed | "4/5/" is a stage on the way to a date | Holding a `Date`, so that half-typed text has nowhere to live |
| Which fields the person has already left | Nobody wants to be told off for a field they have not reached | Showing every problem at once, or none until Send |
| Whether they have tried to send | From then on, all problems may be shown | |
| What the server objected to, and to which text | "No such ring" is about one number | An error that stays after the number has been corrected |
| Not: the list of problems | It follows from the text | Storing it, and forgetting to update it |

```swift
enum RingField: CaseIterable { case ring, place, date }

/// What the ringing centre receives. It can only be made from a form that is
/// complete, so the sending code has nothing left to check.
struct RingReport: Equatable {
    let ring: String        // "AB12345"
    let place: String
    let found: Date
}

/// The form holds what the person typed, exactly as typed. Everything else is
/// worked out from it.
struct RingForm {
    private(set) var typed: [RingField: String] = [:]
    private(set) var visited: Set<RingField> = []           // fields the person has left
    private(set) var triedToSend = false
    private var objections: [RingField: (to: String, words: String)] = [:]
    let calendar: Calendar

    init(calendar: Calendar) { self.calendar = calendar }

    mutating func type(_ text: String, in field: RingField) { typed[field] = text }
    mutating func left(_ field: RingField) { visited.insert(field) }

    /// The centre refused this field's text. The objection belongs to that text.
    mutating func objected(to field: RingField, _ words: String) {
        objections[field] = (typed[field, default: ""], words)
    }

    /// Two letters and five digits. Forgives spaces, small letters, and the
    /// letter O typed where only a digit can be.
    static func ring(_ text: String) -> String? {
        let marks = Array(text.uppercased().filter { !$0.isWhitespace })
        guard marks.count == 7, marks.prefix(2).allSatisfy({ ("A"..."Z").contains($0) }) else { return nil }
        let digits = marks.dropFirst(2).map { $0 == "O" ? "0" : $0 }
        guard digits.allSatisfy({ ("0"..."9").contains($0) }) else { return nil }
        return String(marks.prefix(2) + digits)
    }

    private func date(_ text: String) -> Date? {
        let parts = text.split(separator: "/", omittingEmptySubsequences: false).map { Int($0) }
        guard parts.count == 3, let day = parts[0], let month = parts[1], let year = parts[2], year >= 1900,
              let found = calendar.date(from: DateComponents(year: year, month: month, day: day)),
              calendar.dateComponents([.year, .month, .day], from: found)
                == DateComponents(year: year, month: month, day: day) else { return nil }
        return found
    }

    /// Everything that is wrong, whether or not it is time to say so.
    func problems(today: Date) -> [RingField: String] {
        var all: [RingField: String] = [:]
        if Self.ring(typed[.ring, default: ""]) == nil { all[.ring] = "Two letters and five digits, as on the ring" }
        if typed[.place, default: ""].allSatisfy(\.isWhitespace) { all[.place] = "Say roughly where, such as a village" }
        if let found = date(typed[.date, default: ""]) {
            if found > today { all[.date] = "This day has not come yet" }
        } else {
            all[.date] = "Day/month/year, such as 4/5/2026"
        }
        for (field, objection) in objections where typed[field, default: ""] == objection.to {
            all[field] = objection.words
        }
        return all
    }

    /// The problems a person should see now: not before they had a chance.
    func shownProblems(today: Date) -> [RingField: String] {
        problems(today: today).filter { triedToSend || visited.contains($0.key) || objections[$0.key] != nil }
    }

    /// Returns a report if there is nothing wrong. Otherwise every problem is
    /// shown from now on.
    mutating func send(today: Date) -> RingReport? {
        triedToSend = true
        guard problems(today: today).isEmpty, let ring = Self.ring(typed[.ring, default: ""]),
              let found = date(typed[.date, default: ""]) else { return nil }
        return RingReport(ring: ring, place: typed[.place, default: ""], found: found)
    }
}
```

Follow a report. The finder types `ab 1O345`, with a letter O where the ring has a zero. While they are typing, `shownProblems` is empty. When they leave the field it is still empty, because the text can be understood. They press Send, and two problems appear, for the place and the date. They fill those in and press Send again, and `send` returns a report for ring AB10345.

Two design choices carry that story. The first is that `send` returns a *different type*. A `RingForm` may be full of nonsense. A `RingReport` cannot exist unless every field was understood, so the repository that receives one has nothing left to check. The compiler now guards the border between "what someone typed" and "what we know".

The second is generosity. Capital letters, spaces and the letter O are not the finder's problem. The form accepts what a person could reasonably mean and shows what it understood: the confirmation says "Ring AB10345", so a wrong guess can be seen. Generosity has to stop where two readings are possible. In the last five places of a ring an O can only be a zero. If letters and digits could stand anywhere, it might be either, and the form would have to ask.

### The server's objections

Then the centre answers: "No ring with this number was issued". Where does that go? If it is stored as "the ring field has an error", it stays there while the finder corrects the number, and the form refuses to be sent for a reason that has been dealt with.

`objected(to:_:)` stores the words together with the text they were about. `problems` shows an objection only while the field still holds that text. Correct one digit and the message disappears by itself. Type the old number again and it returns, which is also right, since the centre has already said no to it.

### What the tests found

An early version of `date` accepted `4/5/26`. The calendar was glad to build the fourth of May in the year 26, that day is certainly not in the future, and a gull was reported as found in Roman times. The test that caught it runs through dates as people type them: `4/5/26`, `31/2/2026`, `04/05/2026`, `4.5.2026`, an empty field. Forms deserve lists of real input collected from real people, because the person who writes the parser types tidy dates.

Two things are left for the screen. After a failed Send, move the focus to the first field with a problem, so that someone who cannot see the red text is taken to it. And save the draft as Chapter 1 describes: people report a bird while standing in the wind, and they get interrupted.

## What a redraw costs

"The screen is a function of the state" sounds expensive. Does one tap on Renew draw 40 rows again? It need not. Both platforms compare a row's new input with the old one and leave it alone when nothing has changed: Compose skips a function whose parameters are equal to last time's, and SwiftUI updates the parts that depend on what changed. Whether the comparison can help you depends on how the rows are made, and that can be counted.

```swift
/// How many rows have to be drawn again: the new ones and the changed ones.
/// A row that is equal to its earlier self is left alone.
func rowsToRedraw<Row: Equatable>(_ old: [Row], _ new: [Row], id: (Row) -> String) -> Int {
    let before = Dictionary(old.map { (id($0), $0) }, uniquingKeysWith: { $1 })
    return new.filter { before[id($0)] != $0 }.count
}

/// Remembers the last answer of an expensive function, together with what it
/// was asked. Works again only when the question changes.
struct Remembered<Question: Equatable, Answer> {
    private var last: (question: Question, answer: Answer)?
    private(set) var timesWorked = 0

    mutating func answer(_ question: Question, work: (Question) -> Answer) -> Answer {
        if let last, last.question == question { return last.answer }
        timesWorked += 1
        let answer = work(question)
        last = (question, answer)
        return answer
    }
}
```

Take 40 loans, with due dates on 40 different days. Halina renews the third one, which moves it from place 3 to place 17. Later a refresh changes the dates of two others. Compare three ways of building the rows: identified by the loan's id, identified by their place in the list, and with a line in every row saying how old the data is, "11 s ago".

| What happens | By loan id | By place in the list | With an age in every row |
| --- | --- | --- | --- |
| The spinner appears on one row | 1 | 1 | 40 |
| The renewal is confirmed and the row moves | 1 | 15 | 40 |
| A refresh brings two changed dates | 2 | 26 | 40 |
| A second passes | 0 | 0 | 40 |
| The whole minute, with 60 ticks of the clock | 4 | 42 | 2,520 |

![Three lines of forty small cells, one per row, for the moment when the renewed loan moves down. By loan id one cell is filled, by place fifteen, with an age in every row all forty](02-redraws.svg)
<p align="center">Figure 9: Rows drawn again at the moment the renewal is confirmed</p>

The second column costs more than time. If a row is known by its place, everything the drawing system remembers about it stays with the place: a half-open swipe, a running animation, the position of a screen reader. When the renewed book moves away, its open swipe menu stays behind on a different book, and the next tap renews the wrong one.

The third column is the more common mistake, because it hides in good intentions. Someone wanted to be honest about the age of the data. Put the age once, above the list, and the rows are quiet. In general, a value that changes often should appear in as few rows as possible, and a value that belongs to the whole list does not belong in a row.

### Working out versus drawing

Even when no row is drawn, the model may have worked hard to find that out. `rows()` sorts and formats every loan on each redraw. For 40 loans that is nothing. For the search screen over the branch's catalogue of 4,000 titles it is not nothing, because *every* change of the state leads through it: a letter typed, a cover that arrives, a banner that comes and goes.

`Remembered` keeps the last answer with the question that led to it. The question for the search is the text typed and the version of the catalogue. Neither covers nor banners are part of it. In a session where someone opens the screen, types "garden", receives 24 covers and sees one banner come, change and go, the screen is drawn 34 times.

| | Times the search ran | Titles looked at |
| --- | --- | --- |
| Without `Remembered` | 34 | 136,000 |
| With it | 7 | 28,000 |

Seven is one for the opening and one for each letter. Before adding it, though, ask whether you need it. A remembered answer is a copy, and this chapter has spent some effort on getting rid of copies. This one is safe because the question is stored next to it and compared each time. Leave one input out of the question, such as the branch chosen in the filter, and the screen shows the last branch's results under the new branch's name. Use it where a count or a measurement shows that the work matters, and nowhere else.

## Dependencies come from outside

Look at the model's `init`. It is handed a repository, a calendar and a clock. It creates none of them. This is *dependency injection*: an object receives the things it depends on instead of reaching for them. The payoff is in the test above, where the clock says it is 4 May 2026 and the repository is a fake. Nothing in the model had to change to make that possible.

| Way to get a dependency | Example | Testable? | Problem |
| --- | --- | --- | --- |
| Create it inside | `let server = HTTPLibraryServer()` | No | The test talks to the real server |
| A shared singleton | `LibraryServer.shared` | Only by swapping global state | Tests interfere with each other; hidden coupling |
| A service locator | `Services.get(LibraryServer.self)` | Yes, with care | Dependencies are invisible from the outside, and a missing one fails at run time |
| Passed to `init` | `LoansModel(repository:calendar:now:)` | Yes | Long `init` lists in big screens, which is a hint the screen does too much |

Something still has to create the real objects. That place is the *composition root*: a small piece of code near the app's start that builds the real store, the real server client, the repositories that use them, and hands them to each feature. It is the one place allowed to know every concrete type. In tests, the test is the composition root.

The clock deserves a special mention. Code that calls `Date()` directly cannot be tested at midnight, across a clock change or on 29 February, except by waiting. Passing `now` as a function costs one line.

### How long each thing lives

Creating objects in one place raises a question that singletons never ask: when do they go away? In the library's app there are three answers.

![A day drawn as a time line with nested bars. The app's own objects span it. Within them lie two readers' scopes, Halina's until 14:10 and Jonas's from 14:12, each with its shelf and repository. Within those lie short bars for single screens. A late answer for Halina arrives at 14:11, between the two](02-lifetimes.svg)
<p align="center">Figure 10: Three lifetimes on a tablet that two readers share</p>

| Lifetime | Lives from, to | What belongs in it |
| --- | --- | --- |
| The app | Launch to end | The networking client, the calendar, the clock, the list of branches |
| One reader | Sign-in to sign-out | The shelf, the loans repository, the stored copy, anything watching for this reader |
| One screen | Opened to closed | The screen model, its filter, its half-typed text |

Most faults of this kind are an object in the wrong row. Put the shelf in the first row and the next reader sees the last one's books for a moment. Put it in the third and every visit starts with a spinner. The rule: an object may hold things that live longer than itself, never things that live shorter. A repository that keeps a reference to a screen breaks it, and so does an app-wide logger that keeps "the current reader".

It is tempting to handle sign-out with a list of things to clear. The list is complete on the day it is written. Make the reader an object instead, let it own what is hers, and drop it whole.

```swift
/// A store on loan to one reader. Once closed it is empty and stays empty,
/// whatever still tries to write to it.
final class ReadersStore: LoanStore {
    private var inner: LoanStore?
    init(_ inner: LoanStore) { self.inner = inner }

    var saved: [Loan]? {
        get { inner?.saved }
        set { inner?.saved = newValue }
    }

    func close() {
        inner?.saved = nil
        inner = nil
    }
}

/// Everything that belongs to one signed-in reader. When it goes, all of it goes.
final class ReaderScope {
    let card: String
    let shelf = LoanShelf()
    let repository: LoanRepository
    private var endings: [() -> Void] = []

    init(card: String, server: LibraryServer, store: LoanStore, calendar: Calendar) {
        self.card = card
        let mine = ReadersStore(store)
        repository = ShelfLoanRepository(shelf: shelf, store: mine, server: server, calendar: calendar)
        atEnd { mine.close() }                           // no loans left on the device, now or later
    }

    /// Anything started for this reader says here how it is to be stopped.
    func atEnd(_ stop: @escaping () -> Void) { endings.append(stop) }

    func end() {
        endings.reversed().forEach { $0() }              // the last thing started stops first
        endings = []
    }
}

/// Lives as long as the app and owns at most one reader.
final class AppScope {
    private(set) var reader: ReaderScope?
    private let server: LibraryServer
    private let calendar: Calendar

    init(server: LibraryServer, calendar: Calendar) {
        self.server = server
        self.calendar = calendar
    }

    func signIn(card: String, store: LoanStore) -> ReaderScope {
        signOut()
        let scope = ReaderScope(card: card, server: server, store: store, calendar: calendar)
        reader = scope
        return scope
    }

    func signOut() {
        reader?.end()
        reader = nil
    }
}
```

`ReadersStore` is there because of a mistake of mine. In my first version, `end` simply set the store to nil. A test signed Halina out while her list was still on its way. The answer came, the repository's closure still held the store, and it wrote her loans back onto the tablet after they had been wiped. Ending a scope releases its objects, but a request in flight keeps its closure, and the closure keeps the store.

So the scope does not lend out the real store. It lends one that can be closed. After `close`, reading gives nothing and writing does nothing, no matter who still holds it. The closing is done where the lending was done, and no late caller has to be known in advance.

`atEnd` runs the endings in reverse order. If the reader's scope started a watcher and then something that feeds it, the feeder stops first. It is the order in which you would switch off a kitchen: the stove before the fan.

## Who decides the next screen?

Tapping a loan opens the book's details. Which layer decides that? Not the screen: if every screen pushes the next one itself, the flow of the app is scattered across dozens of files, and a deep link from a notification ("Your book is due tomorrow") has to fake a series of taps to reach the right place.

A common answer is a *coordinator*, sometimes called a router: an object that owns a flow, such as "loans", and decides which screen comes next. The screen model reports an intent, for example "the person wants details of loan b7". The coordinator turns intents into screens, and the same coordinator can open the details screen straight from a notification. The screen model stays testable, because the test can check that the intent was reported without any screen appearing.

### A path is a value

Inside the coordinator, "where the person is" can be stored like any other state. Each tab has a first screen and a list of places opened on top of it. The rules for changing that list are then a function without a screen in sight.

```swift
/// Where the person is: the chosen tab, and in each tab the places opened on
/// top of its first screen. It is a value, so it can be compared, saved and tested.
struct LibraryFlow: Equatable {
    enum Tab: CaseIterable { case loans, catalogue, account }
    enum Place: Hashable { case loan(String), book(String), branch(String) }

    /// What a screen may ask for. None of them says how to get there.
    enum Wish { case see(Place), choose(Tab), back, reminder(loan: String) }

    private(set) var tab = Tab.loans
    private var opened: [Tab: [Place]] = [:]

    var path: [Place] {
        get { opened[tab, default: []] }
        set { opened[tab] = newValue }           // the platform's own back gesture writes here
    }

    mutating func handle(_ wish: Wish) {
        switch wish {
        case .see(let place):
            if let at = path.firstIndex(of: place) {
                path.removeSubrange((at + 1)...)         // already open: go back to it
            } else {
                path.append(place)
            }
        case .choose(let other):
            if other == tab { path = [] } else { tab = other }
        case .back:
            if !path.isEmpty { path.removeLast() }
        case .reminder(let loan):
            tab = .loans
            path = [.loan(loan)]                         // Back leads to the list, wherever they were
        }
    }

    /// What is on the display: one column on a phone, two on a wide screen. The
    /// first screen of the tab is written as nil.
    func columns(wide: Bool) -> [Place?] {
        guard let top = path.last else { return [nil] }
        return wide ? [nil, top] : [top]
    }
}
```

A `Wish` says what the person wants, in the app's words. Nothing in it says "push" or "modal". Four rules are hidden in the few lines of `handle`, and each answers something that is usually found out by a tester.

*A place that is already open is returned to.* A double tap on a slow phone sends the wish twice, and an app that pushes blindly opens the details twice, so Back seems not to work. The rule also cures a longer illness. From a book you can see the branch that holds it, from the branch its new books, from a new book its branch. After ten minutes the path is 20 places deep and Back takes 20 taps. Here a path never holds the same place twice.

*Tapping the tab you are in goes to its first screen.* Another tab opens as it was left. People rely on both without being able to say so.

*A reminder replaces the path of its tab.* Whoever taps "Your book is due tomorrow" sees the loan, and Back leads to the list of loans. The other tabs stay untouched, so a search that was open in the catalogue is still there afterwards.

*Back at the first screen does nothing here.* What it means at that point, usually leaving the app, belongs to the platform.

The setter on `path` looks like a hole in the wall. It is there because the app is not the only one who navigates. In SwiftUI, a `NavigationStack` can be bound to a list of values: it shows what is in the list, and when somebody swipes back, it removes the last value itself. If the path lived only in the coordinator and the platform kept its own, the two would part company at the first swipe. With one list, a swipe is simply another way of changing it.

Try it by hand. The person is on the first screen of the loans tab and taps loan b7 twice, then its branch, then a new book *q* there, then that book's branch, which is the same one. The path is loan b7, branch. They choose the catalogue, open book *z*, and then tap a reminder for loan b9. The path is now loan b9, in the loans tab. Back in the catalogue, book *z* is still open.

### One path, two shapes

The library also lends out tablets, and some readers have phones that unfold. On a wide screen, a list and a details screen fit side by side. A common first attempt is a second flow for wide screens. Then the reader unfolds the phone while looking at a book, and the app shows the list with nothing beside it, because the wide flow has its own idea of where she was.

`columns(wide:)` takes the other road. There is one path, and the width only decides how much of it can be seen at once.

![One path, loan b7 and then its branch, shown in two shapes. The phone shows only the branch. The wide screen shows the list on the left and the branch on the right. An arrow marked unfold joins them, and the path under both is the same](02-two-shapes.svg)
<p align="center">Figure 11: Unfolding changes what is visible and leaves the path alone</p>

Because the path does not change, there is nothing to restore when the phone is unfolded, folded again, or used beside another app. SwiftUI's split view behaves like this by itself: on a narrow screen it collapses its columns into one stack. What it cannot do for you is decide that a selection and an opened screen are the same thing. If the list on the wide screen marks its chosen row with a separate `selectedLoan`, there are two answers to "where are we", and they will differ one day.

On the wide screen an empty right half needs a drawing of its own. "Choose a loan" is better than opening the first one uninvited, since an opened loan would then be in the path without anyone having asked for it.

## How much structure?

A settings page with four switches does not need three layers and an interface for each. Start with a screen and a model. Add a repository when a second screen needs the same data, or when it must be stored.

For large apps, split by *feature* before splitting by layer. A folder called "Checkout" that holds everything about paying is easier to work on than a folder with sixty view models.

The table shows how the structure grows with the team.

| Stage | Typical size | Structure that pays |
| --- | --- | --- |
| A first version | 1–2 people, 5–10 screens | Screen plus model; plain functions for formatting; one networking client |
| Growing | 5–10 people, 30 screens | Repositories for shared data; a local store; injected dependencies; coordinators for flows |
| Large | Many teams, 100+ screens | Features as separate modules that build on their own; a small shared core; rules for which module may use which |

At the largest stage, each feature module keeps its own layers inside, and depends only on a shared core for networking, storage and the design system. Features do not reach into each other. When the loans feature needs to open a book's details, it asks through a small interface that the catalogue feature provides. Figure 12 shows the shape. The benefit is not tidiness: a module can be built and tested alone, in seconds, and a team can change its insides without asking anyone.

![Three feature modules, loans, catalogue and account, each with screens, models and a repository, all built on a shared core, and wired together by the app](02-feature-modules.svg)
<p align="center">Figure 12: Features depend on the core, never on each other's insides</p>

### Rules a machine can check

"Features do not reach into each other" is true on the day of the meeting. In week seven somebody needs the catalogue's date picker by Friday, types one `import`, and the compiler is delighted. Nobody decides to give up an architecture. It is given up in single lines.

If the modules are separate build targets, most of the work is done for you, since each target declares what it uses. Someone can still add a declaration, but that is a change to a file which few people touch and which can require a second pair of eyes. If you are not there yet, and the "modules" are folders, twenty lines are enough.

```swift
/// Reads the `import` lines of the source files and names every one that the
/// rules do not allow. The first folder of a path is the module's name.
func brokenImports(_ files: [(path: String, text: String)], mayUse: [String: Set<String>]) -> [String] {
    files.flatMap { file -> [String] in
        let module = String(file.path.prefix { $0 != "/" })
        return file.text.split(separator: "\n").compactMap { line in
            let words = line.split(separator: " ")
            guard words.first == "import", let used = words.last.map(String.init),
                  mayUse[used] != nil,                                    // one of ours, not the platform's
                  used != module, !mayUse[module, default: []].contains(used) else { return nil }
            return "\(file.path): \(module) may not use \(used)"
        }
    }
}

struct Module {
    let name: String
    let seconds: Double          // to compile it alone
    let uses: [String]
}

/// Seconds from a change in one module until the app is ready again. A change
/// that alters what others can see makes them compile again too. `cores` modules
/// compile at once, each after everything it uses. Modules that use each other
/// in a circle can never be compiled, so the answer is then infinite.
func rebuildSeconds(_ modules: [Module], changed: String, visibly: Bool, cores: Int) -> Double {
    var stale: Set<String> = [changed]
    var grew = visibly
    while grew {
        let more = modules.filter { !stale.contains($0.name) && !stale.isDisjoint(with: $0.uses) }.map(\.name)
        grew = !more.isEmpty
        stale.formUnion(more)
    }
    if let app = modules.last { stale.insert(app.name) }                  // the app is always put together again
    var ready: [String: Double] = [:]
    var free = Array(repeating: 0.0, count: max(1, cores))
    var waiting = modules.filter { stale.contains($0.name) }
    while !waiting.isEmpty {
        let core = free.indices.min { free[$0] < free[$1] }!
        let start = { (m: Module) in max(free[core], m.uses.compactMap { stale.contains($0) ? ready[$0] : 0 }.max() ?? 0) }
        let able = waiting.indices.filter { i in waiting[i].uses.allSatisfy { !stale.contains($0) || ready[$0] != nil } }
        guard let next = able.min(by: { (start(waiting[$0]), -waiting[$0].seconds) < (start(waiting[$1]), -waiting[$1].seconds) })
        else { return .infinity }
        let module = waiting.remove(at: next)
        ready[module.name] = start(module) + module.seconds
        free[core] = ready[module.name]!
    }
    return ready.values.max() ?? 0
}
```

`brokenImports` reads the import lines and compares each with a table of what may use what. Given a file `Loans/LoansModel.swift` that imports `Core` and `Catalogue`, and a file `Core/Shelf.swift` that imports `Loans`, it prints two lines:

```text
Loans/LoansModel.swift: Loans may not use Catalogue
Core/Shelf.swift: Core may not use Loans
```

Run it with the tests on every change. The table itself becomes a useful document, because it is the only drawing of the architecture that cannot be out of date. When the rule and a deadline collide, the table can be changed, in the open, in one line that a colleague sees.

The first run on an existing app prints 80 lines. Do not fix them. Store them as the list of known exceptions, fail only on new ones, and let the list shrink when somebody works nearby.

Similar checks cost as little and catch as much: no `Date()` outside the composition root, no transfer type mentioned outside a repository's folder, no text in quotation marks inside a screen.

### What modules buy

The second function in that listing, `rebuildSeconds`, answers the question that usually decides whether a team splits its app: how long do I wait after changing one line? It works out which modules have to be compiled again, and then how long that takes when several can be compiled at once.

It leaves out a good deal. Compilers can recompile part of a module, and tests and linking take time too. As a model for comparing shapes it is honest enough. Take an app whose code needs 300 seconds to compile in all, and a laptop that compiles four modules at a time. Divide the same code in four ways (the seconds are illustrative, the results come from the function).

| Shape | Change inside one screen | Change that Data or Catalogue shows to others | Change inside Core | Change that Core shows to others | Average of 100 changes |
| --- | --- | --- | --- | --- | --- |
| One module | 300 | 300 | 300 | 300 | 300 |
| Four layers: Core, Data, Models, Screens | 100 | 260 | 50 | 300 | 121 |
| Eight features that use each other freely | 43 | 136 | 52 | 176 | 58 |
| Eight features that use only Core | 43 | 43 | 52 | 114 | 46 |

The average assumes that out of 100 changes 80 are inside a screen or feature, 10 alter something visible to other modules, 6 are inside Core and 4 alter what Core shows.

![Bars of seconds to rebuild for four shapes of the same app, for a change inside one screen, a change that others can see, and a visible change in Core. One module is 300 throughout. Layers fall to 100 for the first and stay at 260 and 300 for the others. Features fall to 43 for the first two and 114 for the last](02-rebuilds.svg)
<p align="center">Figure 13: The same 300 seconds of code, cut in four ways</p>

Cutting by layer is the natural first idea, and it is the second row. It helps a little. The layers stand in a line, so most changes push everything above them to be compiled again, and nothing can be compiled side by side. A clean build takes 300 seconds however many processors there are. Cutting by feature gives modules that do not wait for one another, and that is what makes the clean build shorter: 114 seconds with four at a time, 83 with eight.

The two rows of features differ only in discipline. When features use each other freely, a change to something the catalogue shows makes all seven others compile again, and some of them have to wait in line: Account uses Fines, which uses Loans, which uses the catalogue. The small interface from the previous section is what separates the third row from the fourth.

The columns differ as much as the rows. A change *inside* a module, one that no other module can see, stops there. Gradle's documentation describes this as compile avoidance for Java code: if only private parts or a method's body have changed, the modules that use it are not compiled again. So it pays to show little. Every type a module makes public is a wire to everybody who imports it.

The best shape on paper is not free. Eight modules are eight sets of settings, and someone has to keep the borders. With two developers and ten screens, 300 seconds was probably 40, and nothing in this table is worth an afternoon. Measure your own build before you cut anything. Look for the day on which people start to answer messages while they wait.

## Named patterns, compared

You will hear these names in interviews. They differ less than their diagrams suggest; the questions are always where state lives and which way data flows.

| Pattern | Pieces | Strength | Weakness |
| --- | --- | --- | --- |
| MVC (as often practised on iOS) | Model, view, controller | Simple, close to the platform | The controller grows into "everything in one file" |
| MVVM | Model, view, view model | View models are testable; fits data binding | Can drift into many loose properties, the five-flags problem |
| MVI, or unidirectional flow | One state, intents, a reducer | One source of truth, easy to trace and test | More ceremony; every change goes through the reducer |
| VIPER | View, interactor, presenter, entity, router | Very clear roles | Five files per screen; heavy for small screens |
| Clean architecture | Layers of use cases around a core | Business rules independent of everything | Easy to overbuild with layers that only pass calls through |

This chapter's design is MVVM with a single state and a pure reducer, the `next` function, borrowed from MVI. That mix is common and sensible. If an interviewer asks which pattern you use, name it, then explain the two questions it answers: one state per screen, and one direction for data.

### The same parts on two platforms

The layers are not an iOS idea or an Android one. What differs is the name on each box and one or two things the platform does for you.

| Part | On iOS, with SwiftUI | On Android, with Compose |
| --- | --- | --- |
| Screen | A `View` that reads the state | A composable function that receives the state |
| Screen model | A class marked `@Observable`, on the main actor | A `ViewModel` that exposes a `StateFlow` |
| How the screen follows the state | Reading a property is enough: the view is updated when a property it read has changed | `collectAsStateWithLifecycle`, which also stops collecting while the app is in the background |
| Turning the phone | The screen carries on | By default the activity is built anew; the `ViewModel` survives, plain fields of the activity do not |
| The app removed from memory | Nothing in memory survives | The `ViewModel` is lost as well; small values in a `SavedStateHandle` come back |
| Navigation as a value | `NavigationStack` bound to a list | A back stack held by the navigation library |
| Handing in dependencies | By `init`, or through the environment | By constructor; Google recommends the Hilt library |

One row of it is a common mistake in interviews: "the view model survives". On Android it survives a configuration change and does not survive the removal of the process. The two are easy to confuse because both end with the screen being built again. Google's page on saving state sets them side by side in one table, and it is worth reading once.

Google's guide to app architecture asks for at least two layers, one for the interface and one for data, and calls a third one between them, the domain layer, optional. Its advice about messages is the same as this chapter's: whatever a view model wants the screen to do should appear in the state, and the screen reports back when a message has been shown.

### A use case that earns its place

When should you add a separate *use case* layer between model and repository? When a rule involves several repositories or several screens. A use case that only calls one repository method is ceremony. Here is one that is not.

Halina goes on holiday and wants to renew everything that is due before she returns. The loans screen offers it, the reminder offers it ("4 books due this week. Renew them?"), and so does the widget. All three want the same thing done in the same order, with the same honesty about what did not work.

```swift
/// What became of "renew everything that is due soon".
struct RenewalSummary: Equatable {
    var renewed: [Loan] = []
    var refused: [String] = []       // titles
    var unsure: [String] = []        // titles: the library may or may not have renewed them
    var notTried: [String] = []      // titles
}

/// Renews every loan due within some days that may be renewed, one after the
/// other. Several screens and a widget can share it, because it knows no screen.
final class RenewSoonDue {
    private let repository: LoanRepository
    init(repository: LoanRepository) { self.repository = repository }

    func run(_ loans: [Loan], dueBefore limit: Date, done: @escaping (RenewalSummary) -> Void) {
        let queue = loans.filter { $0.due < limit && $0.mayRenew }.sorted { ($0.due, $0.id) < ($1.due, $1.id) }
        step(queue[...], RenewalSummary(), done)
    }

    private func step(_ queue: ArraySlice<Loan>, _ so: RenewalSummary, _ done: @escaping (RenewalSummary) -> Void) {
        guard let loan = queue.first else { return done(so) }
        repository.renew(loan.id) { result in
            var so = so
            switch result {
            case .renewed(let fresh): so.renewed.append(fresh)
            case .refused: so.refused.append(loan.title)
            case .unknown:                               // the connection is gone: the rest would fare no better
                so.unsure.append(loan.title)
                so.notTried += queue.dropFirst().map(\.title)
                return done(so)
            }
            self.step(queue.dropFirst(), so, done)
        }
    }
}
```

The class knows no screen. It takes a list and gives back a summary, and each caller words that summary as it likes. The banner says "3 renewed, 1 is reserved by someone else". The widget says "3 of 4 renewed".

Three decisions in it are worth more than the class itself, because they would otherwise be taken three times, differently.

*One after the other.* Forty requests at once would finish sooner and would look to the library like an attack. Chapter 3 has more on being a polite client. Sequential work also has a meaningful order: the most urgent book goes first, in case the signal ends halfway.

*A refusal does not stop the rest, a lost answer does.* If the library says no to one book, the next may still be fine. If no answer comes, the connection has probably gone, and trying the other 30 would mean 30 waits for a time limit. So the first unknown ends the run.

*Four lists and not two.* `unsure` and `notTried` are different to the person. Of the first book we do not know whether it was renewed. The others were certainly not. "1 not confirmed, 2 not renewed" tells her which to worry about.

Suppose that four books qualify. The library renews the first, refuses the second, and the connection drops during the third. The summary holds one title or loan in each of its four lists, and that single test covers every branch of the `switch`.

## Case study: flour on a noisy scale

A bakery with six bakers mixes its first dough at three in the morning. A tablet stands on a shelf above the big scale and is connected to it by Bluetooth. It shows the recipe, one ingredient at a time, and how much is still missing. The bakers have flour up to the elbows, so nobody touches the glass. (The bakery and its numbers are invented.)

The library's screen receives perhaps ten events in a visit. This one receives ten *a second*, for hours. The scale sends its reading whether or not anything has changed, and the reading trembles by up to three grams, because a mixer runs on the same floor.

Send all that straight into a screen model and it works, in the sense that the number on the glass follows the scale. Then come the questions. When is "2,000 grams of wheat flour" *done*? Not at the first reading of 2,000, because the baker's arm is still over the bowl. Not at the first reading that equals the one before, because of the trembling. "Done" is not in any reading. It is in a run of them.

So a layer is missing between the readings and the recipe. Its job is to turn a stream of numbers into occasional facts.

```swift
/// Turns a stream of trembling readings into the few facts a recipe needs.
struct Settler {
    let window: Int               // how many readings in a row must agree
    let spread: Double            // grams between the lowest and the highest of them
    private var recent: [Double] = []
    private(set) var resting: Double?       // the last weight that came to rest

    init(window: Int, spread: Double) {
        self.window = max(1, window)
        self.spread = spread
    }

    /// Returns a weight once, at the moment it comes to rest at a new place.
    mutating func add(_ grams: Double) -> Double? {
        recent.append(grams)
        if recent.count > window { recent.removeFirst() }
        guard recent.count == window, recent.max()! - recent.min()! <= spread else { return nil }
        let mean = recent.reduce(0, +) / Double(window)
        if let resting, abs(mean - resting) <= spread { return nil }        // still the same rest
        resting = mean
        return mean
    }
}

struct DoughStep: Equatable {
    let name: String
    let grams: Double
    let tolerance: Double
}

/// What the tablet shows while something is being weighed.
enum Weighing: Equatable {
    case pouring(DoughStep, shown: Int)              // rounded to 5 grams
    case tooMuch(DoughStep, over: Int)
    case finished
}

enum WeighingEvent { case reading(Double), restedAt(Double) }

/// The recipe's own rules. `base` is what already lay in the bowl when the
/// step began.
struct DoughSession: Equatable {
    let steps: [DoughStep]
    private(set) var step = 0
    private(set) var base = 0.0
    private(set) var state: Weighing

    init(steps: [DoughStep]) {
        self.steps = steps
        state = steps.first.map { .pouring($0, shown: 0) } ?? .finished
    }

    mutating func handle(_ event: WeighingEvent) {
        guard step < steps.count else { return }
        let now = steps[step]
        switch event {
        case .reading(let grams) where abs(grams) < 100_000:
            guard case .pouring(_, let shown) = state else { return }     // "too much" stays until the next rest
            state = .pouring(now, shown: Self.steady(shown, grams - base))
        case .restedAt(let grams) where abs(grams) < 100_000:
            let added = grams - base
            if added > now.grams + now.tolerance {
                state = .tooMuch(now, over: Int((added - now.grams).rounded()))
            } else if added >= now.grams - now.tolerance {
                base = grams
                step += 1
                state = step < steps.count ? .pouring(steps[step], shown: 0) : .finished
            } else {
                state = .pouring(now, shown: Self.steady(0, added))
            }
        default: return                  // no bowl weighs 100 kilograms: a garbled message
        }
    }

    /// Steps of 5 grams, and the old figure stays until the new one is a full
    /// step away. Plain rounding would flicker between two figures at rest.
    static func steady(_ shown: Int, _ grams: Double) -> Int {
        abs(grams - Double(shown)) < 5 ? shown : max(0, Int((grams / 5).rounded()) * 5)
    }
}
```

`Settler` keeps the last few readings. When they all lie within a few grams of each other, the weight has come to rest, and it says so, once. Until the weight moves to another place it says nothing more.

How many readings should agree? Too few, and a thin stream of water looks like rest, since three readings in a row differ by a couple of grams. Too many, and the baker stands there waiting for the tablet. That is a trade between two harms, and it can be measured by pouring two thousand imaginary buckets.

```swift
/// A repeatable source of chance, so that every run of the chapter agrees.
struct Pebbles: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: Int) { state = UInt64(truncatingIfNeeded: seed) &* 0x9E37_79B9_7F4A_7C15 }

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

/// Ten readings a second while somebody pours `target` grams: quickly at first,
/// then in a trickle for the last tenth, then not at all for five seconds.
/// Each reading trembles by up to 3 grams either way.
func pour(_ target: Double, trickle: Double, dice: inout Pebbles) -> (readings: [Double], stoppedAt: Int) {
    var weight = 0.0, readings: [Double] = []
    while weight < target {
        weight = min(target, weight + (weight < target * 0.9 ? 150 : max(1, trickle)) / 10)
        readings.append(weight + Double.random(in: -3...3, using: &dice))
    }
    let stopped = readings.count
    for _ in 0..<50 { readings.append(target + Double.random(in: -3...3, using: &dice)) }
    return (readings, stopped)
}

/// Pours 1,600 grams of water many times and asks a settler when it is done.
/// Returns the share reported while water still ran, and the average wait in
/// seconds for the others.
func tryWindow(_ window: Int, pours: Int = 2000) -> (early: Double, wait: Double) {
    var early = 0, waited = 0
    for run in 0..<max(0, pours) {
        var dice = Pebbles(run)
        let trickle = Double.random(in: 10...40, using: &dice)
        let (readings, stoppedAt) = pour(1600, trickle: trickle, dice: &dice)
        var settler = Settler(window: window, spread: 7)
        for (i, grams) in readings.enumerated() {
            guard let rest = settler.add(grams), rest >= 1585 else { continue }
            if i < stoppedAt - 1 { early += 1 } else { waited += i - stoppedAt + 1 }
            break
        }
    }
    return (Double(early) / Double(max(1, pours)), Double(waited) / 10 / Double(max(1, pours - early)))
}
```

`tryWindow` does that for one setting. Each run pours 1,600 grams of water: fast at first, then in a trickle of 10 to 40 grams a second, then nothing. The settler accepts a spread of 7 grams, one more than the trembling can cause. An "early" result is one where it reports rest inside the tolerance while water is still running.

| Readings that must agree | Reported too early | Average wait after the water stopped |
| --- | --- | --- |
| 3 | 93% | 0.0 s |
| 5 | 39% | 0.2 s |
| 8 | 7% | 0.5 s |
| 10 | 0.5% | 0.7 s |
| 12 | 0 of 2,000 | 0.9 s |
| 20 | 0 of 2,000 | 1.7 s |

![Weight against time for the last seconds of a pour: a trickle that climbs, then a level line, both trembling. A mark in the trickle shows where three agreeing readings claim that the weight is at rest, although water is still running. A mark just under a second after the water stops shows where twelve do](02-settling.svg)
<p align="center">Figure 14: The end of one pour, and where two settlers believe that it is over</p>

What does a wrong answer cost on each side? Too early means that the tablet moves on to the next ingredient while water is still running, and the rest of the water is counted as old dough. That spoils 40 loaves. Too late means a pause of a second. The bakery takes twelve readings.

### What reaches which layer

The recipe's own rules live in `DoughSession`, a state with a function that changes it, as `ScreenState` and `next` were. It knows steps and tolerances, and nothing about Bluetooth.

One session with four ingredients takes 65 seconds in the simulation. Count what crosses each border.

| Border | What crosses it | How many |
| --- | --- | --- |
| Scale to `Settler` | Readings | 650 |
| Model to screen | Different states | 336, nearly all while pouring |
| `Settler` to the recipe's rules | Weights at rest | 4 |
| Recipe to storage | Step and what lies in the bowl | 4 |

The last two rows are the interesting ones. The part that decides anything hears four facts. It can be tested with four lines, and the part that is hard to get right, the settling, can be tested with a thousand pours and no recipe.

The step and the weight in the bowl are stored at each rest. If the tablet restarts, the bowl is still standing on the scale, and the session carries on from the last rest. Storing 650 readings would add nothing to that.

`steady` deals with a smaller annoyance. The number on the glass goes in steps of 5 grams. With plain rounding, a bowl that rests at 1,802 grams changes its figure 43 times in ten seconds, between 1,800 and 1,805, because the trembling crosses the middle. `steady` keeps the old figure until the reading is a full step away from it. In the same ten seconds it changes 0 times.

### What the bakers changed

Two things came out of the first night. The salt, 20 grams a kilo, cannot be weighed on a scale that trembles by three grams. No code improves that, so the recipe now has a step without a weight, "salt, from the small scale", which is confirmed by pushing the bowl down for a moment. And the bakers did not look at the tablet at all while pouring. They listened. A short tone when the weight comes to rest within the tolerance, and a lower one when there is too much, turned out to be the real interface. The layers paid for themselves there: the tones hang on the same four facts, and the screen knew nothing about it.

## Case study: a tide board for a harbour

A small harbour lies behind a sand bar. Boats can cross the bar only when there is enough water over it, 2.4 metres for most of the visitors. The harbour office wants a board on the quay: an old tablet behind glass that shows the height of the tide, whether it is rising, whether the bar can be crossed, and when high water comes. It runs on a small solar panel, and nobody touches it for months. (Invented, like its figures. A real board would take its predictions from the official tables and say so.)

Go through this chapter's design and see what is left.

*No request.* A tide table for the whole year is known in advance and is a few kilobytes. It is loaded once, by hand, in January.

*No actions.* There is nothing to tap.

*No loading state.* The table is there or it is not.

What does change? Only the time. So the whole screen is a function of two things, the table and the moment.

```swift
/// One line of a printed tide table: a moment of high or low water.
struct TideTurn: Equatable {
    let time: Double              // minutes since midnight UTC on the table's first day
    let metres: Double
}

struct TideTable {
    let turns: [TideTurn]         // in order of time, high and low in turn

    /// Height between two turns, as half a wave from one to the other. Nil when
    /// the table does not cover the moment.
    func height(at minute: Double) -> Double? {
        guard let next = turns.firstIndex(where: { $0.time > minute }), next > 0 else { return nil }
        let a = turns[next - 1], b = turns[next]
        let part = (minute - a.time) / (b.time - a.time)
        return a.metres + (b.metres - a.metres) * (1 - cos(.pi * part)) / 2
    }

    func nextHighWater(after minute: Double) -> TideTurn? {
        turns.indices.first { i in
            i > 0 && turns[i].time > minute && turns[i].metres > turns[i - 1].metres
        }.map { turns[$0] }
    }
}

/// Everything the board shows, worked out from the table and the time alone.
enum TideBoard: Equatable {
    case tide(tenths: Int, rising: Bool, barIsOpen: Bool, highWaterAt: Double?)
    case noPredictions

    init(_ table: TideTable, at minute: Double, barNeeds: Double) {
        guard let now = table.height(at: minute), let soon = table.height(at: minute + 0.5) ?? table.height(at: minute - 0.5)
        else { self = .noPredictions; return }
        let later = table.height(at: minute + 0.5) != nil
        let tenths = Int((now * 10 + 1e-9).rounded(.down))             // never more water than there is
        self = .tide(tenths: tenths, rising: later ? soon > now : now > soon,
                     barIsOpen: Double(tenths) >= barNeeds * 10 - 1e-9, // the rule sees the figure people see
                     highWaterAt: table.nextHighWater(after: minute)?.time)
    }
}

/// The next whole minute at which the board would look different, so that
/// nothing has to run until then. Nil if nothing changes within a day.
func nextChange(_ table: TideTable, after minute: Double, barNeeds: Double) -> Double? {
    let now = TideBoard(table, at: minute, barNeeds: barNeeds)
    let first = minute.rounded(.down) + 1
    return stride(from: first, to: first + 1440, by: 1).first { TideBoard(table, at: $0, barNeeds: barNeeds) != now }
}
```

Between two turns of the tide the height follows half a wave, which is a common approximation: slow near high and low water, fast in the middle. `TideBoard` is the state. It has two cases, and no code sets it, since it is worked out whenever somebody asks.

There is one decision in it about honesty. The height is shown to a tenth of a metre. With ordinary rounding, 2.36 metres is shown as 2.4, and a skipper who has been told "2.4 is enough" reads a green number that the rule underneath calls too low. So the figure is rounded *down*, and the rule is applied to the figure that people see. The board can then never show 2.4 and "bar closed" side by side. Wherever a threshold and a rounded number stand on one screen, decide which of the two is derived from the other.

### When to wake up

The obvious way to keep the board fresh is a timer that fires every second. That is 86,400 times a day. Once a minute is 1,440. But the board can be asked a better question: when will it next look different?

`nextChange` answers it. The app sets one timer for that minute, draws, and asks again. On the day in Figure 15 the board changes 125 times.

![The height of the tide over a day, falling to 0.9 at 02:10, rising to 4.3 at 08:25, falling to 1.0 at 14:40 and rising to 4.1 at 20:50. A line marks 2.4 metres, and the times above it, 05:04 to 11:51 and from 17:34, are shaded as the bar being open. Small ticks along the bottom mark the 125 moments at which the board is drawn, dense on the slopes and sparse at the turns](02-tide-day.svg)
<p align="center">Figure 15: One day of the board. The ticks are the only moments at which the board looks different</p>

On the steep parts of the curve the board is drawn every seven or eight minutes; around low water nothing changes for 43. The same idea serves any screen that depends on time. "Due in 3 days" next changes at midnight. "Leaves in 12 min" changes in under a minute. A function that returns the state, paired with one that returns when the state will be different, replaces a timer that asks "now? now? now?".

### The board that looks fine

What can go wrong with a screen that nobody touches? It can stop. A crashed app on a phone is noticed at once. A stopped board goes on showing 2.6 metres and "bar open" in clear, friendly figures, and a boat runs aground.

Every state in this chapter so far described something the app *knows*. This failure is one the app cannot show, since it is no longer running. So the board carries a sign of life that others can read: "Worked out at 14:05", in small type. The app wakes at `nextChange` or after ten minutes, whichever comes first, so the line is never older than that while the app is alive. And the harbour office's morning list has a new entry: look at the board's time.

The other quiet failure is the end of the table. In the last days of December `height` begins to return nil, and `noPredictions` is drawn as "No tide data. Ask at the office", and not as an empty frame. From the first of December a line at the bottom says "Tide table ends on 31 December". The board asks for its own maintenance a month early.

What was left out is most of the chapter: repository protocols, a shelf, generations, a coordinator. The app has four files. What remained is the core, a state worked out by a pure function, and here it is nearly the whole program.

## Case study: an app for one Sunday

A town holds a fun run once a year. Sixty marshals stand at eleven posts along the route, and each post is to count the runners who pass, so that the organisers know when the last one is through and the road can be opened. Paper and radio had worked badly. A volunteer, a developer by day, offered to write an app. It would be used by sixty people, for six hours, on one Sunday. (Invented, numbers included.)

She knew how to build apps properly, and she did. After three weekends there were 41 files. `PostRepository` had a protocol, a real version, a cached version and a fake. `CountRunnerUseCase` called one method of it. There was a coordinator for two screens. The counting itself did not work yet.

A friend asked two questions. *Who will change this next, and when?* Nobody, and never: next year's committee will choose for itself. *Which mistakes would really hurt on the day?* Losing a count when a phone is put away, and not knowing which posts have gone silent.

Layers are paid for in advance and pay back when something changes. Here nothing would ever change. So she put each piece to the test of what it would save by six o'clock that Sunday.

| Piece | Kept? | Why |
| --- | --- | --- |
| One state for the counting screen, and a pure function that changes it | Yes | An hour of tests found two faults in "undo the last tap" |
| The count saved to a file at every tap | Yes | This is the mistake that would hurt |
| A fake server that answers late or never | Yes | The route has no signal in the wood |
| Protocol, cached version and mapping for posts | No | Eleven posts, typed into the source file |
| The use case | No | It passed one call through |
| The coordinator | No | Two screens, one button |
| Separate types for the server's JSON | No | She wrote the server too, and both would be switched off on Monday |

The second version had six files and took one weekend. On the day two phones went silent, and the organisers saw it, because each post's line showed when it had last been heard from.

This is no argument against layers. What survived is the inner part of this chapter: a single state, rules that can be tested, facts saved at once. What fell away were the borders, and a border is worth something when there are different people or different times on its two sides. The mapping between the server's names and the app's protects against a server that changes without asking you. If the server is you, for six hours, there is nothing to protect.

The danger is on the other side of the calendar. The app worked, so in autumn the committee asked for it to be used by three more towns next year. At that moment the answers to the two questions changed. The borders that had been right to leave out were now worth building, one at a time, in the order in which the new towns made them necessary, starting with the posts in the source file.

## Three weeks that went wrong

The people and figures in these stories are invented. The faults are ordinary ones, and each is told in the order in which it was understood.

### The widget that said "in 3 days"

The library's app has a widget that shows the next book due. One spring the number of late returns among its users went up, by about 240 in a month. Nobody connected the two until a reader brought her phone to the desk. It was Thursday. The widget said "Due in 3 days". The computer said that the book had been due on Monday.

The team knew that the system decides when widgets are refreshed, and that each widget has a daily allowance. So they concluded that it was not refreshed often enough, and asked for more reloads. It got worse, if anything. The allowance was used up by noon.

Someone finally looked at what the widget *read*. When the app loaded the loans, it also stored the first row for the widget to use: a `LoanRow`, ready to draw, with the text `"Due in 3 days"` in it. The app had last been opened on Friday. Every reload since then had faithfully read the same words from the same file.

![A week as columns from Friday to Thursday. The fact, due Monday 4 May, is the same in every column. The words worked out from it change each day, from in 3 days to 3 days overdue. The widget, which stored the words on Friday, says in 3 days in every column](02-widget-words.svg)
<p align="center">Figure 16: The fact stays true all week. The words were true on Friday</p>

A sentence about time goes bad while it lies there. The repair was to store what does not: the loan with its date. The widget works out the words when it draws. On iOS it goes one step further. A widget hands the system a *timeline*, a list of entries with the time from which each is valid, so the app can prepare one entry for each of the next fourteen midnights, and the text changes at the right moment without the app or the network.

The check that would have caught it takes one line in a test: load the loans on Friday, move the clock to Thursday without opening the app, and ask the widget what it shows. Every place that stores something should have such a test, with the clock moved forward and the app closed.

### A model for every drawing

On a Tuesday in October the library's server had thirty times its usual traffic. The addresses were spread all over town. It looked like an attack, and the server team turned on a limit, so that readers who really wanted something were told to try later. That lasted until the evening.

All the requests came from one version of the app, released the day before. A developer had added a tab, "What's on", with the week's events. Its model was created where the screen was declared, as the default value of a state property, and the model's `init` asked the library for the events. The screen around it showed a countdown to closing time, and so it was drawn again every second.

Each drawing made a new value for the screen, each new value made a new model, and each model sent a request. SwiftUI then kept the first model and threw the new one away. On the screen everything looked perfect. In the logs, 4,000 people who left the tab open for two minutes made 480,000 requests.

Two different things had to be true for this to happen, and both were changed.

*The model did something when it was created.* Now no `init` does anything but store what it is given. Work begins with an action, `appeared`, which the screen sends once.

*The model was created in a place that runs often.* Apple's documentation for `State` warned about it: with the older form, the default value is made every time the view is. Built with Xcode 27 or later, `State` is a macro that makes it only the first time, so a newer tool would have hidden this fault, along with the lesson. In Compose the same slip is an object created in a composable without `remember`. The model is now created by the flow, when the screen is opened.

The test they added creates a hundred models and expects no request. It has failed once since then, and the author of the change was puzzled for a minute and then grateful.

### The drawer marked Common

This one has no single day. Over fourteen months the time for a full build and test on the shared machine rose from 3 minutes to 19. People began to start a build and go for coffee. The usual suspicion was the machines, and the team bought faster ones for 14,000 pounds. The 19 became 15.

A new colleague asked for a list of the modules that each change of the last quarter had touched. A module called `Common` appeared in 41% of them. It had been created for a button style and two date functions. Since then everyone who needed something in two places had put it there: a phone number field, the loan type, a chart, an old experiment. It now held 31% of the code, and every other module used it. So two changes in five compiled the whole app again. The dearest column of the table in "What modules buy", a change that Core shows to others, had become everybody's day.

The faster machines had treated the number and not its cause. Splitting `Common` into five small modules, each with a purpose and a name in the file that says who looks after it, took two people three weeks. The build went to 6 minutes.

What changed afterwards is a rule and a number. The rule: something moves into a shared module when a *third* feature needs it, and somebody signs for it. Two uses may be a coincidence, and copying twenty lines is cheaper than a wire between two teams. The number: the share of changes that touch each shared module, printed once a month. When one of them passes 15%, somebody looks inside.

## Testing the layers

Each layer has its own kind of test, and most tests should be the cheap kinds.

| Layer | How to test | Speed | How many |
| --- | --- | --- | --- |
| Pure functions (`next`, `dueLabel`, mapping) | Tables of inputs and expected outputs | Microseconds | Many, including every edge case |
| Screen model | Fake repository and clock; send actions, check states | Milliseconds | One per behaviour |
| Repository | Fake store and scripted server responses | Milliseconds | One per source and failure |
| Screen | Render given states and compare pictures | Seconds | A few key states |
| Whole app | Drive the real app on a device | Minutes | A handful of journeys |

The second row is the workhorse. It tests behaviour, "a refresh that fails keeps the list and shows a notice", without a phone, a network or a view.

### The fake that was too kind

The library's app once had 140 green tests and a fault that cost readers their renewals. (Invented, like the other stories.) Some people who tapped Renew twice in quick succession used up two of their three renewals.

The model had a guard against that, and the guard had a test. While tidying up, somebody removed the line that puts the id into `renewing`, because "it is set and removed again at once". All tests stayed green.

Look at the fake they used at the time:

```text
func renew(_ id: String, done: (RenewResult) -> Void) {
    done(.renewed(renewedLoan))       // answers before the call returns
}
```

This fake answers *inside* the call. For it, the state "a renewal is on its way" does not exist: by the time `send(.renewTapped)` returns, everything is over. The line that seemed useless really was useless, for this fake. With a library that takes 300 milliseconds it was the only thing between a double tap and a second renewal.

`FakeLoanRepository` in this chapter holds each answer until the test releases it. A test can then look at the model in between, which is where people live. A fake should be at least as awkward as the real thing: it answers late, in the wrong order, twice for one screen, or not at all. A fake that is only fast and correct tests the code against a world that does not exist.

### One set of promises, two stores

A fake can also be wrong. If `MemoryLoanStore` behaves differently from the store that writes files, the tests prove something about an app that nobody ships. The cure is to write down what *every* loan store promises, and to run that list against all of them.

```swift
/// Keeps the loans in one file. The file has its own shape and a format number,
/// so that `Loan` can change without making old files unreadable.
final class FileLoanStore: LoanStore {
    private struct Saved: Codable {
        struct Line: Codable { let id, title: String; let due: Double; let renewals: Int; let reserved: Bool }
        let format: Int
        let loans: [Line]
    }
    private let file: URL
    init(file: URL) { self.file = file }

    var saved: [Loan]? {
        get {
            guard let data = try? Data(contentsOf: file),
                  let old = try? JSONDecoder().decode(Saved.self, from: data), old.format == 1 else { return nil }
            return old.loans.map { Loan(id: $0.id, title: $0.title, due: Date(timeIntervalSince1970: $0.due),
                                        renewals: $0.renewals, reservedByOthers: $0.reserved) }
        }
        set {
            guard let newValue else { try? FileManager.default.removeItem(at: file); return }
            let lines = newValue.map { Saved.Line(id: $0.id, title: $0.title, due: $0.due.timeIntervalSince1970,
                                                  renewals: $0.renewals, reserved: $0.reservedByOthers) }
            try? JSONEncoder().encode(Saved(format: 1, loans: lines)).write(to: file, options: .atomic)
        }
    }
}

/// What every loan store promises. `open` must return a store on the same
/// storage each time, as if the app had been started again.
func brokenStorePromises(_ open: () -> LoanStore) -> [String] {
    let day = Date(timeIntervalSince1970: 1_778_194_800)
    let a = Loan(id: "a", title: "Rówieśnicy \"nowi\"", due: day, renewals: 2, reservedByOthers: true)
    let b = Loan(id: "b", title: "", due: day, renewals: 0, reservedByOthers: false)
    var broken: [String] = []
    func expect(_ wanted: [Loan]?, _ promise: String) { if open().saved != wanted { broken.append(promise) } }
    open().saved = nil
    expect(nil, "a new store says nil, which means never saved")
    open().saved = []
    expect([], "no loans is an answer, and is not nil")
    open().saved = [a, b]
    expect([a, b], "what was saved comes back equal and in order")
    open().saved = [b]
    expect([b], "saving replaces and does not add")
    open().saved = nil
    expect(nil, "clearing leaves nothing behind")
    return broken
}
```

`brokenStorePromises` takes a function that opens a store, and calls it before each check, so that a store which keeps the value in memory and forgets to write it is found out. (For the memory store, `open` returns the same object every time, since the object is all the storage it has.) Both stores pass.

The second promise is the one to think about. `nil` and `[]` look alike in most code, and here they lead to different screens. Nil means that nothing was ever saved, so the model shows a spinner. An empty array means that the reader has no loans, and the screen says so at once. A store written as `get { inner.saved ?? [] }` seems harmless. It breaks two of the five promises, and in the app it greets every new reader with "You have no books on loan" before the first answer has arrived.

The file has a shape of its own, `Saved`, with a format number. That is the transfer type again, on the other side of the repository. `Loan` may gain a field next year, and the files on 26,000 phones will not have it. Chapter 8 deals with changing stored data in earnest.

What is not worth testing? That a screen passes a tap to its model. That a model calls one method of a repository, when the result of the call is not looked at. Such tests repeat the code in other words, and they fail whenever it is improved. A good test describes something that a reader of the library would notice.

## Taking an old screen apart

Few people get to build the layered version first. Usually there is a screen that works, more or less, and has grown for three years. This one had 1,900 lines, and its heart looked like this:

```text
func onRefreshTapped() {
    if loans.isEmpty { isLoading = true } else { isRefreshing = true }
    http.get("/v2/loans?card=\(Session.shared.card)") { json, error in
        if error != nil { self.hasError = true; self.isLoading = false; self.draw(); return }
        self.loans = []
        for row in json["loans"] {
            let days = Calendar.current.days(until: date(row["due_date"]))
            if row["branch"] == "HOME" { self.loans.append(..., renew: false) } else { ... }
        }
        self.isLoading = false; self.isRefreshing = false
        UserDefaults.save(self.loans); self.draw()
    }
}
```

The tempting plan is to write the new screen beside it and swap them. It fails for a reason that sits in the middle of that listing: `if row["branch"] == "HOME"`. Nobody on the team knew what it was for. It turned out that books brought by the home delivery service cannot be renewed in the app, because a volunteer collects them on a fixed day. A clean new version would have lost that rule, along with four others like it.

So the screen is taken apart in place, in steps that can each be released.

| Step | What changes | What tells you it is safe | The way back |
| --- | --- | --- | --- |
| 1. Pin it down | Nothing. Write tests of what a person sees now, odd things included | They pass | None needed |
| 2. Pull out the pure parts | Date labels, sorting, the renewal rule become functions; the old code calls them | The same tests, plus a table for each function | Undo one commit |
| 3. Put a door in front of the server | `http.get` goes behind `LibraryServer`; the old code uses it | The pinned tests can now run without a network, and faster | Undo one commit |
| 4. One state | The flags become `ScreenState`, moved by `next` | Both versions run through every order of events; each difference is explained | A flag keeps the old drawing |
| 5. The model moves out | State and actions leave the screen | Tests of the model; the screen has no `if` about rules any more | The same flag |
| 6. The repository | Fetching, storing and mapping leave the model | The promises, for the store; scripted answers, for the server | The same flag |
| 7. Take the old one away | Delete the flag and everything it kept alive | The flag has been on for everyone for two releases | There is none, so not earlier |

Steps 1 to 3 are the ones that people skip because they add nothing visible. They are also the ones that can be done on a normal Tuesday between two features, and each leaves the code better even if step 4 never comes.

### Every difference, explained

Step 4 replaces the logic at the heart of the screen, and "the tests pass" is not enough comfort. But here both versions can be run through the same events, and compared by the only thing that counts, which is what the person sees.

```swift
/// What a person can see of the loans screen, whichever code drew it.
enum Picture: String {
    case blank, spinner, errorPage = "error page"
    case list, listRefreshing = "list, small spinner", listWithNotice = "list, notice"
}

func picture(_ old: FlagScreen) -> Picture {
    if old.hasError { return .errorPage }
    if old.isLoading { return .spinner }
    if old.hasItems { return old.isRefreshing ? .listRefreshing : .list }
    return .blank
}

func picture(_ new: ScreenState<Int>) -> Picture {
    switch new {
    case .loading: return .spinner
    case .failed: return .errorPage
    case .showing(_, refreshing: true, _): return .listRefreshing
    case .showing(_, _, let notice): return notice == nil ? .list : .listWithNotice
    }
}

struct Difference: Hashable { let old: Picture, new: Picture }

/// Runs both screens through every order of events up to `length`, and returns
/// each way in which their pictures differ, with the shortest story that shows it.
func differences(upTo length: Int, old handle: (inout FlagScreen, ScreenEvent<Int>) -> Void = { $0.handle($1) })
    -> [(what: Difference, after: String, count: Int)] {
    let events: [(String, ScreenEvent<Int>)] = [("refresh", .refresh), ("loaded", .loaded([1])), ("broke", .broke("x"))]
    var found: [Difference: (after: String, count: Int)] = [:]
    var stories: [(names: [String], old: FlagScreen, new: ScreenState<Int>)] = [([], FlagScreen(), .loading)]
    for _ in 0..<max(0, length) {
        stories = stories.flatMap { story in
            events.map { name, event in
                var old = story.old
                handle(&old, event)
                return (story.names + [name], old, next(story.new, event))
            }
        }
        for story in stories where picture(story.old) != picture(story.new) {
            let what = Difference(old: picture(story.old), new: picture(story.new))
            found[what, default: (story.names.joined(separator: ", "), 0)].count += 1
        }
    }
    return found.map { ($0.key, $0.value.after, $0.value.count) }.sorted { ($0.count, $0.after) > ($1.count, $1.after) }
}
```

Up to a length of eight there are 9,840 orders of the three events. In 9,075 of them the two screens end with different pictures. That sounds like a disaster. Sorted by kind, it is four lines.

| Shortest story | The old screen shows | The new one shows | How often |
| --- | --- | --- | --- |
| loaded, broke | Error page | List with a notice | 3,025 |
| broke, loaded | Error page | List | 3,025 |
| loaded, broke, refresh | Error page | List, small spinner | 2,778 |
| broke, refresh | Error page | Spinner | 247 |

The left column is the same four times over. `hasError` goes up and never comes down, as the section on flags found. One line, `hasError = false` before each event, and the comparison is run again. The last three rows vanish and one is left: *loaded, broke*. That one is no slip. The old screen replaces the list by an error page when a refresh fails, and the new one keeps it.

![Two bars for the 9,840 orders of events. Before the repair 9,075 are shaded as different, in four kinds. After one line is changed in the old screen only one kind is left, 3,025 orders, and it is marked as wanted](02-old-new.svg)
<p align="center">Figure 17: Differences between the old and the new screen, before and after one line was mended in the old one</p>

This is how such a comparison should be used. Most of the 9,075 are old bugs, found for nothing. The rest are decisions, and each can be shown to the librarian as a story of two steps with two pictures: "The list is there, a refresh fails. Before: this. From now on: that. Do you agree?"

Mending the old screen first has another advantage. The bug fix can go out this week, by itself, and the change of design goes out later, by itself. When something looks odd afterwards, you know which of the two it was.

There is a catch hidden in the last row standing. Suppose that you had started from the other end and taught the old screen to keep its list after a failure. Then its small spinner would have gone on turning after every failure, because `broke` never cleared `isRefreshing`. The error page had been covering that second bug for three years. When one fault hides another, repairing the first makes things look worse, and people conclude that the repair was wrong.

### Letting the new one watch

The list of events in a test comes from the team. The real one comes from readers. So before the new model draws anything, let it run in the dark: the old screen works as ever, the new model receives the same events, and the app compares the two pictures and reports only the *kinds* of difference, never the contents.

In the library's case, two weeks of this gave 1.1 million comparisons and 312 differences of a kind that no test had shown. All were in rows whose date label differed by one day. The reports also carried the phone's time zone, and in these it was never the library's. The old screen counted days on the phone's calendar. The new one counts on the library's. The new one was right, and it was good to know that before a reader on holiday in Oslo asked.

## A bug report you can replay

"The list was empty and then it came back" is a typical report. The person is telling the truth, and nobody can reproduce it. With one state and a pure `next`, what happened on the screen can be written down almost completely: it is the list of events.

```swift
/// The last things that happened on a screen, short enough to travel with a
/// report and without anything personal: how many items came, not which.
struct Trail {
    let limit: Int
    private var marks: [String] = []
    init(limit: Int) { self.limit = limit }

    var text: String { marks.joined(separator: " ") }

    mutating func add<Item>(_ event: ScreenEvent<Item>) {
        switch event {
        case .refresh: marks.append("r")
        case .loaded(let items): marks.append("l\(items.count)")
        case .broke(let reason): marks.append("b" + reason.filter { $0.isASCII && $0.isLetter }.prefix(12).lowercased())
        }
        if marks.count > limit { marks.removeFirst() }
    }

    /// Plays a trail through the same rules the app uses. Unknown marks are skipped.
    static func replay(_ text: String, from start: ScreenState<Int> = .loading) -> [ScreenState<Int>] {
        var state = start
        return text.split(separator: " ").compactMap { mark in
            switch mark.first {
            case "r": state = next(state, .refresh)
            case "l": state = next(state, .loaded(Array((1...1000).prefix(max(0, Int(mark.dropFirst()) ?? 0)))))
            case "b": state = next(state, .broke(String(mark.dropFirst())))
            default: return nil
            }
            return state
        }
    }
}
```

`Trail` keeps the last events as short marks. `r` is a refresh, `l6` an answer with six items, `btimedout` a failure and its reason. Fifty of them rarely fill 200 bytes. Attached to a crash report or to a message from "Send feedback", they turn a memory into a film: `replay` runs the marks through the same `next` that the app uses and gives back every state that the person saw.

Here is a real pattern from the invented library's inbox. Reports about empty lists carried trails that ended in `r l6 r l0`. Six loans, a refresh, and none. Nobody returns six books between two taps. The replay shows `showing([])` without any notice, so the screen did what it had been told, and the fault was further down. That was the day the date format changed, and the reason why `readLoans` counts what it skips.

The trail says how *many* items came and not which. Because `next` never looks into an item, the numbers are enough to rebuild every state, so nothing personal has to leave the phone. The reason is cut down to letters and to twelve of them, since text from elsewhere can contain anything, including a card number in an address.

It has limits. There are no times in it, so a race between a renewal and a refresh cannot be seen. Add a mark for a renewal and its answer if you need that, before you add clocks: the order of events is usually enough, and exact times say more about a person's day than a bug report needs.

## What each layer may know about a person

What somebody borrows from a library can say a good deal about their health, their faith or their worries. The layers help here too, because each needs less than one might think, and a layer cannot give away what it never had.

| Layer | What it needs | Where it can escape | What to do |
| --- | --- | --- | --- |
| Networking client | Card number, session token | Request logs, crash reports | Veil both; log the path without its parameters |
| Repository | Loans, due dates | The stored copy; backups | Store what the screens need; delete it at sign-out |
| Shelf and model | Loans in memory | Trails, error messages | Count, do not quote |
| Screen | Titles | The app switcher's picture; a shoulder in the tram; a shared screen | Cover it when the app goes to the background |
| Widget | The next due date | A phone lying on a table | "1 book due tomorrow", with the title only if the reader asks for it |

The fourth row surprises people. When an app goes to the background, iOS takes a picture of its screen for the app switcher, after the app's own method for that moment has returned, and Apple asks developers to remove sensitive information before that. On Android, a window marked with `FLAG_SECURE` appears blank in such pictures and cannot be captured in screenshots. That also stops the reader from sending a screenshot to a friend, so for a library a neutral cover on leaving is the gentler choice. Which one fits is decided per screen, and it is a decision about people, so it belongs in the design and not in a code review.

Logs are where good intentions fail. Nobody writes `log(cardNumber)`. Somebody writes `log("request failed: \(request)")`, and the request contains the card. The type system can prevent it.

```swift
/// A value that is not to appear in a log, whichever way somebody prints it.
struct Veiled<Value>: CustomStringConvertible, CustomDebugStringConvertible, CustomReflectable {
    private let value: Value
    init(_ value: Value) { self.value = value }

    /// The only way to the value, easy to find in a review.
    func unveiled() -> Value { value }

    var description: String { "(veiled)" }
    var debugDescription: String { description }
    var customMirror: Mirror { Mirror(self, children: []) }
}

/// One sentence for a row, for people who hear the screen instead of seeing it.
func spoken(_ row: LoanRow) -> String {
    let state = row.renewing ? "Renewing now" : row.canRenew ? "Can be renewed" : "Cannot be renewed"
    return "\(row.title). \(row.due). \(state)."
}
```

A `Veiled` value prints as "(veiled)" on its own, inside a sentence, inside another struct, and in a full `dump`. The last is worth testing, because `dump` ignores `description` and walks through the stored properties, and it is `customMirror` that stops it. The value comes out only through `unveiled()`, a word that is easy to search for. In the library's app it appears in two places, both in the networking client.

This guards against accidents and nothing else. It does not encrypt, and a debugger sees through it. Accidents are what happens in practice.

### The same screen, heard

A reader who is blind uses the loans screen through speech. What does she hear? If nobody thought about it, she hears the pieces of each row one at a time, "Old News", "Due in 3 days", "Renew, button", and swipes three times per book.

`spoken` puts a row into one sentence. It is a pure function from a `LoanRow`, so it can be tested in a table, and it lies in the model's world with the other phrases. The screen only attaches it. That it needs `renewing` shows why this is not decoration: the sighted reader sees a spinner on the row, and somebody else has to be told.

Two moments need more than labels. When a renewal is confirmed, a banner appears for a few seconds. The web's accessibility guidelines ask that such status messages reach assistive technology *without* taking the focus away, and that is a good rule for apps. On iOS the app posts an announcement. On Android, the method for announcing any text was deprecated with API level 36, and its documentation points to better ways: for a banner like this one, mark it as a *live region*, whose changes are read out. Either way the cause is the model's `message`, so the spoken and the drawn banner cannot differ.

The second moment is the move. The renewed book leaves the third place for the seventeenth. If the focus stays on the third place, the reader now hears a different book, and a double tap renews that one. If it follows the book, she has lost her place in the list. Neither is good. A later version of the library's app solved it in the model, for everybody: a renewed book keeps its place until the next refresh, with "Renewed" in the row. (The listing in this chapter still moves it at once.) It was asked for by one blind reader. Afterwards the sighted ones stopped tapping the wrong book as well.

## After release

The layers offer natural places to count things, because everything of interest crosses a border. Count at the border, send totals, and choose in advance which number should wake somebody.

| What to count | Where | Usual value (illustrative) | When to look |
| --- | --- | --- | --- |
| Openings that show loans within half a second | Model: from `appeared` to the first `showing` | 94% | Below 90% for a day |
| Refreshes that fail with a list on screen | Model | 3% | Above 8% for an hour: the server or a network |
| Refreshes that fail with nothing on screen | Model | 0.2% | Above 1%: the stored copy is not doing its job |
| Records skipped when reading | Repository | 0 | Any, for an hour |
| Renewals ending as `unknown` | Repository | 0.6% | More than 40 in a week |
| Late answers ignored | Shelf | 1% | A jump after a release, in either direction |
| Models of one kind alive when the app goes to the background | Test versions only | 1 | 2 or more |

The fourth row would have shown the empty lists on the first morning. The second and third are deliberately separate. Added together they make "failed refreshes, 3.2%", a number that hides whether anyone was left with an empty screen.

Where does "more than 40" come from? The app sees about 4,000 renewals a week, and 0.6% of them is 24. Counts of rare, unrelated events scatter by roughly the square root of their size, here about 5. So an ordinary week lies between 14 and 34, and 40 is more than three times the usual scatter above the average. An alarm above 30 would ring for nothing about once in ten weeks, and people would learn to turn it off. An alarm at 100 would sleep through a fault that had quadrupled the losses.

When the count of skipped records rises, the first ten minutes go like this. *Which reason?* The reasons name fields, so "due_date not understood" points at the server's last change. *Which versions?* If all versions are affected, the server changed. If one is, that release did. *What do readers see?* If everything is skipped, they still have the stored copy and a notice, and there is time. If some records are, they see incomplete lists, and that is urgent. *Who can undo it?* Usually the server team, within minutes. The app cannot, for days, which is why the first call goes to them.

## Common mistakes

| Mistake | Why it hurts | Instead |
| --- | --- | --- |
| Several flags for one screen | Impossible combinations appear on screen | One `enum` state |
| An error page replaces content on a failed refresh | The person loses what they were reading | Keep the items, show a notice |
| The view formats dates and checks rules | Untestable logic in the most-changed layer | Format in the model, in plain functions |
| Server types used in screens | A renamed field breaks every screen | Map to app types in the repository |
| Editing rows in place | In-flight work is lost on the next refresh | Derive rows from the sources of truth |
| Calling `Date()` and singletons inside models | Tests depend on the clock and on each other | Inject the clock and the services |
| Three layers for a four-switch settings page | Boilerplate with no benefit | Grow the structure when the need appears |
| Dropping unreadable records in silence | A changed format looks like an empty list | Return what was skipped with what was read |
| Ordering refreshes among themselves only | An old list undoes a newer renewal | One counter for questions and changes |
| Storing words, or rows that are ready to draw | "In 3 days" is still there three days later | Store facts, work out the words when drawing |
| Starting work in an `init` | Every extra copy of the object sends a request | Start with an action |
| Changes that end with the screen | A quick Back cancels a renewal on the phone, and the library still makes it | The repository owns changes |
| Fakes that answer at once | The state in between is never tested | Let the test release each answer |
| A shared module for everything used twice | It becomes the slowest part of every build | Wait for the third use, and give it an owner |

## In the interview

When you are asked to design a screen or an app, draw the three layers early and say what each one owns. Then show that you know why: one state, one direction, data in the app's own types, and dependencies passed in. Use a concrete screen, as this chapter did, and talk through one failure ("the refresh fails while loans are showing") and one race ("two refreshes answer out of order").

**"Why not call the network directly from the view model?"** Because then the view model knows URLs, JSON and the store, and every screen that shows loans repeats that work. With a repository, the view model asks for loans in the app's own terms, the stored copy and the fresh copy come through one door, and the test replaces the whole data side with a fake.

**"How do you handle one-off events such as a banner, or opening another screen?"** Treat them as state that is consumed: the model sets `message`, the screen shows it and sends `messageShown`. A fire-and-forget event is lost if the screen is not listening at that moment, for example during a rotation or while it is being rebuilt.

**"Two screens show the same unread count. Where does it live?"** In one repository or store that both screen models observe. Neither screen model owns it, and neither tells the other about changes. When the count changes, both see it.

**"How would you test that a failed refresh keeps the list?"** Give the model a fake repository, send `appeared`, deliver two loans, send `pulledToRefresh`, call `failed`, and check that the state is `showing` with the same two rows and a notice. No device, no network, a few milliseconds.

**"MVVM or MVI?"** Either, if the screen has one state and data flows one way. MVVM with a single state value and a pure reducer gets most of the benefits of MVI with less ceremony.

### A mock interview: the swimming school

The interviewer's thoughts are in italics.

**Interviewer:** A swimming school teaches 400 children. At the pool, teachers note which skills each child has passed: floating, diving for a ring, and so on. Parents want to follow this at home. How would you structure the app?

**Candidate:** Is it one app or two? The teachers and the parents seem to do opposite things. One group writes, the other reads.

**Interviewer:** What would you suggest? The school has three developers.

**Candidate:** One code base and two apps. They share the types and the data side, and have separate screens. The reason is mostly about rights. A teacher sees a group of eight children, a parent sees one or two. If the parents' app does not contain the group screen at all, a mistake in a flag can't show it to them. The server must check the rights anyway, but I would like both.

*A good first minute. The question about one app or two is really a question about borders, and the answer gave a reason that isn't taste.*

**Interviewer:** Fine. Take the teachers' app. Draw me the layers.

**Candidate:** The screen at the top. Then a view model. Then use cases: `LoadGroup`, `MarkSkill`, `UndoSkill`. Then repositories, for children and for skills. Then data sources, one remote and one local. So five layers.

**Interviewer:** What does `MarkSkill` do?

**Candidate:** It takes the child, the skill and the date, and calls the repository's `mark` method.

**Interviewer:** And then?

**Candidate:** Then it returns the result. That is all it does, to be honest. If I look at the three of them, none has a rule in it. I would leave them out. If the school later wants "all six skills passed, so suggest the next badge", that rule needs skills, badges and perhaps the calendar, and it would get a class of its own. Until then it is three layers.

*The first answer was recited. One short question was enough for the candidate to look at the drawing and take two boxes away, saying why, and saying when they would come back. That is worth more than having drawn three to begin with.*

**Interviewer:** The group screen. Eight children, and six skills for this level. What is its state?

**Candidate:** One value. Loading, failed with a reason, or showing. Showing has the group, the marks, whether a refresh is running, and an optional notice. The marks are a set of pairs, child and skill. From that I work out a grid of 48 cells, each empty, passed or saving. "Saving" is not stored in a cell. The model keeps a set of marks on their way, and the grid is worked out from the two.

**Interviewer:** Why not store it in the cell?

**Candidate:** Because a refresh replaces the cells. If the spinner lives there, a refresh in the middle of a save would wipe it out, or worse, bring it back when the save is done.

*Precise, and in terms of what would go wrong. Many candidates say "derived state" and can't say what it prevents.*

**Interviewer:** The teacher stands in the water with a tablet in a plastic pouch. What does that change?

**Candidate:** The screen, mainly. Big cells, no small buttons, no "are you sure" dialogs, because wet fingers hit the wrong cell often and confirming 48 times is torture. So a tap takes effect at once and can be undone. After "Mia passed floating", a line appears with "Undo". That line is part of the state, like any message. It stays for some seconds or until the next tap.

**Interviewer:** Who counts the seconds?

**Candidate:** The model, with a clock that is passed in. Then I can test that Undo is still there after four seconds and gone after ten, without waiting for ten seconds.

**Interviewer:** She taps a child's name, and the child's page opens with all 24 skills. There she marks "treading water" as passed and goes back. What does the group show?

**Candidate:** The new mark. Both screens watch the same store, so nobody has to tell the other.

**Interviewer:** She pulls to refresh while that mark is being saved.

**Candidate:** Every refresh has a number, and an old answer is ignored. So that is covered.

**Interviewer:** Is it?

**Candidate:** Let me play it through. She marks the skill, the request goes out. She pulls, the list request goes out as well. The server reads the list first, without the mark, then stores the mark. The mark's answer comes back, the cell turns green. Then the list comes, and it is the newest refresh, so my number lets it in. The cell goes white again. No, it isn't covered. The number only orders refreshes among each other. I need marks and refreshes in one sequence. When a list arrives, every cell that was confirmed after the list was asked for keeps its value.

*This is the best passage of the interview. The candidate had a stock answer, was doubted with two words, and checked it by playing events in order and not by defending it. The fix is right. I would have accepted "refuse a refresh while something is being saved" too, if the cost had been named.*

**Interviewer:** The Wi-Fi at the deep end is bad. Does the mark wait?

**Candidate:** I would store marks on the tablet first and send them when there is a connection. A mark is a fact that one teacher establishes, so there is little for the server to refuse. That part deserves its own discussion. For the structure, it changes only the repository. The screen model would not notice, apart from a third look for a cell, "saved here, not sent yet".

**Interviewer:** Good, leave it there. Parents get a widget: "8 of 24 skills". Where is the 8 counted?

**Candidate:** In one function in the shared code, from the marks. The widget stores the marks or the count, with a time. The sentence is made when it is drawn, because it may be shown in another language, and because the total changes if the school adds a skill.

**Interviewer:** Suppose that the school sells the app to forty other schools. Each has its own skills, its own levels and its own colours. What in your structure breaks?

**Candidate:** If I had written the skills as an enum in the code, everything. So they should be data from the first day: a list with an id, a name and a level. That costs nothing extra now. Colours belong to the screens, in one place. The bigger change is that a teacher may work at two schools. Then there is a level between "the app" and "the group": the school. Everything that belongs to it, its store, its skills, its children, should live and end together, so that no child of one school ever appears in the other. I'd build that when the second school signs, not now. But I would avoid singletons today, because they are what would make it hard.

*A question about the future usually brings out over-engineering. Here the candidate separated what costs nothing today and is painful later (skills as data, no singletons) from what can wait.*

**Interviewer:** What do you test first?

**Candidate:** The function that takes the state and an event. Then the story we just played, as a test with a fake that lets me choose the order of the answers. Then one that opens and closes the child's page fifty times and checks that no model is left. On a real tablet I'd test one thing by hand, in the pool: whether the cells can be hit with wet fingers.

*Hire. Two answers came from memory and did not survive a question, and both times the candidate noticed, worked it out aloud and ended somewhere better. What I missed: who may see a child's record, and what happens to it when the child leaves the school. These are children's data, and I would have liked to hear it without asking.*

## Questions and answers

**May a screen model import the user interface toolkit?** Avoid it. The moment it does, its tests need that toolkit, and it starts to hold colours and fonts. If the model must say that something is urgent, let it say `overdue: true` and leave the red to the screen. Two exceptions are common in practice: the small part of the toolkit that makes an object observable, and types for translatable text.

**Where does validation live?** In up to three places, for three different reasons. The form checks while someone types, to help. The app's own type refuses to exist with nonsense in it, to protect the code. The server checks everything again, because it cannot trust the app. Only the third is a guarantee. The first two may explain more kindly, and they must never refuse something that the server would accept.

**Should a repository throw, or return a result?** Either, as long as the caller can see every way it may fail. A plain `throws` in Swift says *that* something can go wrong and not what. If the model must treat "sign in again" and "no connection" differently, give it a type with those cases. For `renew`, the uncertain ending is neither a success nor an error, so a result type with three cases describes it better than throwing.

**One state for each screen, or one for the whole app?** With one large state, every change is visible in one place and can be recorded and replayed. The price is that every screen depends on a type that contains everything, and that unrelated changes wake each other up unless each screen selects its part carefully. This chapter puts shared *facts* in a store for the signed-in person and keeps each screen's own state with the screen. That gives the replay for a screen, which is where most reports come from.

**When is a screen model too big?** When its actions fall into groups that never touch the same part of the state. A home screen with loans, events and opening hours has three such groups. Make three small models and let the screen place them one below the other, each with its own loading and failure. Then the events can fail while the loans are shown. The number of lines matters less than that.

**Where does the "next page" of a long list live?** The position in the list, a token or a cursor, belongs to the repository or to a small feed object under the model, because it is the server's idea. That more is being loaded belongs to the state, because the person sees it. The screen reports only that a certain row became visible. Chapter 3 builds such a feed.

**Does every class need a protocol?** No. A protocol pays when there are at least two implementations, and a fake counts as one. So the repository, the server and the store have one here. `LoanShelf`, `RenewSoonDue` and `next` have none: tests use the real ones, since they are quick and have no side effects. A protocol with one implementation and no fake is a second file to keep in step.

**What happens to a request if the person leaves while it is running?** If it was a question, cancel it if that is easy, and in any case ignore the answer. If it was a change, let it finish, store the result, and show it wherever the person is now, if they need to know. The two kinds need different owners, which is why a screen should not start a change by itself.

**Where do the calls for usage statistics go?** Not into the screens, or a redesign will break the figures. The model knows what was *meant*: "renewal asked for", "refresh failed with a list on screen". Put a single line in `send` that passes each action to a recorder handed in from outside, without contents. A test can then check that the action is recorded once, and that nothing personal goes with it.

**And where are feature switches read?** Once, near the top, by whoever builds the screen. Passing `showsRenewAll: true` into a model keeps the model testable in both positions. Reading the switch deep inside a function means that a single screen can change its mind halfway, and that a test has to set a global value.

**Can two screen models talk to each other?** Not directly. If both need the same fact, it belongs in a shared store. If one screen produces something for the other, such as a branch chosen from a list, the coordinator that opened the second screen receives the answer and passes it on. A model that holds another model has taken over its lifetime as well, and that is where leaks begin.

**Which layers can be shared between iOS and Android?** From the bottom upwards, with rising difficulty. Types, rules and mapping are the easiest, and sharing them also makes sure that both apps count days in the same way. Repositories and stores come next. Screen models can be shared, and Google's `ViewModel` library supports it, but the two platforms have different ideas of when a screen begins and ends. Whatever you share, share the tests first. A list of cases with expected results is useful even to a team that writes everything twice.

**Is copying a whole array for each new state not slow?** Swift's arrays share their storage until one copy is changed, so handing an array from state to state costs next to nothing. What costs is making new rows, sorting them and comparing them. For tens or hundreds of rows, forget it. For thousands, keep the sorted order as long as the sorting rule and the data are the same, and work out only the rows near the visible part.

**The team thinks that all this is too much. How do you begin?** With the one part that nobody has to believe in: take the screen with the most reported faults, and write its state as an enum with a pure function. It is a day of work, it touches one file, and it removes a class of bugs that everybody has seen. The repository follows when a second screen needs the data. Arguments about folders can wait until there are too many files to find something.

**What would you do differently in an app made by one person?** Keep the state and the pure functions, because they save time from the first week. Keep the clock as a parameter. Drop most protocols, all modules and the coordinator, and write down in one paragraph what would make you add each of them. Then you will recognise the day when it comes.

## Try it

1. Add a state for "loaded, but there is nothing here". Is it a new case, or an empty list?
2. Two screens show the same unread count. Where should it live?
3. Add a `cancelled` event to `next`, sent when the person stops a refresh. What should it do in each state?
4. The stored loans are showing when the phone joins a hotel's Wi-Fi, and the "refresh" returns the hotel's sign-in page. What does the person see? Is that the best message?
5. The server starts sending `"due_date": "2026-05-07T23:00:00Z"`. What happens in the app, once with `decodeLoans` and once with `readLoans`? How would you notice?
6. Here is a piece of a screen for a seed library, where members borrow packets of seed. Name everything that is in the wrong layer, and say where it should go.

```text
Button("Borrow") {
    if member.packetsThisYear < 12 {
        http.post("/v3/borrow", ["seed_id": seed.id]) { answer in
            packetsLabel = "\(12 - member.packetsThisYear - 1) left this year"
            lastBorrowed = Date()
            if answer.status == 200 { openScreen(ThankYouScreen()) }
        }
    }
}
.tint(seed.isRare ? .orange : .green)
```

7. A `LoanShelf` is new. In order: a ticket is taken and handed in with loans a (due 5 May), b (6 May) and c (7 May). A second ticket is taken. The library confirms a renewal of a, now due on 19 May. A third ticket is taken. The library confirms that c is back. Now the third ticket's list arrives: a (19), b (6), c (7). Then the second ticket's list arrives: a (5), b (6), c (7). Give the number of each ticket and each change, and what the shelf holds after every step.
8. A refresh overlaps with *two* renewals, of different books. In how many orders can the nine moments happen? Guess what share of them leaves at least one wrong date when each answer simply replaces what was there, and then work it out or write a program.
9. The person taps the catalogue tab, opens book m, its branch, a new book n there, and then, from "Readers also borrowed", book m again. Next they tap a reminder for loan b7 and press Back twice. Then they choose the catalogue tab, and tap it once more. What is the path after each step?
10. An app has these modules: Core (20 s), Map (30 s, uses Core), Diary (50 s, uses Core and Map), Photos (40 s, uses Core) and App (10 s, uses all). Two modules can be compiled at once. How long does a rebuild take after a change inside Photos, after a visible change in Map, and after a visible change in Core? Then Diary is changed to use a small module MapDoor (2 s, uses Core) and no longer Map itself. What does the visible change in Map cost now?
11. The loans screen stays open overnight on a tablet in the reading room. At which moments must its rows be worked out again? Write the function that returns the next one.
12. Write the function that chooses the plural form for Arabic. The Unicode rules for whole numbers are: *zero* for 0, *one* for 1, *two* for 2, *few* if the last two digits are 03 to 10, *many* if they are 11 to 99, and *other* for the rest.
13. The bakery's tablet restarts while a bowl with 2,500 grams stands on the scale. The app had stored "step 2, base 2,499.9". Write what is needed to carry on. What should happen if the stored step is 7 and the recipe has four?
14. The library puts a tablet next to each door, where readers hold their card to a reader, see their loans, renew them, and walk away. Most do not sign out. Which objects belong to which lifetime, and what ends a reader's?

### Answers

**1.** An empty list: `.showing([], refreshing: false, notice: nil)`. Every rule in `next` already works for it: a refresh keeps it, a failure adds a notice to it. A separate `.empty` case would need its own copy of each rule. The screen decides how to draw an empty list, with a friendly message and perhaps a link to the catalogue. If you need to tell "no loans" from "no loans matching your filter", add the filter to the state, not a new case.

**2.** In a shared repository or store that both screen models watch, so there is exactly one copy of the number. If the badge on the app's icon shows it too, that is a third watcher.

**3.** While refreshing, the items stay and the spinner goes. While loading, there is nothing to show, so the state becomes `failed` with a message of its own. In every other state nothing happens.

```swift
/// `next` with one more event: the person stopped waiting.
func nextAfterStop<Item>(_ state: ScreenState<Item>) -> ScreenState<Item> {
    switch state {
    case .loading: return .failed("Stopped. Pull down to try again.")
    case .showing(let items, refreshing: true, _): return .showing(items, refreshing: false, notice: nil)
    default: return state
    }
}
```

Add a row to the tests for each case, and remember to stop the request too, or its answer will arrive and be accepted. Bumping `generation` makes the model ignore it. All four promises still hold, which `brokenPromises` can confirm once the event is in its list.

**4.** The repository cannot decode HTML, so it reports "The library sent something this version cannot read." The stored list stays, which is right, but the message wrongly suggests the app is out of date. Better: check that the response's content type is JSON before decoding, and report anything else as "Can't reach the library", as `fault(status:isJSON:)` does. Chapter 1 described why "connected" does not mean "online".

**5.** `split(separator: "-")` produces "2026", "05" and "07T23:00:00Z". The last is not a number, so `compactMap` drops it, the guard fails and every loan is skipped. With `decodeLoans` the person sees an empty list, which is the worst kind of failure because it looks like success. With `readLoans` the reading has no loans and a reason for each skipped record, so it is not believable, the stored copy stays, and the reasons are counted. You would notice on the day itself, from the count. Keep a test as well that decodes a saved copy of a real server response, so that the change fails there before it reaches people.

**6.** The limit of 12 packets is a rule, and belongs to the app's own type for a member, with the server deciding in the end. The request, its path and the name `seed_id` belong to the repository. The sentence "left this year" is a phrase worked out from the state, and here it is computed from a number that was read before the request, so two quick taps show the same text twice. `Date()` should come from a clock that is passed in, and the date of borrowing should come from the server's answer. Opening the next screen is the coordinator's work. Only the tint is at home here, and even there `isRare` should have a second sign beside the colour. One thing is missing altogether: when the status is not 200, nothing happens, and the person taps again.

**7.** The first ticket is number 1, and the shelf holds a5, b6, c7. The second ticket is 2. The renewal of a is change 3, and the shelf holds b6, c7, a19. The third ticket is 4. The return of c is change 5, leaving b6, a19. The third ticket's list arrives with ticket 4. For a, the last change was 3, which is older than 4, so the list's version is taken, and it says 19 as well. For c, change 5 is newer than 4, so the shelf's own version counts, and that is "gone". It still holds b6, a19. The second ticket's list has number 2, and a list with number 4 has already been accepted, so it is ignored as a whole.

**8.** The nine moments can be ordered in $\frac{9!}{3!\,3!\,3!} = 1680$ ways. In 408 of them at least one date ends up wrong, which is 24%, and in 96 both do. With one renewal it was 15%. Each further change that overlaps with the refresh adds its own chance of being undone, so the busier the reader, the more likely the fault. The shelf still leaves none.

**9.** Catalogue, first screen. Then [m], [m, branch], [m, branch, n]. Book m is already open, so the path goes back to [m]. The reminder switches to the loans tab with [b7]. The first Back leaves the empty path, the list of loans. The second does nothing here, and the platform decides, usually by leaving the app. Choosing the catalogue shows [m], because that tab was left as it was. Tapping it once more leads to its first screen.

**10.** Inside Photos: 40 + 10 = 50 seconds. Visible in Map: Map, then Diary, then App, 30 + 50 + 10 = 90. Visible in Core: Core takes 20, then Map and Photos run side by side, Diary starts when Map is ready at 50 and ends at 100, and App ends at 110. With MapDoor nobody but App uses Map, so a visible change in it costs 30 + 10 = 40 seconds. A change of MapDoor itself costs 62: the door, then Map and Diary side by side, then App. That is the bargain: changes to the door are dearer than changes to the room behind it, and rarer.

**11.** Every label depends on the date and nothing else on the clock, so once after each midnight, in the library's time zone. A renewal or a refresh works the rows out anyway.

```swift
/// The next moment at which any "Due in 3 days" can change: midnight where the
/// library is, which is not always 24 hours after the last one.
func nextMidnight(after now: Date, calendar: Calendar) -> Date {
    let tomorrow = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now))
    return calendar.startOfDay(for: tomorrow ?? now.addingTimeInterval(86_400))
}
```

Adding 86,400 seconds to the last midnight is wrong twice a year: from 0:00 on 29 March 2026 to the next midnight in London there are only 23 hours. The last line looks superfluous and is not. In some places the clocks go forward *at* midnight, so that the day begins at 1:00. Cairo does that on 24 April 2026, and `startOfDay` knows it. On a phone the timer may not fire while the app is asleep, so the rows are also worked out when the app comes back to the foreground.

**12.** The order of the cases does the work. 100 and 102 end in 00 and 02 and belong to *other*, while 0, 1 and 2 themselves have forms of their own, so the exact numbers are tried first.

```swift
enum PluralForm { case zero, one, two, few, many, other }

/// The Unicode plural rule for Arabic, for whole numbers from 0 upwards.
func arabicForm(_ n: Int) -> PluralForm {
    switch (n, n % 100) {
    case (0, _): return .zero
    case (1, _): return .one
    case (2, _): return .two
    case (_, 3...10): return .few
    case (_, 11...99): return .many
    default: return .other
    }
}
```

103 is *few*, 111 is *many*, 200 is *other*. Test functions like this against the examples in the published rules, never against your ear.

**13.** The session has to begin at a step with a base. Because the two values come from a file, they are checked first.

```swift
extension DoughSession {
    /// Carries on from the last weight at rest, as it was stored. Nil if the
    /// stored step does not belong to this recipe.
    init?(steps: [DoughStep], resumingAt step: Int, base: Double) {
        guard (0...steps.count).contains(step), base >= 0 else { return nil }
        self.init(steps: steps)
        self.step = step
        self.base = base
        state = step < steps.count ? .pouring(steps[step], shown: 0) : .finished
    }
}
```

A step of 7 in a recipe with four gives nil: the file belongs to another recipe, or to an older version of this one. The app then shows the beginning and says that it could not carry on, and the baker decides. A new `Settler` starts as well. It reports the resting bowl after a little over a second, the session finds that nothing has been added since the base, and the display stays at 0 grams for the third ingredient.

**14.** To the app belong the networking client, the calendar, the clock and the list of branches. To the reader belong the shelf, the repository, the store and every watcher, and on this tablet the store should be a `MemoryLoanStore`, so that nothing is written down at all. To the screen belong the model and the message. What ends a reader's scope is the interesting part. Signing out is one way, but it cannot be the only one. A new card ends the last reader's scope before it starts the next, as `signIn` does. So does a minute without a tap, with ten seconds' warning on the screen. And a renewal that is still on its way must be allowed to finish at the library while its answer is kept from the next reader, which is what `ReadersStore` and the weak references are for. The test: sign in, tap Renew, walk away, let the next reader sign in, and only then let the library answer. Nothing of the first may appear.

## Summary

Split a screen into three layers that change for different reasons: a screen that draws, a screen model that decides, and a repository that knows where data lives. Describe the screen as one state value moved by a pure function. It is small enough to try in every order of events, and a generic function that never looks into its items makes a small test speak for all sizes.

Let state flow down and events flow up. Map the server's shapes into the app's own types at the edge, count what could not be read, and pass failures and dates upwards as facts, so that the words are chosen last. Show stored data at once and refresh it, and never let an unreadable answer overwrite good data.

Derive what the screen shows from few sources of truth. Number the questions *and* the confirmed changes from one counter, keep shared data on one shelf that all screens watch, and treat every wait as a gap in which something may have changed. Questions may end with the screen. Changes may not.

Pass dependencies in, including the clock, and give every object one of three lifetimes: the app, the signed-in person, the screen. End a lifetime by dropping it whole, and close what late answers could still write to. Keep "where the person is" as a value that a phone and a tablet can both draw.

Add structure when the app grows into it: repositories when data is shared, a use case when a rule has two callers, modules when people wait for builds, a check by machine for every border you care about. For an app with one Sunday to live, leave the borders out and keep the core.

Test with fakes that are as awkward as the world. Take an old screen apart in steps, compare the old picture with the new one, and explain each difference. After release, count at the borders, and choose the number that should wake you before you need it.
