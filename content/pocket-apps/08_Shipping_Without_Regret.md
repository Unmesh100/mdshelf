# 08. Shipping Without Regret

On the web, a bad release can be undone in minutes. On phones it can take days, and some people will keep the broken version for months. So the work goes into finding problems early and being able to switch things off.

## Separate shipping from turning on

Put new features behind a switch that the server controls. The code goes out turned off. Then you turn it on for the team, for 1% of people, for 10% and for everyone. If something breaks, turn it off without a new release.

The switch has to work when the server cannot be reached. Keep the last known values on the device, and build in a safe default for the first launch.

### Swift
```swift
struct Flag {
    let name: String
    let percent: Int          // 0 to 100
    let minimumBuild: Int
}

/// A stable number from 0 to 99 for this user and flag (FNV-1a hash).
func bucket(user: String, flag: String) -> Int {
    var hash: UInt64 = 0xcbf2_9ce4_8422_2325
    for byte in "\(flag):\(user)".utf8 {
        hash = (hash ^ UInt64(byte)) &* 0x0000_0100_0000_01b3
    }
    return Int((hash ^ (hash >> 32)) % 100)
}

func isOn(_ flag: Flag?, user: String, build: Int) -> Bool {
    guard let flag, build >= flag.minimumBuild else { return false }
    return bucket(user: user, flag: flag.name) < flag.percent
}
```

Swift's own `hashValue` changes every time the app starts, so it cannot be used here. A person would flicker in and out of the feature.

The minimum build matters too. If version 40 has a crash in the feature, turn it on for build 41 and later only.

Remove a flag once everyone has the feature. Old switches pile up, and nobody dares to touch them.

## Release in stages

App stores can offer an update to a small share of people first. Watch these before going further:

- Share of sessions without a crash, compared with the last version.
- Time until the app is usable.
- The main thing people do: orders, messages, bookings.
- Reviews and support messages that mention the version.

Decide *beforehand* which numbers would make you stop.

## Moving stored data

An update may need to change the local database. Someone may skip five versions, so keep every step from old to new and run them in order. Test with real old databases, not only empty ones. If a step fails, keep the original file, and send any unsent changes to the server before you give up on it.

## Learn from crashes

Collect crash reports with the version, the device and the last few things that happened, without personal content. Sort them by the number of *people* affected, not by the number of crashes, because one unlucky phone can crash a thousand times.

## Test where it hurts

Automated tests cover the logic. The bugs that reach people often come from elsewhere: a small and old phone, a full disk, a slow network, large text, a right-to-left language, a call in the middle of paying. Keep a short list and go through it before each release.

## Try it

1. A flag is on for 10% of people. You raise it to 20%. Which of the first 10% lose the feature?
2. An update cannot read the old database for 0.5% of people. What do they see?
