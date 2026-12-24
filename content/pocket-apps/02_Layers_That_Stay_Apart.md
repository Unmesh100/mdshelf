# 02. Layers That Stay Apart

Screens change often. The rules behind them change less, and the data changes least. If all three are mixed in one file, each small redesign risks breaking the login.

This chapter builds one screen properly, the "My loans" screen of a public library's app. It lists the books the person has borrowed, says when each is due, and lets them renew a loan. The library allows three renewals, and none if someone else has reserved the book. It is a small screen, but it has everything that makes structure worth having: data from a server, a copy on the device, rules, dates, a button that changes something, and failures of several kinds.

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

Three details are worth a second look. Every field of the DTO is optional, so a loan with no title does not make the whole list fail to decode; the mapping drops just that loan. The date check catches a subtle trap: `Calendar` quietly turns 31 February into 3 March, so the code checks that the day it got back is the day it asked for. And fields the app does not know, such as a `branch` the server adds next year, are ignored by the decoder, which is exactly what an old app should do. Chapter 3 goes further, with lists that mix kinds of item the app has never seen.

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

The callbacks keep the code runnable anywhere. In an app you would more likely write `func loans() async throws -> [Loan]`, or return a stream of values for the stored-then-fresh pair. The shape of the logic is the same.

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

Figure 3 follows a renewal through every layer.

![A sequence diagram: the screen sends renewTapped to the model, the model shows a spinner and asks the repository, which calls the server, saves the renewed loan in the store and returns it, and the model sends a new state to the screen](02-renew-sequence.svg)
<p align="center">Figure 3: One renewal, from tap to new due date</p>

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

## Who decides the next screen?

Tapping a loan opens the book's details. Which layer decides that? Not the screen: if every screen pushes the next one itself, the flow of the app is scattered across dozens of files, and a deep link from a notification ("Your book is due tomorrow") has to fake a series of taps to reach the right place.

A common answer is a *coordinator*, sometimes called a router: an object that owns a flow, such as "loans", and decides which screen comes next. The screen model reports an intent, for example "the person wants details of loan b7". The coordinator turns intents into screens, and the same coordinator can open the details screen straight from a notification. The screen model stays testable, because the test can check that the intent was reported without any screen appearing.

## How much structure?

A settings page with four switches does not need three layers and an interface for each. Start with a screen and a model. Add a repository when a second screen needs the same data, or when it must be stored.

For large apps, split by *feature* before splitting by layer. A folder called "Checkout" that holds everything about paying is easier to work on than a folder with sixty view models.

The table shows how the structure grows with the team.

| Stage | Typical size | Structure that pays |
| --- | --- | --- |
| A first version | 1–2 people, 5–10 screens | Screen plus model; plain functions for formatting; one networking client |
| Growing | 5–10 people, 30 screens | Repositories for shared data; a local store; injected dependencies; coordinators for flows |
| Large | Many teams, 100+ screens | Features as separate modules that build on their own; a small shared core; rules for which module may use which |

At the largest stage, each feature module keeps its own layers inside, and depends only on a shared core for networking, storage and the design system. Features do not reach into each other. When the loans feature needs to open a book's details, it asks through a small interface that the catalogue feature provides. Figure 4 shows the shape. The benefit is not tidiness: a module can be built and tested alone, in seconds, and a team can change its insides without asking anyone.

![Three feature modules, loans, catalogue and account, each with screens, models and a repository, all built on a shared core, and wired together by the app](02-feature-modules.svg)
<p align="center">Figure 4: Features depend on the core, never on each other's insides</p>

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

When should you add a separate *use case* layer between model and repository? When a rule involves several repositories or several screens. "Renew all loans due this week, except those reserved" touches loans and perhaps notifications, and is wanted from both the loans screen and a widget. Put it in one object both can call. A use case that only calls one repository method is ceremony.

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

## In the interview

