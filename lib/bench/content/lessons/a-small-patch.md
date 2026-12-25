---
title: A Small Patch on a Big Model
subject: inside
order: 7
summary: To teach a model your way of doing things, leave it alone and train two thin strips beside each layer.
tries: thin-patch, train-only-the-patch, bake-it-in
reads: generative-systems/05-teaching-a-model-your-way
---
You have a good general model, and want it to write reports in the style of your clinic. Training all of its billions of weights takes large machines, and leaves you with a full copy for every task.

**LoRA** rests on a guess that turned out well: the *change* needed for a new habit is simple, even if the model is not. Simple means that it can be built from [a few layers](/bench/lessons/pictures-from-layers/).

::figure patch-to-scale::

### Try this

1. This is a layer 4,096 wide with a patch of rank 8, both to scale. Can you see the patch?
2. Raise the rank to 256. It is still only an eighth of the layer.
3. Make the layer 256 wide with a rank of 128. Now the two strips hold as many numbers as the layer itself, and there is nothing left to gain.

### How it works

Freeze the layer $W$. Beside it, put a strip $A$ that squeezes the input down to $r$ numbers, and a strip $B$ that stretches them out again:

$$y = Wx + \frac{\alpha}{r}\, B A x$$

$B$ starts at zero, so at first the patch does nothing, and the model begins exactly where it was. Only $A$ and $B$ learn. The number $\alpha$ is a volume knob.

### What it gives you

- **Memory.** The optimiser keeps extra numbers only for the weights that are trained, so that part nearly vanishes.
- **Size.** A patch is some megabytes instead of many gigabytes.
- **Many skills, one model.** Keep the big model loaded, and give each customer their own patch.
- **No extra cost at the end.** Work out $W + \frac{\alpha}{r}BA$ once, store it as the new $W$, and the patch is baked in.

It has limits. A thin patch is good at style, format and habits. It is a poor way to pour in thousands of new facts, for which [looking them up](/bench/problems/find-the-right-page/) works better.

## Check yourself

### A layer is 1,000 × 1,000. How many numbers does a patch of rank 10 train?
- [ ] 10,000
- [x] 20,000
- [ ] 1,000,000
> Two strips, one of 1,000 × 10 and one of 10 × 1,000.

### Why does one of the two strips start at zero?
- [x] So that the patched model starts out exactly like the original
- [ ] To save memory
- [ ] Because zeros train faster
> Anything times zero is zero. The other strip starts with random numbers, or neither could begin to learn.

### Which job suits a LoRA patch best?
- [ ] Teaching this morning's prices
- [ ] Making the model's window longer
- [x] Making answers follow your house style
> A habit is a simple change made everywhere. Prices change daily, so look them up instead.
