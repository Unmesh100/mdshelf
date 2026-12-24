# 05. Lists and Pictures

Half of all apps are a list with pictures in it. It is also where phones struggle, because images are far bigger in memory than they look on disk.

This chapter follows a neighbourhood marketplace app, where people sell used furniture, bikes and books to others nearby. Its main screen is a grid of listings, three to a row, each with a photo, a price and a distance. Tapping one opens a page with large photos. A chat list shows each conversation with the other person's small round avatar. And sellers take photos of their own things, at home, and upload them. Each of these screens can feel instant or sluggish, and the difference is mostly about pictures: how big they are, where they come from, and when they are fetched.

## Do the sum

A photo from a phone is about 4,000 by 3,000 pixels. As a file it is 3 MB. To draw it, the phone unpacks it to 4 bytes per pixel:

$$4000 \times 3000 \times 4 = 48\ \text{MB}$$

Twenty of those on a scrolling list would use nearly a gigabyte, and the system would close the app. If the picture is shown at 400 by 300 pixels, the unpacked size is under half a megabyte. So the first rule is to ask the server for the size you will show, and the second is to shrink while decoding, not after.

The file on disk is small because formats such as JPEG and HEIC compress it. To draw, the phone must *decode* it into a *bitmap*, a plain grid of pixels with four bytes each for red, green, blue and transparency. A bitmap cannot be compressed, so its size depends only on its width and height. Chapter 1 showed that a 100-point thumbnail needs only 360 KB. This chapter turns that observation into a design.

### Points, pixels and the right size

Layout on a phone is measured in *points*, and each point is two or three pixels, depending on the screen; this number is the *scale*. The marketplace grid on a phone 390 points wide shows three cells of 128.7 points, with 2-point gaps. At a scale of 3, each cell is 386 pixels across. That is the number that matters.

The image service could resize to the exact pixel size each phone asks for, but then nearly every request would be a new size, and the *CDN* (content delivery network, the servers near the person that keep copies of files) would rarely have it ready. So the service offers a few fixed widths, and the app picks the smallest one that is big enough. For the marketplace these are 200, 400, 800, 1200 and 2000 pixels, chosen by looking at the sizes its screens actually need.

| Where | Points | Scale | Pixels needed | Variant fetched | Variant, decoded |
| --- | --- | --- | --- | --- | --- |
| Chat avatar | 44 × 44 | 3 | 132 | 200 | 160 KB |
| Grid cell | 128.7 × 128.7 | 3 | 386 | 400 | 640 KB |
| Grid cell, older phone | 123.7 × 123.7 | 2 | 248 | 400 | 640 KB |
| Listing page, full width | 390 × 293 | 3 | 1170 | 1200 | 4.3 MB |
| The original photo | | | | | 48 MB |

The decoded sizes assume square pictures for the avatar and grid, and 4:3 for the listing page. Choosing a fixed set of sizes wastes some pixels: the older phone needs 248 pixels and gets 400, which is 2.6 times as many pixels. Fewer sizes mean better caching; more sizes mean less waste. A ladder where each size is about 1.5 to 2 times the one before is a common middle ground.

### Swift
```swift
import Foundation

/// A size in pixels. Decoded, every pixel takes four bytes.
struct PixelSize: Equatable {
    let width: Int
    let height: Int
    var decodedBytes: Int { width * height * 4 }
}

/// Layout works in points; the screen has `scale` pixels per point.
func pixels(points: Double, scale: Double) -> Int { Int((points * scale).rounded(.up)) }

/// The smallest width the image service offers that is at least `needed`,
/// or the largest on offer when none is big enough.
func variant(needed: Int, offered: [Int]) -> Int {
    offered.sorted().first { $0 >= needed } ?? offered.max() ?? needed
}

enum Fit { case fill, fit }

/// The size to decode at, keeping the picture's shape: just big enough to
/// cover the box (fill) or to fit inside it (fit), never bigger than the original.
func decodeSize(_ original: PixelSize, box: PixelSize, _ fit: Fit) -> PixelSize {
    guard original.width > 0, original.height > 0 else { return original }
    let across = Double(box.width) / Double(original.width)
    let down = Double(box.height) / Double(original.height)
    let factor = min(1, fit == .fill ? max(across, down) : min(across, down))
    return PixelSize(width: max(1, Int((Double(original.width) * factor).rounded())),
                     height: max(1, Int((Double(original.height) * factor).rounded())))
}
```

