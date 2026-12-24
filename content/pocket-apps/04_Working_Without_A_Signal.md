# 04. Working Without a Signal

There are two ways to think about being offline. One treats it as an error and shows a sad cloud. The other treats the device as the place where work happens, and the network as something that catches up later. The second is more effort and a much better app.

This chapter builds the second kind for a hotel's housekeeping team. Each housekeeper carries a phone from room to room. The app lists the rooms on their floor and lets them mark each one as being cleaned, clean or out of order, record what it needs (towels, a new bulb), count what was taken from the minibar and write a note about anything odd. Supervisors see the same rooms from the office, and the front desk uses the statuses to decide which rooms can go to arriving guests.

The building is why offline matters. Thick walls weaken the signal in half the rooms, the laundry and stores are in a basement with none at all, and every lift ride cuts the connection. If a tick is lost each time the signal drops, housekeepers go back to paper. Yet the data is shared: a status that never reaches the front desk means a guest waits in the lobby for a room that has been ready for an hour. Chapter 2 showed a stored copy before the server's, and Chapter 3 made single requests safe to retry. This chapter goes further: the device keeps its own copy of everything the person works on, every edit becomes an intention delivered later, and the app has rules for when the device and the server disagree.

## Three ways to treat the network

Not every app needs to work offline, and not every action in one app should.

| Approach | Reading with no signal | Changing with no signal | Cost to build |
| --- | --- | --- | --- |
| Online only | An error | Refused | Lowest |
| A cache for reading | The last copy, labelled with its age | Refused, or the button is greyed out | Low |
| Offline first | Everything the person works on | Kept on the device and sent later | Highest: an outbox, sync and conflict rules |

The choice is made per action, and the test is whether the action needs a single authority at the moment it happens. Marking a room clean does not: if two people mark it at once they agree, and if they disagree, a rule can settle it afterwards. Giving room 214 to an arriving guest does. Two receptionists working offline could each give it to a different family, and no rule applied afterwards can put two families in one room. So the front desk's "assign room" stays online only, while everything a housekeeper does is offline first.

A useful question for each action is: what would happen if two people did this at the same moment without seeing each other? If the answer is a rule, the action can be offline first. If the answer is "one of them must be told no", it needs the server at that moment. Seats, stock, money and anything unique, such as a username, fall into the second group.

## Read from the device, always

The screen shows what is in the local database. The network's only job is to update that database. The screen then follows, because it watches the data and not the request.

This gives instant opening, a single path for showing data and offline reading, all at once.