When you are asked to design a screen or an app, draw the three layers early and say what each one owns. Then show that you know why: one state, one direction, data in the app's own types, and dependencies passed in. Use a concrete screen, as this chapter did, and talk through one failure ("the refresh fails while loans are showing") and one race ("two refreshes answer out of order").

**"Why not call the network directly from the view model?"** Because then the view model knows URLs, JSON and the store, and every screen that shows loans repeats that work. With a repository, the view model asks for loans in the app's own terms, the stored copy and the fresh copy come through one door, and the test replaces the whole data side with a fake.

**"How do you handle one-off events such as a banner, or opening another screen?"** Treat them as state that is consumed: the model sets `message`, the screen shows it and sends `messageShown`. A fire-and-forget event is lost if the screen is not listening at that moment, for example during a rotation or while it is being rebuilt.

**"Two screens show the same unread count. Where does it live?"** In one repository or store that both screen models observe. Neither screen model owns it, and neither tells the other about changes. When the count changes, both see it.

**"How would you test that a failed refresh keeps the list?"** Give the model a fake repository, send `appeared`, deliver two loans, send `pulledToRefresh`, call `failed`, and check that the state is `showing` with the same two rows and a notice. No device, no network, a few milliseconds.

**"MVVM or MVI?"** Either, if the screen has one state and data flows one way. MVVM with a single state value and a pure reducer gets most of the benefits of MVI with less ceremony.

## Try it

1. Add a state for "loaded, but there is nothing here". Is it a new case, or an empty list?
2. Two screens show the same unread count. Where should it live?
3. Add a `cancelled` event to `next`, sent when the person stops a refresh. What should it do in each state?
4. The stored loans are showing when the phone joins a hotel's Wi-Fi, and the "refresh" returns the hotel's sign-in page. What does the person see? Is that the best message?
5. The server starts sending `"due_date": "2026-05-07T23:00:00Z"`. What happens in the app? How would you notice?

### Answers

**1.** An empty list: `.showing([], refreshing: false, notice: nil)`. Every rule in `next` already works for it: a refresh keeps it, a failure adds a notice to it. A separate `.empty` case would need its own copy of each rule. The screen decides how to draw an empty list, with a friendly message and perhaps a link to the catalogue. If you need to tell "no loans" from "no loans matching your filter", add the filter to the state, not a new case.

**2.** See the interview answer above: in a shared repository or store that both screen models observe, so there is exactly one copy of the number.

**3.** From `showing(items, refreshing: true, _)` it goes to `showing(items, refreshing: false, notice: nil)`. From `loading` it should go to `failed("Stopped")` or a dedicated message, because there is nothing to show. In other states it changes nothing. Add a test row for each, and remember to cancel the request too, or its answer will arrive and be accepted; bumping `generation` would make the model ignore it.

**4.** The repository cannot decode HTML, so it reports "The library sent something this version cannot read." The stored list stays, which is right, but the message wrongly suggests the app is out of date. Better: check that the response's content type is JSON before decoding, and report anything else as "Can't reach the library." Chapter 1 described why "connected" does not mean "online".

**5.** `split(separator: "-")` produces "2026", "05" and "07T23:00:00Z". The last is not a number, so `compactMap` drops it, the guard fails and every loan is skipped. The person sees an empty list, which is the worst kind of failure because it looks like success. Two defences: have the mapping report how many records it skipped and log a warning when it is not zero, and keep a test that decodes a saved copy of a real server response, so the format change fails a test before it reaches people.

## Summary

Split a screen into three layers that change for different reasons: a screen that draws, a screen model that decides, and a repository that knows where data lives. Describe the screen as one state value, with transitions written as a pure function, so impossible combinations cannot happen and every rule can be tested in a table. Let state flow down and events flow up. Map the server's shapes into the app's own types at the edge, show stored data at once and refresh it, and never let an undecodable answer overwrite good data. Derive what the screen shows from a small set of sources of truth, number requests so late answers are ignored, and pass dependencies in, including the clock. Then add structure only when the app grows into it: repositories when data is shared, feature modules when teams are.
