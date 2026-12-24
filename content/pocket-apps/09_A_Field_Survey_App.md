# 09. A Field Survey App

Rangers walk through forests and record the trees they see: species, size, health, a photo and a position. There is no signal for hours at a time. At the end of the week a scientist needs clean data on a map.

## Find out what matters

**Interviewer:** Design an app for recording trees.
**Candidate:** How long can a ranger be without a connection?
**Interviewer:** Up to four days.
**Candidate:** Can two rangers record the same tree?
**Interviewer:** Yes, by accident. The scientist wants to find those.
**Candidate:** How many records and photos are there per day?
**Interviewer:** About 200 trees, with two photos each.
**Candidate:** What would be a disaster?
**Interviewer:** Losing a day of work.

"Losing a day of work" is the requirement to design around.

## Size it up

That is 400 photos a day. At 3 MB each it comes to 1.2 GB a day and nearly 5 GB in four days. The text is tiny by comparison. So photos and records need separate treatment: records first, because they are small and precious, and photos afterwards on Wi-Fi.

Shrinking photos to about 500 KB brings four days down to 800 MB. Ask the scientist if that is good enough to identify a leaf.

## On the device

- **Records** go in a local database and are saved field by field while the ranger types, not when they press *Done*.
- **Photos** are files, and the database holds their names and fingerprints.
- **Identities** are created on the phone as random unique values, so a tree has its final identity from the first moment. The server never needs to rename it.
- **Maps** of the area are downloaded before the trip. The app checks for them on the evening before and warns if they are missing.

## Position

Turn on precise location when a new record is opened, wait for a good reading and turn it off. Save the accuracy with the position. Under dense trees it may be 30 metres, and the scientist needs to know that.

## Possible duplicates

The server compares each new tree with those nearby. The same species, a similar size and a distance smaller than the two accuracies combined make it a *possible* duplicate. The app does not decide. It shows the scientist both photos side by side.

### Swift
```swift
import Foundation

struct Tree {
    let species: String
    let trunk: Double       // centimetres around
    let latitude: Double
    let longitude: Double
    let accuracy: Double    // metres
}

/// Metres between two points. Accurate enough for short distances.
func metres(_ a: Tree, _ b: Tree) -> Double {
    let perDegree = 111_320.0
    let north = (a.latitude - b.latitude) * perDegree
    let middle = (a.latitude + b.latitude) / 2 * .pi / 180
    let east = (a.longitude - b.longitude) * perDegree * cos(middle)
    return (north * north + east * east).squareRoot()
}

func mayBeSameTree(_ a: Tree, _ b: Tree) -> Bool {
    a.species == b.species
        && abs(a.trunk - b.trunk) <= 0.1 * max(a.trunk, b.trunk)
        && metres(a, b) <= a.accuracy + b.accuracy
}
```

## Getting it home

The phone sends records through an outbox. Photos go through the system's transfer service, in pieces, on Wi-Fi unless the ranger allows otherwise. A photo is deleted from the phone only when the server has confirmed its fingerprint *and* a week has passed.

One screen answers the question every ranger has on Friday: "Is it all in?" It shows records sent, photos sent and anything that needs attention.

## Protecting a day of work

Phones break and fall into rivers. Offer a second copy: when two rangers meet, their phones can exchange unsent records directly. Because identities are unique and records are merged field by field, it does no harm if both phones later upload the same ones.

## In the hand

Rangers wear gloves, and the sun is bright. Use large buttons, strong contrast and the last species as the default. Fewer taps per tree saves more time than any clever syncing.

## Try it

1. The list of species is updated in the middle of a trip. What happens to records that use an old name?
2. A phone's clock is wrong by a day. How would you notice, and which records are affected?
