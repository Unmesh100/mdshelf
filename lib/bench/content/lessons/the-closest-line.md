---
title: The Closest Line
subject: algebra
order: 4
summary: Fit a line by making squares small, and see what one stray point can do.
tries: best-fitting-line, solve-by-hand
reads: learning-systems/08-promising-a-delivery-time, learning-systems/04-from-baseline-to-model
---
You have some points and want the line that suits them best. "Best" needs a definition, and the usual one is this. At each point, measure how far the line misses, straight up or down. Square each miss. The best line has the smallest total.

::figure closest-line::

### Try this

1. Move your line by its two ends until the total stops shrinking. Then press **Show the best line** to see how close you came.
2. Drag the point on the far right down to the floor and press the button again. One point has bent the whole line.
3. Now do the same with a point in the middle. It lifts or lowers the line, but hardly tilts it.

### Why squares?

Three reasons, from best to most honest:

- If the misses are bell-shaped noise, the line with the smallest squares is also the most likely one.
- Small misses hardly count, and a large one counts a lot. Sometimes that is what you want.
- The total is a smooth bowl, so the bottom can be found exactly, with no search.

That last point has a formula behind it. Put the inputs in a table $X$ and the answers in $y$. At the bottom of the bowl the misses are at a right angle to every column of $X$, which gives the **normal equations**:

$$X^\top X\, w = X^\top y$$

The same equations work for a hundred columns. The line becomes a sheet, but it is still a matter of solving once.

### Mind the stray points

A miss of 10 costs as much as a hundred misses of 1. If your data has mistakes in it, such as an age of 999, squares will chase them. Fix the data if you can. If you cannot, use a gentler cost, such as the plain size of the miss, which leads to a middle value instead of an average.

## Check yourself

### A line misses three points by 1, 1 and 4. What is the sum of squares?
- [ ] 6
- [x] 18
- [ ] 36
> 1 + 1 + 16. The one large miss makes up most of the total.

### Which point tilts the line most if you move it up by the same amount?
- [x] One at the far end
- [ ] One in the middle
- [ ] All the same
> Far from the middle, a point has a long lever. Statisticians call it leverage.

### You minimise the plain size of the misses instead of their squares. What changes?
- [ ] Nothing: the same line comes out
- [ ] The line can no longer be found
- [x] A stray point pulls much less
> Without squaring, a miss of 10 costs ten times a miss of 1, not a hundred times. The price is that there is no single equation to solve.
