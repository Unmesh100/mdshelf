---
title: Good Questions
subject: information
order: 3
summary: The best question is the one whose answer clears up the most doubt.
tries: best-question, weak-learners
reads: learning-systems/04-from-baseline-to-model
---
In the game of twenty questions, nobody starts with "is it a teapot?". The answer is nearly always no, and you have learned next to nothing. A good question splits what is left into two halves that are as different as possible.

A **decision tree** plays that game with data. For each column and every place it could cut, it asks: how much less unsure would I be afterwards?

::figure best-question::

### Try this

1. Slide the cut to the far right. One side holds nearly everyone, so the answer is worth almost nothing.
2. Move it left and watch the lower chart. It climbs as one side fills with customers who came back and the other with customers who did not.
3. Press the button to jump to the best cut.

### The sum behind it

Take the doubt you have now, as entropy. After the cut you have two groups, each with its own doubt. Average those, with each group counting for its size. The drop is the **information gain**:

$$\text{gain} = H(\text{all}) - \frac{n_L}{n} H(\text{left}) - \frac{n_R}{n} H(\text{right})$$

Then the tree does it again inside each group, and so on.

### Greedy, and easily fooled

A tree takes the best question *now*. It never asks a dull question that would set up a brilliant one later, so it can miss patterns that need two columns together.

It is also too eager. Give it a column with a different value on every row, such as a customer number, and it can cut the data into single customers and look perfect. That is learning by heart. So we limit the depth, demand a minimum number of rows in each leaf, or grow hundreds of trees on shuffled data and let them vote.

## Check yourself

### A group has 8 yes and 8 no. A cut makes two groups with 4 yes and 4 no each. What is the gain?
- [x] 0 bits
- [ ] 0.5 bits
- [ ] 1 bit
> Both halves are just as unsure as before. The question told you nothing.

### Why is a customer number a bad column to split on, even though its gain is high?
- [ ] Numbers cannot be used in a tree
- [x] It singles out the training rows and says nothing about new customers
- [ ] It makes the tree slower
> A new customer has a number the tree has never seen. High gain on the training data is not the same as a useful rule.

### A group of 10 is all yes. How much can the next question gain there?
- [ ] Up to 1 bit
- [ ] It depends on the column
- [x] Nothing
> There is no doubt left to clear up, so the tree stops at that leaf.
