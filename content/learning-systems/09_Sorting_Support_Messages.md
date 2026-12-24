# 09. Sorting Support Messages

A company gets 20,000 messages a day. Each has to reach the right team, and a few are urgent. People do it by hand, which takes hours and delays the urgent ones.

## What does better look like?

Not "high accuracy". Better means that customers get an answer sooner and staff pass fewer messages on. So the product measure is *time until the right team replies*, and the number to watch is how often a message is passed on.

## Labels you already have

Years of messages were sorted by hand. The first team chosen is often wrong, so use the team that *closed* each message. Skip those closed as duplicates or by a bulk action. Then have experts label a thousand recent messages carefully, for testing only.

Some teams were renamed or merged. Map the old names to the new ones first, or the model will learn departments that no longer exist.

## Start small

1. **Rules.** "Password" goes to accounts. This handles a share of messages on the first day.
2. **Word counts with a linear model.** It trains in seconds, and you can see which words drive each decision.
3. **A pretrained language model,** adapted with your examples. It handles spelling mistakes, several languages and unusual wording.

Move from 2 to 3 only if the gain is worth the extra cost and delay. For short messages in one language, it may not be.

## Knowing when not to answer

The most useful feature of this system is the ability to say "not sure". Send confident cases straight to a team, and leave the rest to a person, with the model's top three suggestions shown.

Choose the line from data. Find the lowest confidence at which the automatic decisions are still as good as you need.

### Python
```python
def automation_line(confidence, correct, needed=0.95):
    """The lowest confidence at which automatic decisions meet the target.

    Returns (line, share automated), or (None, 0.0) if no line is good enough.
    """
    ranked = sorted(zip(confidence, correct), reverse=True)
    best, right = (None, 0.0), 0
    for count, (score, ok) in enumerate(ranked, start=1):
        right += ok
        last_of_ties = count == len(ranked) or ranked[count][0] != score
        if last_of_ties and right / count >= needed:
            best = (score, count / len(ranked))
    return best
```

The share automated is a number that managers understand: "we can sort 70% of messages at 95% accuracy". When the model improves, the share goes up and the promise stays the same.

## Urgent is a separate question

Do not make "urgent" one of the teams. A billing message can be urgent too. Use a second model with a yes or no answer, and set its line for high recall. Reading ten messages that were not urgent costs a few minutes. Missing one from someone locked out of a medical device costs far more.

Keep a few hard rules on top. Certain words always reach a person, whatever the model says.

## Keep learning

Each time staff move a message, that is a new label. Messages the model was unsure about teach it most, so have those labelled first. Also check a random sample of the confident ones, because nobody corrects a mistake they never see.

## Try it

1. A new product launches and brings a new kind of message. How would you notice, and what happens until the model has learned it?
2. How would you explain to a customer why their message went to the wrong team?
