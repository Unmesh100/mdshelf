---
title: The Longest Shadow
subject: algebra
order: 5
summary: Describe a cloud with one number per point instead of two, and lose as little as you can.
tries: main-directions, strongest-direction, small-copy
reads: learning-systems/03-features-without-leaks
---
Each point in the figure takes two numbers. Suppose you may keep only one. Which one?

You could keep the first number and drop the second. That is the shadow the cloud casts on the flat axis. But you can turn the line first. Some shadows are short and pile the points on top of each other. One is longer than all the rest, and keeps the points as far apart as possible.

::figure longest-shadow::

### Try this

1. Turn the line slowly through half a circle. The share that is kept rises to a peak and falls again.
2. Find the peak by hand, then press the button.
3. Now go 90° on from the peak. You keep the least possible. What is lost in one direction is kept in the other.

### The same line, twice

There are two ways to ask for the best line. Make the shadows as spread out as you can. Or make the thin lines from points to shadows as short as you can. They always give the same answer. By Pythagoras, for every point,

$$\text{distance from the middle}^2 = \text{shadow}^2 + \text{thin line}^2$$

and the left side does not change as you turn. More of one means less of the other.

This is **principal component analysis**. With 50 columns you find the best direction, then the best one at right angles to it, and so on. Often a handful is enough, because columns in real data repeat each other.

### Before you use it

- **Centre the data first**, and usually put columns on the same scale. Otherwise a column in grams beats one in kilograms for no good reason.
- **Long is not the same as useful.** The direction with the most spread may have nothing to do with what you want to predict.
- **Work it out on the training data only**, then apply it to the rest.

## Check yourself

### The first component keeps 80% of the spread of a two-column table. How much does the second keep?
- [x] 20%
- [ ] 80%
- [ ] It depends on the data
> With two columns there are only two directions at right angles, and together they hold everything.

### One column is a price in cents, the others run from 0 to 1. What happens if you do not rescale?
- [ ] Nothing, because components ignore units
- [x] The first component is nearly just the price
- [ ] The analysis fails
> Spread is measured in the units you give it. Prices in cents have by far the largest spread.

### You keep the 5 longest directions out of 50 and your classifier gets worse. Why might that be?
- [ ] Five directions can never be enough
- [ ] The components were not at right angles
- [x] The difference between the classes lay in a direction with little spread
> The method never looks at the labels. A small but telling difference can be thrown out with the noise.
