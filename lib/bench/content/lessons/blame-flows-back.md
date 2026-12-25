---
title: Blame Flows Back
subject: calculus
order: 3
summary: Run a calculation forward, then walk back through it once and learn what every number did to the result.
tries: send-the-blame-back, price-of-being-wrong, train-only-the-patch
reads: learning-systems/04-from-baseline-to-model
---
A network is a long chain of small sums: multiply, add, bend, repeat. At the end comes one number that says how wrong it was. Which of the many numbers along the way were to blame?

You could nudge each one and run everything again. With a million weights, that is a million runs for a single step of learning. **Backpropagation** does it in one walk back.

::figure blame-graph::

### Try this

1. Press **Back one step** four times, and read the sentence at each stop.
2. At the end, press **Learn from it** a few times. Each press moves $w$ and $b$ a little against their blame. Watch the loss.
3. Set $w$ to 2 and $b$ to 1. The guess is exact, and all the blame is 0.

### The one rule

Each box needs to know only two things: the blame that arrives from its right, and its own slope. Multiply them and pass the result on to the left.

$$\frac{\partial L}{\partial w} = \frac{\partial L}{\partial y} \cdot \frac{\partial y}{\partial w}$$

This is the **chain rule**. Three cases cover most of a network:

- **A sum** hands the same blame to all its parts.
- **A product** gives each part the blame times *the other* number. So a weight attached to an input of 0 gets no blame, and learns nothing from that example.
- **A bend** such as ReLU lets blame through where it was open and stops it where it was shut.

If a number is used in two places, it collects blame from both, and you add them.

### What it costs

The walk back needs the values from the walk forward: you saw that the blame for $w$ depends on $x$. So they must be kept in memory until you return. That is why training a model takes far more memory than running it.

## Check yourself

### Blame of 6 arrives at a box that computes `a × b`, with `a = 2` and `b = 5`. What goes to `a`?
- [ ] 6
- [ ] 12
- [x] 30
> A product passes on the blame times the other number: 6 × 5. Then b gets 6 × 2 = 12.

### An input is 0 for one example. What does the weight that multiplies it learn from that example?
- [x] Nothing, since its blame is 0
- [ ] As much as every other weight
- [ ] It is reset to 0
> The blame for the weight is multiplied by the input. Whatever that weight was, it made no difference here.

### Why does training need more memory than running the model?
- [ ] The weights are stored twice
- [x] The values from the way forward are kept for the way back
- [ ] The loss takes as much room as the model
> Every product needs its other factor on the way back. When memory is short, some values are dropped and computed again.
