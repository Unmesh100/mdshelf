---
title: How Much Two Arrows Agree
subject: algebra
order: 1
summary: The dot product turns "are these two things alike?" into one number.
tries: same-direction, every-distance, who-to-listen-to
reads: generative-systems/03-answers-from-documents
---
A list of numbers is an arrow. `[2, 3]` says: go 2 across and 3 up. A photo, a word or a customer can be a list too, only with hundreds of numbers instead of two. The picture still holds.

So how alike are two arrows? Multiply them place by place, and add up:

$$a \cdot b = a_1 b_1 + a_2 b_2 + \dots$$

That sum has a shape. It is the length of $b$, times the length of the *shadow* that $a$ casts on it. If they point the same way, the shadow is long and the answer is large. At a right angle there is no shadow, and the answer is 0.

::figure dot-product::

### Try this

1. Keep both arrows the same length and swing one right around. Watch the sign change as you pass 90°.
2. Make $a$ twice as long without turning it. The dot product doubles, and the cosine does not move.

That second one matters. The dot product mixes two things: direction and length. If you want direction alone, divide the lengths out:

$$\cos\theta = \frac{a \cdot b}{|a|\,|b|}$$

This is **cosine similarity**. It runs from −1 (opposite) through 0 (unrelated) to 1 (same direction).

### Where you will meet it

Search engines store each page as an arrow and rank pages by their dot product with your question. Attention in a language model does the same between words. A single neuron is a dot product too: it asks how much its input agrees with its weights.

With many numbers, right angles are the normal state of affairs. Two random arrows in 1,000 dimensions almost always have a cosine very close to 0, which is why a cosine of 0.5 there is a strong sign of kinship.

## Check yourself

### Two arrows have a dot product of 0, and neither has length 0. What do you know?
- [ ] They point in opposite directions
- [x] They are at a right angle
- [ ] They are the same length
> The dot product is the two lengths times the cosine of the angle. If the lengths are not 0, the cosine must be.

### You double the length of `a`. What happens to the cosine similarity of `a` and `b`?
- [x] Nothing
- [ ] It doubles
- [ ] It is divided by four
> The dot product doubles, and so does the length you divide by. Only direction is left.

### All your vectors have length 1. Which is quicker to compute for ranking, and does it change the order?
- [ ] The cosine, because the dot product gives another order
- [x] The dot product, and the order is the same
- [ ] Neither, because lengths must be computed again each time
> With length 1, dividing by the lengths changes nothing. That is why vectors are often scaled to length 1 before they are stored.
