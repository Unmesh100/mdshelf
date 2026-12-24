# 07. Notifications Worth Reading

A notification interrupts someone's dinner. Send a useful one and you are welcome back. Send three that are not, and you are switched off for good, along with the one that mattered.

## The path of a message

1. The app asks the person for permission and the system for an address, called a token.
2. The app sends the token to your server, together with the user and device.
3. Something happens, and your server sends a message to the platform's push service.
4. The push service delivers it to the phone, usually within seconds.

You control the first three steps. The fourth can fail silently. The phone may be off, or the message may be dropped or grouped with others. So a push must never be the only record of something important. The app always checks with the server when it opens.

## Tokens wander

Tokens change when an app is reinstalled or restored to a new phone. Send the current one each time the app starts. Delete a token when the push service says it is dead, and unlink it at sign-out. Otherwise the next owner of a shared tablet gets someone else's messages.

## Should this one be sent?

Put the decision in one place on the server, not in each feature. It considers what the person has chosen, the time where they are, what was already sent and how urgent it is.

### Swift
```swift
enum Decision: Equatable { case send, hold(untilHour: Int), drop }

struct Preferences {
    var mutedTopics: Set<String> = []
    var quietFrom = 22
    var quietTo = 8
    var dailyLimit = 5
}

func decide(topic: String, urgent: Bool, localHour: Int, sentToday: Int, _ wishes: Preferences) -> Decision {
    if wishes.mutedTopics.contains(topic) { return .drop }
    if urgent { return .send }
    let from = wishes.quietFrom, to = wishes.quietTo
    let isQuiet = from <= to ? (from..<to).contains(localHour) : localHour >= from || localHour < to
    if isQuiet { return .hold(untilHour: to) }
    return sentToday >= wishes.dailyLimit ? .drop : .send
}
```

The line for quiet hours has two forms because the night passes midnight. It is a classic source of mistakes, and worth a test for each side.

*Urgent* should be rare: a login code, a taxi that has arrived. If a sale can be marked urgent, the word has lost its meaning.

## Group and replace

Twenty likes should be one line that says "20 people liked your photo". Give related messages the same key, so that a new one replaces the old one. If a delivery moves from "nearby" to "delivered", nobody needs both.

## Ask at the right moment

A permission box on first launch gets refused, and the system will not let you ask again. Wait until there is a reason. After someone books a ticket: "Shall we tell you if the platform changes?" If they agree, show the system's box.

## Where does a tap lead?

Straight to the thing itself, even if the app was closed and the person has to sign in first. Carry the destination through those steps. If the item no longer exists, say so and show the nearest useful page.

## Private words

Notifications appear on locked screens. Use "You have a new message from your clinic" and not the result of the test.

## Try it

1. Choose the grouping key for a chat app: per message, per chat or per person?
2. Quiet hours run from 22 to 8, and the person flies across six time zones. What should happen?
