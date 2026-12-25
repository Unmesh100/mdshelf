---
title: Directions That Stay Put
subject: algebra
order: 3
summary: Most arrows are turned by a matrix. A few only get longer or shorter, and they tell you nearly everything.
tries: strongest-direction, main-directions, where-it-settles
reads: learning-systems/10-suggesting-recipes
---
Take an arrow and apply a matrix to it. In general it comes out pointing somewhere else. But for most matrices there are a few special lines where an arrow comes out on *the same line*, only longer or shorter:

$$A v = \lambda v$$

Such a $v$ is an **eigenvector**, and the stretch $\lambda$ is its **eigenvalue**.

::figure eigen-arrows::

### Try this

1. With **Two directions** chosen, find both lines by hand with the slider. They are at 45° and 135°.
2. Go to 100° and press **Follow the result** over and over. The arrow swings to the 45° line and stays there.
3. Try **None**. That matrix turns everything, so there is no line to find.

### Why pressing the button works

Any arrow is a mixture of the two special ones. Each time you apply the matrix, the part along the first line is multiplied by 3 and the part along the second by 1. After ten rounds the first part has grown 59,049 times and the second not at all, so the first is all you can see.

This is **power iteration**. It is how you find the strongest direction of a matrix far too large to solve on paper, since it needs nothing but multiplication. The closer the two largest eigenvalues are to each other, the longer it takes to settle.

### What they are good for

Eigenvalues say what happens when something is repeated. All below 1 in size: it dies away. One above 1: it explodes. That is the story of signals passing through a deep network, and of gradients coming back.

The spread of a cloud of data is described by a matrix as well. Its eigenvectors are the directions in which the cloud is longest, which is the [next but one lesson](/bench/lessons/longest-shadow/).

## Check yourself

### `A v = 0.5 v` for some arrow `v`. What does `A` do to `v`?
- [ ] Turns it by 0.5 degrees
- [x] Halves its length and keeps it on its line
- [ ] Turns it around and halves it
> The eigenvalue is the stretch. Positive and below 1 means shorter, same direction. A negative one would turn it around.

### You apply a matrix with eigenvalues 1.1 and 0.9 to an arrow, 100 times. What do you get?
- [ ] An arrow of about the same length
- [ ] An arrow close to zero
- [x] A very long arrow along the direction that belongs to 1.1
> 1.1 to the power of 100 is about 14,000, and 0.9 to the power of 100 is about 0.00003. The larger one takes over.

### Which matrix has no real eigenvectors in the plane?
- [x] A quarter turn
- [ ] A stretch along one axis
- [ ] A mirror image
> A quarter turn moves every arrow off its line. A mirror leaves two lines in place: the mirror itself, and the line across it.
