---
title: Counting Surprise
subject: information
order: 1
summary: Rare news tells you more than common news. Entropy is the average amount of telling.
tries: how-far-apart, best-question, how-surprised
reads: generative-systems/01-one-token-at-a-time
---
"The sun rose this morning." You learned nothing. "It snowed in July." Now you did. The less you expected something, the more its arrival tells you.

Put a number on it. Something with a chance of one half is worth 1 **bit**, the answer to one fair yes-or-no question. A chance of a quarter is worth 2 bits, an eighth 3 bits:

$$\text{surprise} = -\log_2 p$$

The average surprise over everything that may happen is the **entropy**.

::figure surprise-bars::

### Try this

1. Press **Halves**. The chances are ½, ¼, ⅛ and ⅛, worth 1, 2, 3 and 3 bits. The average is 1.75.
2. Press **All alike**. Entropy is 2 bits, the highest there is for four outcomes.
3. Press **Always sun**. Entropy is 0.
4. Make one outcome very rare. It is hugely surprising when it comes, but it comes so seldom that it adds little.

### Why bits are real

Suppose you must send the weather to a friend each day in zeros and ones. You could spend 2 on each kind. Or you could write `0` for sun, `10` for cloud, `110` for rain and `111` for snow. With the chances from **Halves**, that costs 1.75 on average. No code can do better than the entropy. This is what a zip file does.

### In machine learning

A decision tree asks the question that brings entropy down the most. A classifier that says 25% to each of four classes has an entropy of 2 bits: it is telling you that it does not know. And a language model is judged by how surprised it is by real text. A model with a **perplexity** of 8 is as unsure, on average, as if it were choosing among 8 equally good words, which is 3 bits.

## Check yourself

### An event has a chance of 1 in 16. How surprising is it?
- [ ] 16 bits
- [x] 4 bits
- [ ] 1/16 of a bit
> 2 to the power of 4 is 16. It takes four fair yes-or-no answers to single it out.

### Which has the highest entropy?
- [ ] A loaded die that shows 6 half the time
- [ ] A fair coin
- [x] A fair die
> A fair die has six equal outcomes, about 2.58 bits. The loaded one is easier to predict, and a coin has only 1 bit.

### A model gives a perplexity of 32 on some text. How many bits per word is that?
- [x] 5
- [ ] 16
- [ ] 32
> Perplexity is 2 to the power of the average surprise in bits. 2 to the 5 is 32.
