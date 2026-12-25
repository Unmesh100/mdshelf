---
title: This One, Not That One
subject: inside
order: 10
summary: People find it hard to write the perfect answer and easy to say which of two is better. That is enough to learn from.
tries: this-one-please, price-of-being-wrong
reads: generative-systems/05-teaching-a-model-your-way, generative-systems/07-judging-open-answers
---
A model fresh from reading the web can continue any text. It does not yet try to be helpful. You could show it thousands of ideal answers, but those are costly to write. It is far easier to show people two answers and ask: which one?

**Direct preference optimisation**, or DPO, learns from such pairs with nothing more than a loss.

::figure prefer-this-one::

### Try this

1. Raise the better answer. The loss falls, and the push gets weaker as the margin grows.
2. Put both sliders at 10. The margin is 0 again. Only the difference counts.
3. Set the better answer to −5 and the worse one to −20. The loss is low, though *both* became less likely.

### The loss

For each answer, take its log-probability under the model you train, minus that under a frozen copy from before. This is the change that you see on the sliders. Then:

$$\text{loss} = -\log \sigma\big(\beta\,(\Delta_{\text{better}} - \Delta_{\text{worse}})\big)$$

This is the loss of a [yes-or-no classifier](/bench/problems/yes-or-no-line/). The question it answers is "which of these did the person choose?".

### Why the frozen copy?

Without it, the model could win by strange means, drifting far from sensible language. Measuring everything as a *change* from the old model keeps it close to home. $\beta$ sets how close. A small one lets it wander, and a large one makes each step away cost more.

### Things to watch

You saw that both answers may become less likely. Then something else has become *more* likely, and you do not know what. So read real outputs, not just the loss.

The model also learns whatever the choices have in common. If people tend to pick the longer answer, it learns to be long-winded. If they pick the one that agrees with them, it learns to flatter.

## Check yourself

### Both answers become more likely by the same amount. What does the loss do?
- [ ] It falls
- [ ] It rises
- [x] It stays the same
> Only the difference between the two changes goes into the loss.

### What is the frozen copy for?
- [x] To measure how far the model has moved from where it began
- [ ] To write the worse answers
- [ ] To serve users during training
> The loss works with changes from the copy, which holds the model back from drifting.

### After training, the answers are twice as long. What is the first thing to check?
- [ ] The learning rate
- [x] Whether the chosen answers in the data are usually the longer ones
- [ ] The number of layers
> The model learns what the choices reward, including things nobody meant to reward.
