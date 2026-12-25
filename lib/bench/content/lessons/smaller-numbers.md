---
title: Smaller Numbers
subject: inside
order: 6
summary: Store each weight in 4 bits instead of 16, and the model shrinks to a quarter. The surprise is how little it minds.
tries: fewer-bits, thin-patch
reads: generative-systems/08-fast-enough-and-affordable
---
A model with seven billion weights at 16 bits each fills 14 GB. Most of those bits describe digits that hardly matter. **Quantisation** rounds every weight to one of a few evenly spaced steps, and stores only the number of the step.

::figure fewer-steps::

### Try this

1. Go from 8 bits down to 4, 3 and 2, and watch the steps move apart.
2. Go back to 4 bits and tick the box. One large weight stretches the range, and all the others must share the few steps left near zero.
3. Raise the bits until the error is back to where it was. That single weight costs you two extra bits on each of the others.

### One scale is not enough

The figure shows the main problem. The range is set by the largest weight, and a few weights are far larger than the rest. So real methods do not use one scale for a whole layer:

- **A scale for each row**, or for each block of 32 or 128 weights. An outlier spoils only its own block.
- **Steps that are not evenly spaced**, packed closer around zero where most weights are.
- **Rounding with care.** Instead of always taking the nearest step, choose up or down so that the *output* of the layer changes as little as possible.

### What you gain

Less memory, of course. But also speed. A chip that writes one token at a time mostly waits for weights to arrive from memory. A quarter of the bytes arrive in a quarter of the time.

### What you lose

At 8 bits, almost nothing. At 4 bits with good methods, a little. Below that, it goes downhill quickly. The loss is not spread evenly: easy questions stay right, while long sums and rare facts suffer first. So test on *your* task, and not only on an average score.

## Check yourself

### A model has 14 GB of weights at 16 bits. How large is it at 4 bits?
- [ ] 7 GB
- [x] 3.5 GB
- [ ] 1.75 GB
> 4 is a quarter of 16. In practice the scales add a few percent.

### Why does one very large weight hurt all the others?
- [ ] It is rounded to zero
- [ ] It takes more bits to store
- [x] The steps must reach that far, so they lie further apart
> The number of steps is fixed. A wider range makes each of them larger.

### Why does a quantised model often write faster?
- [x] There are fewer bytes to fetch for each token
- [ ] It has fewer weights
- [ ] It writes shorter answers
> The number of weights is the same. Moving them from memory was the slow part.
