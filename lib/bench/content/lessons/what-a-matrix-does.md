---
title: What a Matrix Does to a Grid
subject: algebra
order: 2
summary: A matrix is a way to move every point at once, and its columns say where two arrows go.
tries: solve-by-hand, square-corners
reads: learning-systems/04-from-baseline-to-model
---
It is tempting to see a matrix as a box of numbers. See it as a *move* instead. It takes every point of the plane somewhere else, in a way that keeps straight lines straight and evenly spaced lines evenly spaced.

A move like that is settled by very little. Say where the arrow $(1, 0)$ lands and where $(0, 1)$ lands, and everything else must follow, because every point is some amount of the first arrow plus some amount of the second. Write the two landing places side by side, as columns, and you have the matrix.

::figure matrix-grid::

### Try this

1. Press **Turn**. The grid keeps its shape, and the determinant is 1.
2. Press **Flip**. The flag is now mirrored, and the determinant is negative.
3. Press **Flatten**. The whole plane falls onto one line.

The **determinant** tells you how areas change. Drag the arrows towards the same line and watch it shrink to 0.

### Why flattening matters

Once two points have landed on the same spot, nothing can tell them apart again. So a matrix with determinant 0 has no inverse, and an equation built on it has either no answer or endless ones.

In real data this is seldom exact. Two columns that say *almost* the same thing, such as height in centimetres and height in inches, give a matrix that nearly flattens. It can be undone in theory, but small errors in the input blow up into huge ones in the answer. That is why regression with near-copies among its columns gives wild weights.

Doing one move and then another is also a move, and its matrix is the product of the two. Order counts: turning then stretching is not the same as stretching then turning. A layer of a neural network is one such move, followed by a bend. Without the bend, a hundred layers would collapse into a single matrix.

## Check yourself

### The first column of a 2 by 2 matrix is `(3, 1)`. What does that tell you?
- [ ] The point (3, 1) does not move
- [x] The arrow (1, 0) lands on (3, 1)
- [ ] Every point moves 3 across and 1 up
> Multiply the matrix by (1, 0) and only the first column is left. The columns are landing places.

### A matrix has determinant −2. What happens to a drawing with area 5?
- [ ] It shrinks to area 2.5
- [ ] It keeps area 5 and turns
- [x] It gets area 10 and is mirrored
> The size of the determinant scales areas, and a minus sign means the drawing was turned over.

### Why does a network of matrices alone, with nothing in between, gain nothing from depth?
- [x] A move after a move is one move, so one matrix could do it all
- [ ] The numbers would overflow
- [ ] Matrices can only be multiplied twice
> The product of any number of matrices is a single matrix. A bend such as ReLU between them is what makes depth count.