`pixels` rounds up, because a picture one pixel too small is visibly soft. `variant` falls back to the largest size on offer when nothing is big enough, rather than failing.

`decodeSize` handles the shape. A grid cell is square, but most photos of furniture are 4:3. *Fill* means the picture covers the whole cell and the edges are cropped; *fit* means the whole picture shows, with bands at the sides. For a 4000 × 3000 photo and a 400 × 400 cell, fill scales by 400/3000 = 0.133 and gives 533 × 400, while fit scales by 400/4000 = 0.1 and gives 400 × 300. The `min(1, …)` makes sure a small picture is never enlarged when decoded, which would use memory and add nothing.

Decoding at this size, rather than decoding fully and then shrinking, is the second rule from the start of the chapter. Both platforms can decode straight to a smaller size, reading the file and producing only the pixels needed. Decoding the whole 48 MB bitmap first, even briefly, is how apps get stopped for using too much memory while scrolling.

## Three places to look

1. **Memory,** for pictures that were on screen a moment ago. Instant.
2. **Disk,** for pictures seen earlier. A few milliseconds, off the main thread.
3. **The network,** when neither has it.

![A picture request checks the memory cache first, in under a millisecond, then the disk cache, in a few milliseconds, then the network, in hundreds of milliseconds. A picture from the network is stored on disk and in memory on the way back](05-image-pipeline.svg)
<p align="center">Figure 1: Each place is slower and larger than the one before</p>

Figure 1 shows the order. The numbers explain why the order matters. A picture in memory is already decoded and can be drawn in the current frame. A picture on disk must be read and decoded, a few milliseconds for a 400-pixel JPEG, which must happen off the main thread or the frame is missed. A picture from the network costs a round trip and the download, from 100 ms on good Wi-Fi to several seconds on a weak signal.

| Place | Typical time | Holds | Limit for the marketplace | Survives |
| --- | --- | --- | --- | --- |
| Memory | Under 1 ms | Decoded bitmaps | 50 MB | Until the app is removed or memory is short |
| Disk | 2–10 ms, plus decoding | Compressed files | 200 MB | Until the system clears the cache folder |
| Network | 100 ms to seconds | Everything | None | Always |

### The memory cache

The memory cache needs a limit in *bytes*, not in number of pictures, and a rule for what to drop. Dropping the one that was used longest ago works well for scrolling.

### Swift
```swift
struct ByteLimitedCache<Value> {
    private var entries: [String: (value: Value, bytes: Int, usedAt: Int)] = [:]
    private var clock = 0
    private(set) var bytes = 0
    let limit: Int

    init(limit: Int) { self.limit = limit }

    mutating func get(_ key: String) -> Value? {
        guard let entry = entries[key] else { return nil }
        clock += 1
        entries[key]?.usedAt = clock
        return entry.value
    }

    mutating func put(_ key: String, _ value: Value, bytes size: Int) {
        remove(key)
        guard size <= limit else { return }
        while bytes + size > limit, let oldest = entries.min(by: { $0.value.usedAt < $1.value.usedAt }) {
            remove(oldest.key)
        }
        clock += 1
        entries[key] = (value, size, clock)
        bytes += size
    }

    mutating func remove(_ key: String) {
        if let gone = entries.removeValue(forKey: key) { bytes -= gone.bytes }
    }
}
```

This version searches for the oldest entry each time, which is fine for a few hundred pictures. Empty the cache when the system warns that memory is short.

The rule it follows is called *least recently used*, or LRU. Each entry carries the time it was last used, measured by a counter, `clock`, that rises with every use; real clocks are not needed, only order. `put` first removes any old copy under the same key, so replacing a picture does not count its bytes twice. A picture larger than the whole limit is refused rather than emptying the cache for nothing. Then the oldest entries are dropped until the new one fits.

