---
title: Pictures from Layers
subject: algebra
order: 6
summary: Any table is a stack of simple ones. Keep the strong layers and drop the rest.
tries: small-copy, thin-patch, bake-it-in
reads: generative-systems/05-teaching-a-model-your-way, learning-systems/10-suggesting-recipes
---
The simplest table there is comes from one column and one row. Multiply each entry of the column by each entry of the row, and you have filled the table. Every row is the same pattern, only stronger or weaker.

It sounds too plain to be of use. But *every* table is a sum of such layers, and there is a best way to split it. The first layer is as close as a single layer can come, the second repairs as much of the rest as it can, and so on. This is the **singular value decomposition**:

$$A = \sigma_1 u_1 v_1^\top + \sigma_2 u_2 v_2^\top + \dots$$

Each $\sigma$ says how strong its layer is.

::figure layers-picture::

### Try this

1. Start with one layer. You can see the simple pattern: one row, repeated at different strengths.
2. Add layers until you would recognise the scene. The sun takes longest, because a circle is the hardest shape to make from rows and columns.
3. Watch the count of numbers. At 20 layers you are no longer saving anything.

### Why it matters beyond pictures

A table of ratings, with people down the side and films along the top, is mostly explained by a few layers: some people like comedies, some films are comedies. Recommenders fill the empty cells from those layers.

The weights of a neural network are tables too. When a language model is tuned for a new task, the *change* in its weights can often be written with 8 or 16 layers. Training only those is the idea behind [low-rank adapters](/bench/papers/lora/).

No other choice of $k$ layers comes closer in total squared error. When you need a smaller copy of a table, you do not have to wonder whether a cleverer one exists.

## Check yourself

### A 1,000 by 1,000 table is stored as 10 layers. How many numbers is that, roughly?
- [ ] 10,000
- [x] 20,000
- [ ] 1,000,000
> Each layer is a column of 1,000, a row of 1,000 and one strength. Ten of them make about 20,000.

### The strengths are 50, 3, 0.1 and 0.1. What does that tell you?
- [x] Two layers make a very close copy
- [ ] The table has four rows that are alike
- [ ] The first layer should be dropped
> What is lost by dropping a layer is the square of its strength. The last two hardly count.

### Every row of a table is a multiple of the first row. How many layers does it need?
- [ ] As many as it has rows
- [ ] Two
- [x] One
> One row and a column of multipliers fill the whole table. That is what "rank 1" means.
