# 05. Lists and Pictures

Half of all apps are a list with pictures in it. It is also where phones struggle, because images are far bigger in memory than they look on disk.

This chapter follows a neighbourhood marketplace app, where people sell used furniture, bikes and books to others nearby. Its main screen is a grid of listings, three to a row, each with a photo, a price and a distance. Tapping one opens a page with large photos. A chat list shows each conversation with the other person's small round avatar. And sellers take photos of their own things, at home, and upload them. Each of these screens can feel instant or sluggish, and the difference is mostly about pictures: how big they are, where they come from, and when they are fetched.

## How to read this chapter

The chapter follows a picture from the server to the glass, then the other way, from a seller's camera to the server. After that come three other apps whose pictures obey different rules, four evenings on which something broke, and the work of testing, measuring and interviewing.

On a **first reading**, take the marketplace alone: "Do the sum", "Three places to look", "The wrong face", "Smooth scrolling" and "Uploading pictures". They stand without the rest, and they hold the parts every app needs. On a **second reading**, take the sections between them, each of which opens one of those parts and looks inside, usually with an experiment you can repeat. The three case studies can be read in any order. The **night before an interview**, read "In the interview", work the first five exercises on paper, and go through the table of common mistakes.

The Swift listings form one program, in order, and need only Foundation. They run on a command line, where there is no screen to scroll and no camera, so the fingers, networks and photos in them are models. Every figure marked illustrative is invented for the example; the output shown under a listing is what the listing printed.

## Do the sum

A photo from a phone is about 4,000 by 3,000 pixels. As a file it is 3 MB. To draw it, the phone unpacks it to 4 bytes per pixel:

$$4000 \times 3000 \times 4 = 48\ \text{MB}$$

Twenty of those on a scrolling list would use nearly a gigabyte, and the system would close the app. If the picture is shown at 400 by 300 pixels, the unpacked size is under half a megabyte. So the first rule is to ask the server for the size you will show, and the second is to shrink while decoding, not after.

The file on disk is small because formats such as JPEG and HEIC compress it. To draw, the phone must *decode* it into a *bitmap*, a plain grid of pixels with four bytes each for red, green, blue and transparency. A bitmap that is ready to draw is not compressed, so its size depends only on its width and height. Chapter 1 showed that a 100-point thumbnail needs only 360 KB. This chapter turns that observation into a design.

Four bytes is the usual price of a pixel, not the only one. Photos with a wider range of brightness are often unpacked to 8 bytes, which doubles every figure in this chapter. Android also offers a 2-byte form for pictures without transparency; its own documentation warns that smooth skies break into visible bands and advises against using it everywhere. When the memory you measure is twice the memory you worked out, look at the bytes per pixel first.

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

The service cuts pictures for the grid and the avatars square, from the middle of the photo, and keeps the photo's own shape for the listing page, here 4:3. Choosing a fixed set of sizes wastes some pixels: the older phone needs 248 pixels and gets 400, which is 2.6 times as many pixels. Fewer sizes mean better caching; more sizes mean less waste. A ladder where each size is about 1.5 to 2 times the one before is a common middle ground.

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

`pixels` rounds up, because a picture one pixel too small has to be stretched, which softens all of it. `variant` falls back to the largest size on offer when nothing is big enough, rather than failing.

`decodeSize` handles the shape. A grid cell is square, but most photos of furniture are 4:3. *Fill* means the picture covers the whole cell and the edges are cropped; *fit* means the whole picture shows, with bands at the sides. For a 4000 × 3000 photo and a 400 × 400 cell, fill scales by 400/3000 = 0.133 and gives 533 × 400, while fit scales by 400/4000 = 0.1 and gives 400 × 300. The `min(1, …)` makes sure a small picture is never enlarged when decoded, which would use memory and add nothing.

Decoding at this size, rather than decoding fully and then shrinking, is the second rule from the start of the chapter. Both platforms can decode straight to a smaller size, reading the file and producing only the pixels needed. Decoding the whole 48 MB bitmap first, even briefly, is how apps get stopped for using too much memory while scrolling.

## Shrinking while decoding

How can a decoder make a small picture without first making the large one? For JPEG the answer lies in how the file stores its pixels, and it explains some otherwise strange behaviour of the platforms' tools.

A JPEG does not store pixels. It cuts the picture into blocks of 8 × 8 and describes each block by 64 *frequencies*: how much of it is flat, how much changes slowly from left to right, how much changes quickly, and so on for both directions. The transformation between pixels and frequencies is called the discrete cosine transform. It loses nothing by itself; 64 numbers go in and 64 come out. What matters here is the order in which they matter. The first number is the average of the block, times eight. The next few describe its broad shape, and the last ones its finest detail.

```swift
/// The weights that turn eight pixels into eight frequencies. Row 0 is an
/// average; each later row is a wave with one more half-turn than the last.
func wave(_ u: Int, _ x: Int, of n: Int) -> Double {
    (u == 0 ? (1.0 / Double(n)).squareRoot() : (2.0 / Double(n)).squareRoot())
        * cos((2 * Double(x) + 1) * Double(u) * .pi / Double(2 * n))
}

/// The 64 frequencies of an 8 × 8 block of pixels, as a JPEG describes it before rounding.
func frequencies(of block: [Double]) -> [Double] {
    (0..<64).map { i in
        let (v, u) = (i / 8, i % 8)
        return (0..<64).reduce(0) { sum, j in sum + block[j] * wave(v, j / 8, of: 8) * wave(u, j % 8, of: 8) }
    }
}

/// The block as `n` × `n` pixels, from its `n` × `n` lowest frequencies alone.
/// With n = 8 the block itself comes back; with n = 1, its average.
func smallBlock(from frequencies: [Double], size n: Int) -> [Double] {
    (0..<(n * n)).map { j in
        var sum = 0.0
        for v in 0..<n {
            for u in 0..<n { sum += frequencies[v * 8 + u] * wave(v, j / n, of: n) * wave(u, j % n, of: n) }
        }
        return sum * Double(n) / 8
    }
}
```

If the picture is to be shown at an eighth of its size, each block becomes one pixel, and the right value for that pixel is the block's average. That is the first of the 64 numbers, sitting in the file ready to use. At a quarter of the size, a block becomes 2 × 2 pixels, made from the lowest 2 × 2 frequencies; at half size, 4 × 4 from the lowest 16. The decoder skips the rest.

The experiments in this chapter need a picture to work on, and it has to be one that anybody can make again. This one is drawn by arithmetic: a lit lamp on a table, and beside it a chair with a striped cover.

```swift
/// A grey picture: one number from 0 to 255 for each pixel, row after row.
struct GreyPhoto: Equatable {
    var width: Int, height: Int
    var pixels: [Double]
    subscript(x: Int, y: Int) -> Double { pixels[y * width + x] }
}

/// The picture used in the experiments: a lit lamp on a table beside a chair
/// with a striped cover.
func lampAndChair(_ width: Int, _ height: Int) -> GreyPhoto {
    var photo = GreyPhoto(width: width, height: height, pixels: [])
    for row in 0..<height {
        for column in 0..<width {
            let x = (Double(column) + 0.5) / Double(width), y = (Double(row) + 0.5) / Double(height)
            var light = 150 - 70 * y                                        // the wall
            light += 90 * exp(-(pow(x - 0.28, 2) + pow(y - 0.3, 2)) * 14)   // the lamp's glow
            if abs(x - 0.28) < 0.02, y > 0.4, y < 0.72 { light = 60 }       // its stand
            if y > 0.72 { light = 70 + 30 * x }                             // the table
            if x > 0.6, y > 0.35, y < 0.95 { light = Int(x * 80) % 2 == 0 ? 205 : 45 }  // the cover
            photo.pixels.append(min(255, max(0, light)))
        }
    }
    return photo
}
```

![One block of eight by eight pixels, taken where the dark stand of the lamp meets the bright wall, shown four times: at full size from all 64 numbers, at half size from the lowest 16, at a quarter from the lowest 4, and at an eighth as one flat grey](05-block-sizes.svg)
<p align="center">Figure 1: One block of the lamp picture, made from fewer and fewer of its frequencies</p>

Figure 1 takes the block at the top left corner of the lamp's stand, where bright wall meets dark metal. All 64 numbers give the block back exactly. (A real file also rounds them, which is where a JPEG loses detail; a later section measures how much.) The lowest 16 give a half-size block with the same corner in the same place. The lowest one gives 148, the average of the 64 pixels.

A real decoder works through the file in strips, a row of blocks at a time, so it never holds more than a few rows of full-width pixels. That leaves a small question of arithmetic. The marketplace shows a seller's own 4000 × 3000 photo in a 400-pixel cell before it is uploaded, and `decodeSize` asks for 533 × 400, or 0.133 of the original. The widely used libjpeg-turbo library offers steps of an eighth, so the nearest step that is large enough is 2/8, giving 1000 × 750; ordinary resizing does the rest. Android's `inSampleSize` setting offers halves, quarters and eighths only, and here picks a quarter, the same 1000 × 750. Its newer `ImageDecoder` accepts an exact target size, and so does iOS with `preparingThumbnail(of:)`.

Is it worth it? I decoded one 4000 × 3000 photo of 3.6 MB with Apple's image library, on one laptop, asking for different sizes and recording how much the program's peak memory rose. Treat it as one machine's answer, with times that vary by a tenth from run to run.

| Asked for | Time | Peak memory added |
| --- | --- | --- |
| Full size, 4000 × 3000 | 37 ms | 98 MB |
| 2000 × 1500 | 100 ms | 40 MB |
| 1000 × 750 | 50 ms | 11 MB |
| 533 × 400 | 55 ms | 6.5 MB |
| 250 × 188 | 47 ms | 3 MB |

Two things here surprised me. The full decode needed twice the 48 MB of the sum, presumably because the library kept a working copy beside the result. And the small sizes took *longer* than the full one on this machine. Decoding at size saves memory, by a factor of fifteen in the row that matters. Do not promise that it saves time until you have measured it on your phones.

One kind of JPEG spoils the trick. A *progressive* JPEG stores a rough version of the whole picture first and refines it in later passes, which looks pleasant on a slow connection. But the decoder cannot finish any block until the last pass has arrived, so it must keep the frequencies of the entire picture, about 3 bytes for every pixel in the usual colour arrangement. For the 4000 × 3000 photo that is 36 MB, whatever size you ask for. For a 400-pixel variant it is under half a megabyte and does not matter. So a service may send small variants as progressive files, and a phone should be wary of large ones that somebody else made.

## Stripes that are not there

There is a quick way to shrink a bitmap that is already in memory: keep every tenth pixel in each direction and drop the others. It is also what happens, roughly, when an app hands a large bitmap to a small image view and lets the graphics chip draw it, since the chip looks at only the few pixels nearest to each point it draws.

```swift
/// The photo made `n` times smaller. The careful way gives each new pixel the
/// average of the square it replaces; the quick way takes one pixel from it.
func shrunk(_ photo: GreyPhoto, by n: Int, skipping: Bool = false) -> GreyPhoto {
    let n = max(1, n), width = photo.width / n, height = photo.height / n
    let pixels = (0..<(width * height)).map { i -> Double in
        let left = i % width * n, top = i / width * n
        if skipping { return photo[left, top] }
        var sum = 0.0
        for y in top..<(top + n) { for x in left..<(left + n) { sum += photo[x, y] } }
        return sum / Double(n * n)
    }
    return GreyPhoto(width: width, height: height, pixels: pixels)
}
```

![The lamp and chair three times: the photo with fine stripes on the chair; the averaged version in which the stripes have almost faded to an even grey; and the version with pixels skipped, in which the chair has a few broad, bold stripes](05-false-stripes.svg)
<p align="center">Figure 2: Ten times smaller, by averaging and by skipping</p>

In the photo at 320 × 240, the stripes on the chair are 4 pixels wide. Shrunk ten times, they are too fine to show, and the honest result is an even grey. Averaging comes close: along one row of the cover its pixels alternate between 141 and 109. Skipping gives 205, 205, 45, 45: full-strength stripes, each 20 pixels wide in the photo's own measure, five times too broad. This is called *aliasing*. The samples fall on light and dark stripes in a slow rhythm of their own, and the eye sees the rhythm.

On a marketplace it matters for wicker, corduroy, brickwork and book spines, and it shows most while scrolling, because the false pattern shifts as the picture moves by a fraction of a pixel. If testers say that some pictures "shimmer", check whether a bitmap several times too large is being drawn into a small view. The cure is the same as for memory: decode near the size shown, with a decoder that averages.

Averaging has a subtlety of its own. The numbers in a picture file are not amounts of light; they are spaced to suit the eye, so half the light of white is stored as about 188, not 128. A fine pattern of black and white, averaged as plain numbers, comes out as 128 and looks darker than the pattern did. For most photos nobody will notice. For a page of small print or a photo of a mesh curtain, thumbnails that look too dark have this cause, and image services usually have a setting for it, often called linear or gamma-correct resizing.

## Choosing the ladder by arithmetic

The marketplace's five widths were "chosen by looking at the sizes its screens actually need". Here is how to do that with numbers instead of judgement. Log the pixel width of every picture request for a week, before rounding up to a variant, and count. Then ask, for any ladder, how many pixels it sends for each pixel that was needed.

```swift
/// A width that screens ask for, in pixels, and its share of all requests.
struct Need { let width: Int; let share: Double }

/// Pixels sent for every pixel needed, on average, with a given ladder.
func waste(_ needs: [Need], ladder: [Int]) -> Double {
    let asked = needs.reduce(0.0) { $0 + $1.share * Double($1.width * $1.width) }
    guard asked > 0 else { return 1 }
    let sent = needs.reduce(0.0) { sum, need in
        let width = Double(variant(needed: need.width, offered: ladder))
        return sum + need.share * width * width
    }
    return sent / asked
}

/// The ladder of at most `steps` widths that sends the fewest pixels while
/// every need is met. The best widths are always among those needed.
func bestLadder(_ needs: [Need], steps: Int) -> [Int] {
    let sorted = needs.sorted { $0.width < $1.width }
    // best[i]: the cheapest way to serve the i smallest needs with the steps so far
    var best: [(cost: Double, ladder: [Int])?] = [(0, [])] + sorted.map { _ in nil }
    for _ in 0..<max(0, steps) {
        var next = best
        for top in sorted.indices {
            let area = Double(sorted[top].width * sorted[top].width)
            var share = 0.0
            for first in stride(from: top, through: 0, by: -1) {    // this step serves first...top
                share += sorted[first].share
                guard let below = best[first] else { continue }
                let cost = below.cost + share * area
                if cost < next[top + 1]?.cost ?? .infinity {
                    next[top + 1] = (cost, below.ladder + [sorted[top].width])
                }
            }
        }
        best = next
    }
    return best[sorted.count]?.ladder ?? []
}

/// Illustrative: what the marketplace's phones ask for in a week.
let marketNeeds = [
    Need(width: 88, share: 0.04), Need(width: 132, share: 0.10), Need(width: 248, share: 0.10),
    Need(width: 356, share: 0.22), Need(width: 386, share: 0.24), Need(width: 426, share: 0.12),
    Need(width: 750, share: 0.02), Need(width: 828, share: 0.03), Need(width: 1080, share: 0.06),
    Need(width: 1170, share: 0.04), Need(width: 1290, share: 0.02), Need(width: 2000, share: 0.01)]
```

`waste` prices a ladder. `bestLadder` finds the cheapest one with a given number of steps. It rests on one observation: the best widths are always among those needed, because a step placed between two needs could move down to the lower one and still serve everybody it served before. So the sorted needs are cut into groups, each served by its largest member, and the function tries every place for the last cut, building on the best answers for fewer steps.

