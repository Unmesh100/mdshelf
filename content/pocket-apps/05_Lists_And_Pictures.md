# 05. Lists and Pictures

Half of all apps are a list with pictures in it. It is also where phones struggle, because images are far bigger in memory than they look on disk.

## Do the sum

A photo from a phone is about 4,000 by 3,000 pixels. As a file it is 3 MB. To draw it, the phone unpacks it to 4 bytes per pixel:

$$4000 \times 3000 \times 4 = 48\ \text{MB}$$

Twenty of those on a scrolling list would use nearly a gigabyte, and the system would close the app. If the picture is shown at 400 by 300 pixels, the unpacked size is under half a megabyte. So the first rule is to ask the server for the size you will show, and the second is to shrink while decoding, not after.

## Three places to look

1. **Memory,** for pictures that were on screen a moment ago. Instant.
2. **Disk,** for pictures seen earlier. A few milliseconds, off the main thread.
3. **The network,** when neither has it.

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

## The wrong face

Lists reuse their rows. A row starts loading Ana's photo, scrolls away and is reused for Ben. Then Ana's photo arrives and appears next to Ben's name. Before showing a picture, check that the row still wants it, and cancel the request when the row is reused.

## Smooth scrolling

- Keep a space of the right size while a picture loads, so that nothing jumps.
- Decode pictures and format dates away from the main thread.
- Load a little ahead in the direction of travel, and stop if the person scrolls fast.
- Draw rows only as they appear, not all ten thousand at once.

## Uploading pictures

Shrink first, if the product allows it. Upload in pieces through the system's background service, so that it continues after the app is closed. Show the local copy straight away with a small progress mark.

## Try it

1. A grid shows 24 thumbnails of 300 by 300 pixels. How much memory do they need when unpacked?
2. Why is a limit on the number of cached pictures a poor idea?
