---
title: The Most Likely Story
subject: statistics
order: 4
summary: Choose the numbers that would have made your data least surprising. Most losses come from this one idea.
tries: price-of-being-wrong, yes-or-no-line, soft-clusters
reads: learning-systems/04-from-baseline-to-model
---
You have nine measurements and believe they come from a bell curve. Which bell curve?

Turn the question around. Take any curve and ask: *if this were the source, how likely would my nine points be?* Do that for every curve and pick the winner. This is **maximum likelihood**.

::figure likely-story::

The orange sticks show how much chance your curve gives to each point. Multiply them all together for the likelihood of the lot. Nine small numbers multiplied make a tiny one, so we add their logarithms instead.

### Try this

1. Move the middle until the score is as high as you can get it.
2. Now adjust the spread. Too narrow, and a point far out gets almost no chance, which ruins the score. Too wide, and every point gets a little less than it could.
3. Press the button. The best middle is the plain average, and the best spread is that of the points.

So the average is not just a habit. For a bell curve, it is the most likely story.

### Losses in disguise

Training minimises a loss, and most losses are this idea with a minus sign:

- Assume bell-shaped noise around your prediction, and the log-likelihood becomes the **squared error**.
- Assume a choice among classes, and it becomes **cross-entropy**.
- Assume noise with heavier tails, and it becomes the **plain size of the miss**.

When you choose a loss, you are saying what kind of mistakes you expect.

### Where it goes wrong

With little data, the most likely story can be silly. Flip a coin three times and get three heads: the most likely coin always lands heads. A mild belief about what is reasonable, a *prior*, pulls such answers back. That is what the penalty in [Holding Back](/bench/lessons/holding-back/) amounts to.

## Check yourself

### Why add logarithms instead of multiplying the chances?
- [ ] It gives a different, better winner
- [x] The product becomes too small for a computer to hold
- [ ] Logarithms are always positive
> The winner is the same, because the logarithm never changes which of two numbers is larger. A product of thousands of small chances would round to 0.

### Minimising squared error is the same as maximum likelihood if
- [x] the misses follow a bell curve with the same spread everywhere
- [ ] the data has no mistakes in it
- [ ] the model is a straight line
> The log of a bell curve is a constant minus the squared distance. The model can be anything.

### You see 3 heads in 3 flips. What does maximum likelihood say about the coin?
- [ ] It is probably fair
- [ ] It cannot say anything
- [x] It lands heads every time
> That is the coin that makes three heads least surprising. With so little data, a prior is worth having.
