# 04. Working Without a Signal

There are two ways to think about being offline. One treats it as an error and shows a sad cloud. The other treats the device as the place where work happens, and the network as something that catches up later. The second is more effort and a much better app.

This chapter builds the second kind for a hotel's housekeeping team. Each housekeeper carries a phone from room to room. The app lists the rooms on their floor and lets them mark each one as being cleaned, clean or out of order, record what it needs (towels, a new bulb), count what was taken from the minibar and write a note about anything odd. Supervisors see the same rooms from the office, and the front desk uses the statuses to decide which rooms can go to arriving guests.

The building is why offline matters. Thick walls weaken the signal in half the rooms, the laundry and stores are in a basement with none at all, and every lift ride cuts the connection. If a tick is lost each time the signal drops, housekeepers go back to paper. Yet the data is shared: a status that never reaches the front desk means a guest waits in the lobby for a room that has been ready for an hour. Chapter 2 showed a stored copy before the server's, and Chapter 3 made single requests safe to retry. This chapter goes further: the device keeps its own copy of everything the person works on, every edit becomes an intention delivered later, and the app has rules for when the device and the server disagree.

## How to read this chapter

The chapter follows one tap from the screen to the server and back. First comes the phone's own half: what the screen reads, how an edit is stored, what a crash can do to it, and how records made offline get their names. Then the journey up: failures, proof, batches, and what the server must remember. Then the journey down: fetching other people's changes, and settling them against your own. After that come the parts that make it a product: what people see, lost and shared phones, three case studies with different answers, four bad days, testing, moving a live app, and measuring it.

| Reading | What to read |
| --- | --- |
| First | Everything up to "What a crash leaves behind", then "Identity for things made offline", "Sending, and two kinds of failure", "Bringing the server's news down" and "When both sides changed". That is a complete, working design |
| Second | Everything skipped, with a compiler open. All the Swift runs on the command line, and every measured number in the text comes from running it |
| The night before an interview | The three outbox rules, the merge table for room 214, "Common mistakes", the mock interview and the summary |

Hotel names, people, incidents and business figures are invented, and marked as illustrative where they carry numbers. Most statements about iOS, Android, SQLite and HTTP were checked against their documentation in late 2026; platforms change, so check again before you depend on a detail.

## Three ways to treat the network

Not every app needs to work offline, and not every action in one app should.

| Approach | Reading with no signal | Changing with no signal | Cost to build |
| --- | --- | --- | --- |
| Online only | An error | Refused | Lowest |
| A cache for reading | The last copy, labelled with its age | Refused, or the button is greyed out | Low |
| Offline first | Everything the person works on | Kept on the device and sent later | Highest: an outbox, sync and conflict rules |

The choice is made per action, and the test is whether the action needs a single authority at the moment it happens. Marking a room clean does not: if two people mark it at once they agree, and if they disagree, a rule can settle it afterwards. Giving room 214 to an arriving guest does. Two receptionists working offline could each give it to a different family, and no rule applied afterwards can put two families in one room. So the front desk's "assign room" stays online only, while everything a housekeeper does is offline first.

A useful question for each action is: what would happen if two people did this at the same moment without seeing each other? If the answer is a rule, the action can be offline first. If the answer is "one of them must be told no", it needs the server at that moment. Seats, stock, money and anything unique, such as a username, fall into the second group. There is one way to move them into the first, by sharing the scarce thing out beforehand, and the tower case study later in the chapter works it through.

### When an old copy is dangerous

Reading has a test of its own: what harm can yesterday's answer do? For a list of rooms, very little. For some data, a copy that looks fine and is out of date is worse than no copy.

Take a school canteen where a tablet by the serving hatch shows which of 400 pupils must not be given which foods. The kitchen is a steel box with poor signal, so somebody proposes keeping the list on the tablet. Suppose the office changes the list three times in a five-day week, or 0.6 times a school day (an illustrative rate). If changes come at random, the chance that a copy of age $d$ days has missed at least one is $1 - e^{-0.6d}$. After a full school day that is 45%. After two hours of an eight-hour day it is 14%. Whether 14% is acceptable is not a question for the developer, but it can now be put to the head cook as a number.

The kitchen's rules came out like this:

| Age of the copy | What the tablet shows | What the staff do |
| --- | --- | --- |
| Under 2 hours | The list, with its time in small type | Serve as normal |
| 2 hours to one day | The list, with its age across the top in large type | Serve pupils who have any entry from the plain menu only |
| Over a day, or incomplete | No list: "Use the printed sheet" | Use the sheet printed in the office at 7:00 |

The last row contains the subtler danger. A pupil with no entry on the tablet could be a pupil with no allergies, or a pupil whose record never arrived. To a cook in a hurry the two look the same. So the tablet stores an explicit "nothing to avoid" for every pupil, and counts records against the total the server announced. A missing record is shown as *unknown*, in the colour of a warning, never as a blank.

Both ideas carry over to the hotel. Every copy has an age at which it stops being good enough, and "we have nothing recorded" must be stored differently from "we do not know".

## Read from the device, always

The screen shows what is in the local database. The network's only job is to update that database. The screen then follows, because it watches the data and not the request.

This gives instant opening, a single path for showing data and offline reading, all at once.

