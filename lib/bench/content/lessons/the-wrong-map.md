---
title: The Price of a Wrong Map
subject: information
order: 2
summary: Plan for the wrong chances and you pay extra, every time. That extra has a name.
tries: how-far-apart, price-of-being-wrong, has-it-moved
reads: learning-systems/07-watching-for-drift
---
A baker gives short names to popular cakes to save time when calling out orders. If the baker's idea of what is popular matches the truth, the calls are as short as they can be. If it does not, the common cakes have long names, and every order takes longer than it should.

::figure wrong-map::

### Try this

1. Your guesses start almost backwards. Drag them towards the grey bars and watch the extra cost fall.
2. Get them exactly right. The extra is 0, and it can never be less.
3. Now push your guess for apple right down to 1%. Apple is ordered 40% of the time, and you treat each one as a shock. The extra shoots up.

### Three numbers

With $p$ for the truth and $q$ for your guess:

$$\underbrace{-\sum p \log_2 q}_{\text{cross-entropy}} \;=\; \underbrace{-\sum p \log_2 p}_{\text{entropy}} \;+\; \underbrace{\sum p \log_2 \tfrac{p}{q}}_{\text{KL divergence}}$$

What you pay is what the truth costs anyway, plus the fine for being wrong. Training a classifier lowers the cross-entropy. You cannot change the first part, so all you ever lower is the fine.

### It is not a distance

Swap truth and guess and you get another number. They punish different sins:

- **Truth first:** giving almost no chance to something that *does* happen is terrible. A model trained this way spreads out and covers everything.
- **Guess first:** claiming something that *never* happens is terrible. A model trained this way is careful, and may stick to one safe answer.

And if $q$ is exactly 0 for something that happens, the fine is infinite. That is why real systems keep a little chance for everything.

The same number is used to notice change. If $q$ is last month's mix of customers and $p$ is this week's, the divergence tells you that your model is working from an old map.

## Check yourself

### The cross-entropy of a model is 2.3 bits and the entropy of the truth is 2.0. What is the KL divergence?
- [x] 0.3 bits
- [ ] 4.3 bits
- [ ] 1.15 bits
> Cross-entropy is entropy plus divergence. The model wastes 0.3 bits on each prediction.

### Your guess gives a chance of 0 to something that happens now and then. The KL divergence is
- [ ] 0, since it is rare
- [ ] a little higher
- [x] infinite
> You said it was impossible. No amount of being right elsewhere makes up for that.

### Why does training on cross-entropy also bring the KL divergence down?
- [ ] They are the same number
- [x] They differ only by the entropy of the truth, which training cannot change
- [ ] It does not, unless the classes are balanced
> Subtracting a constant does not move the lowest point.
