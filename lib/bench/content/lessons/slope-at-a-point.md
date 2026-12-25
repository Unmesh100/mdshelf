---
title: The Slope at a Point
subject: calculus
order: 1
summary: Zoom in on a curve until it looks straight. The slope you see there is the derivative.
tries: send-the-blame-back, price-of-being-wrong
reads: learning-systems/04-from-baseline-to-model
---
How steep is a curve? Pick two points and you can say: it rose this much over that distance. But the answer depends on the points you picked. The *slope at one point* sounds like nonsense, since one point has no rise and no distance.

The way out is to bring the second point closer and closer, and see where the answer is heading.

$$f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}$$

::figure slope-at-point::

### Try this

1. Close the gap slowly. The line through the two points swings, then settles.
2. Leave the gap small and slide the point. The slope is positive on the way up, negative on the way down, and 0 at the top of each hill and the floor of each valley.
3. Look at the error as you close the gap. Half the gap gives about half the error.

### Why learning needs it

Training a model means changing numbers to make an error smaller. The derivative answers the only question that matters for one number: *if I nudge this up a little, does the error go up or down, and how fast?* Then you nudge it the other way.

### On a computer, smaller is not always better

You might think a gap of 0.0000000000000001 gives a perfect answer. It gives rubbish. Computers keep about 16 digits, and subtracting two nearly equal numbers throws most of them away.

If you check a derivative numerically, use a gap around 0.00001 and look both ways:

$$\frac{f(x + h) - f(x - h)}{2h}$$

Here half the gap gives a *quarter* of the error, because the first mistakes on each side cancel out. It is the standard way to test whether a gradient you worked out by hand is right.

## Check yourself

### The derivative of the error with respect to a weight is 3. You want less error. What do you do?
- [ ] Make the weight larger
- [x] Make the weight smaller
- [ ] Leave it, since 3 is positive
> A positive slope means the error climbs as the weight grows, so go the other way.

### At the lowest point of a smooth curve, the derivative is
- [ ] as negative as it gets
- [ ] not defined
- [x] zero
> On the left the curve falls, on the right it rises, so in between the slope passes through 0. Tops of hills have slope 0 as well, so 0 alone does not prove you are at the bottom.

### Why does a tiny gap such as 1e-16 give a bad numerical derivative?
- [x] The two values agree in nearly all their digits, and the difference is mostly rounding
- [ ] The curve is not smooth at that scale
- [ ] The formula needs a gap of at least 1
> The gap can be smaller than the last digit the computer keeps, so `x + h` may not even differ from `x`.