Trace a cache with a 100 KB limit:

| Step | Entries afterwards (last used) | Bytes |
| --- | --- | --- |
| put a, 40 KB | a (1) | 40 |
| put b, 40 KB | a (1), b (2) | 80 |
| get a | a (3), b (2) | 80 |
| put c, 40 KB: 120 > 100, so drop the oldest, b | a (3), c (4) | 80 |
| put big, 101 KB: larger than the limit | a (3), c (4) | 80 |
| put a, 10 KB: replaces the old a | c (4), a (5) | 50 |

The `get` at step three is what saves `a`: without it, `a` would have been the oldest and dropped. That is exactly the behaviour scrolling needs. The pictures just above and below the screen were used most recently, and the ones that scrolled away long ago go first.

How big should the limit be? Counting the rows that are partly visible, the grid shows about 7 rows of 3 cells: 21 pictures of 640 KB each, or 13.4 MB. A 50 MB limit holds about 78 grid pictures, nearly four screens, so scrolling back a little is instant. Depending on the phone, the system may stop an app somewhere between a few hundred megabytes and a couple of gigabytes, and pictures are not the only thing in memory, so a cache of a few tens of megabytes is a sensible start. Measure on the oldest phone you support. When the system warns that memory is short, empty the cache at once: an app that gives memory back is less likely to be removed in the background.

Searching all entries for the oldest costs one comparison per entry. For 100 entries that is a few microseconds, which is nothing. A cache of many thousands of small entries would want the usual faster design, a dictionary plus a doubly linked list kept in order of use, so the oldest is always at one end and every operation takes constant time.

### The disk cache

The disk cache keeps compressed files, which are ten to fifty times smaller than their bitmaps, so it can hold far more: 200 MB holds about 4,000 grid pictures at 50 KB each. It lives in the cache folder, which the system may empty when storage is low, as Chapter 1 described, so the code must treat a missing file as normal. It needs its own limit and the same least-recently-used rule, measured by the file's last access, or it grows until the person deletes the app to free space.

The *key* matters more than it seems. It must include the size variant: the 400-pixel and 1200-pixel versions of one photo are different files. And it is far simpler if a picture's address never changes its content. If the marketplace names each file by a hash of its contents, such as `/p/9f3c2a/400.jpg`, then a seller who replaces a photo creates a new address, and nothing cached is ever wrong. The cache never needs to ask the server whether a picture has changed, and the server can tell every cache, on phones and in the CDN, to keep the file for a year.

### One download per picture

Two rows can ask for the same picture at the same moment: the same seller's avatar appears in three chats. Without care, the app downloads it three times. The loader below checks memory, then disk, and otherwise starts one download that every caller shares. Each caller gets a *ticket*, and when the last caller who wanted a picture cancels, the download itself is stopped.

