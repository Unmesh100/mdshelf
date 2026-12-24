# 10. A Walking Tour App

You put in your headphones, start walking, and stories about the city play as you pass each place. It should work abroad, without a data plan, with the phone in your pocket.

## Narrow it down

**Interviewer:** Design an audio tour app.
**Candidate:** Does the audio start by itself, or does the person press play?
**Interviewer:** By itself, when they come near a stop.
**Candidate:** Must people follow a fixed route?
**Interviewer:** There is a suggested route, but they can wander.
**Candidate:** Must it work with no connection?
**Interviewer:** Yes, once a tour is downloaded.
**Candidate:** How long is a tour?
**Interviewer:** About two hours and 20 stops.

The awkward requirement is starting by itself. It means location for two hours with the screen off, and a battery that still has to call a taxi afterwards.

## The tour as a package

A tour is one download: a small file that describes the stops, 20 audio clips, some photos and map tiles for the area. At a speaking quality of 64 kilobits per second, an hour of audio is about 29 MB, so the whole package might be 60 to 80 MB.

Give the package a version. Download a new one *beside* the old one, check it and then switch. Never change a tour that someone is walking through.

## When to play

The simple rule is "play when closer than 30 metres". It fails in practice. Positions jump around between tall buildings, so the app would start, stop and start again. Three additions make it calm:

- Enter a stop at 30 metres, and leave it only beyond 50.
- Ignore readings that are too inaccurate.
- Do not interrupt a story that is playing, and do not repeat one by itself.

### Swift
```swift
struct Stop {
    let name: String
    let enter: Double  // metres
    let leave: Double  // metres, larger than enter
}

struct Guide {
    private(set) var inside: String?
    private(set) var played: Set<String> = []

    /// Returns the name of a story to start now, if any.
    mutating func update(distances: [(stop: Stop, metres: Double)], accuracy: Double, isPlaying: Bool) -> String? {
        guard accuracy <= 40 else { return nil }
        if let current = inside,
           let here = distances.first(where: { $0.stop.name == current }),
           here.metres > here.stop.leave {
            inside = nil
        }
        if inside == nil {
            inside = distances
                .filter { $0.metres <= $0.stop.enter }
                .min { $0.metres < $1.metres }?.stop.name
        }
        guard let name = inside, !isPlaying, !played.contains(name) else { return nil }
        played.insert(name)
        return name
    }
}
```

Using a larger distance for leaving than for entering is called hysteresis. Thermostats use the same idea to avoid switching on and off all day.

## Saving the battery

A person walks at about 1.4 metres per second. If the nearest stop is 400 metres away, nothing can happen for several minutes. So use cheap, rough positions while far away and precise ones when a stop is near. Ask the system to wake the app when someone enters an area around each stop.

The person has started this activity and expects it to continue, so show it openly on the lock screen, with pause and skip.

## Sound with manners

Lower the volume or pause when navigation speaks, a call comes in or the headphones are pulled out. When a call ends, go back a few seconds before continuing. Support the buttons on headphones, because the phone is in a pocket.

## If location is refused

The app is still useful. Show the list and the map, and let people press play at each stop. Explain once what automatic playing would add, and do not ask again and again.

## What do we learn?

Useful questions are which stops people skip, where they leave the route and whether they finish. These can be answered by counting events for each stop, saved on the phone and sent later. There is no need to keep the whole path someone walked, so do not collect it.

## Try it

1. Two stops are 25 metres apart. What does the code above do, and is it what you would want?
2. A museum on the route is closed today. How could the app know, if it is offline?