![A curve that falls steeply from two sizes to four and then flattens: 2.7 pixels sent for each needed with two sizes, 1.46 with three, 1.29 with four, 1.20 with five, 1.08 with seven. The marketplace's own five sizes sit above the curve at 1.52, and an adjusted set of five at 1.27](05-ladder-waste.svg)
<p align="center">Figure 3: More sizes waste less, and the first few do most of the work</p>

With a single size, 2000, the service would send 12.4 pixels for every one needed. Two sizes bring that to 2.7, and from there Figure 3 shows how quickly the gain runs out: the fifth size saves 7 per cent and the eighth 3. Each extra size costs storage and, worse, splits the requests for one photo over more files, so that each is less likely to be waiting in the CDN. Five is a sensible place to stop.

But the marketplace's own five score 1.52, not the 1.20 that is possible. The requests show why. These are six of the twelve widths in `marketNeeds`, whose shares are illustrative.

| Pixels needed | Share of requests | Variant | Pixels sent per pixel needed |
| --- | --- | --- | --- |
| 248 | 10% | 400 | 2.60 |
| 356 | 22% | 400 | 1.26 |
| 386 | 24% | 400 | 1.07 |
| **426** | **12%** | **800** | **3.53** |
| 828 | 3% | 1200 | 2.10 |
| 1290 | 2% | 2000 | 2.40 |

The row in bold is the grid on the widest phones, 430 points across. Its cells need 426 pixels, just miss the 400 variant, and fall through to 800. One request in eight pays three and a half times over. When the ladder was drawn up, no phone in the office was that wide.

There are two ways out. The first is to move the steps: 200, 430, 850, 1300 and 2000 are round numbers near the best five and score 1.27. The second leaves the server alone and changes the question. Let the app accept a variant that is a little too small, say at least 92 per cent of the width needed: `variant(needed: Int(Double(needed) * 0.92), offered: ladder)`. Then 426 pixels can be served by 400, stretched by 6.5 per cent. At three pixels to a point, few people can tell a photo stretched that much from a sharp one, though the same stretch on a screenshot full of text is easy to see. The old ladder with this rule scores 1.11, better than any five sizes can do without it.

The marketplace took the second way. It changed one line in the app, while moving the ladder would have meant making new files for every photo and, for a while, finding none of them in any cache. A later section shows an evening on which somebody forgot that.

## Which kind of file

The same photo can be sent as JPEG, WebP, HEIC or AVIF. Newer formats usually need fewer bytes for the same look, by an amount that depends on your photos: try them on a few hundred of your own before you quote a figure. What decides the matter for an app is which phones can open them.

| Format | Android opens it | iOS opens it | Good for |
| --- | --- | --- | --- |
| JPEG | Every version | Every version | Photos, when anything must be able to open them |
| PNG | Every version | Every version | Screenshots, drawings, flat colour |
| WebP | Since 4.2.1, with transparency | Since 14 | Photos and pictures with transparency |
| HEIC | Since 9, where the device supports it | Since 11 | What recent iPhones save unless told otherwise |
| AVIF | Since 12 | Since 16 | The smallest photos, at more work to decode |

The dates are the platforms' own; look them up again when you choose, along with the share of your users below each line. Two consequences follow. A photo straight from an iPhone may be HEIC, which some older Android phones cannot open, so the service must convert what sellers upload rather than pass it on. And the app has to say which formats it can take. A web browser does that in a request header, and a CDN then has to keep separate copies for different headers under one address, which is easy to get wrong. An app knows its own version and system, so it can simply ask for the file by name: `/p/9f3c2a/400.avif`. One address, one set of bytes, for ever.

A newer format does nothing for memory. A 400 × 400 picture is 640 KB once decoded, whatever it was wrapped in.

## Three places to look

1. **Memory,** for pictures that were on screen a moment ago. Instant.
2. **Disk,** for pictures seen earlier. A few milliseconds, off the main thread.
3. **The network,** when neither has it.

![A picture request checks the memory cache first, in under a millisecond, then the disk cache, in a few milliseconds, then the network, in hundreds of milliseconds. A picture from the network is stored on disk and in memory on the way back](05-image-pipeline.svg)
<p align="center">Figure 4: Each place is slower and larger than the one before</p>

Figure 4 shows the order. The numbers explain why the order matters. A picture in memory is already decoded and can be drawn in the current frame. A picture on disk must be read and decoded, a few milliseconds for a 400-pixel JPEG, which must happen off the main thread or the frame is missed. A picture from the network costs a round trip and the download, from 100 ms on good Wi-Fi to several seconds on a weak signal.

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

This version searches for the oldest entry each time, which is fine for a few hundred pictures.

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

How big should the limit be? Counting the rows that are partly visible, the grid shows about 7 rows of 3 cells: 21 pictures of 640 KB each, or 13.4 MB. A 50 MB limit holds about 78 grid pictures, nearly four screens, so scrolling back a little is instant. Depending on the phone, the system may stop an app somewhere between a few hundred megabytes and a couple of gigabytes, and pictures are not the only thing in memory, so a cache of a few tens of megabytes is a sensible start. Measure on the oldest phone you support.

When memory runs short, or the person leaves the app, let most of the cache go: an app that gives memory back is less likely to be removed in the background. The two systems say so differently. iOS sends a warning while the app is in use, and `NSCache`, its ready-made cache, also drops entries on its own. Android since version 14 no longer sends most of its old warnings to running apps; what remains is a call when the app's screens are hidden and another when it is in the background. An app that waits for a warning there may never hear one, so cut the cache down when the screens go away. A later section, on leaving the app and coming back, says how far.

Searching all entries for the oldest costs one comparison per entry. For 100 entries that is a few microseconds, which is nothing. A cache of many thousands of small entries would want the usual faster design, a dictionary plus a doubly linked list kept in order of use, so the oldest is always at one end and every operation takes constant time. Exercise 12 builds it.

### The disk cache

The disk cache keeps compressed files, which are ten to fifty times smaller than their bitmaps, so it can hold far more: 200 MB holds about 4,000 grid pictures at 50 KB each. It lives in the cache folder, which the system may empty when storage is low, as Chapter 1 described, so the code must treat a missing file as normal. It needs its own limit and the same least-recently-used rule, or it grows until the person deletes the app to free space.

The *key* matters more than it seems. It must include the size variant: the 400-pixel and 1200-pixel versions of one photo are different files. And it is far simpler if a picture's address never changes its content. If the marketplace names each file by a hash of its contents, such as `/p/9f3c2a/400.jpg`, then a seller who replaces a photo creates a new address, and nothing cached is ever wrong. The cache never needs to ask the server whether a picture has changed, and the server can tell every cache, on phones and in the CDN, to keep the file for a year. In HTTP this is written `Cache-Control: max-age=31536000, immutable`; the last word tells a client not to check for changes even when the person asks for a refresh.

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

## What the memory limit buys

Fifty megabytes was "a sensible start". What would 30 have cost, or 100 gained? A cache is worth what it saves, and that depends on how people move through the list, so the experiment needs somebody to scroll. This one looks through the grid as people do: a run of rows down, sometimes a shorter run back up for another look. Its random numbers come from a seed, so that a run can be repeated.

```swift
/// Repeatable random numbers: the same seed always gives the same run.
struct SeededRandom: RandomNumberGenerator {
    private var state: UInt64
    init(_ seed: Int) { state = UInt64(truncatingIfNeeded: seed) }

    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}
```

```swift
/// The rows at the top of the screen as somebody looks through the grid: down
/// a good way, then often back up for another look at something.
func browsing(steps: Int, seed: Int) -> [Int] {
    var random = SeededRandom(seed)
    var top = 0, path = [0]
    while path.count < steps {
        let back = Double.random(in: 0..<1, using: &random) < 0.4
        let rows = Int(-log(1 - Double.random(in: 0..<1, using: &random)) * (back ? 8 : 14)) + 1
        for _ in 0..<rows {
            top = max(0, top + (back ? -1 : 1))
            path.append(top)
        }
    }
    return path
}

/// The share of newly appearing pictures that a memory cache still holds.
func foundInMemory(limit: Int, path: [Int]) -> Double {
    var cache = ByteLimitedCache<Bool>(limit: limit)
    var asked = 0, found = 0
    var onScreen: Set<Int> = []
    for top in path {
        let visible = Set((top * 3)..<((top + 7) * 3))          // seven rows of three
        for picture in visible.sorted() {
            let held = cache.get(String(picture)) != nil        // being shown counts as use
            if !held { cache.put(String(picture), true, bytes: 640_000) }
            guard !onScreen.contains(picture) else { continue }
            asked += 1
            if held { found += 1 }
        }
        onScreen = visible
    }
    return Double(found) / Double(asked)
}
```

`foundInMemory` walks the path a row at a time. Each time a picture comes into view, it asks whether the cache still has it.

![The share of newly appearing pictures found in memory against the limit. It is zero up to 15 MB, 17 per cent at 24 MB, 40 per cent at 50 MB, 52 per cent at 100 MB, and only 56 per cent at 200 MB](05-memory-curve.svg)
<p align="center">Figure 5: The value of a memory cache for somebody who browses down and back, averaged over twenty simulated people</p>

Three things in Figure 5 are worth carrying into a design. Below one screenful, 13.4 MB, the cache is worth nothing: each row that comes back into view finds that its pictures have just been pushed out by the ones that replaced it. The steep part lies between one and four screens. And the curve never reaches 100, because the first sight of any picture is a miss whatever the limit; this person sees something new nearly half of the time.

So is 50 MB right? Google's guidance for Android is stricter: about two windows' worth of pixels, or a fifth of the memory the system allows the app, whichever is less, on the grounds that a larger cache seldom shortens the wait, even for the slowest tenth of pictures. Two windows of 1170 × 2532 pixels at 4 bytes are 24 MB, where the simulation finds 17 per cent. The two are measuring different things. A miss in memory is usually a hit on disk, 2 to 10 ms away, and a row fetched slightly ahead hides that completely. Memory saves decoding work and battery; prefetching, later in this chapter, hides the wait. The marketplace keeps 50 MB on iOS, follows the two-window rule on Android, and compares the two in its measurements after launch.

There is a trap in counting. A picture on the screen is held by its row as well as by the cache. When the cache drops it, no memory comes back until the row lets go too. So the app's real use is the limit *plus* whatever is on the screen and no longer in the cache, and an app whose views hold on to pictures long after they scroll away can sit far above its limit while the cache reports perfect order.

### When the oldest is the one you need next

Least recently used is a guess about the future: what was used long ago will not be wanted soon. For scrolling back and forth it is a good guess. For a loop it is the worst one possible. The marketplace once had a strip of 12 banners at the top that turned for ever, and a small cache of its own for them.

```swift
/// A row of banners that turns for ever: the share of showings found in a
/// cache that has room for `room` of them.
func foundInLoop(banners: Int, room: Int, rounds: Int) -> Double {
    guard banners > 0, rounds > 0 else { return 0 }
    var cache = ByteLimitedCache<Bool>(limit: room)
    var found = 0
    for showing in 0..<(banners * rounds) {
        let key = "banner \(showing % banners)"
        if cache.get(key) != nil { found += 1 } else { cache.put(key, true, bytes: 1) }
    }
    return Double(found) / Double(banners * rounds)
}
```

With room for all 12, 99 per cent of showings come from memory. With room for 11, *none* do. Each banner is dropped just before its turn comes round, because it is by then the one unused for longest. A cache one picture too small is as useless as no cache, and costs more. If something loops, give it room for the whole loop or do not cache it.

### Two budgets instead of one

The listing page breaks the grid's cache in a different way. A person looks through the grid, opens a bookcase and swipes through its photos, each 1200 × 900 and 4.3 MB decoded. After eight photos, 34.6 MB of the 50 have gone to one listing, and of the 78 grid pictures 24 remain: the 21 on the screen and three more. After nine, 17 are left. The person goes back, and pictures they saw ten seconds ago fade in again.

Nothing is wrong with the rule. The two kinds of picture simply have different futures. A large photo is worth keeping for the seconds in which somebody might swipe back to it. Grid pictures are worth keeping for the whole visit. So the marketplace splits the budget: 36 MB for pictures up to 400 pixels wide, which is 56 of them, and 14 MB for larger ones, which is three, enough for the photo on show and one on either side. The total is the same, and the page can no longer empty the grid.

Watch for the opposite mistake too. If one part of the app uses an image library and another part uses a different one, or creates its own loader, there are two caches whose authors each believed they had the whole budget.

## A file you can trust

A picture in the disk cache may be read a thousand times, months after it was written, by a version of the app that did not exist when it was stored. Some care at the moment of writing pays for itself.

**Write under another name.** If the app is stopped halfway through writing `9f3c2a-400.jpg`, half a picture is left behind under a perfectly good name. Decoders are forgiving: many will show the top of the photo and fill the rest with grey. Write to a temporary name and rename the file once it is complete, as Chapter 1 did with settings, so that a name in the cache always means a whole file. The first of the incidents later in the chapter is what happens otherwise.

**Check on the way in.** Before renaming, compare the number of bytes with the length the server announced. The marketplace's service also sends a hash of each variant with its address, so the app can check the content itself. (The hash in the address is that of the seller's original, and cannot vouch for a resized copy.)

**Treat a bad file as a missing one.** If decoding fails, delete the file and download it again, once. Without the word "once", a picture that is broken on the server becomes a download that repeats for ever.

**Keep your own record of use.** The plan is to drop the files used longest ago, but file systems often record the time of the last read lazily or not at all. Keep a small table with each file's name, size and last use, and update it in batches, since a write to disk for every picture shown would cost more than it saves. When the total passes 200 MB, trim to 150 in one go, in the background, rather than deleting one file for each new one.

**Decide who owns the pictures.** Photos in listings are public. Photos sent in a chat are not. The marketplace keeps the second kind in a separate folder for each account, outside the shared cache, and deletes the folder when the person signs out.

One more check is worth a minute. The platforms' network layers can keep a disk cache of their own. If yours does and you add another, each picture is stored twice and the person pays with storage for a mistake in configuration. Keep one, and turn the other off for pictures.

## The answer after goodbye

The loader's `cancel` stops a download, and the code then assumes it will hear no more from it. Real network layers make no such promise. On iOS, cancelling a URL session task ends with a call to its delegate that reports an error, with a code meaning "cancelled"; Apple's documentation adds that other messages may arrive before the cancellation is acknowledged. In Kotlin, cancelling a coroutine throws an exception inside it, and a `catch` that catches everything treats it as a failure like any other.

![Timeline: a row asks for a picture and download 1 starts; the row cancels; the row asks again and download 2 starts; then download 1 reports late that it was cancelled, and the loader passes this to the row as a failure, so it shows could not load; download 2 arrives and nobody is waiting](05-late-goodbye.svg)
<p align="center">Figure 6: The end of the first download is taken for the end of the second</p>

Figure 6 shows what that does. The person scrolls a listing off the screen and back within a fraction of a second. The first download is cancelled and a second one starts, under the same key. Then the first one's farewell arrives. The loader knows only the key, finds a caller waiting for it, and reports a failure. The picture that arrives a second later goes into memory, where nobody is waiting. On the screen is "Could not load", for a photo that loaded.

This is a different bug from the wrong face, and the check in the row does not catch it, since the key is right. The remedy is to make each download answer for itself alone.

```swift
/// Wraps a download so that it answers at most once, and never after it has
/// been stopped, whatever the network layer beneath it does.
func quietOnceStopped(_ download: @escaping PictureLoader.Download) -> PictureLoader.Download {
    return { key, answer in
        var over = false
        let stop = download(key) { picture in
            guard !over else { return }
            over = true
            answer(picture)
        }
        return { over = true; stop() }
    }
}
```

Wrap the real download in `quietOnceStopped` before giving it to the loader, and the loader's assumption becomes true. The variable `over` belongs to one download, so an old one cannot speak for a new one. The wrapper also refuses second answers, which some libraries give when a transfer fails after it has succeeded.

Whenever code says "stop", ask what can still arrive afterwards. The answer is nearly always "something".

## Taking turns on a slow line

The screen opens and needs 21 pictures. How many should the app ask for at once? All of them is the obvious answer, and on a fast line it is a good one. To see what happens on a slower line, here is a model of one: a connection with a fixed speed, a wait of one round trip before each download's first byte, and a rule that the downloads in progress share the speed equally.

```swift
/// A connection shared by several downloads. Each waits one round trip for its
/// first byte, and those that are receiving share the line equally.
struct SharedLine {
    let bytesPerSecond: Double
    let roundTrip: Double
    let together: Int                           // how many may run at once
    var queue: [(key: Int, bytes: Double)] = [] // first to go, first in the list
    private(set) var running: [(key: Int, wait: Double, bytes: Double)] = []

    init(bytesPerSecond: Double, roundTrip: Double, together: Int) {
        (self.bytesPerSecond, self.roundTrip, self.together) = (max(1, bytesPerSecond), roundTrip, max(1, together))
    }

    var keys: Set<Int> { Set(queue.map(\.key)).union(running.map(\.key)) }

    mutating func stop(_ key: Int) {
        queue.removeAll { $0.key == key }
        running.removeAll { $0.key == key }
    }

    /// Lets a little time pass, and returns the downloads that finished in it.
    mutating func advance(_ seconds: Double) -> [Int] {
        while running.count < together, !queue.isEmpty {
            let next = queue.removeFirst()
            running.append((next.key, roundTrip, next.bytes))
        }
        let share = bytesPerSecond * seconds / Double(max(1, running.count { $0.wait <= 0 }))
        for i in running.indices {
            if running[i].wait > 0 { running[i].wait -= seconds } else { running[i].bytes -= share }
        }
        let done = running.filter { $0.bytes <= 0 }.map(\.key)
        running.removeAll { $0.bytes <= 0 }
        return done
    }
}

/// When each of `count` equal pictures is complete, in seconds.
func arrivalTimes(count: Int, bytes: Double, line: SharedLine) -> [Double] {
    var line = line
    line.queue = (0..<count).map { ($0, bytes) }
    var times: [Double] = [], step = 0
    while times.count < count {
        step += 1
        times += line.advance(0.001).map { _ in Double(step) / 1000 }
    }
    return times
}
```

Twenty-one pictures of 50 KB over 5 Mbit/s with a round trip of 0.2 s:

![Four rows of marks showing when each of 21 pictures is complete. One at a time: evenly spaced from 0.3 to 5.9 seconds, average 3.1. Four at a time: groups from 0.5 to 2.9 seconds, average 1.6. Eight at a time: three groups, average 1.5. All at once: every picture at 1.9 seconds](05-turns.svg)
<p align="center">Figure 7: The same 21 pictures over the same line, taking turns in four ways</p>

One at a time, the first picture is there after 0.28 s, but every picture pays for its own round trip and the last takes 5.9 s. All at once, the round trip is paid only once and everything is complete after 1.9 s. Until then the person sees nothing at all, because 21 downloads crawled forward together. Eight at a time gives the best average, 1.5 s, and four is close behind with a first picture after half a second.