### Swift
```swift
/// A decoded picture, ready to draw.
struct Picture: Equatable {
    let key: String
    let size: PixelSize
}

/// Memory first, then disk, then one download per picture however many rows
/// ask for it. A download nobody wants any more is stopped.
final class PictureLoader {
    typealias Download = (String, @escaping (Picture?) -> Void) -> (() -> Void)

    private var memory: ByteLimitedCache<Picture>
    private let disk: (String) -> Picture?
    private let download: Download
    private var waiting: [String: [Int: (Picture?) -> Void]] = [:]
    private var stop: [String: () -> Void] = [:]
    private var lastTicket = 0
    private(set) var downloads = 0

    init(memoryLimit: Int, disk: @escaping (String) -> Picture?, download: @escaping Download) {
        memory = ByteLimitedCache(limit: memoryLimit)
        self.disk = disk
        self.download = download
    }

    /// Answers at once from memory or disk and returns nil; otherwise returns
    /// a ticket that `cancel` accepts, and answers when the download ends.
    @discardableResult
    func load(_ key: String, done: @escaping (Picture?) -> Void) -> Int? {
        if let picture = memory.get(key) { done(picture); return nil }
        if let picture = disk(key) {
            memory.put(key, picture, bytes: picture.size.decodedBytes)
            done(picture)
            return nil
        }
        lastTicket += 1
        let ticket = lastTicket
        if waiting[key] != nil {                 // already on its way: share it
            waiting[key]?[ticket] = done
            return ticket
        }
        waiting[key] = [ticket: done]
        downloads += 1
        let cancel = download(key) { [weak self] picture in self?.arrived(key, picture) }
        if waiting[key] != nil { stop[key] = cancel }
        return ticket
    }

    func cancel(_ key: String, ticket: Int) {
        waiting[key]?[ticket] = nil
        guard waiting[key]?.isEmpty == true else { return }
        waiting[key] = nil                       // nobody wants it any more
        stop.removeValue(forKey: key)?()
    }

    /// The system says memory is short: let everything in memory go.
    func memoryWarning() { memory = ByteLimitedCache(limit: memory.limit) }

    private func arrived(_ key: String, _ picture: Picture?) {
        stop[key] = nil
        if let picture { memory.put(key, picture, bytes: picture.size.decodedBytes) }
        let callers = waiting.removeValue(forKey: key) ?? [:]
        for ticket in callers.keys.sorted() { callers[ticket]?(picture) }
    }
}
```

The download is passed in as a function that starts the transfer and returns a way to stop it, so a test can control exactly when each picture arrives. In an app it would wrap a URL session task, decode the result at the right size off the main thread, write the file to the disk cache, and hand the result back on the main thread; a modern app would likely use async/await. Treating everything here as happening on one thread keeps the logic visible.

Follow three chat rows that all show Leo's avatar, `leo-200`, which is in neither memory nor disk. Row 1 asks: a download starts, and row 1 holds ticket 1. Rows 2 and 3 ask: the picture is already on its way, so they join with tickets 2 and 3, and `downloads` stays at 1. Row 3 scrolls away and cancels ticket 3; two callers still want it, so the download continues. The picture arrives: it goes into memory, and rows 1 and 2 are called, in ticket order. A fourth row asking a second later is answered from memory at once, with no ticket.

Now the opposite case. The person flings past a listing whose large photo was loading. Its only caller cancels, the waiting list for that key empties, and `stop` cancels the transfer. On a weak signal this matters: a list scrolled quickly can start fifty downloads, and if none is stopped, the picture the person finally stops at waits behind all of them.

One line deals with a subtle case: `if waiting[key] != nil { stop[key] = cancel }`. If the download function answers immediately, for example from an HTTP cache, `arrived` has already run and cleared everything by the time `download` returns. Storing the stop function then would leave a stale entry behind.

## The wrong face

Lists reuse their rows. A row starts loading Ana's photo, scrolls away and is reused for Ben. Then Ana's photo arrives and appears next to Ben's name. Before showing a picture, check that the row still wants it, and cancel the request when the row is reused.

