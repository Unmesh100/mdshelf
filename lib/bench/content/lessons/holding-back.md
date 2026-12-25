---
title: Holding Back
subject: optimising
order: 3
summary: A model that fits its data perfectly may have learned the noise. A small penalty keeps it honest.
tries: pulling-back, drop-some, fair-folds
reads: learning-systems/04-from-baseline-to-model, learning-systems/05-measuring-what-matters
---
Give a curve enough freedom and it will pass through every point you have. That sounds like success. But the points have noise in them, and a curve that hits every one has learned the noise too.

::figure hold-back::

The curve has 11 numbers to play with, and there are 11 points. With almost no penalty it threads them all, and swings wildly in between.

### Try this

1. Look at the two misses under the figure. On its own points the curve is nearly perfect, and on new ones it is much worse. That gap is **overfitting**.
2. Raise the penalty bit by bit. The miss on the old points *rises*, while the miss on new ones falls.
3. Keep going to the far end. Now the curve can hardly bend at all, and both are bad. That is **underfitting**.

### What the penalty does

Instead of only asking for small misses, ask for small misses *and* small weights:

$$\text{loss} = \sum (\text{miss})^2 + \lambda \sum w^2$$

Wild swings need huge weights that cancel each other out. Make weights cost something, and the curve will bend only where the data insists. This is **ridge regression**, known as **weight decay** in neural networks.

Penalising the plain size of the weights, $|w|$, does something else: it pushes many of them to exactly 0, and so chooses which inputs to use. That is the **lasso**.

### How much?

You cannot tell from the training error, because it always prefers no penalty at all. Hold some data back, try several values, and take the one that does best on data the model has not seen.

There are other ways to hold back: stop training early, switch off random parts of the network, or get more data. The last is the best, and usually the most expensive.

## Check yourself

### You raise the penalty. What must happen to the error on the training points?
- [ ] It goes down
- [x] It stays the same or goes up
- [ ] It becomes equal to the error on new points
> With no penalty the fit to the training points is as good as it can be. Any pull away from that can only cost.

### Training error 1%, error on new data 20%. What is the most promising change?
- [x] More penalty, or more data
- [ ] A larger model with less penalty
- [ ] Training for longer
> A large gap means the model has learned things that hold only for the training data.

### Why not choose the penalty that gives the lowest training error?
- [ ] It would take too long to find
- [ ] Training error is always random
- [x] That is always no penalty at all
> The training error rewards learning by heart. Use data that was held back.
