---
title: Better and Better Copies
subject: calculus
order: 4
summary: Replace a curve with a simple one that matches it near a point. A straight line is only the start.
tries: weak-learners, adam-step
reads: learning-systems/04-from-baseline-to-model
---
A slope lets you copy a curve with a straight line, close to one point. The copy can be better. Match the bend too and you get a parabola. Match how the bend changes, and so on:

$$f(x) \approx f(a) + f'(a)(x-a) + \frac{f''(a)}{2}(x-a)^2 + \dots$$

This is a **Taylor series**. Each term uses one more fact about the curve at a single point.

::figure copy-the-curve::

### Try this

1. With $\sin x$, add terms one at a time. The copy hugs the curve further out with each odd power, and then flies off.
2. Move the point. The copy is good near wherever you make it.
3. Choose $1/(1+x^2)$, keep the point at 0, and go up to 15. The copy never gets past 1, no matter how many terms you add.

That last one surprises people. The curve looks perfectly tame at 1. The reason lies out of sight, among the complex numbers, where $1 + x^2$ is 0 at a distance of exactly 1. A copy cannot reach past the nearest trouble, even trouble you do not see.

### Two copies you use all the time

**The straight line** is gradient descent. You trust the slope for a short step, and then make a new copy.

**The parabola** is Newton's method. A parabola has a bottom you can work out, so instead of a small step you jump straight to it. Gradient-boosted trees do this for every leaf. For a large network the table of bends would have a trillion entries or more, so optimisers such as Adam make do with a rough stand-in for each weight.

### How wrong is a copy?

Roughly as large as the first term you left out. Half the distance makes the error of a straight line four times smaller, and that of a parabola eight times. It is why small steps are safe, and also why they are slow.

## Check yourself

### You step twice as far from the point. How does the error of the straight-line copy change, roughly?
- [ ] It doubles
- [x] It becomes four times as large
- [ ] It stays the same
> The first missing term has the distance squared.

### What does gradient descent assume about the error, for one step?
- [x] That it is a straight slope nearby
- [ ] That it is a parabola
- [ ] That it has only one low point
> It uses only the first derivative. The step size keeps it from trusting that slope too far.

### Newton's method needs fewer steps. Why is it not used on large networks?
- [ ] It works only for one number at a time
- [ ] It cannot handle negative slopes
- [x] It needs the bend for every pair of weights
> A million weights would need a table with a million million entries. Cheaper methods keep one number for each weight.
