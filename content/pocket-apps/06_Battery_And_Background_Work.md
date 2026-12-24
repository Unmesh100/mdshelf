# 06. Battery and Background Work

People do not see which app drained the battery until they open the settings page that lists them in order. The aim is not to be on it.

## What uses power

- **The screen.** Mostly not up to you, though dark pages help on some displays.
- **The radio.** It stays awake for several seconds after each transfer, so ten small requests a few seconds apart cost far more than one larger one.
- **Location.** Precise satellite positioning is expensive. Knowing the neighbourhood is cheap.
- **Work on the processor,** above all work that runs while the screen is off.

The common theme is to gather work together, do it once and then be quiet.

## Ask the system to run it

Modern phones do not let apps run freely in the background. You describe the job and its conditions, and the system picks a moment: *upload these when on Wi-Fi*, *refresh this about once a day, preferably while charging*.

| Need | Tool |
| --- | --- |
| Finish a short task when the app is closing | A few extra seconds from the system |
| A transfer that must survive closing | The background transfer service |
| Regular refresh, exact time not important | Scheduled background work |
| Something the person is following now, such as a run | An ongoing activity, visible to them |
| React to something on the server | A push notification |

Never promise that something will happen at an exact time in the background. It may be delayed for hours, or not run at all.

## Jobs must survive being cut off

The system can stop a job halfway. Write it as small steps, save after each and continue from the last one. Doing a step twice should be harmless.

### Swift
```swift
struct ResumableJob {
    let steps: [String]
    private(set) var done: Int  // saved after every step

    init(steps: [String], done: Int = 0) {
        self.steps = steps
        self.done = done
    }

    /// Work until finished or out of time. Returns true when nothing is left.
    mutating func run(hasTime: () -> Bool, perform: (String) -> Bool, save: (Int) -> Void) -> Bool {
        while done < steps.count {
            guard hasTime(), perform(steps[done]) else { return false }
            done += 1
            save(done)
        }
        return true
    }
}
```

## Location, politely

Ask yourself how precise it has to be. A weather app needs the town. A running app needs every turn, but only during a run. Ask for the lowest accuracy that works, stop as soon as you can, and let the system tell you when someone enters an area instead of checking yourself.

## Measure it

Use the tools from the platform makers to record energy use during ordinary sessions, including an hour in a pocket. Compare versions before release. Look at how many background wake-ups each user gets per day, because that number tends to creep up as teams add features.

## Try it

1. An app sends a small usage report after every tap. What would you change?
2. A step counter needs data all day. How can it avoid running all day?