On a slow line the difference is harsher. At 1 Mbit/s, all at once means 21 grey squares for 8.6 seconds. Four at a time fills four squares after 1.8 seconds and the last after 9.6. The total is a second longer, and it feels far quicker, because the page visibly gets somewhere. At 20 Mbit/s, eight at a time has the screen full after 1.0 s and all at once after 0.6, and few people will notice either. So the marketplace allows six downloads at a time on ordinary connections and four when the signal is weak.

The limit has a second benefit that matters more than the first. A request that has not been sent can still be changed. If all 21 are on the line and the person scrolls, the new pictures join a crowd. If four are on the line and 17 wait in the app's own queue, the app can put them in a new order for nothing: what is on the screen first, the photo somebody has just tapped before that, pictures fetched ahead last. Modern HTTP connections can carry many requests side by side and let the app state priorities, as Chapter 3 explains, but a server's queue takes a round trip to rearrange and your own takes none.

There is a detail in the order too. For the visible pictures, first asked is first served, so the screen fills from the top. For pictures that somebody is scrolling towards, the newest request deserves to go first, since the oldest is the likeliest to be gone from the screen by the time it arrives.

### The second queue

Once a picture has arrived it must be decoded, and there is a second line to stand in. It is tempting to decode everything at the same time on as many threads as the system will give. Both platforms advise against it: Google's guide suggests a limit of about two decodes at once, and Apple's documentation warns that decoding a collection's pictures on a concurrent queue can demand too many threads, and recommends a serial one.

Memory is the other reason. In the measurements at the start of the chapter, decoding a large photo to 2000 × 1500 added 40 MB at its peak, more than three times the 12 MB of the result. One such decode is harmless. When a seller picks eight photos and the app prepares all of them at once, the peak is 320 MB, and the app may be gone before the first thumbnail appears. Two at a time need 80 MB. They take longer, about half a second in all at the laptop's speed, in front of somebody who can see the photos appear in pairs.

So the app has two short queues, one for the network and one for decoding, and the same order of importance in both. A picture whose row has gone should leave the second queue as well. If it has been downloaded but not yet decoded, write the file to disk, since the bytes are paid for, and skip the decoding, since nobody will see it.

## The wrong face

Lists reuse their rows. A row starts loading Ana's photo, scrolls away and is reused for Ben. Then Ana's photo arrives and appears next to Ben's name. Before showing a picture, check that the row still wants it, and cancel the request when the row is reused.

