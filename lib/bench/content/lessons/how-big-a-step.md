---
title: How Big a Step
subject: optimising
order: 1
summary: The most important setting in training is one number. Too small wastes days, too large ruins everything.
tries: adam-step, warm-up-then-rest, short-leash
reads: learning-systems/04-from-baseline-to-model
---
You know [which way is down](/bench/lessons/which-way-is-down/). The remaining question is how far to go before you look again. That number is the **learning rate**.

::figure step-size::

### Try this

1. Set it to 0.02. Every step is safe, and after twenty of them you have hardly moved.
2. Around 0.2 it slides down nicely.
3. At 0.5 it lands on the bottom in one jump. That is a gift of this simple curve and does not happen in real life.
4. Between 0.5 and 1 it leaps from side to side and still gets there.
5. At 1.05 every leap lands higher than the last.

### The cliff

Look at the slider between 0.9 and 1.1. Nothing warns you. The best speed is often not far below the speed that blows up. That is why people look for the largest rate that still works, and then back off a little.

How large that is depends on how sharply the valley bends. A tight bend needs small steps. With many weights there are many bends at once, and the *tightest* one sets the limit for all, while the flattest ones crawl.

### Reading a training curve

- **Falls slowly and in a straight line:** try a larger rate.
- **Falls fast, then stays flat and jittery:** the steps are too large to settle. Lower the rate now.
- **Shoots up, or shows `nan`:** it blew up. Lower the rate, or clip the gradients.

So the rate should change on the way. Begin small while the weights are still random and the ground is steep, climb quickly, and then come down slowly to settle. The problem [Warm Up, Then Wind Down](/bench/problems/warm-up-then-rest/) builds exactly that plan.

## Check yourself

### The loss drops quickly, then hovers and jitters without going lower. What do you try first?
- [ ] A larger learning rate
- [x] A smaller learning rate from here on
- [ ] More layers
> The steps are leaping over the floor of the valley. Shorter ones can settle into it.

### What sets the largest learning rate that still works?
- [x] The sharpest bend in the loss
- [ ] The number of training examples
- [ ] The size of the model file
> Along the sharpest bend, a step that is too long lands higher on the far side. The other directions could take more, but they share the rate.

### Training shows `nan` after 40 steps. What probably happened?
- [ ] The data ran out
- [ ] The learning rate was too small
- [x] The steps grew without end until the numbers overflowed
> Each step made the error larger, which made the next step larger still.