![A timeline for one reused row: it shows Ana and asks for her photo; the person scrolls; the row is reused for Ben and asks for his photo; Ana's photo arrives late and is thrown away because the row now wants Ben's; then Ben's arrives and is shown](05-wrong-face.svg)
<p align="center">Figure 2: One row, two people, and the answer that arrived too late</p>

A list of 10,000 listings does not create 10,000 rows. It creates enough to fill the screen and a little more, perhaps 12, and as one scrolls off the top it is reused at the bottom for the next item. This is what makes long lists cheap, and it is also the source of the bug in Figure 2. The row's identity on screen changes; the request it started does not.

### Swift
```swift
/// A list row that the list reuses for other items as the person scrolls.
final class ListingRow {
    private(set) var title = ""
    private(set) var picture: Picture?
    private var wanted: String?
    private var ticket: Int?

    func show(title: String, pictureKey: String, loader: PictureLoader) {
        if let wanted, let ticket { loader.cancel(wanted, ticket: ticket) }
        self.title = title
        picture = nil                            // a placeholder, never the last item's picture
        wanted = pictureKey
        ticket = loader.load(pictureKey) { [weak self] picture in
            guard let self, self.wanted == pictureKey else { return }   // the row has moved on
            self.picture = picture
            self.ticket = nil
        }
    }
}
```

`show` does three things in an order that matters. It cancels the request for the previous item, if one is still running. It clears the picture at once, so the row shows a placeholder instead of the previous person's face for the half second before the new picture arrives; that brief wrong picture is the most common form of this bug. And it records the key it now wants, which the completion checks before setting anything.

In this single-threaded model, cancelling is already enough, because a cancelled caller is never called. The check is there for real apps, where the answer is decoded on another thread and then handed to the main thread. By the time it arrives, the row may have been reused, too late for the cancel to catch it. The check costs one comparison and closes that gap. Checking against the key rather than the item also does the right thing when two items share a picture: the same seller's avatar on two consecutive listings is correct whichever request delivers it.

| Time | Event | Row shows | Row wants |
| --- | --- | --- | --- |
| 0 ms | Row shows Ana; her photo is not cached, so a download starts | Ana, placeholder | ana |
| 300 ms | Scrolled off and reused for Ben; Ana's request is cancelled | Ben, placeholder | ben |
| 450 ms | Ana's photo, already decoded and on its way to the main thread, arrives; the row wants ben, so it is ignored | Ben, placeholder | ben |
| 700 ms | Ben's photo arrives | Ben, his photo | ben |

## Smooth scrolling

- Keep a space of the right size while a picture loads, so that nothing jumps.
- Decode pictures and format dates away from the main thread.
- Load a little ahead in the direction of travel, and stop if the person scrolls fast.
- Draw rows only as they appear, not all ten thousand at once.

Chapter 1 set the budget: about 16.7 ms per frame at 60 Hz and 8.3 ms at 120 Hz, for everything the main thread does. A new row appearing must fit its work into that, alongside the scrolling itself.

**Space of the right size.** In the square grid every cell has the same shape, so this is automatic. On the listing page, photos are 4:3, 3:4 or square, and if the app learns the shape only when the picture arrives, the text below jumps down as each one loads. So the server sends each photo's width and height, or its *aspect ratio* (width divided by height), with the listing. The app reserves exactly the right space and fills it with a placeholder. A placeholder in the photo's main colour, sent as one more field, looks far calmer than a grey box.

**Work away from the main thread.** Decoding, already covered, is the largest job. Formatting is the quiet one: creating a date formatter is slow enough to matter if it happens for every row, and "2 days ago" and "£45" can be worked out once, when the row's data is prepared, not each time the row is drawn. Chapter 2's screen model, which turns data into ready-to-draw rows, is the natural place for it.

**Fetch ahead, but not too far.** Chapter 3 fetched the next *page of data* before the person reached the end. Pictures need the same idea at a smaller scale: start each picture's download a few rows before it appears. How far ahead? Suppose a picture takes 1.5 s on a weak signal and the person scrolls at a steady 6 rows a second. The download must start 1.5 × 6 = 9 rows before the row appears. But during a fast fling of 60 rows a second, rows cross the screen in a tenth of a second; starting their downloads only fills the network with pictures nobody will see.

### Swift
```swift
/// Decides which rows' pictures to fetch before they appear, and which
/// earlier guesses to cancel. Too fast a fling fetches nothing.
struct Prefetcher {
    var ahead = 9               // rows
    var tooFast = 40.0          // rows per second
    private(set) var requested: Set<Int> = []

    mutating func update(visible: ClosedRange<Int>, count: Int, rowsPerSecond speed: Double) -> (start: [Int], cancel: [Int]) {
        var wanted: [Int] = []
        if abs(speed) <= tooFast {
            if speed >= 0 {
                let first = visible.upperBound + 1
                if first < count { wanted = Array(first..<min(count, first + ahead)) }
            } else {
                let first = visible.lowerBound - 1
                if first >= 0 { wanted = Array(stride(from: first, through: max(0, first - ahead + 1), by: -1)) }
            }
        }
        let start = wanted.filter { !requested.contains($0) }
        let cancel = requested.subtracting(wanted).subtracting(visible).sorted()
        requested = Set(wanted)
        return (start, cancel)
    }
}
```

![Two strips of 40 rows. Scrolling down with rows 10 to 16 on screen, rows 17 to 25 are fetched ahead. After turning round, with rows 12 to 18 on screen, rows 3 to 11 are fetched and the earlier guesses, rows 19 to 27, are cancelled](05-prefetch-window.svg)
<p align="center">Figure 3: Fetch ahead in the direction of travel; cancel guesses that are no longer useful</p>

Trace it on a grid of 40 rows, with rows 10 to 16 on screen as in Figure 3. Scrolling down at 6 rows a second, `update` asks for rows 17 to 25, the nine below the screen, and starts all nine. A moment later the screen shows 12 to 18: rows 17 and 18 are now on screen and are loaded as visible rows, rows 19 to 25 are already requested, so only 26 and 27 start. Then the person flicks back up at 8 rows a second, with 12 to 18 on screen: the wanted rows become 11 down to 3, all nine start, and the old guesses, 19 to 27, are cancelled. Finally a fling at 60 rows a second: nothing is wanted, and every outstanding guess is cancelled. Rows that became visible are never cancelled by the prefetcher, because they now belong to the rows on screen.

Each row number here stands for a grid row of three pictures, so "start" means three calls to the loader. List views on both platforms have hooks for rows that are about to appear, so in an app the prefetcher's real job is deciding distance and speed.

**Draw only what is visible.** Keeping data for 10,000 listings in memory is cheap, perhaps 200 bytes each, 2 MB in all. Creating views for them is not. The platform's list views create rows only for what is on screen and reuse them, which is why the wrong-face check exists. The design consequence is that a row must be fully described by its data: anything it remembers from its previous item is a bug waiting to show.

**Update by identity.** When new listings arrive, or one is sold, the list should change only where it changed. If the app replaces the whole list, the scroll position jumps and every row reloads its picture. Give each listing a stable id and let the platform work out what was inserted, deleted or moved, so it can animate only those rows. Chapter 3's cursors already give each item a stable place; ids give it a stable identity.

## Uploading pictures

Shrink first, if the product allows it. Upload in pieces through the system's background service, so that it continues after the app is closed. Show the local copy straight away with a small progress mark.

Uploads are where a phone's weak points meet: the uplink is usually far slower than the downlink, the photos are large, and the seller is likely to put the phone away the moment they tap "Publish". Take a seller listing a bookcase with 8 photos. The table compares sending them as taken with sending them resized to 2000 pixels on the long side, on an uplink of 1 Mbit/s, which is common indoors. The resized file size is an illustrative figure; it depends on the picture and the quality setting.

| | Each photo | 8 photos | Time at 1 Mbit/s |
| --- | --- | --- | --- |
| As taken, 4000 × 3000 | 3 MB | 24 MB | 192 s |
| Resized to 2000 × 1500 | about 500 KB | 4 MB | 32 s |

`decodeSize` from the first listing gives the resized size: fitting 4000 × 3000 inside a 2000 × 2000 box gives 2000 × 1500. Nobody looking at a listing on a phone can tell the difference, and the upload is six times faster. Do the resizing on the phone, before anything is sent.

**Remove the location.** Photos carry hidden *metadata*, information stored with the picture, and it often includes the exact place where the photo was taken. For a marketplace, that is the seller's home. Strip it on the phone before upload, and strip it again on the server, since older apps and other clients may not. This is the cheapest privacy fix in the whole app.

**Send in pieces.** If the connection drops at 90 per cent of a single upload, everything is sent again. Sent in pieces, with the server confirming each, a drop costs only the unconfirmed pieces.

### Swift
```swift
/// An upload in pieces. If the connection drops, only unconfirmed pieces
/// are sent again, not the whole file.
struct PieceUpload {
    let totalBytes: Int
    let pieceBytes: Int

    var pieceCount: Int { (totalBytes + pieceBytes - 1) / pieceBytes }

    /// Byte ranges still to send, given the pieces the server has confirmed.
    func remaining(confirmed: Set<Int>) -> [Range<Int>] {
        (0..<pieceCount).filter { !confirmed.contains($0) }.map { piece in
            piece * pieceBytes ..< min(totalBytes, (piece + 1) * pieceBytes)
        }
    }
}
```

`pieceCount` rounds up, so a file that does not divide evenly gets a shorter last piece, and `min(totalBytes, …)` keeps that piece from running past the end. Take a 3 MB photo, 3,000,000 bytes, in pieces of 250,000 bytes: 12 pieces. The connection drops after the server has confirmed pieces 0 to 7. `remaining` returns four ranges, from 2,000,000 to 3,000,000, so a quarter of the file is sent again, about 8 seconds at 1 Mbit/s, rather than all of it, about 24 seconds. If the photo were 3,100,000 bytes, there would be 13 pieces and the last would be 100,000 bytes long.

Which pieces does the server have? After a drop, the app asks, rather than trusting its own record. The app may have sent a piece and lost the answer, as in Chapter 3; the server's list is the truth. Pieces are also a reasonable size for retrying: small enough that losing one is cheap, large enough that the overhead of each request is small. A few hundred kilobytes is a common choice on mobile networks.

**Hand it to the system.** On iOS, a background transfer session keeps uploading after the app is suspended, even if the system removes it, and relaunches the app in the background when the transfer finishes; it works from files, so the app writes the resized, cleaned photo to its own folder first. On Android, the system's job scheduler runs the upload as long-running work. Use them for anything the person expects to finish after they put the phone away; Chapter 6 covers background work in general.

**Show it at once.** The seller should see their listing with its photos the moment they tap "Publish", each with a small progress mark, exactly as Chapter 4 showed unsent changes. The listing itself is created on the server only after its photos have arrived, with an idempotency key made when the seller tapped the button, so a retry never creates two listings. If a photo fails for good, for example because the file was too large, the listing shows which one and offers to try again or remove it.

## How the design grows

| Stage | Example | What is enough |
| --- | --- | --- |
| A few dozen small pictures | A settings screen with icons | The platform's own image loading and HTTP cache |
| Hundreds of pictures in a list | A small shop's catalogue | Variants from the server, decoding at size, a byte-limited memory cache |
| Thousands, scrolled fast | The marketplace grid | All of the above, plus one download per picture, cancelling, prefetching by speed, and a disk cache with its own limit |
| Pictures and video in a feed | A social app | Separate budgets for video, which cannot all be kept in memory; play only what is on screen |

Many teams use a well-tested image library rather than building the pipeline. That is usually right, but the decisions in this chapter remain yours: which sizes the server offers, the limits, when to prefetch and what to cancel.

## Common mistakes

| Mistake | What happens | Instead |
| --- | --- | --- |
| Fetching the original photo for a thumbnail | Slow downloads, 48 MB bitmaps | Ask for a variant near the size shown |
| Decoding full size, then shrinking | Memory spikes; the app is stopped while scrolling | Decode straight to the size shown |
| A cache limited by number of pictures | Memory use swings by a factor of a hundred | Limit by bytes |
| Not clearing the old picture when a row is reused | The previous item's picture flashes up | Show a placeholder at once, and check the key on arrival |
| Never cancelling | Fast scrolling queues dozens of useless downloads | Cancel when no row wants the picture |
| Learning a photo's shape only when it arrives | Text jumps as pictures load | Send the size with the data and reserve the space |
| Uploading photos as taken, with their location | Slow uploads; sellers' homes revealed | Resize and strip metadata on the phone |

## In the interview

Questions about feeds, galleries and marketplaces nearly always come down to pictures. Do the memory sum out loud first: decoded pictures cost width × height × 4, and that one number explains why you want server-side sizes, decoding at size, and a byte-limited cache. Then walk through a picture's journey, memory to disk to network and back, and name the two classic list bugs, the wrong face and the jumping layout, with their fixes. Mention cancelling and prefetching, with a number for how far ahead.

**"The app is stopped by the system while scrolling the grid. What do you look for?"** Memory. Check whether pictures are decoded at full size, even briefly; whether the cache is limited by count rather than bytes; and whether anything holds on to bitmaps that are off screen. Profile peak memory while scrolling on the oldest supported phone.

**"How would you design the image service's sizes?"** Collect the pixel sizes the app's screens actually need across scales, and offer a short ladder that covers them with steps of about 1.5 to 2 times, so the CDN caches well and the waste stays under about 2 to 4 times the pixels. Make the addresses depend on the content, so caches never need to ask whether a picture changed.

**"Pictures load slowly on a weak signal. What can you do on the phone?"** Ask for smaller variants when the connection is slow or expensive, prefetch earlier, cancel aggressively, keep a larger disk cache so returning visits need no network, and show placeholders in the picture's main colour so the screen looks finished while waiting.

**"A seller uploads ten photos and immediately locks the phone. What happens?"** The photos were resized and stripped of location on the phone, written to the app's folder, and handed to the system's background transfer service, which keeps going while the app is suspended. They go in pieces, so a dropped connection costs one piece. When the last arrives, the listing is created with the idempotency key from the tap, and the seller gets a notification if anything failed.

## Try it

1. A grid shows 24 thumbnails of 300 by 300 pixels. How much memory do they need when unpacked?
2. Why is a limit on the number of cached pictures a poor idea?
3. A `ByteLimitedCache` has a limit of 100. You put a (30), b (30), c (30), get a, put d (30), get b. What does the last `get` return, and which keys remain?
4. A phone with a scale of 2 shows listing photos full width on a screen 414 points wide. With variants of 200, 400, 800, 1200 and 2000, which does it fetch, and how much memory does one 4:3 photo take when decoded?
5. A 6,100,000-byte video is uploaded in pieces of 500,000 bytes. The server has confirmed pieces 0 to 9 and 11. What is left to send?

### Answers

**1.** Each takes 300 × 300 × 4 = 360,000 bytes, so 24 take 8,640,000 bytes, about 8.6 MB. The files would be perhaps 20 to 40 KB each, under 1 MB in all; the difference is what decoding costs.

**2.** Pictures differ hugely in size. A hundred chat avatars at 200 × 200 take 16 MB decoded; a hundred listing photos at 1200 × 900 take 432 MB. The same count limit is either far too small for avatars or fatal for large photos. What the system cares about is bytes, so the limit must be in bytes.

**3.** After the first three puts, the cache holds 90. `get a` marks a as the most recent. Putting d needs 120, so the oldest, b, is dropped. The last `get b` returns `nil`, and a, c and d remain, with 90 bytes in use.

**4.** 414 × 2 = 828 pixels are needed, so the 1200 variant, the smallest that is at least 828. Decoded at the size shown, 828 × 621 pixels, it takes about 2.06 MB. If the app decoded the full 1200 × 900 variant instead, it would take 4.32 MB.

**5.** There are 13 pieces, the last being 100,000 bytes. Pieces 10 and 12 are unconfirmed: bytes 5,000,000 to 5,500,000 and 6,000,000 to 6,100,000, which is 600,000 bytes. Note that piece 11 arrived before piece 10; the server may receive pieces out of order, which is why it reports a set rather than a count.

## Summary

A decoded picture costs width × height × 4 bytes, whatever its file size, so ask the server for a size variant close to what you show, chosen from a short ladder that caches well, and decode straight to the size on screen. Look for pictures in memory, then on disk, then on the network, with a byte-limited, least-recently-used memory cache that empties when memory is short, and a disk cache with its own limit and addresses that change when content does. Download each picture once however many rows want it, and stop downloads nobody wants. Rows are reused, so clear the old picture at once and check that an answer still belongs to the row. Reserve space from sizes sent with the data, format once, fetch ahead in the direction of travel by a distance worked out from scroll speed and download time, and fetch nothing during a fling. For uploads, resize and strip location on the phone, send in pieces through the system's background service, and show the listing at once.