![A timeline for one reused row: it shows Ana and asks for her photo; the person scrolls; the row is reused for Ben and asks for his photo; Ana's photo arrives late and is thrown away because the row now wants Ben's; then Ben's arrives and is shown](05-wrong-face.svg)
<p align="center">Figure 8: One row, two people, and the answer that arrived too late</p>

A list of 10,000 listings does not create 10,000 rows. It creates enough to fill the screen and a little more, perhaps 12, and as one scrolls off the top it is reused at the bottom for the next item. This is what makes long lists cheap, and it is also the source of the bug in Figure 8. The row's identity on screen changes; the request it started does not.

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

## A small picture first

Somebody taps a bookcase in the grid. The listing page wants the 1200 variant, which will take a second and a half on a weak signal. But the 400 variant of the same photo is in memory: it was on the screen when the finger came down. Shown at once in the large space, it is blurred, and it is still a bookcase. When the large one arrives it takes the small one's place, and the photo seems to come into focus.

```swift
/// The variant to show while the right one is on its way: the smallest held
/// that is big enough, or else the largest that is not.
func standIn(needed: Int, held: [Int]) -> Int? {
    held.filter { $0 >= needed }.min() ?? held.max()
}

/// One photo on the listing page, which only ever gets sharper.
struct Sharpening {
    private(set) var shown: Picture?

    /// Takes a picture that has arrived. False if a better one is up already.
    mutating func offer(_ picture: Picture) -> Bool {
        if let shown, shown.size.width >= picture.size.width { return false }
        shown = picture
        return true
    }
}
```

`standIn` picks what to show from the variants already held. If anything large enough is there, the smallest such is best, and no download is needed. Otherwise the largest of the small ones is the closest to the real thing.

`Sharpening` guards against a race that is easy to miss, because it needs a page opened without the grid, say from a link that Ana sent to Ben. Nothing is held, so the page asks for the 400 variant and the 1200 variant together, and shows whichever comes first until the other arrives.

| Time | Event | Without the check | With it |
| --- | --- | --- | --- |
| 0 ms | Both variants are asked for | Placeholder | Placeholder |
| 900 ms | The 400 variant loses a packet and stalls | Placeholder | Placeholder |
| 1400 ms | The 1200 variant arrives | Sharp | Sharp |
| 1900 ms | The 400 variant arrives | Blurred, and stays so | Sharp; the late one is refused |

A page that goes from sharp to blurred, and only sometimes, only on bad networks, is a hard thing to reproduce. A rule that a photo only ever gains pixels makes it impossible.

One detail decides whether the change looks like focusing or like a jump. The grid's picture was cut square from the middle of the photo, while the page shows the whole 4:3 photo. Stretch the square over the full width and everything in it moves when the real photo comes. Put it where it belongs instead: the middle square of a 4:3 photo covers the full height and the middle three quarters of the width. The strips on either side show the placeholder for a second, and then nothing moves at all.

## Smooth scrolling

- Keep a space of the right size while a picture loads, so that nothing jumps.
- Decode pictures and format dates away from the main thread.
- Load a little ahead in the direction of travel, and stop if the person scrolls fast.
- Draw rows only as they appear, not all ten thousand at once.

Chapter 1 set the budget: about 16.7 ms per frame at 60 Hz and 8.3 ms at 120 Hz, for everything the main thread does. A new row appearing must fit its work into that, alongside the scrolling itself.

**Space of the right size.** In the square grid every cell has the same shape, so this is automatic. On the listing page, photos are 4:3, 3:4 or square, and if the app learns the shape only when the picture arrives, the text below jumps down as each one loads. So the server sends each photo's width and height, or its *aspect ratio* (width divided by height), with the listing. The app reserves exactly the right space and fills it with a placeholder. A placeholder in the photo's main colour, sent as one more field, looks far calmer than a grey box.

A row whose height is zero until its picture arrives does worse than jump. The list sees room for hundreds of such rows on one screen and creates them all, each asking for its picture. Android's guide to its lazy lists warns against exactly this.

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
<p align="center">Figure 9: Fetch ahead in the direction of travel; cancel guesses that are no longer useful</p>

Trace it on a grid of 40 rows, with rows 10 to 16 on screen as in Figure 9. Scrolling down at 6 rows a second, `update` asks for rows 17 to 25, the nine below the screen, and starts all nine. A moment later the screen shows 12 to 18: rows 17 and 18 are now on screen and are loaded as visible rows, rows 19 to 25 are already requested, so only 26 and 27 start. Then the person flicks back up at 8 rows a second, with 12 to 18 on screen: the wanted rows become 11 down to 3, all nine start, and the old guesses, 19 to 27, are cancelled. Finally a fling at 60 rows a second: nothing is wanted, and every outstanding guess is cancelled. Rows that became visible are never cancelled by the prefetcher, because they now belong to the rows on screen.

Each row number here stands for a grid row of three pictures, so "start" means three calls to the loader. List views on both platforms have hooks for rows that are about to appear, so in an app the prefetcher's real job is deciding distance and speed. Treat those hooks as hints: Apple's documentation says that its prefetching call is not necessarily made for every cell, so a row must still be able to load its own picture when it appears.

**Draw only what is visible.** Keeping data for 10,000 listings in memory is cheap, perhaps 200 bytes each, 2 MB in all. Creating views for them is not. The platform's list views create rows only for what is on screen and reuse them, which is why the wrong-face check exists. The design consequence is that a row must be fully described by its data: anything it remembers from its previous item is a bug waiting to show.

**Update by identity.** When new listings arrive, or one is sold, the list should change only where it changed. If the app replaces the whole list, the scroll position jumps and every row reloads its picture. Give each listing a stable id and let the platform work out what was inserted, deleted or moved, so it can animate only those rows. Chapter 3's cursors already give each item a stable place; ids give it a stable identity.

## The list knows where it will stop

A fling looks like a mystery to the code that loads pictures: rows rush past, and at some point they stop. It is no mystery to the scroll view. When the finger lifts, the list has a position and a speed, and from then on it slows down by a fixed rule. On iOS the speed is multiplied by 0.998 every millisecond, unless the app chooses a quicker stop of 0.99. So the resting place is settled at the very moment the finger leaves the glass.

```swift
/// A list that coasts to a stop after the finger lifts. Every millisecond the
/// speed is multiplied by `keep`, which is 0.998 for an ordinary iOS scroll view.
struct Coast {
    let from: Double                // points
    let speed: Double               // points per millisecond as the finger lifts
    var keep = 0.998

    private var fade: Double { -log(keep) }

    /// Where it will stop. Known at the moment the finger lifts.
    var landing: Double { from + speed / fade }

    func position(at ms: Double) -> Double { from + speed / fade * (1 - exp(-fade * ms)) }
    func speed(at ms: Double) -> Double { speed * exp(-fade * ms) }

    /// When the list is slower than `limit`, in milliseconds.
    func slows(to limit: Double) -> Double { max(0, log(abs(speed) / limit) / fade) }
}
```

The distance is the sum of a speed that shrinks by the same factor each millisecond, which is the speed divided by $-\ln(\text{keep})$. For 0.998 that is about 500 times the speed in points per millisecond. A fling of 60 rows a second, with rows 130.7 points apart, is 7.84 points per millisecond, so the list will travel 3,917 points, which is 30 rows. It drops below 6 rows a second after 1.15 seconds, and creeps the last few points for another two. With 0.99 the same fling would cover 6 rows.

![A curve of rows against time. The band of rows on the screen sweeps from 0 to 30 in the first second and a half and then flattens out. A bar along the bottom marks the seven rows where it will stop, asked for at time zero](05-landing.svg)
<p align="center">Figure 10: The rows on the screen during a fling, and the rows that can be fetched for its end</p>

Figure 10 shows what that knowledge is worth. The rows that will fill the screen at the end are known more than three seconds before the list is still. If they are fetched first, before anything that merely flies by, the person may land on a finished screen.

The next listing puts four policies through the same fling. To keep it short, a row's three pictures travel as one download of 150 KB, four downloads run at a time, and the round trip is 0.2 s.

```swift
enum FetchRule: CaseIterable {
    case asTheyAppear           // ask for each row as it appears, never cancel
    case cancelWhenGone         // the same, but stop what has left the screen
    case aheadBySpeed           // and look ahead with `Prefetcher`
    case landingFirst           // ask for the rows where the list will stop, before any other
}

struct FlingResult: Equatable {
    var untilFull = 0.0         // seconds from standing still to a full screen
    var grey = 0.0              // row-seconds of placeholder on the screen
    var fetched = 0             // rows downloaded to the end
}

/// One fling through a grid of 400 rows. A row is three pictures, 150 KB, and
/// is 130.7 points high; seven rows are on the screen at once.
func fling(_ rule: FetchRule, rowsPerSecond: Double, line: SharedLine) -> FlingResult {
    let height = 130.7, frame = 1.0 / 60, count = 400
    let coast = Coast(from: 100 * height, speed: rowsPerSecond * height / 1000)
    let still = coast.slows(to: 0.01) / 1000                // too slow for anybody to see
    func topRow(_ place: Double) -> Int { max(0, min(count - 7, Int(place / height))) }
    let landing = topRow(coast.landing), landingRows = landing...(landing + 6)
    var line = line, prefetcher = Prefetcher()
    var held = Set(100...106), result = FlingResult(), time = 0.0
    while true {
        let moving = time < still
        let top = moving ? topRow(coast.position(at: time * 1000)) : landing
        let visible = top...(top + 6), speed = moving ? coast.speed(at: time * 1000) * 1000 / height : 0
        var wanted = Array(visible)                         // in order of importance
        switch rule {
        case .asTheyAppear, .cancelWhenGone: break
        case .aheadBySpeed:
            _ = prefetcher.update(visible: visible, count: count, rowsPerSecond: speed)
            wanted += prefetcher.requested.sorted()
        case .landingFirst:
            wanted = landingRows.allSatisfy(held.contains) ? wanted : Array(landingRows)
        }
        let known = line.keys
        if rule == .asTheyAppear {
            line.queue += wanted.filter { !known.contains($0) && !held.contains($0) }.map { ($0, 150_000) }
        } else {
            for key in known where !wanted.contains(key) { line.stop(key) }
            let running = Set(line.running.map(\.key))
            line.queue = wanted.filter { !running.contains($0) && !held.contains($0) }.map { ($0, 150_000) }
        }
        let arrived = line.advance(frame)
        held.formUnion(arrived)
        result.fetched += arrived.count
        let missing = visible.filter { !held.contains($0) }.count
        result.grey += Double(missing) * frame
        time += frame
        if !moving && missing == 0 { break }
    }
    result.untilFull = time - still
    return result
}
```

| Policy | Wait at 1 Mbit/s | At 3 Mbit/s | At 10 Mbit/s | Rows downloaded |
| --- | --- | --- | --- | --- |
| Ask as rows appear, never cancel | 32.0 s | 8.9 s | 1.0 s | 29 |
| Cancel what has left the screen | 6.5 s | 0.9 s | none | 7 to 9 |
| And look ahead by speed | 7.7 s | 1.3 s | none | 7 to 18 |
| Landing rows first | 5.5 s | none | none | 7 to 8 |

The wait is counted from the moment the list stands still to the moment all seven rows are complete. The first line is what an app does when it has never thought about flings: 29 rows are downloaded, 22 of them for nobody, and on a weak signal the person looks at grey squares for half a minute. Cancelling is worth more than everything else together.

The third line is less expected. On a slow connection, looking ahead made things *worse* than cancelling alone. As the list slows past 40 rows a second, the prefetcher starts asking for the nine rows ahead. They are soon behind, and the line has been busy with them. Prefetching spends spare capacity, and during a fling on a slow line there is none to spare.

The last line uses the same line speed and downloads the fewest rows. At 3 Mbit/s the screen is complete at the moment the list stops.

In an app, do not compute the landing yourself; the numbers belong to the platform and may change. On iOS, `scrollViewWillEndDragging` reports where the list is going to stop, and even lets the app move that place, for example to the start of a row. On Android, `OverScroller` offers `getFinalY()` for a fling. The same trick applies to jumps that are not flings: a tap that sends the list to its top, or "show on the list" from a map, has a destination known in advance. And if a finger comes down in the middle of a fling, the destination is void; go back to the rows on the screen.

## Rows of unknown height

Every row of the grid is 130.7 points high. The page of reviews about a seller is another matter: some are "Great, thanks", some have three paragraphs and a photo. A row's height is known only after its text has been laid out, and laying out 2,000 reviews before showing the first is out of the question. So the list works with *estimates*, and corrects each one when its row is about to appear.

Two questions then have to be answered in every frame: how far from the top is row 1,500, and which row is 180,000 points down? Adding up 1,500 heights each time would do, at 1,500 additions per question. Keeping a table of running totals answers at once, but correcting one height then changes every total after it. There is a structure between the two that does both jobs in a few steps.

```swift
/// The heights of all rows, with the top of any row and the row at any place
/// found in a few steps. Each entry of `sums` covers a block of rows, in blocks
/// of 1, 2, 4, 8 and so on (a Fenwick tree).
struct RowHeights {
    private(set) var heights: [Double]
    private var sums: [Double]
    private(set) var steps = 0          // additions made, for the comparison below

    init(count: Int, estimate: Double) {
        heights = Array(repeating: estimate, count: count)
        sums = [0] + (1...max(1, count)).map { estimate * Double($0 & -$0) }
    }

    /// Replaces an estimate by the height the row turned out to have.
    mutating func measure(_ row: Int, _ height: Double) {
        let change = height - heights[row]
        heights[row] = height
        var i = row + 1
        while i <= heights.count { sums[i] += change; i += i & -i; steps += 1 }
    }

    /// The distance from the top of the list to the top of `row`.
    func top(of row: Int) -> Double {
        var i = row, total = 0.0
        while i > 0 { total += sums[i]; i -= i & -i }
        return total
    }

    /// The row that covers a place in the list, or the last row beyond its end.
    func row(at place: Double) -> Int {
        var row = 0, left = place, block = 1
        while block * 2 <= heights.count { block *= 2 }
        while block > 0 {
            if row + block <= heights.count, sums[row + block] <= left {
                row += block
                left -= sums[row]
            }
            block /= 2
        }
        return min(row, max(0, heights.count - 1))
    }
}
```

`sums` holds totals of blocks, and the block that ends at position `i` is as long as the lowest set bit of `i`: 1, 2, 4, 8 rows and so on. The top of row 13 is then the sum of three blocks, rows 0–7, 8–11 and 12, because 13 is 8 + 4 + 1. A correction touches only the blocks that contain the row. Correcting all 10,000 rows of a long list one after another took 71,728 additions, about 7 for each; with a plain table of running totals it would have been 50 million.

The estimates cause a second problem, and this one can be seen. Ben is reading reviews from the bottom of the list upwards. Review 87, just above the screen, was estimated at 45 points and turns out to need 95. If the list keeps its distance from the top, everything below review 87 moves down by 50 points, under Ben's eyes.

![Three columns of reviews with a frame showing the screen. Before: reviews 88 and 89 fill the frame. With the distance kept: review 87 has grown and pushed 88 and 89 down by 50 points. With the row kept: 87 has grown upwards, out of the frame, and 88 and 89 have not moved](05-anchor.svg)
<p align="center">Figure 11: A row above the screen turns out taller than it was estimated</p>

The way out is to stop thinking of the position as a distance. Remember a row and how far it is from the edge of the screen; after any change above it, work out the distance again.

```swift
/// The place of a list on the screen, said in a way that survives changes
/// above it: a row, and how far its top is above the edge of the screen.
struct Anchor: Equatable {
    let row: Int
    let hidden: Double

    init(scrolledTo place: Double, in heights: RowHeights) {
        row = heights.row(at: place)
        hidden = place - heights.top(of: row)
    }

    func place(in heights: RowHeights) -> Double { heights.top(of: row) + hidden }
}

/// A person jumps to review 1,500 of 2,000 and scrolls up 3,000 points. Rows
/// above were only estimated and are measured as they appear. Returns how far,
/// in points, the reviews jump under the finger, added up.
func jumping(estimate: Double, anchored: Bool, seed: Int) -> Double {
    var random = SeededRandom(seed), heights = RowHeights(count: 2000, estimate: estimate)
    let real = (0..<2000).map { _ in Double(Int.random(in: 60...340, using: &random)) }
    var place = heights.top(of: 1500), measured = 1500, jumps = 0.0
    for _ in 0..<300 {
        place -= 10
        while measured > 0, heights.top(of: measured) > place {
            measured -= 1
            let anchor = Anchor(scrolledTo: heights.top(of: measured + 1), in: heights)
            let before = heights.top(of: measured + 1) - place      // where row measured + 1 is drawn
            heights.measure(measured, real[measured])
            if anchored { place = anchor.place(in: heights) - before }
            jumps += abs(heights.top(of: measured + 1) - place - before)
        }
    }
    return jumps
}
```

`jumping` plays Ben's scroll upwards from review 1,500, 3,000 points at 10 points a frame, over reviews between 60 and 340 points high. With an estimate of 120 the text is thrown about by 2,624 points altogether, nearly as far as he scrolled. With an estimate of 200, exactly the average, it is still 994: a good guess for the average row is wrong for almost every single one. With the anchor it is zero for both.

How much of this do the platforms do? Compose's lazy lists keep the first visible item in its place when items are added or removed above it, provided each item has a key. An iOS scroll view stores its position as a distance from the start of the content, so if your code adds something above, add the same height to the offset in the same update. Older messages loaded into the top of a conversation are the usual case, and they need testing on both systems.

New rows at the top deserve a decision of their own. If Ana is at the top of the grid when three listings are published nearby, let them slide in. If she is forty rows down, keep her place and show a small "3 new" at the top that takes her there when she asks.

## What changed in the list

"Update by identity" said that the platform works out what was inserted, deleted or moved. It is worth knowing how, because the way decides what you must provide and what goes wrong.

Compare position by position and the result is useless. A seller renews the 31st of 40 listings and it goes to the top: 31 positions now hold something else, so 31 rows are rebuilt and 93 pictures asked for again. By identity, one listing moved.

```swift
/// How one list becomes another: what to take out, what to put in, and what to
/// carry to a new place. Everything else stays where it is.
struct ListChanges: Equatable {
    var removed: [String] = []
    var inserted: [String] = []
    var moved: [String] = []
    var count: Int { removed.count + inserted.count + moved.count }
}

/// The fewest changes that turn `old` into `new`, or nil if an id occurs twice.
func changes(from old: [String], to new: [String]) -> ListChanges? {
    let place = Dictionary(old.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })
    let wanted = Set(new)
    guard place.count == old.count, wanted.count == new.count else { return nil }

    // The longest run of ids that are in the same order in both lists can stay.
    let kept = new.filter { place[$0] != nil }
    var ends: [Int] = []                            // ends[k]: the id ending the best run of k + 1
    var before = Array(repeating: -1, count: kept.count)
    for (i, id) in kept.enumerated() {
        var low = 0, high = ends.count
        while low < high {
            let middle = (low + high) / 2
            if place[kept[ends[middle]]]! < place[id]! { low = middle + 1 } else { high = middle }
        }
        if low > 0 { before[i] = ends[low - 1] }
        if low == ends.count { ends.append(i) } else { ends[low] = i }
    }
    var staying: Set<String> = [], i = ends.last ?? -1
    while i >= 0 { staying.insert(kept[i]); i = before[i] }

    return ListChanges(removed: old.filter { !wanted.contains($0) },
                       inserted: new.filter { place[$0] == nil },
                       moved: kept.filter { !staying.contains($0) })
}
```

Removals and insertions are simple questions of membership. The interesting part is the moves. Of the listings present in both lists, as many as possible should stay where they are, and those that stay must be in the same order before and after. So the function looks for the longest run of listings whose order has not changed, and moves only the others.

![Two columns, before and after. Lamp, bike and stool are joined by solid lines that do not cross each other. Desk and rug are joined by dashed lines that cross the others: they are the two that move. Cot is taken out and vase is put in](05-staying-rows.svg)
<p align="center">Figure 12: Solid lines never cross, and the function finds as many of them as it can</p>

Finding that run is a classic problem with a neat solution. Walk through the kept listings in their new order, holding for each length the run that ends earliest in the old list; each listing either extends the longest run or gives a shorter one a better end. With a binary search for the right place, it takes about $n \log n$ steps. Android's `DiffUtil` uses a different method, Myers' algorithm, whose cost grows with the number of differences, and offers to look for moves as an extra step that you can turn off for lists that never reorder. Its documentation advises running it on a background thread for long lists.

Three practical points follow.

**Ids must be unique.** Given a repeated id the function returns `nil`; Apple's snapshot type and Compose's keys require unique ids too. Repeats usually come from the data: two pages that overlap because something was inserted between the requests, as in Chapter 3. Remove them where pages are joined, not in the screen.

**Changed is not the same as replaced.** When a seller lowers a price, the listing has the same id and different content. Neither list of ids shows it. Compare the contents of the rows that stayed, and update those cells in place. On iOS `reconfigureItems` does this and keeps the existing cell. Reloading the cell instead throws its picture away for a moment, and the grid blinks.

**A comparison has a past.** If the difference is worked out in the background, the list on the screen may have changed again by the time it is ready. "Insert at 5" is then an instruction for a list that no longer exists, and some list views stop the app when the counts do not add up. Let one place own the current list, and let every new list wait for the one before it to be applied, or be compared afresh.

## A placeholder in twelve bytes

A placeholder in the photo's main colour is calmer than a grey box. With a few more bytes it can hint at the photo itself. The trick was in "Shrinking while decoding": the lowest frequencies hold the broad shape. There they came from blocks of 8 × 8. Here the whole photo is one block, and only a dozen of its frequencies are kept.

```swift
/// A photo as a handful of bytes: its lowest `across` × `down` waves. The first
/// byte is the average, and the rest say how strong each wave is.
func blurCode(_ photo: GreyPhoto, across: Int, down: Int) -> [UInt8] {
    var code: [UInt8] = []
    guard !photo.pixels.isEmpty else { return code }
    for v in 0..<down {
        for u in 0..<across {
            var sum = 0.0
            for y in 0..<photo.height {
                for x in 0..<photo.width { sum += photo[x, y] * wave(v, y, of: photo.height) * wave(u, x, of: photo.width) }
            }
            let strength = sum / Double(photo.width * photo.height).squareRoot()    // 0 to 255, or -128 to 127
            code.append(UInt8(clamping: Int((u + v == 0 ? strength : strength + 128).rounded())))
        }
    }
    return code
}

/// The placeholder: the same waves added up again, at whatever size is wanted.
func blurPicture(_ code: [UInt8], across: Int, width: Int, height: Int) -> GreyPhoto {
    let scale = Double(width * height).squareRoot()
    let pixels = (0..<(width * height)).map { i in
        code.indices.reduce(0.0) { sum, k in
            let strength = Double(code[k]) - (k == 0 ? 0 : 128)
            return sum + strength * scale * wave(k / across, i / width, of: height) * wave(k % across, i % width, of: width)
        }
    }
    return GreyPhoto(width: width, height: height, pixels: pixels.map { min(255, max(0, $0)) })
}

/// The typical difference between two pictures of one size, in grey levels.
func difference(_ a: GreyPhoto, _ b: GreyPhoto) -> Double {
    let squares = zip(a.pixels, b.pixels).reduce(0.0) { $0 + ($1.0 - $1.1) * ($1.0 - $1.1) }
    return (squares / Double(max(1, a.pixels.count))).squareRoot()
}
```

The service computes the code once, when the photo is uploaded, from a tiny copy: 16 × 12 pixels are plenty. For the lamp and chair, with four waves across and three down, it is `86857d7d9d907d7a7c7b8180`, twelve bytes written as 24 characters. The first byte, hexadecimal 86, is 134, the photo's average grey.

![The photo of the lamp and three placeholders for it: one byte gives a flat grey; four bytes give a light top left and a dark bottom left; twelve bytes show a glow where the lamp is and a dark patch for the table](05-twelve-bytes.svg)
<p align="center">Figure 13: The same photo in one, four and twelve bytes, with the typical error in grey levels</p>

The first few bytes buy the most: the typical error falls from 37.5 to 16.7 with four bytes, 13.6 with twelve and 10.1 with forty-eight. A colour photo needs a second and third set for colour, which can be much coarser, because the eye is less exact about colour than about brightness; twelve bytes for brightness and four for each of the two colour parts make twenty. For a screen of 21 pictures that is 420 bytes, sent with the listings themselves, so the placeholders are there before the first picture has even been asked for.

You need not write this yourself. BlurHash is a widely used open format built on the same idea, and packs twelve such numbers in colour into 28 characters. ThumbHash is a similar one that also records the shape of the picture and whether it has transparency. Whichever you use, decode it small, 32 pixels across, away from the main thread, and let the screen stretch it.

And skip it when there is nothing to wait for. If the picture is in memory, show the picture. A grid that fades every cell in from a blur, including those the person saw two seconds ago, looks slower than one that does nothing clever.

## Pictures that move

The marketplace lets a seller add a clip of up to ten seconds: a bike's gears shifting, a recliner reclining. In the list, clips play by themselves without sound. Everything so far applies to them, multiplied. An animation of 480 × 360 pixels and 50 frames, decoded all at once in the manner of a picture, is 35 MB. A clip file of 1.5 MB costs as much data as 30 grid pictures. And the hardware that decodes video can serve only a few players at a time; Android's documentation offers a number for each decoder and calls it a hint for an upper bound.

So the first frame is an ordinary picture that goes through the ordinary loader, and at most one clip moves.

```swift
/// A clip in the list, and the part of the screen's height it takes up.
struct Clip { let id: String; let top: Double; let bottom: Double }

/// The one clip that should be moving. A clip needs 60% of itself on the
/// screen to start and keeps playing down to 40%, so a small scroll changes nothing.
func clipToPlay(_ clips: [Clip], playing: String?, screen: ClosedRange<Double>, mayMove: Bool) -> String? {
    guard mayMove else { return nil }
    func seen(_ clip: Clip) -> Double {
        let part = min(clip.bottom, screen.upperBound) - max(clip.top, screen.lowerBound)
        return clip.bottom > clip.top ? max(0, part) / (clip.bottom - clip.top) : 0
    }
    if let now = clips.first(where: { $0.id == playing }), seen(now) >= 0.4 { return now.id }
    let middle = (screen.lowerBound + screen.upperBound) / 2
    return clips.filter { seen($0) >= 0.6 }
        .min { abs(($0.top + $0.bottom) / 2 - middle) < abs(($1.top + $1.bottom) / 2 - middle) }?.id
}
```

The two thresholds, 60 per cent to start and 40 to stop, keep a clip from flickering between playing and paused while a finger rests on the glass. When several clips qualify, the one nearest the middle plays.

`mayMove` collects the reasons not to play at all. iOS has a setting that turns off automatic playback, and an app can read it. The web's accessibility guidelines, which many organisations also apply to their apps, ask for a way to pause anything that starts by itself, moves for more than five seconds and shares the screen with other content. The marketplace adds one of its own: no automatic playback on a connection that the person pays for by the megabyte.

## Leaving the app and coming back

A picture's life is easy to follow while the app is open. Most trouble happens at the edges, when somebody answers a message and returns a minute later, or the next morning.

Follow Ana, who is forty rows down in the grid when her phone rings.

| Time | What happens | What the picture code does |
| --- | --- | --- |
| 19:02:10 | The call covers the app | Nothing yet; the app is still partly alive |
| 19:02:12 | The app is in the background | Stops all downloads and decodes; keeps the 21 pictures on the screen and drops the other 57 |
| 19:02:12 | The system takes a picture of the screen for its list of recent apps | The grid is public, so it stays; a private chat photo would be covered first |
| 19:09 | Ana returns; the app was not removed | The 21 pictures are there, and rows above and below come from disk as she scrolls |
| 23:30 | The system removes the app to make room | Nothing; no code runs |
| 07:45 | Ana opens the app; it starts from nothing | Restores the first visible listing by id, takes heights and placeholders from the database, and reads 21 files |

Emptying the cache completely at 19:02 would be a mistake. The 21 pictures on the screen are 13.4 MB, and without them Ana would come back to a grid of grey squares filling one by one, although nothing had been lost. Keeping all 50 MB would be the opposite mistake, since an app with much memory is an early candidate for removal. The pictures on the screen are the right part to keep.

The morning is the harder test. How quickly can the grid be complete when memory holds nothing? Suppose each of the 21 files needs 4 ms to read and 6 ms to decode on her phone, both figures illustrative. One after another that is 210 ms; with two queues working side by side, about half. So for the first tenth of a second the grid is made of placeholders, which came with the listings from the database and need no decoding worth mentioning. A person sees the grid she left, slightly out of focus, and then in focus. Nothing in this start waited for the network.

Two details decide whether it works. The place is restored by listing and not by distance, because the grid may have new rows at the top this morning; the anchor from the section on heights is what gets saved. And the listings are shown as they were *before* the refresh from the server is requested. If the app refreshes first, Ana looks at a spinner while everything she wants to see is lying on her own disk.

Android adds a case of its own. Unless the app arranges otherwise, turning the phone sideways destroys the screen object and creates a new one, within the same running app. A cache that belongs to the screen dies with it, and every turn of the phone reads 21 files again. The cache and the loader belong to the app, and screens borrow them.

## Uploading pictures

Shrink first, if the product allows it. Upload in pieces through the system's background service, so that it continues after the app is closed. Show the local copy straight away with a small progress mark.

Uploads are where a phone's weak points meet: the uplink is usually far slower than the downlink, the photos are large, and the seller is likely to put the phone away the moment they tap "Publish". Take a seller listing a bookcase with 8 photos. The table compares sending them as taken with sending them resized to 2000 pixels on the long side, on an uplink of 1 Mbit/s, which is common indoors. The resized file size is an illustrative figure; it depends on the picture and the quality setting.

| | Each photo | 8 photos | Time at 1 Mbit/s |
| --- | --- | --- | --- |
| As taken, 4000 × 3000 | 3 MB | 24 MB | 192 s |
| Resized to 2000 × 1500 | about 500 KB | 4 MB | 32 s |

`decodeSize` from the first listing gives the resized size: fitting 4000 × 3000 inside a 2000 × 2000 box gives 2000 × 1500. Nobody looking at a listing on a phone can tell the difference, and the upload is six times faster. Do the resizing on the phone, before anything is sent.

**Take a copy while you can.** A photo that the seller picks may not be on the phone at all, since both platforms' photo libraries can keep originals in the cloud and only small versions on the device. Fetch it, resize it and write the result to the app's own folder while the app is still on the screen. From that point nothing depends on the library, on the seller's permission, or on the photo still existing.

**Remove the location.** Photos carry hidden *metadata*, information stored with the picture, and it often includes the exact place where the photo was taken. For a marketplace, that is the seller's home. Strip it on the phone before upload, and strip it again on the server, since older apps and other clients may not. This is the cheapest privacy fix in the whole app. Do not count on the photo picker to do it. Android withholds the location from apps unless they ask for it and are allowed; on iOS the picker includes it by default and lets the person leave it out.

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

`pieceCount` rounds up, so a file that does not divide evenly gets a shorter last piece, and `min(totalBytes, …)` keeps that piece from running past the end. The size of a piece must be at least one byte, or there is nothing to divide by. Take a 3 MB photo, 3,000,000 bytes, in pieces of 250,000 bytes: 12 pieces. The connection drops after the server has confirmed pieces 0 to 7. `remaining` returns four ranges, from 2,000,000 to 3,000,000, so a third of the file is still to send, about 8 seconds at 1 Mbit/s, rather than all of it, about 24 seconds. If the photo were 3,100,000 bytes, there would be 13 pieces and the last would be 100,000 bytes long.

Which pieces does the server have? After a drop, the app asks, rather than trusting its own record. The app may have sent a piece and lost the answer, as in Chapter 3; the server's list is the truth. Pieces are also a reasonable size for retrying: small enough that losing one is cheap, large enough that the overhead of each request is small. A few hundred kilobytes is a common choice on mobile networks.

There is an attempt to make this a standard part of HTTP, in which the app simply asks how many bytes arrived and carries on from there. It was still a draft when this was written. iOS supports it in its own upload tasks since version 17, provided that the server does too.

**Hand it to the system.** On iOS, a background transfer session keeps uploading after the app is suspended, even if the system removes it, and relaunches the app in the background when the transfer finishes; it works from files, which is another reason to write the resized, cleaned photo to the app's own folder first. There is one exception, and support will meet it: if the *person* closes the app by swiping it away, the system cancels its background transfers and does not restart it. The next launch must therefore look for unfinished uploads. On Android the system's job scheduler does this work. Since version 14 it has a kind of job made for transfers that a person has asked for: it is started while the app is on the screen, shows a notification for as long as it runs, and is free of the usual limits on background work. On older versions a long-running worker with a notification takes its place. Chapter 6 covers background work in general.

**Show it at once.** The seller should see their listing with its photos the moment they tap "Publish", each with a small progress mark, exactly as Chapter 4 showed unsent changes. The listing itself is created on the server only after its photos have arrived, with an idempotency key made when the seller tapped the button, so a retry never creates two listings. If a photo fails for good, for example because the file was too large, the listing shows which one and offers to try again or remove it.

**Give each photo a name of its own.** Sellers rearrange. While photo 3 is on its way, the seller drags it to first place and deletes photo 5. If uploads are known by their position, the bookcase ends up with the wrong cover and a photo that was supposed to be gone. Give every photo an id when it is added, let the uploads carry ids, and send the order as a separate small list at the moment of publishing. Deleting a photo then cancels one upload, and moving one changes no upload at all.

## Photos that lie on their side

A seller stands a lamp on the floor, turns the phone upright and takes a picture. In the listing the lamp lies on its side.

A camera sensor does not turn with the phone. Many cameras store its rows as they come and add a note saying how the phone was held: the *orientation*, a number from 1 to 8. Whoever shows the picture has to read the note and turn the pixels. Four of the values are turns, and the other four are the same turns seen in a mirror.

```swift
/// The picture as the photographer saw it. The camera stores rows as they come
/// off the sensor, and `orientation` says how to turn them. Rows are equally long.
func upright<Pixel>(_ rows: [[Pixel]], orientation: Int) -> [[Pixel]] {
    guard let width = rows.first?.count, width > 0 else { return rows }
    let mirrored = { (r: [[Pixel]]) in r.map { Array($0.reversed()) } }
    let swapped = { (r: [[Pixel]]) in (0..<width).map { x in r.map { $0[x] } } }    // columns become rows
    switch orientation {
    case 2:  return mirrored(rows)
    case 3:  return mirrored(rows.reversed())
    case 4:  return rows.reversed()
    case 5:  return swapped(rows)
    case 6:  return swapped(rows.reversed())            // a quarter turn clockwise
    case 7:  return swapped(mirrored(rows.reversed()))
    case 8:  return swapped(rows).reversed()            // a quarter turn anticlockwise
    default: return rows
    }
}
```

![Eight small pictures of the letter F, each lying as a file with that orientation would store it, with the turn or mirror image that puts it right: as it is, mirror, half turn, upside-down, mirror and turn, quarter turn, mirror and turn, quarter turn back](05-eight-ways.svg)
<p align="center">Figure 14: What the file holds for each orientation, and what makes it upright. The shaded four occur in ordinary photos</p>

The pictures go wrong because the pieces of a good plan are done in the wrong order. "Remove the location" is on everybody's list, and the simplest way is to remove all the notes. The orientation is one of them. Remove it before the pixels have been turned, and the only record of which way is up is gone. The right order is: read the orientation, turn the pixels, resize, save without any notes. Every photo that the marketplace uploads is resized anyway, so nothing needs to be cut out of a file; the new file simply never receives the old one's notes.

Do not assume that the platform turns pictures for you. Some calls do and some leave it to the caller: Apple's function for making thumbnails has an option for it that is off unless you ask. Test with a real photo taken in each of the four positions.

The shape has to follow. A file of 4000 × 3000 with orientation 6 is, to anybody looking at it, 3000 × 4000. If the service records the numbers from the file, the app reserves a wide space for a tall lamp, and the layout jumps after all.

### When the file must be sent as it is

Sometimes a file has to be sent untouched except for its notes, as the third case study will show. Then they do have to be cut out. A JPEG is a list of segments, each with a two-byte marker and a length, which makes it possible to copy the file and leave some segments behind.

```swift
/// The parts of a JPEG file that this app cares about.
struct JPEGParts: Equatable {
    var clean: [UInt8] = []         // the file without its notes about people and places
    var orientation = 1             // how the camera was held, from the notes
    var dropped: [String] = []
}

/// Copies what is needed to draw the picture and leaves out the rest. Nil when
/// the bytes are not a complete JPEG file.
func cleaned(_ file: [UInt8]) -> JPEGParts? {
    guard file.count > 4, file[0] == 0xFF, file[1] == 0xD8 else { return nil }
    var parts = JPEGParts(clean: [0xFF, 0xD8])
    var at = 2
    while at + 1 < file.count {
        guard file[at] == 0xFF else { return nil }
        let marker = file[at + 1]
        if marker == 0xFF { at += 1; continue }                     // padding
        if marker == 0xD9 { parts.clean += [0xFF, 0xD9]; return parts }  // the end; more may follow
        guard at + 3 < file.count else { return nil }
        let length = Int(file[at + 2]) << 8 | Int(file[at + 3])
        guard length >= 2, at + 2 + length <= file.count else { return nil }
        let body = Array(file[(at + 4)..<(at + 2 + length)])
        let starts = { (text: String) in body.starts(with: Array(text.utf8)) }
        // Keep the file's own marks, the colour profile and Adobe's colour flag.
        let needed = !(0xE0...0xEF).contains(marker) && marker != 0xFE
            || marker == 0xE0 || marker == 0xEE || marker == 0xE2 && starts("ICC_PROFILE")
        if needed {
            parts.clean += file[at..<(at + 2 + length)]
        } else {
            if marker == 0xE1, starts("Exif") { parts.orientation = orientation(inExif: Array(body.dropFirst(6))) }
            parts.dropped.append(marker == 0xFE ? "comment" : "APP\(marker - 0xE0)")
        }
        at += 2 + length
        if marker == 0xDA {                                         // the picture itself, up to the next mark
            let start = at
            while at + 1 < file.count, !(file[at] == 0xFF && file[at + 1] != 0 && !(0xD0...0xD7).contains(file[at + 1])) { at += 1 }
            parts.clean += file[start..<at]
        }
    }
    return nil                                                      // it stops before its end
}

/// Finds tag 0x0112 in the first table of the notes. Anything odd means 1.
func orientation(inExif notes: [UInt8]) -> Int {
    guard notes.count >= 10 else { return 1 }
    let littleFirst = notes[0] == 0x49
    func two(_ i: Int) -> Int {
        guard i >= 0, i + 1 < notes.count else { return 0 }
        return littleFirst ? Int(notes[i]) | Int(notes[i + 1]) << 8 : Int(notes[i]) << 8 | Int(notes[i + 1])
    }
    let table = littleFirst ? two(4) | two(6) << 16 : two(4) << 16 | two(6)
    for entry in 0..<two(table) where two(table + 2 + 12 * entry) == 0x0112 {
        let value = two(table + 2 + 12 * entry + 8)
        return (1...8).contains(value) ? value : 1
    }
    return 1
}
```

The function keeps by rule and drops everything else. A list of things to *remove* would miss whatever a camera maker invents next. What stays is the file's own machinery, the colour profile and a small flag about colours; what goes includes the place, the time, the camera's serial number in some models, the text added by editing programs, and a small preview picture that many cameras embed. That preview is a trap of its own: crop a photo with a careless editor, and the preview may still show what was cut away. Anything after the end of the picture is dropped as well, which on some phones is a short film.

An unfinished file gives `nil`. So the function also serves as a check for uploads that stopped halfway.

I ran both functions against Apple's image library on one laptop. For files written with each of the eight orientations, `upright` gave the same picture as the library's own turning. And `cleaned`, given files with a location inside, returned files that opened, showed the same pixels, kept their colour profile and held no location. It knows only JPEG. For HEIC and PNG, decode and save again.

## What quality costs

Every program that saves a JPEG has a quality setting, and most teams copy its value from somewhere. To see what it does, here is a small imitation of a JPEG encoder. It turns blocks into frequencies, rounds each to a multiple of a *step*, coarser for fine detail, and estimates the size of the result. The rounding is the only place where anything is lost, and a "lower quality" is a larger step.

```swift
/// The same photo with the grain that every real camera adds.
func grained(_ photo: GreyPhoto, amount: Double, seed: Int) -> GreyPhoto {
    var random = SeededRandom(seed), result = photo
    for i in result.pixels.indices {
        result.pixels[i] = min(255, max(0, result.pixels[i] + Double.random(in: -amount...amount, using: &random)))
    }
    return result
}

/// The photo without its first `x` columns and `y` rows.
func cropped(_ photo: GreyPhoto, x: Int, y: Int) -> GreyPhoto {
    var result = GreyPhoto(width: photo.width - x, height: photo.height - y, pixels: [])
    for row in y..<photo.height { result.pixels += photo.pixels[(row * photo.width + x)..<((row + 1) * photo.width)] }
    return result
}
```

```swift
/// Saves a photo in the manner of a JPEG and opens it again. Frequencies are
/// rounded to multiples of `step`, the only place where detail is lost. The size is the
/// least number of bytes that could record the rounded values one by one.
func squeeze(_ photo: GreyPhoto, step: Double) -> (bytes: Int, photo: GreyPhoto) {
    var result = photo
    var counts: [Int: [Int: Int]] = [:]                     // for each frequency, how often each value occurs
    for top in stride(from: 0, to: photo.height - 7, by: 8) {
        for left in stride(from: 0, to: photo.width - 7, by: 8) {
            let block = (0..<64).map { photo[left + $0 % 8, top + $0 / 8] }
            let rounded = frequencies(of: block).enumerated().map { i, value -> Double in
                let coarse = step * (1 + Double(i / 8 + i % 8) / 4)     // fine detail is rounded harder
                let multiple = (value / coarse).rounded()
                counts[i, default: [:]][Int(multiple), default: 0] += 1
                return multiple * coarse
            }
            for (i, value) in smallBlock(from: rounded, size: 8).enumerated() {
                result.pixels[(top + i / 8) * photo.width + left + i % 8] = min(255, max(0, value.rounded()))
            }
        }
    }
    let bits = counts.values.reduce(0.0) { sum, values in
        let all = Double(values.values.reduce(0, +))
        return sum - values.values.reduce(0.0) { $0 + Double($1) * log2(Double($1) / all) }
    }
    return (Int((bits / 8).rounded(.up)), result)
}
```

The photo is the lamp and chair at 320 × 240 with some *grain*, the random speckle that every real sensor adds, here up to 8 grey levels either way. Because the scene was drawn by arithmetic, the scene without grain is known too, and the saved photo can be compared with both.

| Step | Size, bytes | Typical error against the photo | Against the scene without grain |
| --- | --- | --- | --- |
| 1 | 29,760 | 0.9 | 4.7 |
| 4 | 12,461 | 3.1 | 5.1 |
| 8 | 4,812 | 4.4 | 3.5 |
| 16 | 2,285 | 4.9 | 2.5 |
| 32 | 1,725 | 5.9 | 4.0 |
| 64 | 1,256 | 7.7 | 6.3 |

![Two curves of error against file size. The error against the photo falls steadily as the file grows. The error against the scene itself is lowest at step 16, near 2 KB, and rises again for larger files](05-grain.svg)
<p align="center">Figure 15: Beyond a certain size, the extra bytes describe the grain</p>

The third column behaves as expected: more bytes, less error. The last column does not. The closest copy of the scene is one of the smallest files, and the 29,760-byte version is further from the real lamp than the one of 2,285. Without grain, the same scene at step 1 takes 4,043 bytes, so some 25,700 of those 29,760 were spent on recording speckle faithfully. Rounding with a step of 16 wipes most of it out.

Do not take the number 16 to your own app, since this is a toy on a drawn picture. Take the shape of the curve. At the high end of any quality setting, a doubling of the file buys detail that nobody wanted. The marketplace found its setting by trying: two hundred of its own photos, saved at six settings, shown in pairs on a phone at the size of the listing page, with the question "which is worse?". It stopped at the smallest files whose answers were no better than guessing. Numbers on the setting itself mean nothing across programs; 80 in one encoder is not 80 in another.

### Saving again and again

A photo is edited, saved, sent on, resized and saved once more. How much is lost each time? I passed the grainy photo through `squeeze` ten times in three ways.

| | After 1 | After 2 | After 5 | After 10 |
| --- | --- | --- | --- | --- |
| Same step every time | 4.92 | 4.92 | 4.92 | 4.92 |
| A different step each time, 12 to 18 | 4.78 | 5.41 | 5.89 | 7.18 |
| Same step, 3 rows and columns cropped each time | 4.92 | 5.61 | 6.24 | 7.46 |

Saving with the same settings costs nothing after the first time, because numbers that are already multiples of 16 round to themselves. Change the settings, or crop so that the blocks fall on different pixels, and every generation adds its own damage. In practice every step in a chain changes something.

So the chain should be short. The phone saves once, after all the turning and resizing. The service keeps that file as its original and makes every variant directly from it, never one variant from another. When the ladder changes in three years' time, the new sizes are again second copies and not fifth ones.

## A picture that has to disappear

Ana notices that the photo of her bicycle also shows her front door and its number. She deletes it. Where is it still?

| Copy | How it goes away | How soon |
| --- | --- | --- |
| The listing's data | The photo's key is removed from the listing | At once, for everybody who loads the listing |
| The original and its variants on the server | Deleted by a job that lists every variant by name | Minutes |
| The CDN | An explicit request to purge each address | Seconds to minutes, depending on the provider |
| Disk caches on phones | See below | Days, or a year |
| Backups | They expire | Weeks, by policy |
| Screenshots and saved copies | They do not | Never |

The addresses in this chapter are kept for a year because their content never changes. That is a promise about the bytes. It says nothing about whether anybody should still see them, and the two are easily confused. Deleting the file on the server does not reach a phone that already has it and has no reason to ask again.

In most cases the first row of the table is enough: a picture that no listing mentions is never shown, and in time it falls out of the cache as the least recently used. When a photo is taken down because it harms somebody, that is too slow. For this the marketplace's refresh of listings carries a short list of keys to forget, and the app deletes those files from memory and disk, whatever their age. The list holds a few dozen keys and entries stay on it for a month.

The variants need their own care. A deletion job that knows about 200, 400, 800, 1200 and 2000 will miss the 480-pixel files from the ladder of two years ago. Store them under a common prefix and delete the prefix.

And say what is true. "Deleted. People who have already seen this photo may have kept a copy" is one line of text, and it is what Ana needs to know when she decides whether to do more.

## Case study: fifty-two thousand swatches

A cloth mill has 52,000 fabrics, and its sales people visit upholsterers with a tablet instead of a van full of sample books. The workshops are in basements and on farms; there is often no signal, and nobody will wait for one. The upholsterer says "something like this, but warmer", and expects the next cloth in the time it takes to turn a page. The company and its figures are invented.

Compare this with the marketplace. There the network was slow and the set of pictures endless, so the whole design was about fetching. Here nothing is fetched while anybody is looking. Everything is on the tablet, the set is known, and what limits the app is how fast it can read and decode.

### How much of it to carry

The tablet is 834 points wide at a scale of 2. With 12 swatches to a row and 2-point gaps, a cell is 67.7 points, so 136 pixels. There is only one kind of tablet, so there is no ladder: thumbnails are made at exactly 136 pixels, about 8 KB each, and need no resizing when they are decoded. All 52,000 take 416 MB, which is acceptable on a tablet bought for this one purpose.

The large pictures are not. At 1600 pixels and 300 KB each they would need 15.6 GB, and the cheapest tablets in the company have 64 GB, shared with everything else. The team looked at a year of orders and found that a sales person shows about 4,000 cloths, nearly all from ten of the 130 sample books. So the thumbnails travel in full, and a sales person ticks the books they need, 400 cloths and 120 MB each. At night, on the office Wi-Fi, ten books take a few minutes. A cloth whose large picture is missing still shows its thumbnail, enlarged, with the words "small picture only" under it.

### One file, not fifty-two thousand

The first version stored each thumbnail as a file. Scrolling stuttered, and the cause was not the decoding. Opening a file means looking up its name, checking permissions and setting up a handle, and closing it again, all for 8 KB. I repeated the experiment on one laptop with 2,000 files of 6 to 10 KB: reading them one by one took 53 ms, and reading the same bytes from a single large file, opened once, took a little over 4. The contents were already in the system's memory in both cases, so the difference is the cost of opening alone.

So the thumbnails live in a *pack*: one file with all the pictures end to end, and an index that gives, for each cloth number, where its picture starts and how long it is. The index has another 3 bytes for each cloth, and they turn out to be the most useful in the app: the average colour of its picture. An entry is 13 bytes, and the whole index, 676 KB, stays in memory from the moment the app starts.

A pack is written once and never changed. Each season brings about 3,000 new cloths, which arrive as a new pack of 24 MB beside the old one. Cloths that are withdrawn are only marked in the index. An update that is interrupted leaves the old index pointing at the old packs, and the new index takes over by a single renaming once everything it mentions has arrived.

### Dragging through the whole collection

Ordinary scrolling is easy here: a screen of 18 rows has 216 swatches, 16 MB decoded, and a memory budget of four screens is small change on a tablet. The difficulty is the scroll bar. A sales person drags it from the top to the bottom, from the whites to the blacks, in about three seconds. That is 52,000 swatches in 180 frames, or 289 *new* ones in each frame. The tablet decodes about 40 in that time.

The rule from the marketplace, fetch nothing during a fling, would be a poor answer. This drag is not a journey to somewhere else. The person is reading the colours as they go past, looking for the place where the greens begin.

The average colours give the first answer. Every cell can be painted in its cloth's colour from the index, without reading or decoding anything, however fast the drag. The collection flows by as a smooth band of colour, and 156,000 bytes are enough for all of it.

The second answer uses the 40 pictures that there is time for. If 289 are needed and 40 can be drawn, draw one in eight and let the others keep their plain colour. It matters which ones.

```swift
/// While somebody drags quickly through a very long list there is time to draw
/// only some of its pictures. This picks which: every 1st, 2nd, 4th, 8th and so
/// on, always the same ones, so that they do not flicker from frame to frame.
func pictureStep(itemsPerFrame moved: Double, drawable: Int) -> Int {
    var step = 1
    while moved / Double(step) > Double(max(1, drawable)) { step *= 2 }
    return step
}
```

`pictureStep(itemsPerFrame: 289, drawable: 40)` is 8, so cloths 0, 8, 16 and so on get their pictures. The step is always a power of two, and that is deliberate. As the finger slows, 8 becomes 4 and then 2, and the cloths that had pictures keep them while others join. With steps of 7, 6 and 5, a different set would be chosen at each change, and pictures would flicker on and off across the screen.

### The colour has to be right

Nobody returns a bookcase because the photo was a little too warm. Cloth is bought by colour, and here the team found its worst bug. Its photographer worked with a camera and files in a wide colour space called Display P3. One conversion script saved the thumbnails without their *colour profile*, the small note in the file that says what its numbers mean. A program that finds no profile assumes the older, narrower space sRGB, and the same numbers then mean a duller colour.

How much duller? Take a red stored as 200, 40, 45. The standard measure of colour difference is built so that about 1 is the least that people can see between two patches side by side. Reading that red in the wrong space shifts it by 3.4, a teal by 3.9 and a bright orange by 4.1; pure greys do not move at all. So the greys on the test sheet looked perfect, and customers sent back the orange.

Three measures came out of it. The conversion fails if a profile is missing. A test decodes a chart of 24 known colours on a real tablet and compares the numbers. And the app says what it cannot promise: tablets differ, some adjust their white to the light in the room, and a basement has its own opinion of every colour. So beside every cloth there is a button to have a cutting sent by post. It is the most used button in the app.

## Case study: a map too big to open

A county records office has scanned its survey map of 1890: 24,000 by 16,000 pixels, with every field, well and footpath named in small handwriting. People want to find the farm their grandmother talked about, on a phone, and zoom in until they can read the name. (The office and its map are invented.)

Do the sum. Unpacked, the map takes 24,000 × 16,000 × 4 bytes, or 1,536 MB. No phone will open it. Shrinking while decoding does not help either, because the reader wants the detail; they want all of it, in one small place at a time. The answer is to cut the picture into tiles and to fetch only the tiles that show.

At full size, tiles of 512 × 512 make a grid of 47 by 32, or 1,504. That serves somebody who is zoomed in. Somebody who is looking at the whole map would need all of them, only to shrink each to a few pixels. So the service also stores the map at half the size, cut into tiles in the same way, and at a quarter, and so on until it fits in a single tile. This is a *pyramid*. Each level has a quarter of the pixels of the one below, so all the upper levels together add only a third.

```swift
/// A very large picture stored as square tiles, at full size and at a half, a
/// quarter, an eighth, until the whole picture fits into one tile.
struct Pyramid {
    let width: Int, height: Int
    var tile = 512

    /// Level 0 is full size, and each further level is half as wide and high.
    var levels: Int {
        var levels = 1, side = max(width, height)
        while side > tile { side = (side + 1) / 2; levels += 1 }
        return levels
    }

    func size(of level: Int) -> PixelSize {
        PixelSize(width: max(1, (width + (1 << level) - 1) >> level), height: max(1, (height + (1 << level) - 1) >> level))
    }

    /// The coarsest level that is still sharp when one pixel of the original
    /// takes up `zoom` pixels of the screen.
    func level(zoom: Double) -> Int {
        var level = 0
        while level < levels - 1, zoom * Double(2 << level) <= 1 { level += 1 }
        return level
    }

    /// The tiles needed to cover a part of the original, given in its pixels.
    func tiles(x: ClosedRange<Double>, y: ClosedRange<Double>, level: Int) -> [(column: Int, row: Int)] {
        let size = size(of: level), side = Double(tile << level)
        let last = (column: (size.width - 1) / tile, row: (size.height - 1) / tile)
        let columns = min(last.column, max(0, Int(x.lowerBound / side)))...max(0, min(last.column, Int(x.upperBound / side)))
        let rows = min(last.row, max(0, Int(y.lowerBound / side)))...max(0, min(last.row, Int(y.upperBound / side)))
        return rows.flatMap { row in columns.map { ($0, row) } }
    }
}
```

![The map at level 0, a fine grid of 1,504 tiles with a small block of 24 marked; at level 2, 96 tiles with 24 marked; and at level 4, six tiles, all marked. Beside them: the whole picture unpacked is 1,536 MB, 24 tiles are 25 MB](05-tiles.svg)
<p align="center">Figure 16: However large the picture, the screen needs about the same number of tiles</p>

The map has seven levels and 2,017 tiles. At 40 KB a tile, an illustrative figure, that is 81 MB on the server. When the page opens, the map's 24,000 pixels are squeezed into 1170, a zoom of 0.049, and `level` picks level 4: six tiles, 240 KB, and the reader sees the county. Three double taps later they are at level 1, having fetched perhaps 24 tiles at each stop: about 3 MB in all, where the whole picture as one file would be over a hundred.

### Sharp, or nearly sharp

A finger does not stop at half and quarter sizes. At a zoom of 0.51 the function picks level 0, since level 1 would have to be enlarged by 2 per cent. The price is steep: at that zoom the screen covers four times the area it would at full size, and needs up to 66 tiles, or 69 MB decoded. At 0.50 it needs 24.

The alternative is to take the *nearest* level, and to accept a picture enlarged by up to 1.41 times in the worst place.

| Zoom | Tiles, always sharp | Tiles, nearest level | Enlarged by |
| --- | --- | --- | --- |
| 1.00 | 24 | 24 | 1.00 |
| 0.75 | 40 | 40 | 1.00 |
| 0.70 | 45 | 15 | 1.40 |
| 0.51 | 66 | 24 | 1.02 |
| 0.26 | 66 | 24 | 1.04 |

The office used the nearest level while fingers were moving, and when they had rested for a third of a second it fetched the sharper level if the handwriting would gain by it. Most people never noticed the two steps. What they had noticed, in the first version, was the app being stopped by the system at a zoom of 0.51.

### What the reader sees while tiles arrive

An empty grid that fills square by square looks broken. There is always something better to show, because every place on the map is also covered by the levels above. The app keeps the two smallest levels in memory at all times, three tiles in all. When it needs a tile that has not arrived, it draws the matching corner of the tile above, enlarged. Zooming in is then a gradual sharpening, like the small photo first on the listing page. Tiles are asked for from the middle of the screen outwards, since that is where people look, and tiles of a level that is no longer shown are cancelled.

Two faults showed up only on real phones. At some zooms thin light lines ran across the map: the edges of neighbouring tiles fell between two rows of screen pixels, and both were drawn half transparent. Rounding the tiles' edges to whole pixels cured it. And on a phone with a small memory, a fast pan left tiles behind faster than the cache was trimmed, until the limit was changed to count tiles still being decoded as well.

Both platforms have parts for this. iOS has a tiled layer that draws its tiles on background threads and keeps several levels of detail. Android can decode a rectangle out of a large file, which suits a picture that is already on the phone.

### A place on the map

Readers can put a pin on a field and add a note: "Well, now dry". The first version saved the position of the finger on the screen, together with the zoom. The second saved the tile and the place within it. Both broke, one at the next phone size and the other when the tile size changed. A pin belongs to the *map*. Its position is stored in pixels of the original, 11,204 across and 6,310 down, and converted when it is drawn, at whatever level and on whatever screen.

Some readers cannot see the map at all, and a picture of handwriting says nothing to a screen reader. Volunteers had typed 3,100 field names into a list for the search box, each with its position. The same list, sorted by distance from the middle of the view, became the spoken version of the map: "Long Meadow, 200 metres north". It had cost nothing extra, and it was also what most sighted readers used first.

For walks without a signal, a reader can save an area. A quarter of the county each way, 6,000 by 4,000 pixels, needs 117 tiles at full size and 172 with all the levels above: about 7 MB. The app says so before it starts.

## Case study: a vet who needs to see

Hill farms are far from the vet. In this invented practice, a farmer photographs a sheep's infected foot from a field with one bar of signal, and a vet at the surgery decides whether to drive out. The app is a queue of questions with pictures. What would you keep from the marketplace, and what would do harm?

The uplink from the field is 0.2 Mbit/s: 25,000 bytes a second. A photo of 3 MB takes two minutes, and farmers send about six, so the vet would have everything after twelve minutes, by which time the sheep has left. The marketplace's cure was to shrink before sending. Here that decision deserves an argument.

### What a pixel is worth

Suppose the photo covers 40 centimetres of sheep with its 4,000 pixels. Every millimetre gets 10 pixels. A tick 3 millimetres long is 30 pixels in the original, and anybody can see that it is a tick. Shrunk to 1,200 pixels, the same photo has 3 pixels to the millimetre, and the tick is a dark smudge 9 pixels long that might be mud. The compression experiment gives the second half of the warning: a strong setting wipes out fine texture as if it were grain, and here fine texture can be the finding.

In the marketplace a smaller picture was the same picture with less waiting. For the vet it can be a *different answer*. The rule the practice settled on has two parts. The app may send a small picture first. It must never pretend that the small picture is all there is.

### Small first, then the place that matters

![Two timelines over 12 minutes. Originals in order: six blocks of two minutes each. Small first: six previews are complete within 36 seconds, a detail cut from photo 4 follows at 76 seconds, and the originals wait for Wi-Fi](05-two-passes.svg)
<p align="center">Figure 17: The same six photos over the same signal</p>

Each photo is reduced to 1200 pixels and about 150 KB, which takes 6 seconds to send. After 36 seconds the vet has all six. She sees that four show the sheep from too far away and that the fifth is the farmer's thumb, says so, and points at photo 4. With two fingers she draws a box around the hoof. That box goes back to the phone as four numbers, in the pixels of the original.

Now the phone sends only that part, cut from the original file at full detail: 1,000 by 800 pixels, about 200 KB, 8 seconds. A little over a minute after the first photo was sent, the vet is looking at the one square of skin that matters, at ten pixels to the millimetre. The originals go later, on the farm's Wi-Fi, for the record. The previews and the detail cost 1.1 MB extra on top of 18 MB, and they moved the decision from twelve minutes to one and a half.

Decoding only a part of the photo keeps this cheap on the phone as well: 1,000 × 800 pixels are 3.2 MB unpacked, where the full photo would be 48.

### Saying what is shown

A vet must know what she is looking at. Every picture on her screen carries a line: "Preview, 1200 of 4000 pixels", "Detail from photo 4, original pixels", or "Original". When she zooms a preview past its own pixels, the app does not smoothly enlarge it as the marketplace would; it shows the squares, and offers to ask for the detail. An app that quietly invents smooth skin between nine pixels is answering a medical question.

Two smaller traps came from the same source. The front camera's preview is mirrored on most phones, as in a mirror, and some camera apps save it that way, so "left foot" in a photo proves nothing; the farmer picks the foot on a drawing. And no filter, automatic brightening or noise removal is applied on the way. If the practice wants a brighter view, that is a button on the vet's side, and it can be switched off.

### What to keep and what to remove

The marketplace strips all metadata. Here the time at which a photo was taken is a medical fact: how fast did this swell? But a fact that matters should not hide in a file's notes, where any program may drop it. The app reads the time, shows it to the farmer, "taken yesterday at 16:40, is that right?", and sends it as a field of the case. Then it can clean the file like any other.

The originals are the exception to "decode and save again". They are evidence, and saving them once more would change every pixel. For these the app uses `cleaned` from earlier in the chapter, which copies the picture data byte for byte and leaves out the notes. The place goes too. The practice knows where its farms are, but the photos are sometimes passed to a specialist, and the location of livestock is of interest to thieves.

When the farmer has no signal at all, the case waits on the phone, by the rules of Chapter 4. The app says "not sent yet, call the surgery if it is urgent" with the number under it. A photo queue must never be the only way to reach a vet.

| | Marketplace | Swatches | Map | Vet |
| --- | --- | --- | --- | --- |
| What is scarce | The downlink | Time to decode | Memory | The uplink |
| Sizes | Five, from a ladder | One, exact | Seven levels in tiles | Preview, detail, original |
| During a fast scroll | Fetch the landing place | Paint average colours | Draw the level above | Not a question |
| May pixels be thrown away? | Yes, if nobody sees it | Yes, but never colours | No, only put off | Only if it says so |

## Four evenings that went wrong

These stories are invented. The mistakes in them are common ones.

### Grey from the waist down

The first message to the marketplace's support said that a wardrobe had "lost its bottom half". The photo showed the top of a wardrobe and then plain grey. By the end of the week there were sixty such messages. They came from all kinds of phone, on fast connections and slow ones, and always about different photos. For everybody else, the same photo was fine. Reinstalling the app cured it, and support began to recommend that.

The team first suspected the image service, and then the CDN, and found every file there complete. What finally helped was a question that support had thought of adding: "Does it look the same tomorrow?" It did. A download that breaks is bad once. A picture that is broken in the same place on Tuesday and on Wednesday is not being downloaded.

The disk cache wrote each file as it arrived, straight under its final name. When the system removed the app from memory halfway, the first half stayed behind. On the next visit the file existed, the decoder drew the rows it had, filled the rest with grey and reported nothing. The address was good for a year, so the app would have gone on showing half a wardrobe until the following spring.

The repair had three parts: write to a temporary name and rename; store the expected length and check it on reading; and treat a picture that ends early as a failure, although the decoder is prepared to be generous. A sweep at the first start of the new version removed the damaged files, one in three hundred on the phones that reported numbers. The advice to reinstall had been hiding the pattern, because each reinstalled app was one witness fewer.

### The evening the ladder changed

A year after the decision to keep the old ladder, a new colleague read the arithmetic, saw that 430 would serve the grid better than 400, and changed one line of remote configuration at six in the evening.

| Time | What happened |
| --- | --- |
| 18:00 | All apps begin to ask for 430-pixel pictures as they refresh their configuration |
| 18:04 | The CDN has none of them. Usually 97 per cent of 600 requests a second are answered there, and 18 reach the resizing service. Now nearly all 600 do |
| 18:06 | The service can make 150 pictures a second. The rest wait, and time out after 10 seconds |
| 18:07 | Apps try again, three times each. The service sees 1,500 requests a second and finishes work that nobody is waiting for any more |
| 18:20 | "All pictures are grey." The team looks for a network fault |
| 18:45 | Somebody connects the time with the configuration change, and it is put back |
| 18:47 | Pictures return at once, since every 400-pixel file is still in every cache |

Each phone had taken part in its own way. With 4,000 pictures on disk, all named 400, it asked the network for 21 new ones as soon as the grid appeared.

The change was right, and two weeks later it was made again. First the service prepared the new size for the 200,000 newest listings, which receive nearly all requests. Then 1 per cent of apps switched, then 5, then 20, over a week, while the team watched how many requests got past the CDN. And the app learned to use what it had: a 400-pixel file on the disk is within the 92 per cent rule for 430, so pictures that somebody had already downloaded were never fetched twice.

An address contains the size, so a new size is a new address, and a new address is an empty cache everywhere at once.

### The picture that closed the app

Three hundred and forty people reported that the app closed as soon as they opened it. The crash reports showed nothing. That was the first clue, because an app stopped by the system for using too much memory leaves no ordinary crash report. The second took a day to find: all of the 340 had exchanged messages with the same seller.

The seller had scanned a poster for his profile picture, at 12,000 × 9,000 pixels. The resizing service refused anything above 100 million pixels, and this had 108. For such cases somebody had once written a fallback: if a variant cannot be made, send the original. So a request for a 200-pixel avatar was answered with the poster. The chat list did not decode at size, because avatars were known to be small. Unpacked, this one took 432 MB. And the app reopened on the screen where it had been, which was the chat list, so every start ended in the same way.

Two people had written a sentence that was true when they wrote it. "The original is better than nothing" was true for photos on a listing page. "Avatars are small" was true for as long as the service kept its promise.

On the server, a failed variant is now answered with an error, and the app shows the seller's initials. In the app, every file is asked for its width and height before it is decoded, which means reading only its first few bytes, and everything is decoded at the size of its place on the screen, without exceptions for pictures known to be small. And an app that has ended twice within ten seconds of starting now opens on a plain screen and not on the last one, an idea that Chapter 8 takes further.

### Nine rows on a tablet

A person wrote that the app had used 2 GB of her phone's data in a week. She used it on a tablet, connected through her phone's hotspot, for an hour every evening. No error had occurred anywhere, and all the numbers looked normal, because they were averages and hardly anybody used a tablet.

"Nine rows ahead" had been worked out for a phone. There, nine rows are 27 pictures of 50 KB, 1.35 MB. On a tablet held sideways, the grid had eight cells to a row, each large enough to need the 800 variant at about 160 KB. The same constant now meant 72 pictures and 11.5 MB, and each change of direction threw away one set and began another.

A number like 9 has hidden units. It meant "a second and a half at the usual speed, for a small grid". The new rule says so openly: look ahead by time, but never by more than 3 MB, and not at all on a connection that the system marks as metered or when the person has asked for less data. On the phone nothing changed. On the tablet the prefetcher now looks two rows ahead, and nobody has noticed the difference, except on the bill.

## People who see, pay and move differently

**Pictures need words.** A person using a screen reader hears what the app provides, and for a grid of photos the default is nothing, or worse, a file name. The seller's title is the best description available, so a cell is read as one item: "Oak bookcase, 45 pounds, 800 metres away, 3 photos". One item, because a cell that is read as photo, title, price and distance costs four swipes for each listing. Within a listing, "Photo 2 of 8" is honest where nobody has written more. Invite sellers to describe a photo, "scratch on the left side", and pass their words on. The blurred placeholder must stay silent; it is decoration.

**Words on pictures need a calculation.** The price is printed in white on the lower edge of the photo. On a dark sofa it is readable, on a white wardrobe it is not. The web's accessibility guidelines ask for a contrast of 4.5 to 1 for ordinary text and 3 to 1 for large text. A dark strip under the text can guarantee that whatever the photo: against the worst case, pure white, a black strip needs an opacity of about 54 per cent for 4.5 to 1. Many designs use 30, which fails on every white wardrobe. A gradient has to reach the figure where the text is, not only at its lower end.

**Large text needs fewer columns.** With the text size set to the largest step, a title in a cell of 128.7 points becomes two letters and three dots. Go to two columns, and at the largest sizes to one. The cells are then wider, so the pixels needed change too: at one column the picture needs the 1200 variant. Code that has "400" written into it shows a blurred photo to precisely the people who asked to see better.

**Movement is a choice.** The shift from placeholder to photo, the zoom from the grid into the page, clips that play by themselves: all of it is optional, and both platforms let a person ask for less of it. With that setting on, replace zooms with a plain change of screen, and let pictures appear without fading.

**Data has a price.** On a prepaid card, 11 MB of pictures nobody looked at is money. Both systems let a person ask apps to save data, and tell an app whether the connection is metered. With such a sign, the marketplace stops fetching ahead, plays no clips, and takes the 400 variant on the listing page until somebody taps for more. It says so in a line at the top: "Saving data: tap a photo to sharpen it".

**A cache is a diary.** The pictures on the disk show what somebody has been looking at. They need no name attached to be private. Keep them inside the app's own storage and out of backups, clear them on signing out, and do not write picture addresses into logs that leave the phone.

## Testing without luck

The bugs of this chapter depend on order: an answer after a cancellation, a small picture after a large one. A test that uses the real network meets such an order once in a thousand runs. The loader was built to accept any function as its download, so a test can hold every answer in its hand and give it when it likes.

The next step is to let chance do the choosing, with a seed so that a failure can be repeated. `loaderComplaint` plays a crowd of rows asking for a dozen photos, changing their minds, and receiving answers in any order, some of them failures.

```swift
/// Plays a random hour with a loader: rows ask, change their minds, pictures
/// arrive or fail, memory runs short. Returns the first thing that went wrong.
func loaderComplaint(seed: Int, steps: Int = 300) -> String? {
    var random = SeededRandom(seed)
    var flying: [String: (Picture?) -> Void] = [:]          // downloads under way
    var complaint: String?
    let loader = PictureLoader(memoryLimit: 3_000_000, disk: { _ in nil }) { key, arrived in
        if flying[key] != nil { complaint = "\(key) is being downloaded twice" }
        flying[key] = arrived
        return { flying[key] = nil }
    }
    var hopes: [Int: (key: String, ticket: Int)] = [:]      // askers still waiting
    var heard: Set<Int> = [], cancelled: Set<Int> = []
    for asker in 0..<steps where complaint == nil {
        switch Int.random(in: 0..<10, using: &random) {
        case 0...4:
            let key = "photo \(Int.random(in: 0..<12, using: &random))"
            let ticket = loader.load(key) { picture in
                if !heard.insert(asker).inserted { complaint = "asker \(asker) was answered twice" }
                if cancelled.contains(asker) { complaint = "asker \(asker) had cancelled" }
                if let picture, picture.key != key { complaint = "asker \(asker) got \(picture.key)" }
                hopes[asker] = nil
            }
            if let ticket { hopes[asker] = (key, ticket) }
        case 5...6:
            guard let (asker, hope) = hopes.min(by: { $0.key < $1.key }) else { continue }
            hopes[asker] = nil
            cancelled.insert(asker)
            loader.cancel(hope.key, ticket: hope.ticket)
        case 7...8:
            guard let key = flying.keys.min(), let arrived = flying.removeValue(forKey: key) else { continue }
            let fails = Int.random(in: 0..<5, using: &random) == 0
            arrived(fails ? nil : Picture(key: key, size: PixelSize(width: 400, height: 400)))
        default:
            loader.memoryWarning()
        }
        if Set(hopes.values.map(\.key)) != Set(flying.keys) { return complaint ?? "downloads and askers do not match" }
    }
    return complaint
}
```

What makes this a test is the list of things that must hold *always*. No photo is downloaded twice at the same time. Nobody is answered twice, or after cancelling, or with somebody else's photo. And after every single step, the set of photos being downloaded is exactly the set that somebody is waiting for. That last rule catches most mistakes, since a forgotten cancellation and a forgotten caller both break it.

Is the list good enough? I removed or changed one line of `PictureLoader` at a time, in six ways: `cancel` that leaves its waiting list behind, or stops the download for everybody, or never stops it; no sharing; failures that are not passed on; callers who are not removed after their answer. All six were reported within the first run of 300 steps. The unchanged loader played 2,000 such runs without a complaint.

**Flings as budgets.** The simulation from "The list knows where it will stop" also works as a test. "At 10 Mbit/s, one fling downloads at most eight rows and leaves nobody waiting" is a statement that a build can check in milliseconds, and it fails on the day somebody turns off cancelling by accident.

**Pictures that carry their own name.** To find the wrong face on a real phone, run the app against a test server that draws each listing's number into its photo. Then scroll by script for ten minutes, stop at random moments, and compare the number in the photo with the number in the title. Neither needs a human eye, and the pair will hardly agree by accident.

**A drawer of awkward files.** Every image pipeline meets these sooner or later, and it is better to meet them in a test:

| File | What should happen |
| --- | --- |
| Zero bytes, or cut off halfway | Failure, file deleted, one more download |
| A web page with the name of a picture | Failure, nothing stored |
| 1 × 1 pixel, and 1 × 10,000 | Shown, without a crash or a division by zero |
| 12,000 × 9,000 pixels | Decoded at size, without a rise in memory |
| Orientation 6 | Upright, and with the right space reserved |
| Transparent PNG on a dark theme | A deliberate background, not black on black |
| Wide colours, with a profile | The same red as on the chart |
| An animation of 500 frames | First frame, unless it is playing |

**On real phones,** measure what a model cannot: the peak of memory while a script scrolls through 500 rows and opens ten listings, and the frames that were missed. Do it on the oldest phone you support, warm, with little free storage. Compare with the last release and not with a target from a book. A rise of 20 per cent in peak memory is a finding, even if nothing crashed.

For comparisons of what is drawn, decide beforehand how much difference is acceptable. Two versions of a decoder will differ by a grey level here and there. A test that asks for identical pixels fails at every system update until somebody deletes it. Comparing with `difference` from the placeholder section, and allowing 2 grey levels or so, asks the question you meant.

## After the release

What does a person notice about pictures? Grey squares, blurred photos, and the app closing. Measure those first, and the causes behind them second.

| Measure | How it is taken | Worth a look when |
| --- | --- | --- |
| Grey time | Seconds for which a cell on the screen had no picture, added up over a visit | Above 4 s for one visit in ten |
| Time to picture | From a cell's appearing to its picture, split by memory, disk and network | The network part doubles in a week |
| Share from each place | Of all pictures shown, how many came from memory, disk, network | Memory falls by 10 points after a release |
| Pixel waste | Pixels decoded divided by pixels shown | Above 2 on any screen |
| Data per visit | Bytes of pictures downloaded, and the part that was never shown | More than a third never shown |
| Memory endings | Visits after which the system stopped the app for memory | Any rise in a new version |
| Failures | By reason: network, missing, cannot decode | Any new reason |

The limits are illustrative; take yours from two normal weeks. One visit in a hundred is enough of a sample for a popular app, chosen once per visit, so that a visit is either measured completely or not at all. No addresses and no listing ids leave the phone, only sizes, times and counts.

Average nothing across kinds of phone. The person with the tablet was invisible in the average. Split by screen width, by memory class and by whether the connection is metered, and look at the slowest tenth.

The marketplace used these numbers to settle the argument about 50 MB or two windows. Half of its Android phones ran with each limit for three weeks. The share from memory differed as the simulation had said it would; grey time did not differ at all, because a disk read behind a prefetched row is invisible; and phones with the smaller cache kept the app alive in the background more often. The smaller limit stayed. (Like the company, the result is invented. Yours may come out differently, which is the reason for measuring.)

**When somebody writes "the pictures don't load",** support asks three questions, in this order. All pictures or some? All means network or configuration, some means files. Is it the same picture tomorrow? If it is, look at the disk cache. And does the listing look right on another phone? If it does not, the problem is on the server. A hidden page in the app shows the last fifty picture requests with size, source, time and result. Its one button sends that list, together with any file that would not decode, and then clears the disk cache. That is kinder than a reinstallation, and it keeps the evidence.

### Build or borrow

Google's own guidance for Android is to use an existing image library, Coil or Glide, and there are well-tried ones for iOS as well. A library brings the cache, the sharing of downloads, the cancelling and years of repaired bugs. Before adopting one, find out what it does by itself, because its defaults become your decisions:

| Question | Why |
| --- | --- |
| How large are its caches? | Glide's disk cache defaults to 250 MB, more than the marketplace allows itself |
| At what size does it decode? | It should take the size from the view, and you should be able to see that it did |
| What does it do when the screens are hidden? | Google's guide lists different defaults for the two libraries: one halves its cache, the other keeps everything |
| What is the key? | It must ignore the changing parts of an address, such as a signature |
| Can you give priorities, and cancel by row? | Otherwise the landing rows wait behind everything else |
| Does it draw a failure or report it? | You need both |

Keep the library behind a small interface of your own, something like the `PictureLoader` of this chapter: ask for a key at a size, get a picture or a failure. Then the rows do not know the library's name, and the rehearsal above can test what they do.

### What it costs

Suppose 200,000 people open the grid each day and see 120 new pictures of 50 KB. That is 1.2 TB a day and 36 TB a month. At an illustrative price of £0.02 a gigabyte the CDN sends a bill of £720. The 92 per cent rule cut the pixels sent by more than a quarter and the bytes by about a fifth, which saves £144 a month.

That is not much money for a team of ten. To each visitor it is 1.2 MB less a day, or ten seconds less waiting at 1 Mbit/s. In work on pictures, the bill is rarely the reason. It is a good thermometer, though: if the bytes per visitor rise in a month in which no screen has changed, something in this chapter has stopped working.

## How the design grows

| Stage | Example | What is enough |
| --- | --- | --- |
| A few dozen small pictures | A settings screen with icons | The platform's own image loading and HTTP cache |
| Hundreds of pictures in a list | A small shop's catalogue | Variants from the server, decoding at size, a byte-limited memory cache |
| Thousands, scrolled fast | The marketplace grid | All of the above, plus one download per picture, cancelling, prefetching by speed, and a disk cache with its own limit |
| Pictures and video in a feed | A social app | Separate budgets for video, which cannot all be kept in memory; play only what is on screen |
| Pictures larger than memory | The county map | Tiles in a pyramid, fetched by what the screen covers |

Many teams use a well-tested image library rather than building the pipeline. That is usually right, but the decisions in this chapter remain yours: which sizes the server offers, the limits, when to prefetch and what to cancel.

A small app should stay on the first two rows for as long as it can. The placeholders, the landing prediction and the split budgets each answer a complaint that somebody made. Before that complaint arrives, they are code to maintain. If you are allowed only one thing beyond the second row, take cancelling: in the fling experiment it was worth more than all the others together.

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
| Stripping metadata before turning the photo | Lamps that lie on their side | Read the orientation, turn the pixels, then save without notes |
| Writing a download straight to its final name | Half a picture, kept for a year | Write to a temporary name, then rename |
| Sending the original when a variant cannot be made | A profile picture that closes the app | Report the failure and show a placeholder |
| Changing the ladder in one step | Every cache is empty at once | Prepare the files, switch by percentages, accept the old sizes |

## In the interview

Questions about feeds, galleries and marketplaces nearly always come down to pictures. Do the memory sum out loud first: decoded pictures cost width × height × 4, and that one number explains why you want server-side sizes, decoding at size, and a byte-limited cache. Then walk through a picture's journey, memory to disk to network and back, and name the two classic list bugs, the wrong face and the jumping layout, with their fixes. Mention cancelling and prefetching, with a number for how far ahead.

### A whole conversation, with comments

The task: design the photo part of an app for a youth football league. The dialogue is invented and shortened; the comments say what the interviewer was weighing.

**Interviewer:** Parents take photos at matches and upload them. Other parents look through them in the evening. Design the photo side of the app.

**Candidate:** Some numbers first, so that I design for the right thing. How many matches, how many photos, and who may see them?

**Interviewer:** Forty matches on a Saturday. A match can easily have 600 photos, because people hold the button down. The photos are for the families of the two teams, nobody else.

**Candidate:** So 24,000 photos on a Saturday, nearly all looked at on Saturday evening, and they are photos of children. The privacy rule will decide more than the size does. May I assume that a family belongs to a team, that a team's families see its matches, and that a parent can withdraw their child's pictures at any time?

**Interviewer:** Yes to all three.

*The candidate has asked three questions and used every answer. Naming the children before being told to is the strongest moment so far.*

**Candidate:** The screen first. Six hundred photos in a grid, three to a row. A cell is about 129 points, 386 pixels on a current phone, so I ask for a 400-pixel version, which is 640 KB decoded. All 600 would be 384 MB, so they cannot all be in memory. I keep a cache of about 50 MB, three or four screens. As files, 600 small pictures are 30 MB, and that fits in the disk cache easily, so an evening of looking back and forth uses the network once.

**Interviewer:** Would you load all 600 when the match is opened?

**Candidate:** The list, yes: the ids, the time of each photo, its shape and a tiny blurred placeholder of about 20 bytes. For 600 photos that is some 60 KB, one request. With it, the scroll bar has its true length from the start, and somebody can drag straight to the second half. The pictures themselves only for the rows on the screen and about nine rows ahead, and none during a fast fling.

And I would not show 600 cells. People hold the button down, so there are bursts of ten nearly equal pictures. I group photos by the same person within two seconds into one cell with a small "10" on it. That could turn 600 into a hundred or so, and it helps the parents more than any cache.

*A change to the product that removes most of the technical problem. Interviewers remember these.*

**Interviewer:** How do you keep strangers from seeing the pictures?

**Candidate:** The pictures come from a CDN, and a long random address alone is not protection, because addresses get forwarded. So each address carries a signature that says who may use it and until when. I would create a fresh one for each request, valid for a minute.

**Interviewer:** What does that do to the cache you described?

**Candidate:** The cache on the phone is found by address. If the address differs every time... then nothing is ever found again. I would download 30 MB on each visit and store every picture many times over. That is a real mistake in what I said.

Let me separate two things. What the picture *is*: the photo's hash and the size, `9f3c2a/400`. That is the key in memory and on disk. And the permission to fetch it: the signature, which belongs only to the request. The loader takes the key, and just before a download it adds a current signature. The CDN has to be set up in the same way, to check the signature and then look the file up without it. The signatures can then live for an hour, and the server can issue one for a whole match instead of one for each picture.

*The first answer was wrong in a way that many real systems have been wrong. The candidate was given one hint, followed it to the consequence, put a number on it, and repaired the design instead of patching it. That counts for more than a smooth answer would have.*

**Interviewer:** Now a parent withdraws a child's pictures. They are on forty phones, in your nice disk caches.

**Candidate:** On the server they go at once, all sizes, and from the CDN by a purge. On the phones I need the app's help. When the app refreshes a match it gets a list of removed ids, and it deletes those files and any grid cell showing them. A phone that is offline will still show them until it connects, so I add a limit: pictures from a match whose list has not been refreshed for seven days are not shown until it has. And I would be honest with the parent that a screenshot is out of our reach.

**Interviewer:** Saturday, five o'clock, the car park of a sports ground. A father has 600 photos and one bar.

**Candidate:** From the ground I would not try to send them all. Resized to 2000 pixels they are about 500 KB each, 300 MB together. On one bar, say 1 Mbit/s, that is 40 minutes. So: he picks up to twenty favourites, or the app suggests one from each burst, and those go now, 10 MB in under a minute and a half. The rest wait for Wi-Fi, handed to the system's background transfer, so that he can lock the phone. Before anything is sent, the photos are turned upright, resized and saved without their notes, because the notes contain the place and the time, and "where this child is every Saturday" is exactly what should not be in a file.

**Interviewer:** He closes the app by swiping it away.

**Candidate:** On iOS that cancels the background transfers, as far as I know, since it counts as the person's own decision. So I keep my own list of what is still to be sent and compare it with the server's list at the next start. The app should also say "412 photos are waiting for Wi-Fi", so that he knows before he deletes anything from his phone.

*"As far as I know" is fine when what follows does not depend on being right. The design works whichever way the system behaves.*

**Interviewer:** Parents on older phones say the app closes while they scroll. You have ten minutes with the code. What do you look for?

**Candidate:** Memory first. Is anything decoded larger than its cell? I would log the decoded size against the size on the screen and look for ratios above two. Then whether the cache counts bytes or pictures. Then who else holds bitmaps: a detail page that keeps every photo it has shown is a favourite. Then I scroll by script for a minute on an old phone and watch the peak, not the average. If it keeps climbing, something is being kept. If it jumps when a certain picture appears, I look at that picture.

**Interviewer:** And what would you leave out of the first version?

**Candidate:** The placeholders, to begin with a plain colour. Video. Recognising faces, which somebody will ask for: it would be useful, and it means processing biometric data about children, so it needs a decision by the league and the parents and not by an app team. I would not leave out cancelling, the grouping of bursts, or the removal list.

*The last answer sorts features by who is hurt if they are missing. The candidate leaves with a design that has a number for each part, one repaired mistake, and nothing that was mentioned only to impress.*

### Questions you may be asked

**"The app is stopped by the system while scrolling the grid. What do you look for?"** Memory. Check whether pictures are decoded at full size, even briefly; whether the cache is limited by count rather than bytes; and whether anything holds on to bitmaps that are off screen. Profile peak memory while scrolling on the oldest supported phone.

**"How would you design the image service's sizes?"** Collect the pixel sizes the app's screens actually need across scales, and offer a short ladder that covers them with steps of about 1.5 to 2 times, so the CDN caches well and the waste stays under about 2 to 4 times the pixels. Make the addresses depend on the content, so caches never need to ask whether a picture changed.

**"Pictures load slowly on a weak signal. What can you do on the phone?"** Ask for smaller variants when the connection is slow or expensive, prefetch earlier if there is capacity to spare, cancel aggressively, keep a larger disk cache so returning visits need no network, and show placeholders in the picture's main colour so the screen looks finished while waiting.

**"A seller uploads ten photos and immediately locks the phone. What happens?"** The photos were resized and stripped of location on the phone, written to the app's folder, and handed to the system's background transfer service, which keeps going while the app is suspended. They go in pieces, so a dropped connection costs one piece. When the last arrives, the listing is created with the idempotency key from the tap, and the seller gets a notification if anything failed.

**"Your cache is limited to 40 MB, and the tools show 110 MB of bitmaps. How?"** Four places to look. Pictures on the screen are held by their views as well, and once the cache drops them they count in addition. Pictures in a wide range of brightness take 8 bytes a pixel, so a cache that assumes 4 is wrong by half. A library in the app may have a second cache. And decoding needs working memory: several large decodes at once can add tens of megabytes for a moment, so limit how many run in parallel.

**"Everything is already on the disk, and scrolling still stutters. Why?"** Something is on the main thread that should not be. A common surprise is that creating an image object from a file does not decode it; the decoding happens when it is first drawn, which is on the way to the screen. Ask for the decoded form explicitly, on a background queue. If that is not it, look at opening thousands of small files, at laying out text, and at formatting dates in every row.

**"Should we convert everything to AVIF?"** For the grid, probably, after a trial: smaller files help most where there are most pictures. Keep JPEG for phones that cannot open it, and let the app ask by name for what it can. Watch three things: the time to decode on cheap phones, which can eat what the download saved; the processor time to encode, which is considerable; and the fact that every converted picture is a new file and starts with empty caches. It changes nothing about memory.

**"The person turns the phone sideways, or unfolds it. What happens to the pictures?"** The number of columns changes, the cells get another width, and the needed variant may change with it. Keep the first visible listing in view, by its id and not by distance. Show the pictures already in memory, stretched, as stand-ins; `standIn` handles this. Fetch new variants only for cells whose stand-in is clearly too small, and only once the new layout has come to rest, since unfolding can pass through several widths.

**"Somebody scrolls for an hour. What keeps growing?"** The pictures do not, if the limits work. Look at everything else: the listings themselves at about 200 bytes each, which is harmless; the placeholders, if they are kept decoded; the set of ids already seen; the record of requests; the pages a list framework keeps. For a very long session keep a window of pages around the screen and load earlier ones again from the database. Then test it: scroll 20,000 rows by script and compare memory at the start and at the end.

**"Add pinch to zoom on the listing photo."** Fetch the 2000 variant when the fingers start to move, and show the 1200 one until it arrives. At 2000 × 1500 it is 12 MB decoded, so keep only one, and let it go when the zoom ends. Beyond the pixels that exist, stop, or show softness; do not fetch the 48 MB original. If the product truly needs more detail, as a map does, that is the point at which tiles begin to pay.

**"Listings can include pictures from other shops' websites. Anything to worry about?"** Do not let phones fetch them directly. The other site would see every viewer's address, could change the picture after it was approved, and offers no variants. Fetch each once on the server, with limits on bytes, pixels and time, check that it really is an image, and from then on treat it like an upload of your own.

**"How would you keep favourites available without a signal?"** Outside the ordinary cache, because the least recently used rule will throw out a favourite that has not been opened for a month. Keep a second folder for pinned pictures with its own count of bytes, show the person how much it uses, and copy a file there from the cache when the heart is tapped, so nothing is downloaded twice. Remove the copy when the heart is removed.

**"The designer wants the photos sharper. What do you say?"** Ask to see where, on which phone. If a cell gets fewer pixels than it has, the ladder is at fault, and that can be fixed for one width. If it has enough pixels and still looks poor, the quality setting is too strong for this kind of photo. If both are right, the seller's photo is blurred, and the remedy is a hint in the camera screen, "hold still, more light", which costs no bandwidth at all.

## Try it

The first five need only paper. The later ones use the listings.

1. A grid shows 24 thumbnails of 300 by 300 pixels. How much memory do they need when unpacked?
2. Why is a limit on the number of cached pictures a poor idea?
3. A `ByteLimitedCache` has a limit of 100. You put a (30), b (30), c (30), get a, put d (30), get b. What does the last `get` return, and which keys remain?
4. A phone with a scale of 2 shows listing photos full width on a screen 414 points wide. With variants of 200, 400, 800, 1200 and 2000, which does it fetch, and how much memory does one 4:3 photo take when decoded?
5. A 6,100,000-byte video is uploaded in pieces of 500,000 bytes. The server has confirmed pieces 0 to 9 and 11. What is left to send?
6. Half of an app's requests need 300 pixels, three in ten need 500 and two in ten need 1000. It may offer two widths. Which two waste least, and how much?
7. A list with rows 130.7 points apart is flung at 20 rows a second on iOS with the normal setting. How many rows does it travel? What if the app chooses the quicker stop of 0.99?
8. In `RowHeights` with 32 rows, which blocks are added to find the top of row 22? Which are touched when row 5 is measured?
9. A photo file is 4000 × 3000 with orientation 8. It is shown over the full width of a phone 390 points wide at a scale of 3. How much height should the page reserve, and how many bytes does the photo take, decoded at the size shown?
10. A panorama of 12,000 × 3,000 pixels is cut into a pyramid of 512-pixel tiles. How many levels has it, how many tiles at full size, and which level is drawn at a zoom of 0.3?
11. A colleague simplifies the loader. What goes wrong, and what is the smallest sequence of events that shows it?

```text
func cancel(_ key: String) {
    waiting[key] = nil
    stop.removeValue(forKey: key)?()
}
```

12. Write a cache with the behaviour of `ByteLimitedCache` in which every operation takes constant time.
13. Write a test that shows the bug of Figure 6, and shows that `quietOnceStopped` removes it.
14. A plant nursery wants an app for its 900 plants: two columns of square photos on a phone 430 points wide at a scale of 3, with a 2-point gap. The marketplace's image service is available. Choose the variant, the memory budget and the look-ahead, and say what you would leave out.

### Answers

**1.** Each takes 300 × 300 × 4 = 360,000 bytes, so 24 take 8,640,000 bytes, about 8.6 MB. The files would be perhaps 20 to 40 KB each, under 1 MB in all; the difference is what decoding costs.

**2.** Pictures differ hugely in size. A hundred chat avatars at 200 × 200 take 16 MB decoded; a hundred listing photos at 1200 × 900 take 432 MB. The same count limit is either far too small for avatars or fatal for large photos. What the system cares about is bytes, so the limit must be in bytes.

**3.** After the first three puts, the cache holds 90. `get a` marks a as the most recent. Putting d needs 120, so the oldest, b, is dropped. The last `get b` returns `nil`, and a, c and d remain, with 90 bytes in use.

**4.** 414 × 2 = 828 pixels are needed, so the 1200 variant, the smallest that is at least 828. Decoded at the size shown, 828 × 621 pixels, it takes about 2.06 MB. If the app decoded the full 1200 × 900 variant instead, it would take 4.32 MB. With the 92 per cent rule, 762 pixels would do, and the app would fetch the 800 variant.

**5.** There are 13 pieces, the last being 100,000 bytes. Pieces 10 and 12 are unconfirmed: bytes 5,000,000 to 5,500,000 and 6,000,000 to 6,100,000, which is 600,000 bytes. Note that piece 11 arrived before piece 10; the server may receive pieces out of order, which is why it reports a set rather than a count.

**6.** The largest need, 1000, must be served, so the question is whether the other width is 300 or 500. The pixels needed, per request and in thousands, are 0.5 × 90 + 0.3 × 250 + 0.2 × 1000 = 320. With 500 and 1000 the service sends 0.8 × 250 + 0.2 × 1000 = 400, a waste of 1.25. With 300 and 1000 it sends 0.5 × 90 + 0.5 × 1000 = 545, or 1.70. So 500 and 1000, although the most common need is 300. A step does most good just above a crowd, and the crowd here includes both small needs.

**7.** Twenty rows a second are 2.61 points per millisecond, and 2.61 × 499.5 is 1,306 points, or 10 rows. The quicker stop gives 2 rows. The distance is proportional to the speed, so a third of the marketplace's 60 rows a second gives a third of its 30 rows.

**8.** 22 is 16 + 4 + 2, so the top of row 22 is the sum of three blocks: rows 0–15, 16–19 and 20–21. Row 5 is at position 6. It is part of the blocks that end at positions 6, 8, 16 and 32, which cover rows 4–5, 0–7, 0–15 and 0–31. Four additions, and `steps` confirms it.

**9.** Orientation 8 is a quarter turn, so the upright photo is 3000 × 4000. At full width it is 390 × 520 points. An app that trusted the file's own numbers would reserve 293 points and the page would jump by 227. Decoded at 1170 × 1560 pixels it takes 7.3 MB, against 4.1 MB for a photo of the same file size lying down. Upright photos are the expensive ones on a phone.

**10.** The long side is halved from 12,000 to 6,000, 3,000, 1,500, 750 and 375, so there are six levels. At full size there are 24 × 6 = 144 tiles. At a zoom of 0.3, level 1 would be shown at 0.6 of its size, which is sharp, and level 2 would have to be enlarged by 1.2, so `level` picks 1. Taking the nearest instead would give level 2 and a quarter as many tiles.

**11.** It cancels for everybody. Rows A and B both show Leo's avatar. A asks, B asks and shares the download, A scrolls away and cancels. The waiting list is thrown away with B in it, and B shows a placeholder for ever. Three events are enough: ask, ask, cancel. In use it appears as "sometimes an avatar is missing until I scroll away and back". The ticket exists so that one row can leave without speaking for the others.

**12.** Keep a dictionary for finding an entry, and link the entries in order of use, so that the oldest is always at one end.

```swift
/// The same cache as `ByteLimitedCache`, but every operation takes constant
/// time: a dictionary finds an entry, and a chain keeps the entries in order of use.
final class ChainedCache<Value> {
    private final class Entry {
        let key: String, value: Value, bytes: Int
        weak var newer: Entry?
        weak var older: Entry?
        init(_ key: String, _ value: Value, _ bytes: Int) { (self.key, self.value, self.bytes) = (key, value, bytes) }
    }
    private var entries: [String: Entry] = [:]
    private weak var oldest: Entry?
    private weak var newest: Entry?
    private(set) var bytes = 0
    let limit: Int

    init(limit: Int) { self.limit = limit }

    func get(_ key: String) -> Value? {
        guard let entry = entries[key] else { return nil }
        unlink(entry)
        append(entry)
        return entry.value
    }

    func put(_ key: String, _ value: Value, bytes size: Int) {
        remove(key)
        guard size <= limit else { return }
        while bytes + size > limit, let oldest { remove(oldest.key) }
        let entry = Entry(key, value, size)
        entries[key] = entry
        append(entry)
        bytes += size
    }

    func remove(_ key: String) {
        guard let entry = entries.removeValue(forKey: key) else { return }
        unlink(entry)
        bytes -= entry.bytes
    }

    private func append(_ entry: Entry) {
        if let newest { newest.newer = entry; entry.older = newest } else { oldest = entry }
        newest = entry
    }

    private func unlink(_ entry: Entry) {
        if let older = entry.older { older.newer = entry.newer } else { oldest = entry.newer }
        if let newer = entry.newer { newer.older = entry.older } else { newest = entry.older }
        entry.newer = nil
        entry.older = nil
    }
}
```

The links are `weak`, and the dictionary alone owns the entries. With ordinary links the cache works too, until it is thrown away. Freeing the first entry then frees the second, which frees the third, one inside the other, and with a chain of a hundred thousand entries the program can run out of stack. The best test for such a cache is the slow one: give both the same few thousand random operations and compare every answer.

**13.** The download is a function, so the test can keep its answers and give them in the order it wants.

```swift
/// Plays Figure 6: a row asks, cancels and asks again, and only then does the
/// first download report its end. True if the row still gets its picture.
func survivesGoodbye(wrapped: Bool) -> Bool {
    var answers: [(Picture?) -> Void] = []          // one for each download, in order
    let network: PictureLoader.Download = { _, answer in answers.append(answer); return {} }
    let loader = PictureLoader(memoryLimit: 1_000_000, disk: { _ in nil },
                               download: wrapped ? quietOnceStopped(network) : network)
    var seen: [Picture?] = []
    if let ticket = loader.load("bike", done: { seen.append($0) }) { loader.cancel("bike", ticket: ticket) }
    loader.load("bike") { seen.append($0) }
    answers[0](nil)                                 // "cancelled", reported late
    answers[1](Picture(key: "bike", size: PixelSize(width: 400, height: 400)))
    return seen.count == 1 && seen[0] != nil
}
```

`survivesGoodbye(wrapped: false)` is false: the row hears "failed" and the picture is delivered to nobody. With the wrapper it is true.

**14.** A cell is (430 − 2) / 2 = 214 points, or 642 pixels, so the 800 variant; the 92 per cent rule does not help, since 400 is far too small. Decoded it is 2.56 MB, four times a marketplace cell. A screen shows about five rows, ten pictures, 26 MB, so a cache of 50 MB holds two screens. That is enough, because the collection is small. At an illustrative 110 KB a file, all 900 take 99 MB, so after a season nearly everything comes from disk.

Look ahead by time: with rows 216 points high somebody scrolls at perhaps three a second, and 1.5 seconds of waiting means five rows, ten pictures, about 1.1 MB. What to leave out? Tiles, clips, landing prediction, split budgets. The grid never flies past thousands of rows, since it has only 450. Better use of the time: a gardener stands in a greenhouse without a signal, so offer to fetch all 900 pictures once, on Wi-Fi, and the app has no loading left to optimise.

## Summary

A decoded picture costs width × height × 4 bytes, whatever its file size, so ask the server for a size variant close to what you show, chosen from a short ladder that caches well, and decode straight to the size on screen. Choose the ladder from the widths your screens really ask for, and let a variant that is slightly too small do.

Look for pictures in memory, then on disk, then on the network. The memory cache is limited by bytes, drops the least recently used, and gives most of itself back when the app leaves the screen; pictures with different futures get separate budgets. On disk, addresses change when content does, and a file gets its name only once it is complete. Download each picture once however many rows want it, stop downloads nobody wants, and let no stopped download speak again. Keep the queue in the app, where its order can still be changed.

Rows are reused, so clear the old picture at once and check that an answer still belongs to the row. A photo may only gain pixels. Reserve space from sizes sent with the data, remember a row and not a distance, and update by identity. Fetch ahead by a distance worked out from scroll speed and download time. During a fling, fetch the place where the list will stop.

For uploads, turn, resize and strip on the phone, in that order, send in pieces through the system's background service, and show the listing at once. Keep one original and make every size from it. When a picture must go, remember the copies that nobody asks for any more.

What is scarce differs: the downlink for the marketplace, decoding for the swatches, memory for the map, the uplink for the vet. Find out which it is before you choose from this chapter, do the sum, and then measure on the oldest phone you support.