![The screen reads from the local database. Edits go into the local database and the outbox together. A sender takes changes from the outbox to the server, and a puller brings the server's changes back into the database. No arrow goes from the server to the screen](04-offline-first.svg)
<p align="center">Figure 1: The screen reads only the local database; the network only ever writes to it</p>

None of the paths in Figure 1 goes from the network to the screen. When the person changes something, the change is written to the local database together with an entry in the *outbox*, a stored list of changes waiting to be sent. A *sender* works through the outbox whenever there is a connection. A *puller* asks the server what others have changed and writes that into the database too. The screen watches a query, such as "rooms on floor 2, by number", and redraws whenever its result changes, whatever caused it: a tap, a pull, or a refused edit being put back.

The repository in Chapter 2 delivered the stored loans and then the server's, but a request still drove the screen. Here nothing on screen ever waits for a request. "Refresh" means "ask the puller to run", and when it writes, the screen changes because the data changed. There is no separate code for "loaded from disk" and "loaded from the network", and so no chance of the two disagreeing.

The phone cannot hold everything the server holds, so decide what it keeps: the *working set*, the data the person may need in the next few hours with no signal. For a housekeeper, that is today's rooms on their floors, the supply list and their recent notes. A room record is under 1 KB, so 400 rooms take 400 KB; photos are another matter, covered in Chapter 5.

### What watching means

Local databases on phones can tell an app when the data behind a query has changed: SwiftData and Core Data on iOS do it, and so does Room on Android. The mechanism is small enough to build, and building it shows two things that are easy to get wrong.

```swift
/// A small table that a screen can watch. Watchers are told once for each
/// transaction, and only when the result of their own query has changed.
final class WatchedTable<Row: Equatable> {
    private(set) var rows: [String: Row] = [:]
    private var watchers: [() -> Void] = []

    func watch(_ query: @escaping ([String: Row]) -> [Row], changed: @escaping ([Row]) -> Void) {
        var last = query(rows)
        changed(last)                               // the first drawing
        watchers.append { [unowned self] in
            let now = query(self.rows)
            guard now != last else { return }       // someone else's rows changed
            last = now
            changed(now)
        }
    }

    /// All the changes are made to a copy, which replaces the table in one step.
    /// If `body` throws, the table is as it was and nobody is told anything.
    func transaction(_ body: (inout [String: Row]) throws -> Void) rethrows {
        var draft = rows
        try body(&draft)
        rows = draft
        watchers.forEach { $0() }
    }
}
```

`transaction` works on a copy and swaps it in at the end, so a watcher can never see half a pull. `watch` remembers the last result and compares. Without that comparison every write wakes every screen, because the table knows that something changed but not whether it matters to your query. Room behaves in just this way: its documentation warns that an observed query runs again whenever any row of the table changes, inside the result or not, and suggests filtering out repeats with `distinctUntilChanged`.

The difference is easy to count. A pull brings 400 rooms, of which 20 have really changed, two on each of ten floors, while a housekeeper looks at floor 2.

| How the pull is written | Times the screen is drawn |
| --- | --- |
| One transaction for each room, results not compared | 400 |
| One transaction for each room, results compared | 2 |
| One transaction for the whole pull, results compared | 1 |

The first row is the list that flickers and drops frames each time the phone comes back into range. The second row looks harmless, but the screen passes through a state that never existed on the server, with one room updated and its neighbour not. With rooms that is a curiosity. With an order and its lines, or a tour and its stops, it is a row pointing at something that is not there yet, and a crash if the screen assumes it is.

## Write to a list of intentions

When someone ticks a task, change the local copy straight away, and add "tick task 12" to a stored list called an outbox. A sender works through the list whenever there is a connection.

Each entry records what the person meant, one field at a time: "room 214: status is clean", not "here is room 214 as I see it now". If Mia, a housekeeper, sets the status of room 214 while her supervisor adds a note to it, the two changes touch different fields, and both survive. Had the app sent whole rooms, the second to arrive would have erased the first.

### Swift
```swift
import Foundation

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

The outbox follows three rules.

**A newer edit to the same field replaces one that has not been sent.** In the basement, Mia taps "cleaning" when she starts room 214 and "clean" twenty minutes later. Only the latest status matters, so the first change is replaced. Across a floor of 30 rooms with three status taps each, this turns 90 changes into 30. Replacing a waiting change like this is called *coalescing*.

**A change already on its way is never replaced.** It may have reached the server even if no answer has come back, as Chapter 3 explained for timeouts. A newer edit is added behind it, and the server sees both, in order.

**Changes to one item go out one at a time and in order; changes to different items do not wait for each other.** `takeNext` skips any change whose item already has one in flight. If "clean" and then "out of order" for room 214 were sent together, the network could deliver them in either order, and the server could end on "clean".

Here is Mia's morning, step by step.

| Step | What happens | Waiting, in order | In flight |
| --- | --- | --- | --- |
| 1 | In the basement: room 214 is "cleaning" (c1) | c1 | none |
| 2 | Room 214 is "clean" (c2); c1 is replaced | c2 | none |
| 3 | Room 215 is "cleaning" (c3) | c2, c3 | none |
| 4 | Note on room 214: "Stain by the window" (c4) | c2, c3, c4 | none |
| 5 | Signal in the lobby. `takeNext` gives c2, then c3, then nothing: c4 is for room 214, which is busy | c2, c3, c4 | c2, c3 |
| 6 | She spots a leaking shower: room 214 is "out of order" (c5). c2 is in flight, so it stays | c2, c3, c4, c5 | c2, c3 |
| 7 | c2 times out as she steps into the lift; `failed` | c2, c3, c4, c5 | c3 |
| 8 | `takeNext` gives c2 again, and this time it arrives; `finished` | c3, c4, c5 | c3 |
| 9 | c3 arrives; then c4, then c5 | none | none |

The server ends with room 214 out of order and noted, and room 215 being cleaned. Look at step 7. `failed` leaves c2 where it was instead of moving it to the back. Had it moved, c5 could have overtaken it, and the server would have finished on "clean" for a room with a leaking shower, which the front desk would then give to a guest.

### Saved together, or not at all

In a real app the list is saved in the same database transaction as the local change. If they were saved apart, a crash in between could lose the intention.

| The app stops after saving | The screen shows | The outbox holds | What follows |
| --- | --- | --- | --- |
| The room, but not the outbox entry | "clean" | nothing | The server never hears. The phone says clean for ever, the front desk says dirty |
| The outbox entry, but not the room | "dirty" | "clean" | The screen contradicts what is about to happen, and the person taps again |
| Both, in one transaction | "clean" | "clean" | Consistent, whatever happens next |

The first row is the dangerous one, because nothing fails: the copies drift apart unnoticed. Keep the outbox as a table in the same database as the rooms, so one transaction covers both; an outbox in a separate file cannot share it.

## What a crash leaves behind

"One transaction" sounds like a promise from the database vendor. It is a technique, and a page of code is enough to see how it works and to test it at every possible moment of failure.

Storage does not take a tap in one bite. It takes bytes, and a phone that stops half-way leaves the first part of them. The trick is to write a description of the whole transaction in one place, with enough information to tell later whether all of it got there. That description is a *journal*. Each record in it starts with its length and a *checksum*, a small number computed from the contents, so that a record cut short or damaged can be recognised.

```swift
/// A checksum: a small number that changes when any byte of the data does.
func checksum(_ bytes: [UInt8]) -> UInt32 {
    var sum: UInt32 = 2_166_136_261                 // the FNV-1a hash
    for byte in bytes { sum = (sum ^ UInt32(byte)) &* 16_777_619 }
    return sum
}

/// One transaction as it lies in the journal: its length, its checksum, and
/// then every write it contains.
func journalRecord(_ writes: [String]) -> [UInt8] {
    let body = Array(writes.joined(separator: "\n").utf8)
    let four = { (n: UInt32) in (0..<4).map { UInt8(truncatingIfNeeded: n >> (8 * $0)) } }
    return four(UInt32(body.count)) + four(checksum(body)) + body
}

/// Reads the journal after a crash. The first record that is cut short or
/// damaged ends the reading: it, and all that follows, never happened.
func recover(_ journal: [UInt8]) -> [[String]] {
    var transactions: [[String]] = []
    var at = 0
    let number = { (i: Int) in (0..<4).reduce(UInt32(0)) { $0 | UInt32(journal[i + $1]) << (8 * $1) } }
    while at + 8 <= journal.count {
        let length = Int(number(at)), sum = number(at + 4)
        guard at + 8 + length <= journal.count else { break }
        let body = Array(journal[(at + 8)..<(at + 8 + length)])
        guard checksum(body) == sum else { break }
        transactions.append(String(decoding: body, as: UTF8.self).components(separatedBy: "\n"))
        at += 8 + length
    }
    return transactions
}
```

After a crash, `recover` reads records from the start and stops at the first one that does not add up. Everything before it happened. Everything from there on did not. There is no third possibility, and that is what "transaction" means here: the moment the last byte lands is the moment both halves of the tap become true.

Now stop the phone everywhere. The next function writes four of Mia's taps in two ways: as one record holding the room and its outbox entry, or as two records in two separate files, first the room and then the outbox. It then replays the crash after 0 bytes, 1 byte, 2 bytes and so on to the end.

```swift
/// Stops the phone after every possible number of bytes, and counts the stops
/// after which the stored rooms and the stored outbox tell different stories.
func disagreements(_ taps: [(room: String, send: String)], together: Bool) -> (stops: Int, wrong: Int) {
    let writes: [(file: Int, bytes: [UInt8])] = taps.flatMap { tap in
        together ? [(0, journalRecord([tap.room, tap.send]))]
                 : [(0, journalRecord([tap.room])), (1, journalRecord([tap.send]))]
    }
    let size = writes.reduce(0) { $0 + $1.bytes.count }
    let wrong = (0...size).filter { stop in
        var files: [[UInt8]] = [[], []], left = stop
        for write in writes {                               // only the first `stop` bytes got out
            let part = write.bytes.prefix(left)
            files[write.file] += part
            left -= part.count
        }
        let stored = files.map(recover)
        return together ? stored[0].contains { $0.count != 2 } : stored[0].count != stored[1].count
    }
    return (size + 1, wrong.count)
}

let fourTaps = [(room: "214 cleaning", send: "c1 214/status cleaning"),
                (room: "214 clean", send: "c2 214/status clean"),
                (room: "215 cleaning", send: "c3 215/status cleaning"),
                (room: "214 out of order", send: "c5 214/status out of order")]
```

| Design | Possible stopping points | Points where the two stories differ |
| --- | --- | --- |
| Room and outbox in one record | 175 | 0 |
| Room and outbox in separate files | 203 | 121 |

![Two strips of bytes for four taps. In the upper strip, each tap is a room record followed by an outbox record in another file, and more than half the stopping points are shaded as leaving a room without its outbox entry. In the lower strip each tap is a single record and no point is shaded](04-crash-cuts.svg)
<p align="center">Figure 2: Every byte at which the phone could stop. Shaded points leave a room marked on the phone that the server will never hear about</p>

In all 121 cases the difference is the same way round, a room without its outbox entry: the silent kind. The number is not the chance of trouble on a given tap, since a phone spends far longer between taps than inside one. It says that the window exists and that no amount of care in choosing the order of the two writes closes it. Swapping them only turns every silent case into the second row of the earlier table. The window also does not have to be wide. A chain with 2,000 hotels, 60 phones each and 200 taps a phone makes 24 million writes a day, so an accident with odds of one in a million happens 24 times daily (illustrative figures).

The checksum earns its place too. Flip any single bit of those four records, all 1,392 of them in turn, and `recover` never returns a wrong transaction: it stops before the damaged one.

SQLite, which sits underneath most of the databases on phones, does a grown-up version of the same thing. In its *write-ahead log* mode each commit is appended to a log with checksums, and recovery ignores whatever comes after the last complete commit. Its documentation makes a distinction worth knowing. A committed transaction survives a crash of the *app* under every setting. Whether it survives a loss of *power* depends on how hard the database insists that the bytes have left the phone's memory: with `synchronous=FULL` in this mode it does, as far as the storage hardware can be trusted, while with `NORMAL` the last few commits may be missing after the power goes, though what remains is consistent. For room statuses, `NORMAL` is a sensible trade: the housekeeper loses a second of work, never half of a tap. For a signature on a delivery, pay for `FULL`.

What you must not do is undo all this in the app. Three habits throw the guarantee away: saving the room in the database and the outbox in the preferences store; opening a second database "to keep sync separate"; and updating the screen's data first and queueing the outbox entry in a task that runs a moment later. Each looks tidy in review, and each brings back the 121.

## Folding edits without losing the base

The outbox above sends plain values, and a plain value cannot tell the server whether anybody else has touched the field. For that the edit must also say what it was changing *from*, called its *base*. "Status: dirty to clean" lets the server compare. If its own status is still "dirty", nobody else has touched the room and the edit applies. If not, both sides changed it, and a rule is needed.

A base makes replacing waiting edits harder, and this is a place where many home-made sync engines go wrong. Mia taps "cleaning", then "clean". The first edit is *dirty to cleaning*. The second, as the screen saw it, is *cleaning to clean*. Keep only the newer one, as the simple outbox does, and the phone tells the server: "I changed this from cleaning". The server has never heard of "cleaning". It sees "dirty", concludes that somebody else has been at the room, and reports a clash between Mia and herself.

![Two ways to shorten the edits dirty to cleaning and cleaning to clean. Keeping only the newer edit gives cleaning to clean, which clashes with the server's dirty. Folding the two gives dirty to clean, which matches the server](04-fold-base.svg)
<p align="center">Figure 3: The older edit supplies the base and the newer one the value</p>

So edits are not replaced but *folded*: the base comes from the older edit and the value from the newer one. Folding has two pleasant consequences. A tap made by mistake and put back, dirty to cleaning to dirty, folds to nothing and is never sent. And differences fold by adding: two bottles of water and then one more become "add 3".

### Swift
```swift
/// What a person meant by one edit.
enum Intent: Equatable {
    case set(was: String, to: String)   // a value, and the value it replaces
    case add(Int)                       // more, or fewer
}

struct Edit: Equatable {
    let id: String
    let item: String
    let field: String
    var intent: Intent
}

enum Folded: Equatable { case one(Intent), nothing, both }

/// Two edits to one field, neither ever sent, become one, or none at all.
func fold(_ older: Intent, _ newer: Intent) -> Folded {
    switch (older, newer) {
    case let (.set(was, _), .set(_, to)): return was == to ? .nothing : .one(.set(was: was, to: to))
    case let (.add(m), .add(n)):          return m + n == 0 ? .nothing : .one(.add(m + n))
    default:                              return .both
    }
}

/// An outbox for edits that carry a base or a difference. An edit that has
/// ever been sent may have arrived, so nothing is folded into it again.
struct CarefulOutbox: Equatable {
    private(set) var edits: [Edit] = []
    private(set) var tried: Set<String> = []    // stored on disk with the edits

    init(edits: [Edit] = [], tried: Set<String> = []) {
        self.edits = edits
        self.tried = tried
    }

    mutating func add(_ edit: Edit) {
        if let i = edits.lastIndex(where: { $0.item == edit.item && $0.field == edit.field }),
           !tried.contains(edits[i].id) {
            switch fold(edits[i].intent, edit.intent) {
            case .one(let intent): edits[i].intent = intent; return
            case .nothing:         edits.remove(at: i); return
            case .both:            break
            }
        }
        edits.append(edit)
    }

    /// The edit to send now. It is marked as tried before it leaves the phone.
    mutating func next() -> Edit? {
        guard let edit = edits.first else { return nil }
        tried.insert(edit.id)
        return edit
    }

    mutating func done(_ id: String) {
        edits.removeAll { $0.id == id }
        tried.remove(id)
    }
}
```

Now the part that takes thought: the set called `tried`. Suppose Mia counts two drinks, and "add 2" is sent. The server applies it, and the answer is lost in the lift. From the phone's side the edit looks unsent. She then finds a third bottle under the bed. If "add 1" is folded into the waiting edit, it becomes "add 3" under the old id, and the server, which has already dealt with that id, answers "done" without looking at it. The guest is charged for two. Give the folded edit a new id instead, and the server applies it in full: two and three make five.

There is no clever way to rewrite an edit that may already have been applied. An edit that has left the phone even once is history, and history can only be added to. So `next` marks the edit as tried *before* it is sent, `add` refuses to fold into a tried edit, and the marks are stored on disk beside the edits, because the app may be stopped between the sending and the answer. That costs one extra write for each request, not for each edit, if edits go in batches.

The simple `Outbox` lets a failed change be replaced, and there it does no harm. It carries values without bases, so whether or not the lost "clean" arrived, the next value simply lands on top. The rule to remember is that the more an edit says about the past, the less you may touch it.

### Undo with a queue in the way

Mia marks the wrong room clean and taps *Undo*. What must happen depends on how far the edit has got, and it looks like three pieces of code: remove it if it is still waiting, wait for the answer if it is on its way, send a correction if it has arrived. With bases and folding it is one line. Undo is a new edit with the two values exchanged.

```swift
/// The edit that takes an edit back.
func opposite(_ intent: Intent) -> Intent {
    switch intent {
    case let .set(was, to): return .set(was: to, to: was)
    case let .add(n):       return .add(-n)
    }
}
```

Follow it through the three cases. If *dirty to clean* is still waiting and untried, adding *clean to dirty* folds to nothing, and the mistake never leaves the phone. If it is on its way, the undo queues behind it, and the server sees both in order. If it arrived an hour ago, the undo goes out alone, carrying "clean" as its base.

The third case has a sting that the base takes care of. In that hour a supervisor may have inspected room 214 and set it to "out of order". A blind undo would put it back to "dirty" and wipe out the inspection. Here the server compares, finds that the room is no longer "clean", and reports a clash, and the app can say "Sofia has changed this room since". The undo button should disappear when the person leaves the screen, but not because the edit was sent. Whether something has been sent is the app's business, and nobody should have to know it in order to correct a slip.

## Identity for things made offline

A supervisor in the basement creates a new job, "Deep clean, floor 3", and adds three tasks to it. Each task must say which job it belongs to. If the server hands out ids, the job does not have one yet.

**The device makes the id.** A *UUID* (universally unique identifier) is a 128-bit value, and in its common random form 122 of those bits are random. The job has its final identity the moment it is created, the tasks point at it straight away, and nothing needs fixing later. This is the usual choice.

**A temporary id, replaced later.** The job is "tmp-1" until the server creates it and answers with its real id, say "J-8841". Every waiting change that mentions "tmp-1" must then be rewritten. This is needed when the server's ids carry meaning, such as invoice numbers that must have no gaps, or when an old API cannot change.

| | Id made on the device | Temporary id, replaced |
| --- | --- | --- |
| Work on the server | Accept ids from apps, and check they are well formed | None |
| Work on the device | None | Rewrite waiting changes and stored records when the real id arrives |
| Links in records made offline | Correct from the start | Wrong until the rewrite |
| Ids that must be sequential | Not possible | Possible |

### Swift
```swift
/// An id made on the device. A record created offline has its final identity
/// from the start, so other records can point at it at once.
func newRecordID() -> String { UUID().uuidString.lowercased() }

/// For servers that insist on choosing ids. It lives in the same file as
/// `Outbox`, because it rewrites the stored list.
extension Outbox {
    /// The server has given a record made offline its real id. Every waiting
    /// change that mentions the temporary id, as its item or as its value,
    /// now uses the real one.
    mutating func replaceID(_ temporary: String, with real: String) {
        waiting = waiting.map { change in
            Change(id: change.id,
                   item: change.item == temporary ? real : change.item,
                   field: change.field,
                   value: change.value == temporary ? real : change.value)
        }
    }
}
```

In the deep-clean job, the outbox holds the job's title (item "tmp-1") and three task changes whose field is "job" and whose value is "tmp-1". When the server answers "J-8841", `replaceID` rewrites the item of the first change and the value of the other three, and leaves unrelated changes alone. The change ids stay the same, so a rewritten change already sent once is still recognised as a repeat.

People new to random ids worry about two phones making the same one. With 122 random bits and a billion ids in the system, the chance that any two are equal is about $10^{18} / 2^{123}$, or one in ten million million million. Worry instead about the ways ids repeat without bad luck: a phone restored from a backup that carries on with an old counter, or a test script that seeds its random numbers. The standard that defines these ids, RFC 9562, also has a version 7, which begins with the time in milliseconds. Ids made close together then sit close together in the server's index, which databases like. The price is that the id reveals when the record was made.

### Parents, children and one refusal

There is a trap about order. The outbox orders changes per item, but a task and its job are different items, so a task can reach the server before its job exists. With temporary ids it is worse, since a change that mentions an id not yet replaced makes no sense to anybody. The remedy is for a change to list the ids of the changes it needs.

```swift
/// A waiting change that makes sense only after others have arrived.
struct Errand: Equatable {
    let id: String
    let needs: [String]     // ids of errands the server must have first
}

struct ErrandList {
    private(set) var waiting: [Errand]

    init(_ waiting: [Errand]) { self.waiting = waiting }

    /// Those that can go now, because nothing they need is still waiting.
    var ready: [String] {
        let ids = Set(waiting.map(\.id))
        return waiting.filter { ids.isDisjoint(with: $0.needs) }.map(\.id)
    }

    mutating func arrived(_ ids: [String]) {
        waiting.removeAll { ids.contains($0.id) }
    }

    /// A refused errand takes with it everything that needed it, however
    /// indirectly. Returns all that was given up, the refused one first.
    mutating func refused(_ id: String) -> [String] {
        var lost = [id]
        var next = 0
        while next < lost.count {
            let parent = lost[next]
            lost += waiting.filter { $0.needs.contains(parent) && !lost.contains($0.id) }.map(\.id)
            next += 1
        }
        waiting.removeAll { lost.contains($0.id) }
        return lost
    }
}
```

Give the job three tasks and attach a photo to the second one. The list then drains in waves, as Figure 4 shows: first the job, then the three tasks together, then the photo.

![A tree of waiting errands. The job is sent in the first wave, three tasks that need it in the second, and a photo that needs the second task in the third. When the job is refused, all five are given up together with one notice](04-errand-tree.svg)
<p align="center">Figure 4: What each errand needs decides when it can go, and what falls with it</p>

Three waves mean three round trips, which matters little in the office and a good deal in a lift. If the server promises to work through a batch in order, all five can travel in one request, parents first, and the waves cost nothing.

The more interesting method is `refused`. Suppose floor 3 has been closed for painting and the server turns the job down. Its tasks can never succeed, and neither can the photo. Sent anyway, they would come back as four more refusals, one of them reading "unknown task", which helps nobody. `refused` walks down from the parent and returns everything that falls with it, so the app can say one sensible thing: "Deep clean, floor 3 was not created, because the floor is closed until Friday. Its 3 tasks and 1 photo are kept as a draft." Keeping them as a draft is the important part. The refusal was about the floor, not about the quality of the supervisor's typing, and on Friday she can send the same job again.

The same walk handles a quieter case. If she creates the job and deletes it again before any signal returns, the job, its tasks and the deletion should all vanish from the list, and the server should never learn that any of it existed.

## Sending, and two kinds of failure

- **Try again:** no network, a timeout, a busy server. Keep the change and wait longer each time.
- **Do not try again:** the server refused, because the task was deleted or permission was removed. Take the change off the list, restore the server's version and tell the person.

Mixing these up either loses work or blocks the list for ever. Treat a refusal as "try later", and the change stays at the front of its item's queue for good, with every later change to that room stuck behind it. Treat a timeout as a refusal, and a change that may well have arrived is thrown away and the screen is put back.

In HTTP terms, timeouts, 5xx and 429 mean "try later"; 403, 404, 409, 410 and 422 mean "never". The wait between rounds is Chapter 3's retry policy, and the change's id is its idempotency key, so a change that arrives twice is applied once.

The loop below sends as if each answer came back at once, which keeps it short and testable. A real sender would likely use async/await and have several changes in flight, so the decision about one answer is a function of its own, `settle`, which either kind of sender can call.

### Swift
```swift
/// What the server said about one change.
enum Delivery: Equatable {
    case accepted
    case tryLater                                       // no network, timeout, 5xx, 429
    case refused(reason: String, serverValue: String?)  // nil: the item no longer exists
}

/// What the local database and the person need to hear afterwards.
struct SyncReport: Equatable {
    var sent: [String] = []                 // ids of changes the server accepted
    var putBack: [String: String] = [:]     // "item/field": the server's value, to show again
    var gone: [String] = []                 // items the server no longer has
    var notices: [String] = []              // what the person must be told
    var stillWaiting = 0
}

/// Applies the server's answer about one change. Returns false when the
/// round should stop.
func settle(_ change: Change, _ delivery: Delivery, outbox: inout Outbox, report: inout SyncReport) -> Bool {
    switch delivery {
    case .accepted:
        outbox.finished(change.id)
        report.sent.append(change.id)
    case .tryLater:
        outbox.failed(change.id)        // stays in place, so order is kept
        return false                    // the others would most likely fail too
    case .refused(let reason, let serverValue):
        outbox.finished(change.id)      // it can never succeed; it must not block the item
        let notice = "\(change.item): \(reason)"
        if !report.notices.contains(notice) { report.notices.append(notice) }
        if let serverValue {
            let newer = outbox.waiting.contains { $0.item == change.item && $0.field == change.field }
            if !newer { report.putBack["\(change.item)/\(change.field)"] = serverValue }
        } else if !report.gone.contains(change.item) {
            report.gone.append(change.item)
        }
    }
    return true
}

/// Sends until the outbox is empty, or until the network says "later".
func drain(_ outbox: inout Outbox, send: (Change) -> Delivery) -> SyncReport {
    var report = SyncReport()
    while let change = outbox.takeNext() {
        let delivery = send(change)
        if !settle(change, delivery, outbox: &outbox, report: &report) { break }
    }
    report.stillWaiting = outbox.waiting.count
    return report
}
```

![The life of one change: it waits, is sent, and is then accepted and removed, put back to wait after a temporary failure, or removed after a refusal, with the server's value restored and the person told. A newer edit can replace it only while it waits](04-change-life.svg)
<p align="center">Figure 5: The life of one change in the outbox</p>

Figure 5 shows the paths one change can take. Four details in `settle` deserve a closer look.

**One "try later" ends the round.** If one change times out, the next will very likely time out too, since the phone is probably in the lift. The change stays at the front, and the next round starts when the retry policy says so or when the system reports that the network is back.

**A refused change is removed with `finished`, not `failed`.** That frees its item, so later changes to the same room can go.

**The server's value is put back only if nothing newer waits.** While Mia's change to room 216 is on its way, she may edit the same field again. If the first is refused and the app put back the server's value, her latest edit would vanish from the screen, though it is about to be sent and may succeed. So nothing is put back while a newer change to that field waits; that change will be judged on its own.

**Notices are written once per reason.** Six refused changes to a deleted room produce one message, not six.

Here is a round with three waiting changes. At 10:30 the supervisor gave room 216 to another housekeeper, Leo, so Mia may no longer change it.

| Change | The server says | Effect |
| --- | --- | --- |
| room 214: status clean | accepted | removed; `sent` holds it |
| room 216: status clean | refused, "reassigned to Leo", current value "dirty" | removed; `putBack["216/status"] = "dirty"`; one notice |
| room 214: note "Stain by the window" | timed out | stays first in the outbox; the round ends with 1 waiting |

The app writes "dirty" back to room 216 in the local database, and the screen updates by itself because it watches the data. The notice is in words Mia can act on: "Room 216 was given to Leo at 10:30. Your change was not saved."

One failure the code cannot see by itself is a change that is never refused but never accepted either. Perhaps one note contains a character the server's database rejects with a 500 every time. That change fails at the front of its room's queue each round, and because one "try later" ends the round, everything behind it waits too. This is a *poison* change. Count attempts and age for each change, and when one has failed, say, 20 times over 24 hours, move it to a "stuck" list, report it to your error tracking, tell the person, and let the rest flow. Exercise 7 writes that rule.

## Success needs proof

Which answers count as "accepted"? The obvious code checks for a status between 200 and 299, and one day it will delete work that never arrived.

Between the phone and your server stand other machines that answer for it: a content network that serves a cached error page, a load balancer showing "Back soon" during maintenance, a filter on a company's network that inspects traffic on phones the company manages. Some of them answer with status 200 and a page of HTML. Public Wi-Fi with a sign-in page does the same to plain HTTP. With HTTPS it cannot forge your server's answer, and the request fails as a bad connection, which is the behaviour you want. HTTP even has a status for the purpose, 511, "network authentication required", but you cannot count on a stranger's equipment to use it.

The remedy is to believe nothing that does not name the change it is about.

### Swift
```swift
/// An answer as the network handed it over. `body` is nil when it was not
/// the JSON that the server promises to send.
struct Reply {
    let status: Int
    var body: [String: String]? = nil
}

/// Success and refusal both need proof that our own server is speaking.
/// Anything without proof means "try later".
func understand(_ reply: Reply?, about change: Change) -> Delivery {
    guard let reply, let body = reply.body, body["change"] == change.id else { return .tryLater }
    switch reply.status {
    case 200..<300:
        return .accepted
    case 403, 404, 409, 410, 422:
        guard let reason = body["reason"] else { return .tryLater }
        return .refused(reason: reason, serverValue: body["value"])
    default:
        return .tryLater    // 401, 408, 429, 5xx and anything we have never seen
    }
}
```

| What came back | Checking the status alone | `understand` |
| --- | --- | --- |
| 200, a maintenance page | accepted, and the work is lost | try later |
| 200, JSON naming this change | accepted | accepted |
| 403, a page from the company's web filter | refused, and the screen is put back | try later |
| 404, because a release moved the address | refused | try later |
| 422, JSON naming this change, with a reason | refused | refused, with the reason |
| 401, session expired | refused | try later, after signing in again |

The refusals matter as much as the successes. A "never" throws a person's work away, so it should have to come from code that looked at the change and says why. The rule costs a few bytes in each reply and turns every misconfiguration, yours included, into a delay instead of a loss.

The same doubt applies to the phone's own idea of being online. Android separates the two questions: `NET_CAPABILITY_INTERNET` says a network is set up to reach the internet, and `NET_CAPABILITY_VALIDATED` says that the system found real connectivity when it last looked. Neither says anything about your server. So treat "the network is back" as a good moment to try, and never treat "there is no network" as a reason not to when the person asks. On iOS, Apple's advice is the same: do not check first; make the request, and let `waitsForConnectivity` on the session hold it until it can start.

## How much to send at once

A real sender also *batches*, because one request per change pays the radio's tail from Chapter 1 each time. The usual advice is "send up to 50 at once". Where does such a number come from, and what goes wrong at 5 or at 5,000?

Suppose a round trip costs 0.6 seconds including setting up the connection, a change is 300 bytes, and a weak signal carries 100 kbit/s, or 12,500 bytes a second. A batch of $n$ changes then needs $t = 0.6 + 0.024n$ seconds of unbroken signal. If the signal drops part-way, the batch must be sent again from the start. When drops come at random, on average $W$ seconds apart, the expected amount of signal needed to get a batch of length $t$ through is

$$W \left( e^{t/W} - 1 \right).$$

For a batch much shorter than $W$ this is close to $t$. As $t$ passes $W$ it grows explosively, because every restart begins again at zero.

### Swift
```swift
/// Seconds of signal needed, on average, to finish a piece of work of `length`
/// seconds that must start again from the beginning whenever the signal drops.
/// Drops come at random, `window` seconds apart on average.
func signalNeeded(length: Double, window: Double) -> Double {
    window * (exp(length / window) - 1)
}

/// Seconds of signal to deliver `changes` in batches of `size`.
func deliveryTime(changes: Int, size: Int, bytesEach: Double, bytesPerSecond: Double,
                  roundTrip: Double, window: Double) -> Double {
    var left = changes, total = 0.0
    while left > 0 {
        let batch = min(size, left)
        let length = roundTrip + Double(batch) * bytesEach / bytesPerSecond
        total += signalNeeded(length: length, window: window)
        left -= batch
    }
    return total
}
```

Here is the signal needed to deliver Mia's supervisor's 400 waiting changes, in seconds:

| Batch size | Signal drops every 5 s | Every 20 s | Every 2 minutes |
| --- | --- | --- | --- |
| 1 | 265.8 | 253.5 | 250.3 |
| 10 | 36.6 | 34.3 | 33.7 |
| 25 | 21.7 | 19.8 | 19.3 |
| 50 | 17.3 | 15.1 | 14.5 |
| 100 | 16.4 | 12.9 | 12.2 |
| 200 | 19.4 | 12.4 | 11.0 |
| 400 | 33.5 | 13.3 | 10.6 |

![Three curves of delivery time against batch size from 1 to 400, one for each signal. All fall steeply up to about 25 and are nearly flat between 50 and 150. The curve for a signal that drops every 5 seconds rises again after 100](04-batch-curve.svg)
<p align="center">Figure 6: Seconds of signal needed for 400 changes. The valley is wide, so the exact batch size matters little; both ends are what hurt</p>

One at a time wastes four minutes of signal, nearly all of it on round trips. Everything at once is best on a good signal and poor on a bad one. Between 50 and 150 the curves are almost flat, so 50 is a sound choice, and there is no point in tuning it to 63. A simulation of 4,000 deliveries in batches of 50 gives 17.35 seconds for the first column where the formula says 17.33, so the algebra can be trusted.

The danger grows with the backlog. For 4,000 changes, batches of 100 need 164 seconds on the worst signal. All 4,000 in one request need, on average, 39 years. A sender that puts the whole outbox into one request works in every test, because test outboxes are short, and then never recovers on the one phone that has been offline longest.

Batching also relaxes a rule. Changes to one item had to go one at a time because separate requests can overtake each other. Inside one request they cannot, provided the server promises to work through the list from top to bottom. So "clean" and then "out of order" for room 214 may share a batch. What must still wait is the next batch: until the answer to this one arrives, nothing else may go for any item it contains.

Three refinements are worth their few lines. Limit the batch by bytes as well as by count, since one long note can weigh as much as a hundred ticks. After a timeout, halve the batch; after a success, let it grow again. And give each change in a batch its own answer. If the server treats the batch as one transaction, a single refused change sends back 49 good ones, again and again.

The sender runs after an edit, when the network returns, when the app comes to the foreground, and in background tasks (Chapter 6).

## The server's half of the bargain

The phone can keep every promise in this chapter and still lose work if the server does not play its part. Its duties are small, and worth writing down, because on many teams somebody else builds it.

One request can carry both directions. The phone sends its waiting edits and its position in the server's history; the server applies the edits first and then answers with everything new, so the phone's own changes are already in what it receives.

```json
{
  "device": "phone-17", "token": 5120,
  "edits": [
    { "id": "6f1c", "item": "214", "field": "status", "was": "dirty", "to": "clean", "seconds_ago": 1310 },
    { "id": "a90e", "item": "214", "field": "minibar", "add": 2, "seconds_ago": 1295 },
    { "id": "03bd", "item": "216", "field": "status", "was": "dirty", "to": "clean", "seconds_ago": 40 }
  ]
}
```

```json
{
  "answers": [
    { "id": "6f1c", "result": "applied", "value": "clean", "version": 5131 },
    { "id": "a90e", "result": "applied", "value": 3, "version": 5132 },
    { "id": "03bd", "result": "refused", "reason": "reassigned", "to": "Leo", "value": "dirty" }
  ],
  "changed": [ { "item": "209", "field": "status", "value": "dirty", "version": 5127 } ],
  "token": 5132, "more": false
}
```

(The ids are shortened to fit.) Ages are sent as "seconds ago" and not as times of day, for a reason that comes later. Here is the server in miniature:

### Swift
```swift
/// One field of one record as the server holds it.
struct Cell: Equatable {
    var text = ""
    var count = 0
    var version = 0
}

enum Answer: Equatable {
    case applied(Cell)      // done, and this is how the field stands now
    case clash(Cell)        // somebody else changed it first; nothing was done
}

/// The server's half of the bargain, in memory: one answer for each edit id,
/// and a version number that rises with every change.
final class RoomServer {
    private(set) var cells: [String: Cell] = [:]        // "214/status"
    private(set) var version = 0
    private var answers: [String: Answer] = [:]

    func apply(_ edit: Edit) -> Answer {
        if let before = answers[edit.id] { return before }      // a repeat: the same answer
        let key = "\(edit.item)/\(edit.field)"
        var cell = cells[key] ?? Cell()
        let answer: Answer
        if case let .set(was, to) = edit.intent, cell.text != was, cell.text != to {
            answer = .clash(cell)
        } else {
            switch edit.intent {
            case let .set(_, to): cell.text = to
            case let .add(n):     cell.count += n
            }
            version += 1
            cell.version = version
            cells[key] = cell
            answer = .applied(cell)
        }
        answers[edit.id] = answer
        return answer
    }

    /// Everything changed after `token`, the new token, and which of the edits
    /// the phone still holds have in fact been applied already.
    func pull(after token: Int, waiting: [String]) -> (cells: [String: Cell], token: Int, applied: [String]) {
        let applied = waiting.filter { id in
            if case .applied? = answers[id] { return true } else { return false }
        }
        return (cells.filter { $0.value.version > token }, version, applied)
    }
}
```

Two lines carry the weight. The first line of `apply` looks the id up and, if it has been seen, returns the *same answer as before*, not merely "already done": the phone that lost the answer still needs its content. The comparison in the middle calls it a clash only if the server's value differs from the edit's base *and* from its new value. Two people who both mark a room clean have not disagreed about anything.

`apply` must be one transaction: the changed field, the new version and the remembered answer are saved together. If the answer were remembered separately, a crash between the two would make the server do to the phone exactly what the phone in Figure 2 did to the server.

### How long must it remember?

A repeat can arrive as late as the phone can be offline, so the honest answer is "for as long as you let phones stay away". Work out the size. Sixty phones making 200 changes a day for 30 days is 360,000 ids. At about 50 bytes each with their index, that is 18 MB for one hotel and 36 GB for a chain of 2,000 (illustrative). It is affordable, but it is a large table that exists only to catch rare repeats.

There is a much smaller way, if each phone numbers its edits 1, 2, 3 as they leave.

```swift
/// What the server remembers about one phone when edits are numbered 1, 2, 3
/// as they leave it: a line below which all have been seen, and the few
/// above it that arrived early.
struct Receipts: Equatable {
    private(set) var upTo = 0
    private(set) var early: Set<Int> = []

    /// True the first time a number arrives, false for a repeat.
    mutating func isNew(_ number: Int) -> Bool {
        guard number > upTo, early.insert(number).inserted else { return false }
        while early.remove(upTo + 1) != nil { upTo += 1 }
        return true
    }
}
```

Feed it the arrivals 1, 2, 4, 3, 3. The first two raise `upTo` to 2. Number 4 arrives before 3 and waits in `early`. When 3 comes, `upTo` moves to 4 and `early` is empty. The second 3 is not above the line, so it is a repeat. A few dozen bytes remember a phone's whole life, and 120,000 phones fit in about 6 MB.

Two things need care. Numbers must be given as edits *leave*, not as they are made: an edit that was folded away would leave a gap, and `upTo` would wait for it for ever. And the number belongs to an installation of the app, not to a phone or a person. If a phone is restored from last week's backup and counts on from last week's number, its new edits carry numbers the server has already seen, and it will thank the phone politely and throw them away. A fresh installation id after every restore, and a fresh count with it, prevents that. Random ids do not have this weakness, which is why they are the better default until the table's size becomes a real cost.

## Bringing the server's news down

The phone must also learn what others changed: the supervisor's note, the front desk marking a room dirty after a guest leaves. The puller asks, "What has changed since I last asked?"

| Way to pull | What is sent | Cost for 400 rooms, 20 changed | Handles deletions |
| --- | --- | --- | --- |
| Download everything each time | Every record in the working set | 400 KB | Yes: whatever is missing was deleted |
| Changes since a token | Records changed since the token, and a new token | About 20 KB | Only if the server sends *tombstones* |

The second is the usual choice. The server keeps a version number that rises with every change, and the app stores the newest version it has seen as its *sync token*. "Changes since 5120" returns the records changed after version 5120 and the new token. On a weak signal of 1 Mbit/s, 400 KB takes 3.2 seconds and 20 KB takes 0.16 s.

A deleted record cannot appear among changed records unless the server keeps a marker for it, a *tombstone*: "task 9 was deleted at version 5131". If the server drops tombstones after, say, 30 days, a phone with an older token gets a clear error, such as 410 Gone, and downloads the whole working set again. A phone left in a drawer for six weeks will take that path, so test it.

A pull can also arrive while the person has unsent edits. If it simply overwrote room 214 with the server's "dirty", Mia's "clean" would disappear from her screen until her change was sent, or for good. So keep two layers, the server's copy as last received and the outbox, and show the server's copy with the waiting changes laid on top.

### Swift
```swift
/// A record as the server last described it, field by field.
typealias Fields = [String: String]

/// What the screen shows for one item: the server's last copy with every
/// waiting change to that item laid on top, oldest first. A pull replaces
/// only the server's copy, so unsent edits stay on screen.
func shown(_ item: String, server: Fields?, waiting: [Change]) -> Fields? {
    let mine = waiting.filter { $0.item == item }
    guard server != nil || !mine.isEmpty else { return nil }
    var fields = server ?? [:]
    for change in mine { fields[change.field] = change.value }
    return fields
}
```

A pull brings room 214 as `["status": "dirty", "note": ""]` while the outbox holds "status: clean" and "note: Stain by the window" for 214 and a change for room 215. `shown` keeps the two changes for 214, lays them on the server's copy, and returns `["status": "clean", "note": "Stain by the window"]`. A room created on this phone, unknown to the server, is built from its waiting changes alone. A room with no server copy and no changes returns `nil` and leaves the list.

Two edge cases come from the order in which things arrive. **A pull older than what you hold:** two pulls can overlap, and a slow answer can arrive after a newer one. Give each record a version from the server and ignore a pulled copy whose version is lower than the stored one. **A flicker after acceptance:** if the sender removes "clean" from the outbox while the stored server copy still says "dirty", the screen briefly flips back. When a change is accepted, write its value, and the version the server returned, into the server copy in the same transaction that removes it from the outbox.

The token follows the same rule as the outbox: save it in the transaction that saves the records it covers. Saved too early, a crash loses the records for good, because the phone will never ask for them again. Saved too late, the phone fetches some records twice, which costs a little data and nothing else. If one of the two must happen, choose the second.

### The first morning

A phone fresh from the drawer has no copy at all, and offline first means nothing to it until it has one. So the first download is part of the design, not a detail of installation. Fetch what the person needs next before what is merely large: Mia's forty rooms, 40 KB, arrive in a third of a second even on that weak signal, then the other floors, then the supply list with its pictures. Say when it is safe to go: "Floor 2 is ready to use offline". Until then, say what is missing, and never show half a floor as though it were a whole one.

There is a trap of order here as well. The rooms come in pages, and people go on working while they are fetched. Suppose the download starts when the server is at version 5120. Page one holds room 205. While page two is on its way, room 205 changes, as version 5121. If the phone finishes and then asks "what is the latest version?", it stores 5121, and holds the old room 205 for good. So take the token *before* the first page. The next pull then asks for everything after 5120 and collects 5121, along with a few changes the phone already has, which do no harm because each record carries its version.

## The change that nobody received

"The server keeps a version number that rises with every change" hides a trap that passes every test on a quiet server and loses changes on a busy one.

Databases usually hand out such numbers when a transaction *asks* for one, not when it commits. Two transactions can therefore finish in the opposite order to their numbers. The front desk checks a guest out of room 209 and takes number 5121, but that transaction also closes the bill and needs 0.9 seconds. A supervisor's note takes number 5122 a moment later and commits at once. In between, Mia's phone pulls.

![A timeline of two transactions. Number 5121 begins first and commits last. Number 5122 begins second and commits first. A pull between the two commits sees 5122, moves the token to 5122, and the next pull asks for changes after 5122, so 5121 is never delivered](04-skipped-version.svg)
<p align="center">Figure 7: The pull sees 5122 but not 5121, moves its token past both, and never asks again</p>

The pull finds 5122, which is visible, and does not find 5121, which is not. It stores 5122 as its token. From then on it asks for changes *after* 5122, and 5121 is before it. Room 209 stays "clean" on Mia's phone until something else about it changes. No error appears anywhere. Other phones, which pulled a second later, are right. Reinstalling the app cures it, so support learns to say "try reinstalling" and nobody looks for the cause.

How often does it happen? The next listing holds a table that behaves this way, in two forms of reading it.

### Swift
```swift
/// A table whose rows are numbered when a transaction begins, as a database
/// sequence does, but can be seen only when it commits.
struct NumberedTable {
    private var last = 0
    private var open: Set<Int> = []
    private var committed: [Int] = []

    mutating func begin() -> Int {
        last += 1
        open.insert(last)
        return last
    }

    mutating func commit(_ version: Int) {
        open.remove(version)
        committed.append(version)
    }

    /// Everything visible after the token; the new token is the highest number seen.
    func hasty(after token: Int) -> (versions: [Int], token: Int) {
        let found = committed.filter { $0 > token }.sorted()
        return (found, found.last ?? token)
    }

    /// The same, but it stops short of the oldest transaction still open.
    func careful(after token: Int) -> (versions: [Int], token: Int) {
        let limit = open.min() ?? .max
        let found = committed.filter { $0 > token && $0 < limit }.sorted()
        return (found, found.last ?? token)
    }
}
```

The experiment sends 10,000 changes through it, 20 a second across the chain, while one phone pulls every second.

```swift
/// Repeatable random numbers: the same seed always gives the same run.
struct Dice: RandomNumberGenerator {
    private var state: UInt64
    init(seed: Int) { state = UInt64(seed) }

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

/// Changes begin at a steady rate and commit up to `slowest` seconds later. A
/// phone pulls once a second. Returns how many changes it is never given.
func neverDelivered(changes: Int, perSecond: Double, slowest: Double, careful: Bool, seed: Int) -> Int {
    var dice = Dice(seed: seed)
    var table = NumberedTable()
    var commits: [(at: Double, version: Int)] = []
    var token = 0, received = 0, second = 1.0, begun = 0
    while received < changes {
        while begun < changes, Double(begun) / perSecond < second {
            let version = table.begin()
            commits.append((Double(begun) / perSecond + .random(in: 0...slowest, using: &dice), version))
            begun += 1
        }
        for commit in commits where commit.at < second { table.commit(commit.version) }
        commits.removeAll { $0.at < second }
        let pulled = careful ? table.careful(after: token) : table.hasty(after: token)
        received += pulled.versions.count
        token = pulled.token
        if begun == changes && commits.isEmpty { break }        // the last pull has seen everything
        second += 1
    }
    return changes - received
}
```

| A transaction takes up to | Changes never delivered, reading hastily | Reading carefully |
| --- | --- | --- |
| 0.05 s | 0 | 0 |
| 0.2 s | 132 (1.3%) | 0 |
| 1 s | 2,577 (26%) | 0 |
| 2 s | 5,458 (55%) | 0 |

(Averages of ten runs.) The first row is the test environment, where every transaction ends before the next begins. The third is a busy Saturday with a slow disk.

There are three cures. `careful` never reads past the oldest transaction still open; its weakness is that one forgotten open transaction holds back everybody's news. The second is to take the number at the very end, under a lock for each hotel, so that numbers and commits have the same order; a hotel's rooms change a few times a minute, so nobody waits long for that lock, and this is the version to choose here. The third is to let the phone ask again for the last minute each time and ignore what it already has. That is a bandage, since it assumes that no transaction ever takes longer than a minute, but it can be applied from the phone's side when the server belongs to somebody else.

A token made from a time, "changed since 10:42:07", has the same illness in a worse form. The time is written when the row is changed, the row becomes visible when the transaction commits, and in addition two changes can share a second.

## When the list of rooms changes

At noon Mia is moved from floor 2 to floor 3. The rooms of floor 2 have not been deleted, so no tombstones come. They have not changed either, so they do not appear among the changes. As far as the pull is concerned, nothing has happened, and her phone keeps forty rooms that are no longer hers, slowly going out of date.

Belonging to a working set is a fact in its own right, and it needs its own message. Either the server sends "room 214 has left your list" as a change like any other, or, simpler, each pull carries the complete list of ids that should be on the phone, which for 40 rooms is a couple of hundred bytes. The phone compares that list with what it holds.

### Swift
```swift
/// What to do when the set of rooms a phone should hold changes. A room with
/// unsent edits leaves the screen but stays in the database until they are sent.
func rescope(held: Set<String>, wanted: Set<String>, unsent: Set<String>)
    -> (fetch: Set<String>, remove: Set<String>, hide: Set<String>) {
    let leaving = held.subtracting(wanted)
    return (fetch: wanted.subtracting(held),
            remove: leaving.subtracting(unsent),
            hide: leaving.intersection(unsent))
}
```

With 201 to 240 held, 301 to 340 wanted and an unsent note on 214, `rescope` fetches forty rooms, removes thirty-nine and hides one. Room 214 stays in the database, off the screen, until its note has gone. An app that simply empties the old floor deletes the room, the note goes with it, and because the outbox refers to a room that is no longer there, the crash report points at the sender instead of at the real culprit.

The word "remove" matters as well as "hide". When a person loses the right to see something, the copy on their phone should go at the next contact. A list of what they may hold does that without a special case for privacy.

## When both sides changed

Decide for each kind of data. The latest change can win for a tick box. Two sets of additions can be joined. For a long text, keep both versions and let the person choose. Asking is annoying, so save it for things that took effort to write.

To see why one rule is not enough, follow room 214 through a busy morning, drawn in Figure 8.

![Three lanes over time: at 10:05 Mia, offline in the basement, marks room 214 clean and writes a note; at 10:20 the supervisor marks it out of order and writes a different note; at 10:40 Mia's phone reaches the server and the two versions must be merged](04-room-214.svg)
<p align="center">Figure 8: Two people change the same room without seeing each other</p>

At 9:00 everyone agrees: room 214 is dirty, needs towels, has nothing charged from the minibar and no note. At 10:05, in the basement, Mia marks it clean, takes the towels off its needs, adds a bulb for the bedside lamp, records two drinks taken from the minibar, and writes "Stain on the carpet by the window". At 10:20, in the office, the supervisor hears from the departing guest that the shower leaks. She marks the room out of order, adds a bath mat to its needs, records the one drink the guest owned up to at checkout, and writes "Shower leaking, engineer called". At 10:40, Mia's phone reaches the server.

### Who is "last"?

| Rule | Who wins here | The problem |
| --- | --- | --- |
| Order of arrival at the server | Mia, who arrived at 10:40 | An edit made offline at 10:05 beats one made at 10:20, just because it waited in a basement |
| The phones' own clocks | The supervisor, at 10:20 | Phone clocks can be minutes out, and some people set theirs wrong on purpose |
| Detect the clash, then apply a rule for each field | Depends on the field | More work, and the only rule here that gives the right answer |

To detect a clash, the phone remembers the base: the server's copy as it was when the person began editing. On sending, it says "I changed status from dirty to clean". If the server's status is still "dirty", the change applies cleanly. If not, both sides changed the field, and the policy for that field decides. Comparing three copies like this, the common base and the two sides, is called a *three-way merge*.

Working field by field already removed most clashes: had the supervisor only written a note, there would be nothing to settle. What remains needs a policy chosen for the meaning of each field.

| Kind of field | Example | Policy | Why |
| --- | --- | --- | --- |
| A state with a safe value | Room status | Out of order beats everything; otherwise the server's value wins and the person is told | Selling a broken room is far worse than one more look |
| A counter | Minibar items to charge | Add both sides' increases to the base | Each side counted different drinks |
| A set | What the room needs | Keep every addition; honour every removal of something that was there | Requests from both sides are real |
| Long text | Notes | Keep the server's, set the phone's aside, and ask | Someone typed it |
| Money, stock, unique things | The last spare cot | The server decides, and refuses if it must | A rule cannot make two cots out of one |

### Swift
```swift
enum RoomStatus: String, Equatable {
    case dirty, cleaning, clean
    case outOfOrder = "out of order"
}

struct RoomRecord: Equatable {
    var status: RoomStatus
    var needs: Set<String>      // what to bring: "towels", "bulb"
    var minibar: Int            // items to charge to the guest
    var note: String
}

struct MergedRoom: Equatable {
    var room: RoomRecord
    var setAside: String?       // this phone's note, when both sides rewrote it
}

/// The value both sides agree on, or the change made by the only side that
/// changed it. Nil when both changed it to different values: a real clash.
func agreed<T: Equatable>(base: T, mine: T, theirs: T) -> T? {
    if mine == theirs { return mine }
    if mine == base { return theirs }
    if theirs == base { return mine }
    return nil
}

/// `base` is the copy both sides started from, `mine` has this phone's
/// edits, and `theirs` is what the server holds now.
func mergeRoom(base: RoomRecord, mine: RoomRecord, theirs: RoomRecord) -> MergedRoom {
    // A state with a safe value: out of order wins a clash, otherwise the server does.
    let status = agreed(base: base.status, mine: mine.status, theirs: theirs.status)
        ?? ([mine.status, theirs.status].contains(.outOfOrder) ? .outOfOrder : theirs.status)

    // A set: every addition stays, and every removal of something that was there counts.
    let added = mine.needs.subtracting(base.needs).union(theirs.needs.subtracting(base.needs))
    let removed = base.needs.subtracting(mine.needs).union(base.needs.subtracting(theirs.needs))
    let needs = base.needs.union(added).subtracting(removed)

    // A counter: both sides' increases count.
    let minibar = base.minibar + (mine.minibar - base.minibar) + (theirs.minibar - base.minibar)

    // Long text: keep the server's version and set this phone's aside.
    let note = agreed(base: base.note, mine: mine.note, theirs: theirs.note)
    return MergedRoom(room: RoomRecord(status: status, needs: needs, minibar: minibar, note: note ?? theirs.note),
                      setAside: note == nil ? mine.note : nil)
}
```

`agreed` is the heart of it. If both sides hold the same value, there is nothing to decide. If only one side changed the field, its change wins, whichever side it was. Only when both changed it, to different values, does it return `nil`, and the field's policy takes over.

| Field | Base (9:00) | Mia (10:05) | Supervisor (10:20) | Merged | Arrival order would give |
| --- | --- | --- | --- | --- | --- |
| Status | dirty | clean | out of order | out of order | clean: a broken room sold |
| Needs | towels | bulb | towels, bath mat | bulb, bath mat | bulb: the bath mat lost |
| Minibar | 0 | 2 | 1 | 3 | 2: one drink never charged |
| Note | (empty) | "Stain on the carpet…" | "Shower leaking…" | the supervisor's, with Mia's set aside | Mia's: the engineer's note lost |

Needs is the base {towels}, plus the additions {bulb, bath mat}, minus the towels Mia brought. Minibar is 0 + 2 + 1 = 3. Both rewrote the note, so the server's stays, Mia's is set aside, and the app shows her both. Arrival order would have got all four fields wrong.

The counter shows why the outbox should sometimes carry operations rather than values. "Minibar is 2" and "minibar is 1" cannot be merged without a base; "add 2" and "add 1" can be applied in any order and always give 3. Where a change means "more" or "fewer", send the difference.

One more decision hides here: which machine runs `mergeRoom`? On the server, one release fixes a wrong policy for everybody, and phones on old versions follow along. On the phone, the person is there to be asked. A good split is to let the server apply every policy that needs no human, and to hand back only the fourth row of the table, the text that somebody has to choose.

## A set that remembers who asked

The rule for sets has a blind spot. Suppose Mia removes "towels" after bringing them, while the front desk removes "towels" for the same delivery and then adds them back, because a new guest has asked. The front desk's copy looks unchanged from the base, so Mia's removal wins and the new guest waits for towels that nobody knows about. Comparing states cannot tell "never touched" from "removed and added again".

The cure is to stop storing the word "towels" and store the *requests* for towels, each with a name of its own. A removal then means "the requests I can see have been dealt with", which is what Mia meant all along.

### Swift
```swift
/// A set in which every addition has a name of its own. A removal cancels the
/// additions this copy has seen, and no others.
struct RequestSet: Equatable {
    private(set) var requests: [String: String] = [:]   // tag: what was asked for
    private(set) var cancelled: Set<String> = []        // tags dealt with

    var things: Set<String> {
        Set(requests.filter { !cancelled.contains($0.key) }.values)
    }

    mutating func add(_ thing: String, tag: String) { requests[tag] = thing }

    mutating func remove(_ thing: String) {
        for (tag, asked) in requests where asked == thing { cancelled.insert(tag) }
    }

    /// Both copies' requests, less everything that either has cancelled.
    func merged(with other: RequestSet) -> RequestSet {
        var result = self
        result.requests.merge(other.requests) { mine, _ in mine }   // one tag, one request
        result.cancelled.formUnion(other.cancelled)
        return result
    }
}
```

![Two copies of a room's requests. Both start with request 70 for towels. Mia cancels 70. The front desk cancels 70 and adds request 77 for towels. The merged copy holds 70, cancelled, and 77, still open, so towels are still needed](04-towels-tags.svg)
<p align="center">Figure 9: Mia's removal names request 70, so it cannot touch request 77, which she never saw</p>

Follow Figure 9. Both copies begin with request 70. Mia's `remove("towels")` cancels 70. The front desk cancels 70 as well, then adds 77. Merging joins the two lists of requests and the two lists of cancellations. Number 70 is cancelled, 77 is not, and the room still needs towels. `mergeRoom` with the same story returns an empty set.

Both parts of the structure only ever grow, and joining two growing sets gives the same result whatever the order and however often it is repeated. Structures with that property are called *CRDTs*, conflict-free replicated data types, and this one is usually known as an *observed-remove set*. Nobody has to be asked, and no copy has to be in charge.

The price is that cancelled requests pile up. Five a day for each of 400 rooms is 730,000 tags a year. Here the hotel has an advantage that the theory does not assume: there is a server that everybody talks to. It can forget a cancelled request once every phone's token has passed the cancellation, and any phone further behind than 30 days starts again from a full download, so nothing older need be kept.

Is it worth it for towels? Probably not, at first: the blind spot needs two people to clear the same item while apart, and a guest who asks twice is annoyed but not harmed. It would be worth it for a ward's list of medicines to fetch. Know the blind spot, write it down, and spend the effort where a lost request costs more than a second phone call.

## Merging two people's sentences

"Keep the server's, set the phone's aside, and ask" is right for a short note and tiresome for a long one. Each floor has a handover note that everyone edits all day. If two people change different lines, asking them to choose between two whole notes makes them do by eye what `agreed` could do for them.

The idea is to cut the text into lines and treat each stretch of lines as a field. The difficulty is that lines move: insert one at the top, and every line below has a new number. So first find which lines of the base survive in each version. The *longest common subsequence* does that, the largest set of lines that can be paired without the pairs crossing. Lines that survive on both sides become anchors, and each stretch between two anchors goes to `agreed`.

### Swift
```swift
enum Piece: Equatable {
    case settled([String])
    case clash(mine: [String], theirs: [String])
}

/// Which line of `b` each line of `a` became, by the longest common
/// subsequence: the most lines that can be paired without crossing.
func pairs(_ a: [String], _ b: [String]) -> [Int: Int] {
    var best = Array(repeating: Array(repeating: 0, count: b.count + 1), count: a.count + 1)
    for i in a.indices.reversed() {
        for j in b.indices.reversed() {
            best[i][j] = a[i] == b[j] ? best[i + 1][j + 1] + 1 : max(best[i + 1][j], best[i][j + 1])
        }
    }
    var result: [Int: Int] = [:]
    var i = 0, j = 0
    while i < a.count && j < b.count {
        if a[i] == b[j] {
            result[i] = j; i += 1; j += 1
        } else if best[i + 1][j] >= best[i][j + 1] {
            i += 1
        } else {
            j += 1
        }
    }
    return result
}

/// Lines that survive on both sides divide the text into stretches, and each
/// stretch is settled by `agreed`, exactly as a field of a room is.
func mergeLines(base: [String], mine: [String], theirs: [String]) -> [Piece] {
    let inMine = pairs(base, mine), inTheirs = pairs(base, theirs)
    var pieces: [Piece] = []
    func settled(_ lines: [String]) {
        guard !lines.isEmpty else { return }
        if case .settled(let before)? = pieces.last {
            pieces[pieces.count - 1] = .settled(before + lines)
        } else {
            pieces.append(.settled(lines))
        }
    }
    var b = 0, m = 0, t = 0
    while true {
        let anchor = (b..<base.count).first { inMine[$0] != nil && inTheirs[$0] != nil }
        let bEnd = anchor ?? base.count
        let mEnd = anchor.flatMap { inMine[$0] } ?? mine.count
        let tEnd = anchor.flatMap { inTheirs[$0] } ?? theirs.count
        let ours = Array(mine[m..<mEnd]), other = Array(theirs[t..<tEnd])
        if let lines = agreed(base: Array(base[b..<bEnd]), mine: ours, theirs: other) {
            settled(lines)
        } else {
            pieces.append(.clash(mine: ours, theirs: other))
        }
        guard let anchor else { return pieces }
        settled([base[anchor]])
        b = anchor + 1; m = mEnd + 1; t = tEnd + 1
    }
}
```

Here is a morning's note, and what two people did to it.

| Base | Mia | Supervisor |
| --- | --- | --- |
| Lift 2 is out of order. | Lift 2 is out of order until Friday. | Lift 2 is out of order. |
| Extra blankets are in 230. | Extra blankets are in 230. | Extra blankets are in 230. |
| Leo has the late shift. | Leo has the late shift. | Sofia has the late shift. |
| Keys go to the front desk. | Keys go to the front desk. | Keys go to the front desk. |
| | Room 214 has a stain. | |

![Three columns of lines, Mia, base and supervisor. Two unchanged lines run straight across as anchors. The stretch above the first anchor changed only on Mia's side, the stretch between the anchors only on the supervisor's, and the stretch below only on Mia's, so the merged note takes one side for each](04-text-merge.svg)
<p align="center">Figure 10: Unchanged lines are anchors; each stretch between them is settled like a field</p>

The anchors are the blankets and the keys. Above the first, only Mia changed anything; between them, only the supervisor; below the second, only Mia. All three changes survive, and nobody is asked anything: *Lift 2 is out of order until Friday. Extra blankets are in 230. Sofia has the late shift. Keys go to the front desk. Room 214 has a stain.*

Now let the supervisor also add a line at the end, "Room 220 checks out late". Below the last anchor the base has nothing, Mia has one line and the supervisor another, so `mergeLines` reports a clash. Strictly that is right, since both changed the same empty stretch. For a handover note it is silly: both lines were additions, and both are wanted. So add a policy on top: when the base stretch is empty, keep both, the server's first so that every phone chooses the same order. Ask only when two people rewrote the same words.

A merge without clashes can still be wrong. Say Mia changes the first line to "Lift 2 is working again, lift 1 is being cleaned", and the supervisor adds "Send the breakfast trolleys by lift 1". The lines are far apart, the merge is clean, and the trolleys queue at a closed lift. No algorithm that compares lines will notice, because the disagreement is in the meaning. What the app can do is show its work: mark the lines that others changed since you last looked, with their names, until you have scrolled past them. People are good at spotting a contradiction once they know where to look.

Two practical notes. Most notes typed on phones have no line breaks, so split at the ends of sentences instead. And the table inside `pairs` has one cell for each pair of lines, 40,000 for two notes of 200 lines, which is nothing; for two texts of 20,000 lines it would be 400 million, and a cleverer algorithm would be needed.

## When did it really happen?

Mia's phone says she finished room 209 at 10:05. The guest checked out at 10:02 by the hotel's system. Was the room cleaned after the guest left, or was it ticked by mistake while the guest was still packing? The answer decides whether the front desk may sell it, and it hangs on the clock of a phone.

Phone clocks are usually right, because they set themselves from the network. They are wrong on phones where somebody turned that off, and those are the phones you will hear about. But every phone has a second clock that nobody can set. It counts the seconds since the phone was started, and carries on while the phone sleeps. On Android it is `SystemClock.elapsedRealtime()`; in Swift, `ContinuousClock`. Beware of their neighbours, `uptimeMillis()` and `SuspendingClock`, which stop when the phone sleeps: a phone that spends three hours in an apron pocket would lose three hours.

The running clock cannot tell you the time of day, but it measures distances perfectly well. If the phone has spoken to the server once since it was started, every event can be placed in server time by its distance from that conversation.

### Swift
```swift
/// Two clocks read at the same moment. `ticks` counts seconds since the phone
/// was started and nobody can set it; `wall` is the time on the lock screen.
struct Moment: Equatable {
    let boot: Int           // which start of the phone this belongs to
    let ticks: Double
    let wall: Double
}

/// One exchange with the server: its time, and the two moments around it.
struct ServerContact {
    let asked: Moment
    let answered: Moment
    let serverTime: Double
}

enum EventTime: Equatable {
    case known(Double, giveOrTake: Double)
    case phoneSays(Double)      // no contact during the same run of the phone
}

/// Server time for something the phone saw, worked out from the contact that
/// gives the tightest answer. `drift` is how far a clock may stray, as a share.
func whenItHappened(_ event: Moment, contacts: [ServerContact], drift: Double = 0.0001) -> EventTime {
    var best: (time: Double, error: Double)?
    for contact in contacts where contact.asked.boot == event.boot && contact.answered.boot == event.boot {
        let middle = (contact.asked.ticks + contact.answered.ticks) / 2
        let error = (contact.answered.ticks - contact.asked.ticks) / 2 + abs(event.ticks - middle) * drift
        if best == nil || error < best!.error {
            best = (contact.serverTime + event.ticks - middle, error)
        }
    }
    guard let best else { return .phoneSays(event.wall) }
    return .known(best.time, giveOrTake: best.error)
}
```

Take a phone whose lock screen is 47 minutes fast. It asks the server something when its running clock reads 50,000.0 and has the answer at 50,000.8. The server's reply says 10:00:00. We cannot know at which instant within those 0.8 seconds the server looked at its clock, so call it the middle, give or take 0.4. Mia taps "clean" at 50,305.0. That is 304.6 seconds after the middle: 10:05:04.6. The error is the 0.4 seconds plus what the crystal in the phone may have strayed in five minutes, and comes to 0.43 seconds. The lock screen played no part.

![Two lines of time. The phone's running clock shows a request at 50,000.0, an answer at 50,000.8 and a tap at 50,305.0. The server's line shows 10:00:00 at the middle of the exchange and the tap at 10:05:04.6. Below, the lock screen reads 10:52, 47 minutes fast, and is not used](04-two-clocks.svg)
<p align="center">Figure 11: The tap is placed by its distance from the last conversation, not by the lock screen</p>

The conversation can come after the event just as well as before it, and usually does: the request that delivers the edit is itself a contact. That is why the JSON above says `"seconds_ago": 1310`. The phone subtracts two readings of its running clock, the server subtracts the result from its own time, and no clock setting is involved anywhere.

What defeats it is a restart, because the count begins again at zero. Android keeps a counter of restarts, `Settings.Global.BOOT_COUNT`. Where no counter is at hand, store the running clock's reading with every save: if it ever reads less than before, the phone has been restarted. An edit made before a restart can still be placed if the phone spoke to the server in that earlier run. Otherwise `whenItHappened` returns `phoneSays`, and the server knows it is holding a claim and not a measurement.

Use the error as well as the time. Room 209's checkout is known to the second, and Mia's tap to half a second, three minutes apart, so the order is certain and the room can be sold. If the two ranges overlapped, or the time were only a claim, the safe answer would be "dirty": somebody looks into the room again.

## Three races, drawn

Most of the defects left in a sync engine at this stage are *races*: two things that are each correct, in an unlucky order. They are hard to imagine in prose and easy to see on a timeline, so when you review such code, draw one line for each party and look for arrows that cross.

### The drinks counted twice

Mia counts three drinks. The phone sends "add 3", the server applies it, and the answer is lost. Before the sender tries again, a pull arrives. It says the minibar stands at 3, which is true. The outbox still holds "add 3", also true as far as the phone knows. The screen lays one on top of the other and shows 6.

![Timeline of phone and server. Add 3 reaches the server, which now holds 3, but the answer is lost. A pull brings 3 to the phone, whose outbox still holds add 3, and the screen shows 6 until the resend is answered](04-counted-twice.svg)
<p align="center">Figure 12: The pull already contains the edit that the phone believes is waiting</p>

The server's number stays right throughout, and the screen corrects itself after the next successful send. In the meantime Mia sees 6, "corrects" it by taking away 3, and now the mistake is real.

Laying an edit on top of a copy is right only if the copy does not already contain it. For plain values it makes no difference, since "clean" on top of "clean" is still "clean". For differences it does. So the pull must say which of the phone's edits it includes: `RoomServer.pull` takes the waiting ids and returns those already applied, and the phone removes them from the outbox in the transaction that stores the new copy. With numbered edits, the single number `upTo` says the same thing.

### Two senders, one outbox

Phones let more than one part of an app run at a time. While the app is open, its own sender is at work. The system may also start a background task, and on iOS a widget or a share extension runs as a separate process, which can reach the same database if the app keeps it in a shared container. Each looks into the outbox, and each finds edit c7.

![Timeline of the app and a background task, both reading the same outbox. Without a lease both send c7. With a lease the app holds it until 10:01:00, the background task is turned away, and after the app is stopped the lease runs out and the task takes over](04-two-senders.svg)
<p align="center">Figure 13: A lease keeps the second sender out, and runs out by itself if the first one is stopped</p>

Sending c7 twice does no harm, because its id is recognised. The danger is the order. The app sends c7, "clean", and is stopped in the lift. The background task sends c7 again, then c8, "out of order". A network that has been holding the app's first copy may deliver it last. The id saves us again, *if* the server remembers it. That is a lot of weight on one mechanism, so add a second: let only one sender work at a time.

```swift
/// Who may work through the outbox now. It is a row in the same database as
/// the outbox, read and written in one transaction.
struct SenderLease: Equatable {
    private(set) var holder: String?
    private(set) var until = 0.0

    /// Takes the lease, or renews it. False while somebody else holds it.
    mutating func take(_ who: String, at now: Double, for seconds: Double) -> Bool {
        if let holder, holder != who, now < until { return false }
        holder = who
        until = now + seconds
        return true
    }

    mutating func giveBack(_ who: String) {
        if holder == who { holder = nil }
    }
}
```

A *lease* is a lock with an end. The app takes it for, say, 60 seconds and renews it before each batch. If the app is stopped, nobody has to notice: the lease runs out, and the next sender takes over. `now` should come from the running clock of the previous section, or a changed time zone will hand the lease to two holders.

A lease makes double sending rare, not impossible. A sender can take the lease, be frozen by the system for two minutes, wake up, and carry on with a request it had already prepared. That is why the ids stay. The lease keeps the ordinary case tidy and cheap, and the ids make the extraordinary one harmless.

There is a tempting shortcut on iOS: hold a lock on the shared database file for the whole round. The system ends apps that are suspended while holding a file lock or a SQLite lock on a shared file, and the crash report carries the code `0xdead10cc`. A row in a table can safely outlive the process that wrote it. A lock cannot.

### The last look

On Android, one sender at a time is a service of the platform: work can be enqueued under a unique name, and with the policy `KEEP` a new request is ignored while an earlier one with that name has not finished. It reads like a complete answer, and it has a gap one instant wide.

The worker looks into the outbox, finds it empty, and is about to return. At that moment Mia taps "clean". The edit is stored, and the app enqueues a send. The old work has not finished yet, so `KEEP` drops the new request. Then the worker returns. The outbox has an edit in it, no work is scheduled, and nothing will happen until something else wakes the sender, perhaps tomorrow morning.

Any scheme of the form "start a sender unless one is running" has this gap. Two cures work. Use a policy that appends, so that a request made while the worker is finishing runs after it. Or make the starting unconditional and the *sending* exclusive: always enqueue, and let the lease turn the superfluous sender away. Then add a safety net under both, a look into the outbox whenever the app comes to the foreground. Safety nets are not elegant, but the bug they catch is the one that you have not thought of yet.

## Show the truth, quietly

A small "not sent yet" beside an item is enough. People need to know in two cases: when something has waited for a long time, and when something failed for good. Do not cover the screen with a warning because a lift door closed.

| Situation | What the person sees |
| --- | --- |
| Everything sent | Nothing: the normal case is silent |
| A change has waited a few minutes | A small clock mark on that room |
| The oldest change has waited 30 minutes | One line at the top: "3 changes not sent yet. Last sent 10:42" |
| A change was refused | A notice on the room saying what happened and what to do |
| No connection for over 10 seconds | A quiet "Offline" in the header |

The thresholds are product decisions: thirty minutes suits a hotel, while a notes app could wait a day. Waiting 10 seconds before showing "Offline" is *debouncing*, reacting to a condition only once it has lasted.

Signing out needs a rule too. Chapter 3 deleted the person's data on sign-out, which is right for privacy, but deleting a full outbox destroys work. If changes wait, try one last round, then ask: "3 changes to rooms on floor 2 have not been sent yet. Sign out anyway?"

### The words, and who can read them

A refusal is written by a server, read by a tired person on a stairway, and often in their third language. Send the *reason* as a short code with its details, and let the app make the sentence. The server says `reassigned`, `to: Leo`, `at: 10:30`; the phone turns that into Portuguese, Tagalog or English. A server that sends finished sentences has to know the language of every phone, and a reason invented next year arrives as English prose that nobody can translate. An unknown code gets a general sentence and is reported, so that the next version can do better.

The sentence should say what happened, what became of the work, and what to do now.

| Instead of | Write |
| --- | --- |
| "Sync error 409" | "Room 216 was given to Leo at 10:30. Your change was not saved." |
| "Conflict detected" | "You and Sofia both changed the note. Yours is kept below hers. Choose one, or keep both" |
| "Upload failed. Retry?" | Nothing. The app retries by itself; a button suggests that it is the person's job |
| "You are offline" across the screen | "Offline" in the header, and every button still working |

Some housekeepers cannot tell a red dot from a green one, and some use a screen reader. So the clock mark is a shape and not merely a colour, and it carries a text of its own, "waiting to be sent", as part of the room's label. When a refusal appears, a screen reader should say so without cutting off the sentence it is reading. On Android, that is a live region in *polite* mode, which the documentation recommends for most cases. On iOS, an accessibility announcement can be given a low priority, so that it waits its turn. Do neither for the counter in the header: "3 changes not sent, 2 changes not sent, 1 change not sent" is torture to listen to. Say it once, when the last one has gone.

And try the screens with the largest text size. "3 changes not sent yet. Last sent 10:42" fits on one line in the design file and on four on the phone of a person who needs it.

## The long outbox

Design also for the bad week. Suppose the mast serving the hotel's annex breaks and a supervisor's phone builds up 400 changes. Coalescing has already done its work, so the 400 are distinct. Batching matters: 8 requests of 50 keep the radio busy for one stretch instead of 400. Send in the order the changes were made, show progress ("150 of 400 sent"), and gather the refusals a week will bring into one summary rather than twelve alerts. Send each change with its original time, so the server, not the phone, decides whether a status set last Tuesday still means anything.

### Old words in the queue

A week is also long enough for an app update. If version 3.3 stores changes differently from 3.2, a week of waiting work becomes unreadable on the day of the update. Give each stored change a format number, and make every version able to read all the formats that came before it. Chapter 8 covers moving stored data between versions; the outbox needs a little more, because its contents are going to travel.

```swift
enum StoredChange: Equatable {
    case change(Change)
    case tooNew(format: Int)    // written by a later version: leave it alone
    case damaged                // set it aside and report it
}

/// Reads a waiting change written by any version of the app so far.
func readStored(_ line: Data) -> StoredChange {
    struct Format: Decodable { let format: Int }
    struct First: Decodable { let room: String; let clean: Bool; let at: Int }
    struct Second: Decodable { let id: String; let item: String; let field: String; let value: String }
    let json = JSONDecoder()
    guard let format = try? json.decode(Format.self, from: line).format else { return .damaged }
    switch format {
    case 1:
        guard let old = try? json.decode(First.self, from: line) else { return .damaged }
        // Format 1 had no id. It is worked out from the contents, never made up
        // at random, so that reading the same line twice gives the same id.
        return .change(Change(id: "f1-\(old.room)-\(old.at)", item: old.room, field: "status",
                              value: old.clean ? "clean" : "dirty"))
    case 2:
        guard let now = try? json.decode(Second.self, from: line) else { return .damaged }
        return .change(Change(id: now.id, item: now.item, field: now.field, value: now.value))
    default:
        return .tooNew(format: format)
    }
}
```

Format 1 comes from the app's first version, which knew only "clean" and "not clean" and gave changes no ids. The reader has to supply one, and the obvious way, a fresh random id, is wrong. The line may be read, sent, and read again after a crash, and the second reading would produce a second id and a second change. An id worked out from the contents is the same every time. In effect the old line gets the id that it should have had.

`tooNew` looks impossible until a test build is replaced by the version from the shop, or a restored backup meets an older app. A line that cannot be understood is not rubbish. Leave it where it is, send nothing for that room, and let the next update deal with it.

The server needs the same patience. A phone that went offline with version 3.2 will send version 3.2's words, whenever it comes back. So the server may add new words at any time, but it may stop accepting an old one only when no phone can still hold it, and that date is set by the longest absence you allow, not by the release calendar. One of the four bad days below shows what happens otherwise.

### When the phone is full

An offline app writes, and writing can fail. SQLite reports that the disk is full, the change is not saved, and a carelessly written app drops the error and shows the tick anyway. Do not let it come to that. Make room before it is needed, in an order you have thought about.

```swift
struct StoredItem: Equatable {
    let name: String
    let megabytes: Int
    let lastUsed: Int           // days ago
    let unsent: Bool            // the only copy in the world
    let inWorkingSet: Bool      // needed today with no signal
}

/// What to delete to free `needed` megabytes, longest unused first. Unsent
/// work is never offered, and today's data only when nothing else is left.
/// Nil means that it cannot be done without the person's help.
func evict(_ items: [StoredItem], needed: Int) -> [String]? {
    let candidates = items.filter { !$0.unsent }.sorted {
        ($0.inWorkingSet ? 1 : 0, -$0.lastUsed) < ($1.inWorkingSet ? 1 : 0, -$1.lastUsed)
    }
    var freed = 0, chosen: [String] = []
    for item in candidates where freed < needed {
        freed += item.megabytes
        chosen.append(item.name)
    }
    return freed >= needed ? chosen : nil
}
```

Give it a phone holding last week's tour photos (300 MB, used 6 days ago), a downloaded manual (40 MB, 20 days ago), today's room plans (60 MB) and 25 MB of photos not yet sent. Asked for 100 MB, it offers the manual and last week's photos. Asked for 390, it adds the room plans. Asked for 420, it returns nil, because the only thing left is work that exists nowhere else. Then the person has to be asked, and the honest question is "Your phone is full. Connect to Wi-Fi to send 25 MB of photos, or free some space". It is better to ask at 200 MB left than at none.

A crude trick helps with the last few writes: keep a file with a megabyte or so of padding, and delete it when the disk is full. That is room for thousands of status changes while the person decides what to do.

## Phones that are shared, lost and restored

So far a phone has belonged to one person and has stayed in that person's pocket. Real phones are locked, handed over, dropped into baths and replaced.

**Locked.** Both platforms encrypt an app's files with keys that depend on the passcode, and that has a consequence for a sender that works in the background. By default, an iOS app's files become readable when the phone is unlocked for the first time after a restart, and stay readable when it is locked again. A stricter class, *complete protection*, discards the key about ten seconds after locking when the phone is set to ask for its passcode immediately. Android's normal storage behaves like the iOS default: unavailable from a restart until the first unlock. So with the default setting, the outbox can be sent from a pocket. With complete protection it cannot, and neither works on a phone that restarted itself at night and has not been touched since. Choose the class for each kind of data: the outbox under the default, guests' names, if they must be on the phone at all, under the stricter one. Then make the sender treat "cannot read my own database" as "try later", and above all not as "the database is broken, make a new one".

**Shared.** The hotel owns 60 phones for 90 housekeepers, and at 14:00 a phone changes hands. Mia signs out with two changes still waiting, because the phone lay in the basement. Three designs are possible.

| At sign-out with changes waiting | What it costs |
| --- | --- |
| Refuse until they are sent | Mia cannot go home; she will sign out by switching the phone off |
| Keep them, and send them under the next person's name | The server's history says that Sofia cleaned a room she has never seen |
| Keep them, sealed for Mia's account, and send them with a permit that allows only that | A little more work, and the only honest record |

The third needs a decision in advance. When an account signs out with work waiting, the app asks the server beforehand for a permit that can deliver those edits and do nothing else, valid for a week. If there is no signal for even that, the edits wait until Mia next signs in on *any* phone in the pool and is told about them: "Phone 17 still holds 2 of your changes from Tuesday". In every design, author and phone are recorded separately on each edit, and nothing of Mia's is visible once Sofia has signed in.

**Lost.** A phone left in a taxi holds the rooms of one floor and whatever was not sent. Keep the first small, by choosing the working set tightly and leaving guests' names on the server. Limit the second by sending early. Have the server refuse the phone's sign-in and answer its next request with an order to delete. That order reaches only a phone that makes contact, so it adds to encryption and does not replace it.

**Restored.** This is the one that surprises teams. A new phone is set up from last night's backup of the old one, and the app wakes up with last night's outbox. Everything in it was sent this morning by the old phone.

Backups happen without your asking. Unless an app opts out, Android's Auto Backup includes its databases, holds up to 25 MB for each app, and runs roughly every night for people who have backups switched on. On iOS, a device backup takes in the app's files except those in the caches and temporary folders and those marked as excluded. For an outbox, neither yes nor no is right for every app. A personal notebook wants its unsent notes in the backup, since they may be the only copy. The hotel's app does not: its phones go into a drawer when they break, and the server has everything that matters.

Whichever you choose, the app must notice that it has been restored. Keep the installation's id twice: once in the database, which is backed up, and once in a file that is not. (Android has a folder for this, `getNoBackupFilesDir()`; on iOS, set `isExcludedFromBackup` on the file.) At launch, compare the two. If the database has an id and the file is missing, this is a restored copy. Then take a new installation id, so that numbers and tokens start afresh, download the working set again, and go through the outbox by age. Anything recent is sent again, and its ids make repeats harmless. For anything over a day old, ask.

## Case study: forty people in a tower

A town lets visitors climb a medieval tower. A guided climb starts every half hour, and the fire officer allows 40 people, no exceptions. Volunteers sell places at three spots, the river gate, the church and the car park, on their own phones. The town is all stone walls and hollows, and at each spot there is a usable signal for only some of the sales. In summer about 44 people want an average climb (all figures here are illustrative).

By the test at the start of this chapter, selling a place belongs on the server: two people cannot have the fortieth. Online only means telling a family of four at the river gate to wait until the phone finds a signal. The volunteers have already answered that in their own way: they sell anyway, from memory. So the design has to work offline, and yet never sell the forty-first place.

The volunteers' method can be written down. Each phone remembers the total it last saw, adds its own sales since then, and sells while the sum is below 40. A simulation of 2,000 climbs, with a signal at one sale in ten, shows how that ends: 98% of the climbs are oversold, by three people on average. A better signal helps less than you might hope. At three sales in ten, 85% are still oversold. Every phone is reasoning correctly from what it knows, and the sum of three correct decisions is wrong.

### Sharing out in advance

The way out is to change what is being decided offline. "May I sell one of the 40?" needs everybody's knowledge. "May I sell one of *my* places?" needs only my own. So the places are shared out beforehand, while there is a signal.

```swift
/// Places for one climb, shared out before the signal goes. A gate sells only
/// places it holds, so no more can be sold than there are.
struct PlaceBook {
    private(set) var reserve: Int                   // still with the server
    private(set) var held: [String: Int] = [:]      // with each gate
    private(set) var sold = 0

    init(places: Int) { reserve = places }

    /// Needs the server: brings a gate up to `target` places while any remain.
    mutating func topUp(_ gate: String, to target: Int) {
        let more = min(reserve, max(0, target - held[gate, default: 0]))
        reserve -= more
        held[gate, default: 0] += more
    }

    /// Needs the server: a gate that is closing gives its places back.
    mutating func handBack(_ gate: String) {
        reserve += held.removeValue(forKey: gate) ?? 0
    }

    /// Works with no signal at all.
    mutating func sell(_ gate: String, _ people: Int) -> Bool {
        guard let mine = held[gate], mine >= people else { return false }
        held[gate] = mine - people
        sold += people
        return true
    }
}
```

`topUp` and `handBack` need the server. `sell` does not. At every moment the reserve, the places held and the places sold add up to 40, and since `sell` can only turn a held place into a sold one, no sequence of sales and lost signals can break the limit. That is a proof, not a test result, and it is what you would show the fire officer.

What it costs is visitors turned away at one gate while another still has places. How many depends on how the shares are chosen, and that can be simulated.

```swift
enum GateRule: CaseIterable { case lastTotalSeen, equalShares, habitShares, smallSharesAndReserve }

struct ClimbResult {
    var sold = 0
    var tooMany = 0                 // people above the limit of 40
    var turnedAwayWithRoom = 0      // sent away although the tower had space
}

/// One climb. `visitors` people arrive one by one at three gates, and before
/// each sale the gate has a signal with probability `signal`.
func climb(_ rule: GateRule, visitors: Int, signal: Double, dice: inout Dice) -> ClimbResult {
    let gates = ["river", "church", "car park"], busy = [0.5, 0.3, 0.2]
    var book = PlaceBook(places: 40)
    var result = ClimbResult()
    var seen = [0, 0, 0], own = [0, 0, 0]           // lastTotalSeen: total at last contact, sales since
    let target = rule == .equalShares ? [14, 13, 13] : rule == .habitShares ? [20, 12, 8] : [8, 5, 4]
    for (gate, places) in zip(gates, target) { book.topUp(gate, to: places) }
    for _ in 0..<visitors {
        let roll = Double.random(in: 0..<1, using: &dice)
        let g = roll < busy[0] ? 0 : roll < busy[0] + busy[1] ? 1 : 2
        let online = Double.random(in: 0..<1, using: &dice) < signal
        let admitted: Bool
        if rule == .lastTotalSeen {
            if online { seen[g] = result.sold; own[g] = 0 }
            admitted = seen[g] + own[g] < 40
            if admitted { own[g] += 1 }
        } else {
            if online && rule == .smallSharesAndReserve { book.topUp(gates[g], to: target[g]) }
            admitted = book.sell(gates[g], 1)
        }
        if admitted { result.sold += 1 } else if result.sold < 40 { result.turnedAwayWithRoom += 1 }
    }
    result.tooMany = max(0, result.sold - 40)
    return result
}
```

| Rule, with 44 visitors | Oversold climbs, signal 1 in 10 | Turned away while there was room, 1 in 10 | The same, 3 in 10 | The same, always a signal |
| --- | --- | --- | --- | --- |
| Last total seen | 98% | 0 | 0 | 0 |
| Equal shares: 14, 13, 13 | 0 | 9.3 | 9.3 | 9.3 |
| Shares by habit: 20, 12, 8 | 0 | 5.5 | 5.5 | 5.5 |
| Small shares of 8, 5, 4, topped up from a reserve of 23 | 0 | 13.9 | 5.6 | 4.0 |

![People turned away per climb while the tower had room, against the share of sales with a signal. Equal shares and shares by habit are flat lines at 9.3 and 5.5. Small shares with a reserve fall from 27 with no signal to 4 with a constant one, crossing the habit line at about three sales in ten](04-tower-shares.svg)
<p align="center">Figure 14: A reserve is worth having only if the gates can reach it</p>

Equal shares look fair and are the worst of the sensible rules, because half the visitors come by the river. Shares that follow last month's sales cut the loss by two fifths. Holding places back in a reserve is the cleverest idea, and Figure 14 shows when it pays: only if the gates have a signal for at least three sales in ten. On a day with worse reception, most of the reserve is never handed out, and the tower climbs half empty.

### What was built

The river gate and the car park, with little signal, get their whole share by habit in the morning. The church, which has decent reception, holds the rest and tops up. Ten minutes before a climb, every phone that can hands back what it has not sold, and the church sells those to the people standing nearby. Shares are recomputed each Monday from the last four weeks.

Three details came up on the way.

**A share is a range of numbers.** The river gate does not hold "20 places"; it holds tickets 1 to 20 for the 14:30 climb. The guide at the tower door, whose phone has no signal at all behind two metres of stone, can then check a ticket by itself: the number must be from 1 to 40, and must not have been shown already. The scarce thing and its proof are the same number.

**Groups do not divide.** A family of five meets a gate that holds four. `sell` refuses, although the church has ten. The volunteer sees "4 here, about 10 at the church at 14:05" and sends them round the corner. The word *about* and the time are there on purpose, since that number is a copy with an age.

**A refund stays where it is made.** A returned ticket goes back into the share of the gate that takes it back, never into the reserve, because the gate may have no signal. The sum stays 40.

The pattern goes by the name of *escrow*, and it fits anything that is counted and scarce: spare parts in vans, seats on two boats, vouchers, or invoice numbers, if gaps are allowed. It does not fit a single thing. There is one last spare cot in the hotel, and half a cot is no use to anybody.

## Case study: a mountain hut and a costly message

A hut high in the mountains has no road, no mast and, from October to May, one warden. Every evening the valley wants to know what is left of 24 supplies, so that the next helicopter brings the right things. The only link is a satellite messenger. A message holds 160 bytes, costs 15 pence and gets through about seven times in ten. An answer may take until the next day. (Illustrative figures.)

In the hotel, bytes were almost free and the difficulty was other people. Here there is one writer and no conflict at all, and every byte counts.

The supply list as JSON, with names and counts, is 283 bytes: two messages. Both must arrive for either to be of use, so the evening succeeds with a chance of 0.7 × 0.7, or 49%. If the report fits into one message, it is 70%. That is the case for packing tightly. The saving of 55 pounds a year is a minor detail beside it.

Both ends know the list of supplies, so names need not travel. Numbers in a fixed order, small ones in one byte and larger ones in two, take 39 bytes. Most supplies do not change from one day to the next, so differences do better still.

### Swift
```swift
/// The difference between this count and the last one the valley confirmed.
/// A run of unchanged items is a zero and a length; any other item is one
/// number. Small numbers, up or down, take one byte.
func pack(_ now: [Int], since confirmed: [Int]) -> [UInt8] {
    var bytes: [UInt8] = []
    func write(_ number: Int) {                 // seven bits to a byte, smallest first
        var rest = UInt(number)
        while rest >= 128 { bytes.append(UInt8(rest & 127) | 128); rest >>= 7 }
        bytes.append(UInt8(rest))
    }
    var i = 0
    while i < now.count {
        var run = 0
        while i + run < now.count && now[i + run] == confirmed[i + run] { run += 1 }
        if run > 0 {
            write(0); write(run); i += run
        } else {
            let step = now[i] - confirmed[i]
            write(step > 0 ? 2 * step - 1 : -2 * step)      // +1, -1, +2 become 1, 2, 3
            i += 1
        }
    }
    return bytes
}

func unpack(_ bytes: [UInt8], onto confirmed: [Int]) -> [Int] {
    var result: [Int] = [], at = 0
    func read() -> Int {
        var number = 0, shift = 0
        while bytes[at] >= 128 { number |= Int(bytes[at] & 127) << shift; shift += 7; at += 1 }
        number |= Int(bytes[at]) << shift
        at += 1
        return number
    }
    while at < bytes.count {
        let number = read()
        if number == 0 {
            let run = read()
            result += confirmed[result.count..<(result.count + run)]
        } else {
            result.append(confirmed[result.count] + (number % 2 == 1 ? (number + 1) / 2 : -number / 2))
        }
    }
    return result
}
```

On an evening when seven of the 24 have changed, one of them a delivery of 30 loaves, the result is 15 bytes. Even with a day's weather and the number of guests, there is space left in the message to repeat yesterday's report as well, and that lifts the chance that a given day arrives within two tries to 91%.

### Differences from what?

The name of the function's second argument is the whole lesson: `since confirmed`. The natural thing is to send the difference from *yesterday's* report. Follow the bread for three days, when Tuesday's message is lost.

| Day | Loaves | Difference from yesterday | The valley computes | Difference from the last confirmed | The valley computes |
| --- | --- | --- | --- | --- | --- |
| Monday, confirmed | 24 | (all counts sent) | 24 | (all counts sent) | 24 |
| Tuesday, lost | 20 | −4 | 24 | −4, from Monday | 24 |
| Wednesday, arrives | 15 | −5 | 19 | −9, from Monday | 15 |

The left-hand method is wrong on Wednesday, stays wrong for ever, and gives no sign of it. A difference is meaningful only against something the other side is known to have, and "I sent it" is not the same as "they have it". So each message says which report it counts from, the warden's phone keeps that report until a newer one is confirmed, and if the valley no longer has it, it asks for a full list. The same rule applies on fast networks. It is why a sync token moves when records have been *stored*, and why an edit's base is the server's copy and not the screen.

### Not everything may wait in the same queue

The messenger carries four kinds of thing, and each behaves differently while it waits.

| Kind | If it cannot be sent | Why |
| --- | --- | --- |
| "We need help" | Goes first, at once, through every channel there is | It must never stand behind the bread |
| Accident log | Every entry kept, in order | Each entry is evidence |
| Supply report | Tonight's replaces last night's | Only the latest matters |
| Weather reading | Dropped after six hours | Old weather is worse than none |

An outbox that treats all four alike will spend its first good evening after a storm delivering last week's weather. So a waiting message needs a rule for being replaced, which coalescing already gave us, and also a time after which it is no longer worth sending. The hotel has such cases too. "Please bring a cot to 305 by 18:00" should not be delivered at 21:00 as though it were news.

### What was left out

There is no conflict policy, no version per field, no puller and no tombstone. The valley changes nothing on the warden's phone except the order for the next flight, which is a message of its own. If you had started from "what does an offline app need?", you would have built all of them. The question to start from is who writes, what the link can carry, and what may be lost.

## Case study: a violin teacher's notebook

Ruth teaches 30 pupils in village halls and school cupboards. After each lesson she writes a few lines: what was practised, what to bring, how it went. She writes on a phone in the hall and on a tablet at home. The halls have no Wi-Fi and poor signal. She works alone.

It is tempting to bring everything built so far. Consider what each piece would do for her. *Field-level changes*: a note is one text and has no fields to speak of. *Counters and sets*: none. *Line merging*: she would have to edit the same note on both devices, with one of them offline, before either had synced. That may happen twice a year. *An order of edits*: nobody else is watching, so only the final text of each note matters.

What she needs is far smaller. Each note has a text, a version from the server, and a mark meaning "changed here". The mark takes the place of the whole outbox.

| Event | What the app does |
| --- | --- |
| She types | Saves the text, sets the mark |
| There is a signal | Sends each marked note with the version it was based on |
| The server has the same version | It stores the text and returns a new version; the mark is cleared if she has not typed since |
| The server has a newer version | The app keeps both: the server's text in the note, hers as a second note, "14 May, from the phone" |
| A pull brings a newer note | It replaces the text, unless the mark is set |

This is syncing *state* and not *intentions*. It gives up order, history and the merging of fields, and in return there is no queue to grow, nothing to fold and nothing to migrate. The server can be any store that refuses to overwrite a version it was not told about. For one person's documents it is usually the right design, at a fraction of the work.

Look closely at "if she has not typed since". Ruth sends a note, carries on writing while the request is in the air, and the answer clears the mark: her last sentence is on the phone, and will never be sent. The mark must be a count of edits and not a yes or no. Send edit count 17, and clear the mark only if the count is still 17 when the answer comes. Even the smallest design has one race in it.

Her hard requirement lies elsewhere. The notes are about children. A line such as "tired again, trouble at home?" must not appear in a notification, in a crash report, or on a screen left lying on a piano. So the file has the stricter protection class, since nothing needs to be sent while the phone is locked. The app leaves note texts out of its logs. A pupil who leaves is deleted everywhere, backups included, after a period that Ruth can state to a parent. An afternoon spent on that is worth more to her than a week spent on merging.

## Four bad days

These incidents are invented, but each is put together from ordinary parts. They are told in the order in which the people involved learned things, because that is where the time goes: between what was seen and what was true.

### The page that said yes

| Time | What happened | What people thought |
| --- | --- | --- |
| 07:05 | A planned database upgrade. The load balancer shows a page, "Back in a few minutes" | All according to plan |
| 07:05 to 07:52 | 38 phones send 214 edits. Every phone receives the page, with status 200, and empties its outbox | Nothing: the phones show "all sent" |
| 08:15 | The front desk sees 130 rooms still dirty. Housekeepers hold up phones showing them clean | "The upgrade has lost data" |
| 08:20 to 10:40 | Two engineers compare the database with its backup and find nothing missing | "Then the phones never sent anything" |
| 10:45 | Somebody reads the load balancer's log: 214 requests, all answered 200, none passed on | Now it is clear |

The upgrade had worked perfectly. The page had been set up years before by somebody who wanted browsers to show it nicely, and browsers do not care about the status. By then the edits existed nowhere. The phones had deleted them on proof that was no proof, and 130 rooms were ticked again by hand.

Three things changed. The page now answers 503. The app counts an edit as delivered only when the reply names it, as `understand` does. And a delivered edit is no longer deleted at once: it moves to a *sent log* on the phone, kept for seven days. The log costs about 300 KB a week on a busy phone, and it turns "gone for ever" into "ask the phones to send Tuesday again". The first use anyone made of it was three months later, for a quite different fault.

### The word that was renamed

On a Wednesday the server's team tidied the room statuses. "Out of order" became "blocked", because maintenance people preferred it. The release notes said so, and the web tool was updated in the same hour. The phones, on versions from the last two months, went on sending "out of order".

The server did not know the word and answered 422 with the reason "unknown status". By this chapter's own rules, that is a refusal: remove the change, put the server's value back, tell the person. All over the chain, housekeepers marked leaking bathrooms as out of order and saw them flip back to "dirty", with a notice they could not make sense of. Many tried three times. Some gave up and rang the front desk, which is how it was noticed, five hours and 1,140 refused edits later. The graph of refusals had gone from 3 in a thousand to 90 in a thousand within minutes. Nobody had put an alarm on it.

Accepting both words took ten minutes. The 1,140 edits were harder, since the phones had thrown them away as instructed.

The lesson is not that renaming is dangerous, although it is. It is that "never" has two meanings. *You may not do this* is about the person's request, and trying again is pointless. *I do not understand this* is about the software on one side or the other, and it will succeed next week, when one of them has been mended. The second kind must not be dropped. The app now puts any edit refused for a reason it does not recognise on the stuck list, next to the poison changes, and sends it again after the next release of either side. The person sees "Saved on this phone. We are looking into a problem", which is true.

### The phone that came back from the day before

![Timeline over three days for room 214 and one phone. A backup is taken on Tuesday at 02:00 with an unsent edit, dirty to clean. The edit is sent at 07:00 and the room is sold. On Wednesday at 10:30 the guest leaves and the room is dirty. At 11:05 a new phone restored from the backup sends the old edit again, the base matches, and the room shows as clean](04-old-outbox.svg)
<p align="center">Figure 15: An edit from Monday night passes every check on Wednesday morning</p>

On Monday night a phone with 31 unsent edits lies in the basement store. At 02:00 it is backed up. At 07:00 somebody carries it upstairs and everything is sent. On Tuesday afternoon it falls down the laundry chute. On Wednesday at 11:00 its replacement is set up from the backup, wakes with 31 unsent edits, finds a signal, and sends them.

The team had thought about repeats. Every edit had an id, and the server remembered ids for 24 hours, which had seemed generous. It had last seen these 28 hours earlier, so it took them for new. The team had thought about clashes too. Every edit had a base. For room 214 it said "from dirty to clean". And the room *was* dirty: it had been cleaned, sold, slept in and vacated since then. The base matched. The front desk gave an unmade room to a family at 14:00, and four more like it before anybody stopped.

A base that is a value can be fooled when the value goes away and comes back. Compare *versions* instead, "from dirty, as it stood at version 5102", and it cannot. The price is some bookkeeping. An edit queued behind another one cannot know its base version until the first has been answered, so the phone fills it in at sending time.

The team did three things, in this order: they kept ids for as long as phones may be absent, 30 days; they gave restored copies a new start, as described earlier; and any status older than 12 hours is now confirmed by a person before it is sent. The last is the crudest, needs no theory, and would have prevented all five rooms.

### Midnight

The working set was "today's rooms", so the app tidied up at midnight: it deleted yesterday's rooms and fetched the new day's. The outbox table referred to the rooms table, and somebody had declared that deleting a room should also delete whatever refers to it. That is a sensible habit in most databases. Here it meant that at 00:00:00 the phone threw away every edit made on the evening shift that had not been sent yet.

It took three weeks to find. Only the late shift was affected, only in the basement and the annex, and only for work done just before midnight. The people reporting it could not reproduce it on demand, and the developers tried in the afternoon. One of them finally asked a housekeeper to show her on the spot, at 23:50, and watched the clock mark disappear as the date changed.

The repair was the `hide` answer from `rescope`, plus the removal of that rule from the outbox. The test was more interesting: a nightly run of the whole suite with the clock set to 23:58 on the last evening of a month. It found two more bugs. One was in the code that decided what "today" was. It used the phone's time zone, and a housekeeper who had come back from holiday that morning had been given tomorrow's rooms. The day now comes from the server, which knows where the hotel is.

## Testing offline behaviour

Sync bugs depend on timing, so every listing here takes its outside world as arguments: `drain` takes a `send` function, and `mergeRoom` takes plain values. A test can script the server ("accept, refuse, time out") and check the outbox after each step.

The strongest single test is random. Interleave edits, sends and lost answers in a random order, let the network recover, and drain; every field on the server must then equal the person's last edit. Run it a thousand times. This section builds that test, and then asks how good it is.

### A rehearsal

The next listing holds one phone, one room and one server, all from the earlier listings, and moves them forward a step at a time. A step is a tap, a send that works, a send whose request or answer is lost, a pull, a restart of the app, or something done by the front desk. The rehearsal also keeps the *truth*, what was last typed and how many drinks were really taken, which no real phone or server could know. After each step it compares the screen with the truth, and at the end it lets the network recover and compares everything.

The second enumeration is a list of bugs that can be switched on. All six are mistakes that this chapter has warned against.

### Swift
```swift
enum Step: Equatable {
    case status(String)                                 // tapped on this phone
    case drinks(Int)                                    // counted on this phone
    case frontDesk(Int)                                 // counted by somebody else
    case send, sendLosingRequest, sendLosingAnswer
    case pull, restart
}

enum Bug: CaseIterable {
    case marksLostAtRestart     // `tried` kept only in memory
    case freshIDs               // a new id for every attempt
    case baseFromScreen         // folding keeps the newer edit's base
    case failedToBack           // a failed edit goes to the end of the queue
    case pullHidesEdits         // a pull overwrites what the person typed
    case pullWithoutReceipts    // a pull does not say which edits it contains
}

/// One phone, one room and one server, moved forward a step at a time.
struct Rehearsal {
    private let bug: Bug?
    private let server = RoomServer()
    private var outbox = CarefulOutbox()
    private var copy: [String: Cell] = [:]              // the server's fields, as last received
    private var token = 0, made = 0, hidden = false
    private var lastTyped = "dirty", drinksTaken = 0    // the truth, known only to the test

    init(bug: Bug?) {
        self.bug = bug
        _ = server.apply(Edit(id: "start", item: "214", field: "status", intent: .set(was: "", to: "dirty")))
        pull()
    }

    private var shownStatus: String {
        let mine = outbox.edits.compactMap { edit -> String? in
            if case let .set(_, to) = edit.intent { return to } else { return nil }
        }
        return (hidden ? nil : mine.last) ?? copy["214/status"]!.text
    }

    private var shownDrinks: Int {
        outbox.edits.reduce(copy["214/minibar"]?.count ?? 0) { sum, edit in
            if case let .add(n) = edit.intent { return sum + n } else { return sum }
        }
    }

    private mutating func record(_ field: String, _ intent: Intent) {
        made += 1
        let edit = Edit(id: "e\(made)", item: "214", field: field, intent: intent)
        if bug == .baseFromScreen, case .set = intent,
           let i = outbox.edits.lastIndex(where: { $0.field == field && !outbox.tried.contains($0.id) }) {
            var edits = outbox.edits
            edits[i].intent = intent
            outbox = CarefulOutbox(edits: edits, tried: outbox.tried)
        } else {
            outbox.add(edit)
        }
    }

    private mutating func received(_ key: String, _ cell: Cell) {
        if cell.version >= copy[key]?.version ?? 0 { copy[key] = cell }
    }

    private mutating func send(requestArrives: Bool = true, answerArrives: Bool = true) {
        guard let edit = outbox.next() else { return }
        made += 1
        let sent = bug == .freshIDs
            ? Edit(id: "e\(made)", item: edit.item, field: edit.field, intent: edit.intent) : edit
        let answer = requestArrives ? server.apply(sent) : nil
        if answerArrives, let answer {
            outbox.done(edit.id)
            switch answer {
            case .applied(let cell), .clash(let cell): received("214/\(edit.field)", cell)
            }
        } else if bug == .failedToBack {
            outbox = CarefulOutbox(edits: Array(outbox.edits.dropFirst()) + [edit], tried: outbox.tried)
        }
    }

    private mutating func pull() {
        let news = server.pull(after: token, waiting: outbox.edits.map(\.id))
        if bug != .pullWithoutReceipts { news.applied.forEach { outbox.done($0) } }
        news.cells.forEach { received($0.key, $0.value) }
        token = news.token
        hidden = bug == .pullHidesEdits
    }

    /// Takes one step. Returns a complaint if the screen now shows something wrong.
    mutating func take(_ step: Step) -> String? {
        switch step {
        case .status(let new):
            if new != shownStatus { record("status", .set(was: shownStatus, to: new)) }
            (lastTyped, hidden) = (new, false)
        case .drinks(let n):
            record("minibar", .add(n))
            drinksTaken += n
        case .frontDesk(let n):
            made += 1
            _ = server.apply(Edit(id: "f\(made)", item: "214", field: "minibar", intent: .add(n)))
            drinksTaken += n
        case .send:              send()
        case .sendLosingRequest: send(requestArrives: false, answerArrives: false)
        case .sendLosingAnswer:  send(answerArrives: false)
        case .pull:              pull()
        case .restart:
            if bug == .marksLostAtRestart { outbox = CarefulOutbox(edits: outbox.edits) }
        }
        if shownStatus != lastTyped { return "screen: \(shownStatus), typed: \(lastTyped)" }
        if shownDrinks > drinksTaken { return "screen: \(shownDrinks) drinks, taken: \(drinksTaken)" }
        return nil
    }

    /// The network recovers, everything is sent and pulled, and all must agree.
    mutating func finish() -> String? {
        while !outbox.edits.isEmpty { send() }
        pull()
        let status = server.cells["214/status"]!.text, drinks = server.cells["214/minibar"]?.count ?? 0
        if status != lastTyped { return "server: \(status), typed: \(lastTyped)" }
        if drinks != drinksTaken { return "server: \(drinks) drinks, taken: \(drinksTaken)" }
        if shownStatus != status || shownDrinks != drinks { return "phone and server differ" }
        return nil
    }
}

/// The first complaint of a whole run, or nil if nothing went wrong.
func rehearse(_ steps: [Step], bug: Bug? = nil) -> String? {
    var room = Rehearsal(bug: bug)
    for step in steps {
        if let complaint = room.take(step) { return complaint }
    }
    return room.finish()
}

func randomSteps(_ count: Int, seed: Int) -> [Step] {
    var dice = Dice(seed: seed)
    return (0..<count).map { _ in
        switch Int.random(in: 0..<16, using: &dice) {
        case 0...3:   return .status(["dirty", "cleaning", "clean", "out of order"].randomElement(using: &dice)!)
        case 4...6:   return .drinks(Int.random(in: 1...3, using: &dice))
        case 7:       return .frontDesk(1)
        case 8...10:  return .send
        case 11:      return .sendLosingRequest
        case 12:      return .sendLosingAnswer
        case 13...14: return .pull
        default:      return .restart
        }
    }
}
```

With no bug switched on, 2,000 random runs of 40 steps pass. That is pleasant and proves little, because a test can pass by being blind. So switch each bug on and count in how many runs it is noticed.

| Bug planted | Runs of 40 steps that notice it | Runs needed to catch it with 99.9% certainty |
| --- | --- | --- |
| A pull overwrites what was typed | 86.9% | 4 |
| Folding keeps the newer edit's base | 67.8% | 7 |
| A new id for each attempt | 59.7% | 8 |
| A pull does not say which edits it contains | 25.8% | 24 |
| A failed edit goes to the back | 20.0% | 31 |
| The `tried` marks are lost at a restart | 4.3% | 158 |

If one run catches a bug with probability $p$, then $n$ runs all miss it with probability $(1-p)^n$, and the last column is the $n$ that brings this below one in a thousand.

![The chance of having caught each of six planted bugs against the number of random runs, on a scale from 1 to 1,000. Five curves reach the top within about 30 runs. The curve for marks lost at a restart needs over 150](04-seeds-needed.svg)
<p align="center">Figure 16: Twenty random runs look convincing, and miss the rarest of the six bugs four times in ten</p>

Twenty runs in a test suite feel thorough, and they would let the last bug through four times in ten. A thousand runs take well under a second here, so there is no reason to stop at twenty. The length of a run matters as well. With 10 steps instead of 40, the last bug shows itself in only 7 runs of 2,000, because it needs an edit, a lost answer, a restart and another edit, in that order. Long enough for the rare order to occur, and many enough for it to occur somewhere: those are the two dials.

Planting bugs on purpose is called *mutation testing*, and its most useful result is the bug that no run catches. Take the `restart` step out of `randomSteps`, and the last bug passes all 2,000 runs. It would pass two million. A random test can only find what its steps are able to express, and a planted bug that survives tells you which step is missing.

### Why it ought to pass

A test shows that nothing went wrong in the runs that were tried. An argument shows why nothing should, and tells you where to attack. The one behind this design has five steps. It assumes that storage keeps what a transaction has saved, that the network may lose, delay or repeat messages but not alter them, that sooner or later a request and its answer both get through, and that the server remembers its answers for as long as a phone may stay away.

1. An edit is in the outbox from the moment the screen shows it, because one transaction does both.
2. It leaves the outbox only when a reply names it or a pull lists it as applied, or when an edit that was never sent is folded into its neighbour, which keeps its meaning. So no edit is lost.
3. The server acts on each id once. So no edit counts twice.
4. The next edit to an item is not sent until the one before it has been answered. So the server sees them in the order they were made.
5. The screen shows the server's copy with the outbox on top, and an edit moves from the second to the first in one transaction. So it is always in exactly one of them.

When the outbox is empty, then, every edit has been applied once, in order, and the screen shows what the server holds. Each planted bug knocks out one step. Fresh ids break the third, sending a failed edit to the back breaks the fourth, and both faults in the pull break the fifth. Losing the marks breaks the second, because an edit is folded into one that the server has already dealt with. Keeping the newer base breaks something that the list takes for granted: that an edit's base is what the server will hold just before it arrives.

The argument also says what to do when somebody proposes a short cut. Ask which of the five steps it gives up, and what replaces it. "Let us send two edits for one room at the same time" gives up the fourth. That may be fine, if the server can put them back in order.

### From forty steps to four

Run 38 fails with the last bug switched on. A list of forty steps is not a bug report. Most of them have nothing to do with the matter, and a machine can find out which.

```swift
/// Takes steps away, one at a time, for as long as the run still fails.
func shrink(_ steps: [Step], fails: ([Step]) -> Bool) -> [Step] {
    var steps = steps, i = 0
    while i < steps.count {
        var fewer = steps
        fewer.remove(at: i)
        if fails(fewer) { steps = fewer; i = 0 } else { i += 1 }
    }
    return steps
}
```

It removes one step, runs the rest again, and keeps the shorter list if it still fails. From run 38 it leaves this:

```text
drinks(2)             Mia counts two drinks
sendLosingAnswer      the server applies them, the answer is lost
restart               the app is stopped, and the tried marks with it
drinks(1)             she finds a third, which is folded into the first edit
finish                server: 2 drinks, taken: 3
```

That is the story told near the beginning of the chapter, found by a program that knows nothing of lifts or bottles. The other five shrink to between two and four steps. When a new failure turns up, shrink it first and read it second, and then keep the short version as an ordinary test with a name.

For all this to work, a run must be repeatable, which is why every random choice comes from `Dice` and a seed. One stray call to the system's random numbers, or one look at the real clock, and run 38 passes when you try it at your desk.

### On real phones

The rehearsal knows nothing of the platform. Remove the app from memory between saving a change and sending it. Simulate total loss and 30-second requests, which the developer tools of both platforms can do. Set the clock wrong by an hour, lock the phone in the middle of a send, restart it and leave it locked, fill its storage, install last month's version with a full outbox and update it. And ride the lift.

The lift deserves its own procedure, because it is where the software meets the building. Take three phones, one of them the cheapest that the hotel owns. Mark twenty rooms while walking the usual round, basement included, and write each tap on paper with its time. Then compare the paper with the server. It takes half an hour, and nothing you can run at a desk replaces it: it exercises the radio's real behaviour, the system's real decisions about background work, and a real person who taps twice when nothing seems to happen.

## How the design grows

| Situation | Example | What is enough |
| --- | --- | --- |
| One person, one device | A private to-do list | An outbox; the latest change to arrive wins, because only one person edits |
| One person, several devices | Notes on a phone and a tablet | Field-level changes or whole notes with versions, and a quiet "edited on your tablet" when text clashes |
| A team sharing records | The housekeeping app | Base values, a policy per field, refusals with reasons, and notices |
| Many people writing the same text at once | A shared document | CRDTs or operational transformation, merging character by character; a subject of its own |

### Moving an app that already has users

Few teams start with an empty page. More often there is an app that sends a request for every tap and shows a spinner, and 9,000 people use it. Replacing its core in one release would be brave. Here is an order in which each step is useful by itself and can be taken back.

| Step | What changes | How you know it works | The way back |
| --- | --- | --- | --- |
| 1. Measure | Nothing visible; count failed taps and waiting times | You have numbers to compare with | None needed |
| 2. Read locally | Screens read the database, requests write to it | First content appears faster; no rise in "wrong data" reports | A flag returns to the old screens |
| 3. Ids and answers | The app sends ids with its old requests; the server remembers them | Repeats are recognised in the server's log | The server ignores the ids |
| 4. A shadow outbox | Edits are written to the outbox and also sent the old way; the outbox is only compared | Each entry matches one old request | Stop writing it |
| 5. One field through it | Room status only, for one hotel, then 5% of hotels, then all | Age of the oldest change; refusals; complaints | See below |
| 6. The rest | Notes, minibar, needs | The same | The same |
| 7. Remove the old way | Less code | No version that needs it is still in use | None: do it last |

Step 4 feels like a waste of a month and is the best bargain in the list. The shadow outbox runs on real phones, in real basements, with real restarts, and when it is wrong nobody is hurt. Expect it to disagree with the old path, and expect some of the disagreements to be the old path's fault.

Step 5 contains a trap. "Turn the flag off" is not a way back while phones hold edits that only the new code can send. If the old screens come back and the sender stops, those edits are stranded. So the flag must stop new edits from *entering* the outbox and leave the sender running until it is empty. Test the way back with a full outbox before you need it, since it is certain to be used on a bad day.

### Building it or buying it

Local databases that sync by themselves exist, from the platforms, from cloud providers and as open source, and one of them may save you half this chapter. Judge them on paper with the cases you now know, before anybody falls in love with a demonstration.

| Ask | Why |
| --- | --- |
| What happens when two phones change the same field? The same record? | "Latest wins" for a whole record loses work, and may be fine for one person's notes |
| Whose clock decides what is latest? | See room 214 |
| Can the server refuse an edit, with a reason that reaches the person? | Many designs assume that every edit is allowed |
| Can each person hold a different part of the data, and does it leave the phone when they lose the right to it? | Working sets and privacy |
| What does a phone do after 30 days away, or after being restored? | The rare paths are where the work is |
| Can I see the queue: its length, its age, the stuck ones? | You will be asked |
| If we stop using it, how does the data come out, and what do installed apps do? | The answer binds you for as long as old versions live |

A sensible middle way is to use a well-tried local database, and to write the outbox and the policies yourself. They are a few hundred lines, and they contain the decisions that are about your business and not about databases.

## After launch

"How do you know that sync works?" cannot be answered from the server alone, since the server never hears of what did not arrive. The phones must report on themselves, with a few numbers attached to each request.

| Measure | What it tells you | Raise an alarm when |
| --- | --- | --- |
| Age of the oldest waiting edit, for each phone | The single best sign of health | More than 1 phone in 100 is above 4 hours during a shift |
| Refusals per 1,000 edits, by reason | Old words, wrong permissions, confused people | It doubles from one hour to the next, or a new reason appears |
| Clashes per 1,000 edits, by field | Whether the policies fit the way people work | One field stands out for a week: talk to the people |
| Edits on the stuck list | Bugs, yours or the server's | Above zero |
| Repeats recognised | Lost answers, impatient time limits | A jump after a release |
| Full downloads | Phones too far behind, or a token bug | More than the drawer phones explain |

Four hours is half a shift: long enough that no lift or basement explains it, and short enough that the work can still be saved the same day. "Above zero" for the stuck list works only if somebody looks each morning, so give the job a name and an owner.

### The phones you do not hear from

There is a hole in this. A phone that cannot reach the server cannot report that it cannot reach the server. On a day when an update breaks the sender on one model, the dashboard shows the other phones, all healthy. The average even improves.

So compare the reports with something that does not depend on the phones. The hotel has a staff rota. If 52 people are on shift at 11:00 and 49 phones have been heard from since the shift began, three are missing, and somebody can walk over and look. An app without a rota can use its own habits: this phone has been in touch every weekday for six weeks, and has been silent since Tuesday's update. List silence by app version and phone model, and a broken sender shows up as a cluster instead of as a gap that nobody sees.

### When the alarm goes

Write the steps down before the first alarm, for the person on duty who did not build this.

1. **Who is affected?** One phone, one hotel, one app version, or everybody? One phone is a repair; one version is a release fault; everybody is the server.
2. **Is work being lost, or only delayed?** Rising age means delay, and nothing is urgent except saying so. Rising refusals mean loss. In that case, switch the server to answer "try later" for the reason that is rising. That one switch turns loss into delay, and it should exist before you need it.
3. **Tell the people on the floor** what still works: "Statuses may reach the front desk late. Keep marking rooms. Ring for urgent ones."
4. **Mend the server first.** It can be changed in minutes, a phone only through the shop.
5. **Then let the queues empty slowly.** When the server comes back, every phone will want to send at once. The random waiting from Chapter 3 spreads them out, and a server that is still struggling can answer 429 with a time to come back.
6. **Afterwards, count.** Edits made, edits applied, edits refused, edits still waiting. Until the four numbers add up, it is not over.

For support, give the app a screen, three taps deep, with the phone's number, the time of last contact, the number of waiting and stuck edits, and a button that sends the outbox to support as a file, with the person's agreement and without guests' names. One such file is worth ten descriptions that begin "it just doesn't work".

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| The screen waits on requests | Spinners in every basement | The screen reads the local database; the network writes to it |
| Saving the change and the outbox entry separately | Phone and server disagree for ever after a crash | One transaction for both |
| Moving a failed change to the back | A newer change overtakes it | Leave it at the front of its item's queue |
| Folding into an edit that has been sent | A drink too many or too few | Mark edits as tried, on disk, before sending |
| Treating a refusal as "try later" | The item's queue is blocked for ever | Remove it, put back the server's value, tell the person |
| Treating every 200 as success | Work deleted on the word of a maintenance page | Believe only a reply that names the change |
| A pull that overwrites everything | Unsent edits vanish from the screen | Lay waiting changes over the server's copy |
| Tokens from version numbers given out early | Some changes reach nobody | Read no further than the oldest open transaction, or number at commit |
| "Latest wins" by arrival or phone clock | Old offline edits beat newer ones | Detect clashes with a base; a policy per field |
| Sending values for counters | Two increases become one | Send the difference |
| Clearing old data without looking at the outbox | Late-shift work disappears at midnight | Hide what is unsent, remove the rest |
| Backing up the outbox without a plan for restoring it | Yesterday's work is done again today | Notice a restored copy, start afresh, ask about old edits |

## In the interview

"Make it work offline" is a common follow-up. Say which actions can be offline first and which need the server at that moment, draw Figure 1, then spend your time on the hard parts: identity, the two kinds of failure, and a concrete clash with real values.

**"How do you resolve conflicts?"** Make most of them disappear by sending field-level changes. For the rest, detect a real clash against the base the phone started from, and choose a policy per field by its meaning: a safe value for a status, added differences for a counter, combined additions and removals for a set, and people's writing kept, never discarded. Avoid "latest wins" by phone clocks.

**"Two people book the last spare cot offline. What happens?"** Offline first does not fit this action, because only one of them can have it. The app may record the request offline but must show it as a request, "asked for at 10:15", not a booking. The server decides when it arrives, and the loser is told, with an alternative if there is one.

**"How would you know whether sync is healthy for real users?"** Measure on the phones: the age of the oldest waiting change, the outbox length, refusals per thousand changes and their reasons, clashes per field, and how often phones need a full download. A rise in the oldest change's age after a release usually means a poison change or a sender bug.

### A mock interview: the night guards

The comments in italics say what the interviewer is weighing.

**Interviewer:** A museum has large underground stores. At night, guards walk a round and scan a small tag at each checkpoint with a phone. Design the app.

**Candidate:** Before I draw anything: what are the scans for? Is it to help the guards, or to prove something to somebody?

**Interviewer:** To prove something. The insurer wants evidence that every checkpoint was visited on every round.

**Candidate:** Then the time of a scan matters as much as the scan, and losing one is serious. How many guards, how many checkpoints, and what is the signal like?

**Interviewer:** Six guards, 40 checkpoints, three rounds a night. No signal underground, good Wi-Fi at the guards' desk.

*A good opening. "What are the scans for?" has turned a list app into an evidence app, and every later choice follows from that. Candidates who begin with "I would use SQLite" have to find this out by accident.*

**Candidate:** If each guard walks a full round, that is 6 × 40 × 3, 720 scans a night. At perhaps 200 bytes each it is about 144 KB. So size is no problem, and neither is load. The difficulty is in being offline, in the time, and in trust. May I also ask what happens when a guard finds something wrong?

**Interviewer:** They press an alarm button.

**Candidate:** And underground there is no signal. I would like to deal with that first, because it must not go through the same path as the scans. An alarm that waits in a queue is dangerous, since the guard believes that help is coming. If the app cannot reach anybody within a couple of seconds, it has to say so, loudly: "Not sent. Use the radio."

*Strong. The candidate has separated an action that needs an answer now from one that can wait, without being asked. Many would have given the alarm "high priority" in the outbox.*

**Interviewer:** Fine. The scans, then.

**Candidate:** Each phone holds the list of checkpoints, and a scan is saved locally and sent later. For two devices changing the same thing, I would take the latest by timestamp…

**Interviewer:** Which two devices? Changing what?

**Candidate:** A guard's phone and… let me think. The supervisor does not change scans. No. Actually, nobody ever changes a scan. It happened, or it did not.

**Interviewer:** So?

**Candidate:** So I was solving a problem that this app does not have. A scan is an event. It gets an id on the phone, and it is only ever added. If two guards scan the same tag within a minute, those are two true events, and the report counts the checkpoint as visited. Merging is just joining sets, and sending one twice does no harm because of the id. No conflict policy is needed at all.

*The best moment so far, and it began with a mistake. "Latest wins" came out by reflex. One question was enough for the candidate to test it against the case, say plainly that it was wrong, and end in a better place than a correct recital would have. Interviewers ask "which two devices?" to see exactly this.*

**Interviewer:** You said that the time matters. The phone's clock?

**Candidate:** Not for evidence. A guard who sat down for an hour could change it. I would record the phone's running clock as well, the one that counts since it was started and cannot be set. When the phone next speaks to the server at the desk, it sends both readings, then and now, and the server works out when the scan really took place, to within about a second.

**Interviewer:** And if the phone was restarted in between?

**Candidate:** Then the running clock begins again. If the phone spoke to the server between the restart and the scan, or afterwards before another restart, we are fine. For the rest we only have the phone's own word, and I would mark those scans as "time not confirmed" in the report and not hide it. The scans on either side still say something: a scan between two confirmed ones happened between those two times.

*Correct, and the last sentence goes beyond the standard answer. The willingness to print "not confirmed" in a report shows an understanding of what evidence is.*

**Interviewer:** Could a guard cheat?

**Candidate:** Yes. He could photograph a tag, if it is only a printed code, and scan the picture from a chair. Tags that answer with something different each time would stop that; they cost more, and whether they are worth it is the insurer's decision. He could also delete the app's data to hide a missed round. I can make that visible: each scan contains a fingerprint of the one before, so a missing one leaves a gap in the chain. What I cannot do is make a phone in somebody's hand completely trustworthy, and I would tell the museum so.

**Interviewer:** The supervisor's screen shows round two for guard four with 11 checkpoints missing. What do you make of it?

**Candidate:** That screen is wrong, or at least it says too much. The server does not know that they were missed. It knows it has not heard of them. While the guard is underground I would show "last heard from at 02:10, 29 of 40 received". It becomes "missed" only when the phone has reported at the desk and says that its queue is empty.

*This is the question that separates people who have run such a system from people who have read about one. "Not heard" and "did not happen" are different facts, and the screen must keep them apart.*

**Interviewer:** How does it know that the queue is empty?

**Candidate:** The phone says how many scans it has made in this round, and the server compares that with what it holds. I would also make it part of the guard's end of shift: put the phone in the dock, wait for the green mark. It is on Wi-Fi there, so it takes a second.

**Interviewer:** Last one. Next month, six checkpoints are closed for building work.

**Candidate:** The list of checkpoints has a version, and each round records which version it was walked with. The report judges a round by its own list. Otherwise, closing a checkpoint today would make last week's perfect rounds look faulty, or hide a real gap.

**Interviewer:** What would you test first?

**Candidate:** One guard's night, generated at random: scans, lost connections, restarts, a clock that jumps by an hour. At the end the server must have exactly the scans that were made, in the right order, with no confirmed time off by more than the stated error. Then I would walk the round myself, once, with the phone in my pocket.

*A clear hire on this evidence. The candidate asked what the data was for, corrected a reflex, kept the scope small, never reached for machinery that the problem did not need, and said what could not be guaranteed. What was missing: battery on a ten-hour shift, and who may look at a record of where each guard was all night. A stronger candidate would have raised the second, since these are people being tracked at work.*

## Questions and answers

**Why push before pulling?** If the phone pulls first, it receives values that its own waiting edits are about to change, and has to pull again to see the result. Pushing first means that one round trip ends with both sides level. The exception is a phone back from a long absence. It should pull first, so that it can ask the person about old edits before sending them.

**Can the server simply push changes to the phone, so that nobody has to pull?** A push is a good *signal*, and a poor *carrier*. Messages to phones can be delayed, merged or dropped, and a phone that misses one has no way to know. Let the push say only "something has changed", and let the pull, with its token, fetch it. Then a lost push costs a delay and nothing else.

**The list shows "rooms to clean". Should a room that Mia has marked clean, but not sent, stay on it?** No. The filter must run on what she sees, the server's copy with her edits laid on top, or she will clean it twice. In practice, keep a third, computed form of each row, the overlaid one, and update it in the same transaction as the outbox or the server's copy. Lists, counts and searches then read one ordinary table.

**The supervisor deletes a task while Mia, offline, adds a note to it. Who wins?** Decide by what is lost. Deleting the task throws away a note that somebody took trouble over; bringing it back costs the supervisor one tap. So for anything with written work in it, the edit revives the item, and both people are told. For a task without any text, let the deletion stand and drop the tick quietly.

**Rules on the server are stricter than those on the phone. Is that a fault?** It is unavoidable. The phone may have last week's rules, and it does not know everything the server knows. Check on the phone what helps the person while typing, such as a missing room number. Check everything again on the server, and expect refusals. What must never happen is the opposite, a phone that is stricter than the server, because then people cannot do their work until the next release.

**You have many server machines. Is remembering ids still enough?** Only if the memory is shared and the check is part of the write. Two copies of one request can reach two machines at the same instant, and if each first looks and then writes, both find nothing. Give the table of answers a unique index on the id, and insert the id in the same transaction as the change. The second insert fails or waits, and then reads the first one's answer.

**What does all this cost the battery?** Less than being online only. Take 200 taps a day, and suppose that each separate request keeps the radio awake for ten seconds (illustrative). Sent one at a time, that is 33 minutes of radio. Gathered into 20 rounds, it is a little over three. The database writes cost next to nothing by comparison.

**Could the contents be encrypted so that the server cannot read them?** Yes, but then the server cannot apply a policy to what it cannot read. It can still keep versions, order and ids, and refuse an edit whose base version is out of date. Every merge then happens on the phones, so all versions of the app must merge in exactly the same way, for as long as any old one is in use. It suits a private notebook well and a hotel badly.

**Somebody could alter the outbox on their own phone. Does that matter?** Treat every edit as though it came from a stranger, because it may. The server checks for each one, at the moment it arrives, whether this person may change this field of this room, and it takes the author from the signed-in session and never from the edit itself. The edit's claimed time is a hint, to be bounded by when the phone was last in contact. An outbox gives a dishonest person no power that a hand-made request would not have given.

**Does the design differ between iOS and Android?** The tables, the rules and the messages do not. What differs is who wakes the sender: a background task on iOS that runs when the system sees fit, scheduled work on Android with a network condition attached. Neither will run at a time you choose, so on both the reliable moments are the ones when the person has the app open. Share the test scripts between the two teams, as lists of steps with the expected end state, and let both versions run them. The differences that hurt are the ones between your two implementations and not those between the platforms.

**How do you change a merge policy once it is live?** If the server applies it, change it there, and it takes effect for the next clash. If phones apply it, two versions will settle the same clash differently, and the copies drift apart. So put the policy's number on the record of each clash, let the server's result stand, and treat what the phone shows before the answer as a preview.

**The product manager wants a "Sync now" button. Do you add it?** I would ask what it is for. Often it stands for "I do not trust this", and the cure is to show when the phone last spoke to the server. If people do need to be certain before going down to the basement, give them that certainty: "Everything is sent. This floor is ready to use offline." A button that starts what would happen anyway does no harm, provided it reports honestly when it cannot.

**How do you search with no signal?** Search what is on the phone, and say so: "Results from this phone. Connect to search all rooms". A result list that looks complete and is not is the same mistake as the canteen's empty allergy record.

**When would you advise against offline first?** When the work is worthless without fresh shared data, as with selling numbered seats; when old data is dangerous and cannot be marked as old; when the app is used at a desk with a cable; and when the team cannot look after it. The outbox is a promise that has to be kept on every phone for years. An honest "You need a connection for this" is better than a queue nobody watches.

**You have two weeks. What do you build?** The local database with the screen reading from it, an outbox in the same database for the one action that people do most, ids from the first day, the rule that a reply must name its change, and the age of the oldest waiting edit reported to the server. No merging: refuse a stale base and show both values. Everything left out can be added later without changing what is stored. Ids, bases and format numbers cannot, so those go in at once.

## Try it

1. A supervisor creates a job offline, "Deep clean, floor 3", and adds three tasks to it. What do the tasks use as the job's identity?
2. The mast serving the hotel's annex breaks, and after a week a supervisor's phone holds 400 changes. How should the sender behave when the signal returns?
3. The outbox is empty. Mia sets room 301's status to "cleaning" (a) and room 302's (b); the sender calls `takeNext` twice; then she sets room 301 to "clean" (c). What is in flight, and what waits? Then a times out; what does the next `takeNext` return?
4. Base: status clean, needs {soap}, minibar 1, note "Ok". Mine: status clean, needs {soap, towels}, minibar 4, note "Ok". Theirs: status dirty, needs {}, minibar 2, note "Guest left a coat". What does `mergeRoom` return?
5. A `CarefulOutbox` is empty and room 214 is dirty. In order: status to "cleaning" (e1), drinks +1 (e2), status to "clean" (e3), drinks +2 (e4), one call of `next`, status back to "dirty" (e5), drinks −1 (e6). What does the outbox hold?
6. In a valley served by satellite, a round trip takes 2 seconds instead of 0.6, and the signal drops every 10 seconds on average. Changes and bandwidth are as before. Would you still send 400 changes in batches of 50?
7. Write the rule for poison changes: after 20 failures over at least 24 hours, a change is set aside. What must happen to later changes for the same room?
8. A `Receipts` starts empty. Numbers arrive in the order 3, 1, 5, 2, 2, 4. Give `upTo` and `early` after each, and say which arrival is a repeat.
9. Transaction 71 begins at 0.0 s and commits at 2.5 s. Transaction 72 begins at 0.4 s and commits at 0.6 s. Transaction 73 begins at 1.2 s and commits at 1.4 s. A phone pulls at 1 s, 2 s and 3 s, starting with token 70. What does it receive each time, read hastily and read carefully?
10. Two copies of a `RequestSet` hold request 12 for soap. On one, soap is removed and then requested again as 15. On the other, soap is requested as 14 and then removed. What does the merged room need, and is that right?
11. A phone's running clock reads 8,000.0 when it asks the server something and 8,000.6 when the answer comes, marked 14:00:00. A tap happened when the clock read 6,200.3, in the same run of the phone. When was that, and with what error, if clocks stray by at most 0.0001 of the time passed?
12. Last month the tower's three gates sold 47, 31 and 9 places for an average day. Divide 40 places in that proportion, in whole numbers. What would you do about a gate whose share comes out at 0?
13. A seed library lends packets of seeds from a van that visits villages. For each action, say whether it can be offline first, and with which policy: (a) record that a packet was borrowed; (b) reserve the last packet of a rare bean; (c) write how the seeds germinated; (d) count what is left on a shelf; (e) change a member's address.
14. A choir of 70 rehearses in a church with no signal. Two section leaders take attendance on their own phones, and singers sometimes sit in the wrong section. The secretary wants the list the next morning. Design the offline part in ten lines.

### Answers

**1.** An id made on the device when the job is created, such as a UUID. The job has its final identity from the first moment, and each task's "job" field holds it, so nothing needs rewriting. To keep the server from seeing a task before its job, send them in one request, or let the server accept a task whose job arrives a moment later. If the server insists on choosing ids, the job gets a temporary id, the tasks' changes wait, and `replaceID` rewrites them when the real id arrives.

**2.** Send in batches of about 50, in the order the changes were made, so the radio is busy for one stretch. Show progress rather than 400 alerts, and gather the refusals a week brings into one summary with reasons. Keep each change's original time so the server can judge whether it still applies. If the battery is low or the connection expensive, send what matters most, the statuses, first.

**3.** a and b are in flight: they are for different rooms. c is added afterwards and waits, and it does not replace a, because a is being sent. Waiting: a, b, c. When a times out, `failed` leaves it at the front, and the next `takeNext` returns a again, not c.

**4.** Status: only theirs changed it, so dirty. Needs: towels added, soap removed, so {towels}. Minibar: 1 + 3 + 1 = 5. Note: only theirs changed it, so "Guest left a coat", and nothing is set aside. No field needed a policy.

**5.** Three edits. First e1, *dirty to clean*, marked as tried: e3 was folded into it before `next` was called. Then e2, *add 2*: e4 made it 3, and e6 took one off, which was allowed because e2 has not been tried. Last e5, *clean to dirty*. It would have cancelled e1 a moment earlier, but e1 may already have arrived, so e5 has to stand by itself.

**6.** No. A batch of 50 now takes 2 + 1.2 = 3.2 seconds, and eight of them need 8 × 10 × (e^0.32 − 1), about 30.2 seconds of signal. Batches of 100 need 22.1 seconds, of 200 need 19.5, and all 400 at once need 21.9. The longer the round trip, the more a batch has to carry to be worth it. Around 200 is best here, and the curve is flat enough for 150 to do as well.

**7.** They must go with it. Released behind its back, a later "clean" could be applied first and then overwritten when the stuck change is finally sent.

```swift
/// How often a change has failed, and since when. Times are in hours.
struct Attempts: Equatable {
    var count = 0
    var firstFailure = 0.0
}

/// Changes that have failed too often for too long, in their order. Later
/// changes to the same item go with them, so that none overtakes another.
func poisoned(_ waiting: [Change], attempts: [String: Attempts], now: Double,
              tries: Int = 20, hours: Double = 24) -> [Change] {
    var stuck: Set<String> = []
    return waiting.filter { change in
        if let record = attempts[change.id], record.count >= tries, now - record.firstFailure >= hours {
            stuck.insert(change.item)
        }
        return stuck.contains(change.item)
    }
}
```

`filter` walks the changes in order, so once a room is in `stuck`, everything that follows for it is taken too, while earlier changes and other rooms stay in the queue. Requiring both a count and a time matters. Twenty failures in ten minutes are a lift with a bad signal. One failure a day for a week is a phone in a drawer.

**8.** 3: `upTo` 0, `early` {3}. 1: `upTo` 1, {3}. 5: 1, {3, 5}. 2: this fills the gap, so `upTo` moves through 2 to 3, leaving {5}. The second 2 is the repeat, and nothing changes. 4: `upTo` 5, and `early` is empty.

**9.** Read hastily: at 1 s it receives 72 and the token becomes 72; at 2 s it receives 73, token 73; at 3 s nothing, although 71 has committed. That change is lost. Read carefully: at 1 s and at 2 s nothing, because 71 is still open; at 3 s it receives 71, 72 and 73. The careful reader pays for safety with two seconds of delay, all of it caused by one slow transaction.

**10.** The first copy has requests {12, 15} and cancellations {12}. The second has {12, 14} and {12, 14}. Merged: requests {12, 14, 15}, cancelled {12, 14}, so 15 is open and the room needs soap. It is right: whoever dealt with 12 and 14 had never seen 15.

**11.** The middle of the exchange is 8,000.3. The tap was 1,800.0 seconds earlier, half an hour, so it happened at 13:30:00. The error is half the exchange, 0.3 seconds, plus 1,800 × 0.0001 = 0.18, together 0.48 seconds.

**12.** The exact shares are 21.61, 14.25 and 4.14. The whole parts add up to 39, and the place left over goes to the largest remainder: 22, 14 and 4.

```swift
/// Divides places in proportion to `weights`. Everyone gets the whole part of
/// their share, and the places left over go to the largest remainders.
func shareOut(_ places: Int, by weights: [Double]) -> [Int] {
    let sum = weights.reduce(0, +)
    let exact = weights.map { Double(places) * $0 / sum }
    var shares = exact.map { Int($0) }
    let byRemainder = exact.indices.sorted { exact[$0] - Double(shares[$0]) > exact[$1] - Double(shares[$1]) }
    for i in byRemainder.prefix(places - shares.reduce(0, +)) { shares[i] += 1 }
    return shares
}
```

A gate with a share of 0 can sell nothing all day, and will therefore show no sales next month either, so its share can never recover. Give every open gate at least one or two places, whatever the figures say. A rule that learns from its own effects needs a floor like this.

**13.** (a) Offline first. Each loan is an event with its own id, and the packet is physically in somebody's hand, so there is nothing to disagree about. (b) Not offline: only one member can have it. The van can record a request with a time, or be allotted certain rare packets in the morning, as the tower's gates are. (c) Offline first. It is long text by one author; if it was edited on two devices, keep both. (d) A count is not a difference. "7 left" replaces the earlier figure, and must carry the time at which it was counted, so that loans made before the count are not subtracted twice. (e) Offline first with a base, and ask if it was changed elsewhere in the meantime. It is a single field that somebody typed, and post sent to the wrong address is annoying and not dangerous.

**14.** The list of singers is downloaded when the app is opened at home, and its age is shown. One mark is one record: singer, rehearsal, present or not, who marked it, and an id built from the rehearsal and the singer, so that both leaders' marks for one person meet. If both mark somebody present, they agree. If one says present and the other absent, "present" is the safe value: a leader who saw the singer knows more than one who did not. An unmarked singer is "not recorded", which is different from absent, and the secretary's list shows the difference. Marks go into the database and the outbox together, and are sent on the way home. A late arrival is an ordinary edit. There are no counters, no text to merge, no leases beyond one sender, and nothing here needs an exact clock. If a leader's phone has not been heard from by morning, the secretary sees "altos: not received yet" and not a row of absences.

## Summary

Decide per action whether it can work offline: anything a rule can settle afterwards can, and anything that needs one authority at that moment cannot, unless it is shared out beforehand. The screen reads only the local database, which holds a defined working set. Edits go into the database and an outbox in one transaction, as field-level intentions with a base or a difference. Waiting edits fold together until they have been tried; after that they are history. Changes to one item keep their order, and a failed change keeps its place. Records made offline get their identity on the device, and children fall with their parents.

The sender believes only replies that name the change, separates "try later", "never" and "not understood", works in batches of moderate size, and shares the outbox through a lease. The server gives a repeat the same answer as before, for as long as a phone may stay away. The puller fetches changes since a token that never runs ahead of an open transaction, respects tombstones and versions, learns which of its own edits are already included, and lays the rest over the server's copy.

When both sides changed a field, detect it with a base and apply a policy that fits the field's meaning. Place events in time with the clock that nobody can set. Tell the truth quietly, in words that people can act on. Expect phones to be locked, shared, lost and restored, and let nothing unsent be tidied away. Rehearse random interleavings against planted bugs, shrink what fails, and ride the lift. Then watch the age of the oldest waiting edit, and look for the phones that say nothing.