![The screen reads from the local database. Edits go into the local database and the outbox together. A sender takes changes from the outbox to the server, and a puller brings the server's changes back into the database. No arrow goes from the server to the screen](04-offline-first.svg)
<p align="center">Figure 1: The screen reads only the local database; the network only ever writes to it</p>

None of the paths in Figure 1 goes from the network to the screen. When the person changes something, the change is written to the local database together with an entry in the *outbox*, a stored list of changes waiting to be sent. A *sender* works through the outbox whenever there is a connection. A *puller* asks the server what others have changed and writes that into the database too. The screen watches a query, such as "rooms on floor 2, by number", and redraws whenever its result changes, whatever caused it: a tap, a pull, or a refused edit being put back.

The repository in Chapter 2 delivered the stored loans and then the server's, but a request still drove the screen. Here nothing on screen ever waits for a request. "Refresh" means "ask the puller to run", and when it writes, the screen changes because the data changed. There is no separate code for "loaded from disk" and "loaded from the network", and so no chance of the two disagreeing. Most local databases on phones, such as SQLite with Core Data or SwiftData on iOS, or Room on Android, can report when a query's result changes.

The phone cannot hold everything the server holds, so decide what it keeps: the *working set*, the data the person may need in the next few hours with no signal. For a housekeeper, that is today's rooms on their floors, the supply list and their recent notes. A room record is under 1 KB, so 400 rooms take 400 KB; photos are another matter, covered in Chapter 5.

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

## Identity for things made offline

A supervisor in the basement creates a new job, "Deep clean, floor 3", and adds three tasks to it. Each task must say which job it belongs to. If the server hands out ids, the job does not have one yet.

**The device makes the id.** A *UUID* (universally unique identifier) is a 128-bit random value; the chance that two devices ever make the same one is small enough to ignore. The job has its final identity the moment it is created, the tasks point at it straight away, and nothing needs fixing later. This is the usual choice.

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

There is a trap about order. The outbox orders changes per item, but a task and its job are different items, so a task can reach the server before its job exists. Either send a new parent and its children in one request, applied in one transaction, or let the server accept the reference and wait a minute for the parent. With temporary ids, a change that mentions an id not yet replaced must also wait.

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
<p align="center">Figure 2: The life of one change in the outbox</p>

Figure 2 shows the paths one change can take. Four details in `settle` deserve a closer look.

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

One failure the code cannot see by itself is a change that is never refused but never accepted either. Perhaps one note contains a character the server's database rejects with a 500 every time. That change fails at the front of its room's queue each round, and because one "try later" ends the round, everything behind it waits too. This is a *poison* change. Count attempts and age for each change, and when one has failed, say, 20 times over 24 hours, move it to a "stuck" list, report it to your error tracking, tell the person, and let the rest flow. The single most useful number for watching sync in production is the age of the oldest change in each phone's outbox.

A real sender also **batches**, because one request per change pays the radio's tail from Chapter 1 each time: send up to, say, 50 changes per request, and `settle` each answer in turn. And it runs after an edit, when the network returns, when the app comes to the foreground, and in background tasks (Chapter 6).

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

## When both sides changed

Decide for each kind of data. The latest change can win for a tick box. Two sets of additions can be joined. For a long text, keep both versions and let the person choose. Asking is annoying, so save it for things that took effort to write.

To see why one rule is not enough, follow room 214 through a busy morning, drawn in Figure 3.

![Three lanes over time: at 10:05 Mia, offline in the basement, marks room 214 clean and writes a note; at 10:20 the supervisor marks it out of order and writes a different note; at 10:40 Mia's phone reaches the server and the two versions must be merged](04-room-214.svg)
<p align="center">Figure 3: Two people change the same room without seeing each other</p>

At 9:00 everyone agrees: room 214 is dirty, needs towels, has nothing charged from the minibar and no note. At 10:05, in the basement, Mia marks it clean, takes the towels off its needs, adds a bulb for the bedside lamp, records two drinks taken from the minibar, and writes "Stain on the carpet by the window". At 10:20, in the office, the supervisor hears from the departing guest that the shower leaks. She marks the room out of order, adds a bath mat to its needs, records the one drink the guest owned up to at checkout, and writes "Shower leaking, engineer called". At 10:40, Mia's phone reaches the server.

### Who is "last"?

| Rule | Who wins here | The problem |
| --- | --- | --- |
| Order of arrival at the server | Mia, who arrived at 10:40 | An edit made offline at 10:05 beats one made at 10:20, just because it waited in a basement |
| The phones' own clocks | The supervisor, at 10:20 | Phone clocks can be minutes out, and some people set theirs wrong on purpose |
| Detect the clash, then apply a rule for each field | Depends on the field | More work, and the only rule here that gives the right answer |

To detect a clash, the phone remembers the *base*: the server's copy as it was when the person began editing. On sending, it says "I changed status from dirty to clean". If the server's status is still "dirty", the change applies cleanly. If not, both sides changed the field, and the policy for that field decides. Comparing three copies like this, the common base and the two sides, is called a *three-way merge*.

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

The set rule has a blind spot. Suppose Mia removes "towels" after bringing them, while the front desk removes "towels" and adds it back for a new request. The front desk's copy looks unchanged from the base, so Mia's removal wins and the new request is lost: comparing states cannot tell "never touched" from "removed and added again". The fix is to send operations ("add towels, request 77") and tag each addition, so a removal cancels only the additions it has seen. That is the idea behind *CRDTs* (conflict-free replicated data types), structures that merge without asking anyone. For a hotel's needs list the blind spot is rare and cheap.

The counter shows why the outbox should sometimes carry operations rather than values. "Minibar is 2" and "minibar is 1" cannot be merged without a base; "add 2" and "add 1" can be applied in any order and always give 3. Where a change means "more" or "fewer", send the difference.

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

## The long outbox

Design also for the bad week. Suppose the mast serving the hotel's annex breaks and a supervisor's phone builds up 400 changes. Coalescing has already done its work, so the 400 are distinct. Batching matters: 8 requests of 50 keep the radio busy for one stretch instead of 400. Send in the order the changes were made, show progress ("150 of 400 sent"), and gather the refusals a week will bring into one summary rather than twelve alerts. Send each change with its original time, so the server, not the phone, decides whether a status set last Tuesday still means anything.

A week is also long enough for an app update. If version 3.3 stores changes differently from 3.2, a week of waiting work becomes unreadable on the day of the update. Give each stored change a format version, and make the new version read or convert the old format; Chapter 8 covers moving stored data between versions.

## How the design grows

| Situation | Example | What is enough |
| --- | --- | --- |
| One person, one device | A private to-do list | An outbox; the latest change to arrive wins, because only one person edits |
| One person, several devices | Notes on a phone and a tablet | Field-level changes, versions, and a quiet "edited on your tablet" when text clashes |
| A team sharing records | The housekeeping app | Base values, a policy per field, refusals with reasons, and notices |
| Many people writing the same text at once | A shared document | CRDTs or operational transformation, merging character by character; a subject of its own |

## Testing offline behaviour

Sync bugs depend on timing, so every listing here takes its outside world as arguments: `drain` takes a `send` function, and `mergeRoom` takes plain values. A test can script the server ("accept, refuse, time out") and check the outbox after each step.

The strongest single test is random. Interleave edits, sends and lost answers in a random order, let the network recover, and drain; every field on the server must then equal the person's last edit. Run it a thousand times. Moving a failed change to the back, or dropping the one-change-per-item rule, fails it within seconds.

Then test what only a phone does: remove the app from memory between saving a change and sending it, simulate total loss and 30-second requests, set the clock wrong by an hour, and ride the lift.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| The screen waits on requests | Spinners in every basement | The screen reads the local database; the network writes to it |
| Saving the change and the outbox entry separately | Phone and server disagree for ever after a crash | One transaction for both |
| Moving a failed change to the back | A newer change overtakes it | Leave it at the front of its item's queue |
| Treating a refusal as "try later" | The item's queue is blocked for ever | Remove it, put back the server's value, tell the person |
| A pull that overwrites everything | Unsent edits vanish from the screen | Lay waiting changes over the server's copy |
| "Latest wins" by arrival or phone clock | Old offline edits beat newer ones | Detect clashes with a base; a policy per field |
| Sending values for counters | Two increases become one | Send the difference |

## In the interview

"Make it work offline" is a common follow-up. Say which actions can be offline first and which need the server at that moment, draw Figure 1, then spend your time on the hard parts: identity, the two kinds of failure, and a concrete clash with real values.

**"How do you resolve conflicts?"** Make most of them disappear by sending field-level changes. For the rest, detect a real clash against the base the phone started from, and choose a policy per field by its meaning: a safe value for a status, added differences for a counter, combined additions and removals for a set, and people's writing kept, never discarded. Avoid "latest wins" by phone clocks.

**"Two people book the last spare cot offline. What happens?"** Offline first does not fit this action, because only one of them can have it. The app may record the request offline but must show it as a request, "asked for at 10:15", not a booking. The server decides when it arrives, and the loser is told, with an alternative if there is one.

**"How would you know whether sync is healthy for real users?"** Measure on the phones: the age of the oldest waiting change, the outbox length, refusals per thousand changes and their reasons, clashes per field, and how often phones need a full download. A rise in the oldest change's age after a release usually means a poison change or a sender bug.

## Try it

1. A supervisor creates a job offline, "Deep clean, floor 3", and adds three tasks to it. What do the tasks use as the job's identity?
2. The mast serving the hotel's annex breaks, and after a week a supervisor's phone holds 400 changes. How should the sender behave when the signal returns?
3. The outbox is empty. Mia sets room 301's status to "cleaning" (a) and room 302's (b); the sender calls `takeNext` twice; then she sets room 301 to "clean" (c). What is in flight, and what waits? Then a times out; what does the next `takeNext` return?
4. Base: status clean, needs {soap}, minibar 1, note "Ok". Mine: status clean, needs {soap, towels}, minibar 4, note "Ok". Theirs: status dirty, needs {}, minibar 2, note "Guest left a coat". What does `mergeRoom` return?

### Answers

**1.** An id made on the device when the job is created, such as a UUID. The job has its final identity from the first moment, and each task's "job" field holds it, so nothing needs rewriting. To keep the server from seeing a task before its job, send them in one request, or let the server accept a task whose job arrives a moment later. If the server insists on choosing ids, the job gets a temporary id, the tasks' changes wait, and `replaceID` rewrites them when the real id arrives.

**2.** Send in batches of about 50, in the order the changes were made, so the radio is busy for one stretch. Show progress rather than 400 alerts, and gather the refusals a week brings into one summary with reasons. Keep each change's original time so the server can judge whether it still applies. If the battery is low or the connection expensive, send what matters most, the statuses, first.

**3.** a and b are in flight: they are for different rooms. c is added afterwards and waits, and it does not replace a, because a is being sent. Waiting: a, b, c. When a times out, `failed` leaves it at the front, and the next `takeNext` returns a again, not c.

**4.** Status: only theirs changed it, so dirty. Needs: towels added, soap removed, so {towels}. Minibar: 1 + 3 + 1 = 5. Note: only theirs changed it, so "Guest left a coat", and nothing is set aside. No field needed a policy.

## Summary

Decide per action whether it can work offline: anything a rule can settle afterwards can, and anything that needs one authority at the moment it happens cannot. For the first kind, the screen reads only the local database, which holds a defined working set. Edits go into the database and an outbox in one transaction, as field-level intentions; newer edits replace unsent ones, changes to one item keep their order, and a failed change keeps its place. Records made offline get their identity on the device. The sender separates "try later" from "never", puts back the server's value only when nothing newer waits, and watches for poison changes. The puller fetches changes since a token, respects tombstones and versions, and lays waiting changes over the server's copy. When both sides changed a field, detect it with a base and apply a policy that fits the field's meaning. Tell the truth quietly, version the outbox, and test with random interleavings and a real lift.
