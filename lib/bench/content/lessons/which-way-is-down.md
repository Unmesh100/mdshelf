---
title: Which Way Is Down
subject: calculus
order: 2
summary: With many knobs to turn, the gradient says how much to turn each one.
tries: adam-step, yes-or-no-line, short-leash
reads: learning-systems/04-from-baseline-to-model
---
A model has more than one number to tune. So picture a landscape: every spot on the map is a setting of the knobs, and the height is the error. You are standing in fog and want to get down.

You cannot see the valley, but you can feel the ground. For each knob, take the slope while the other knobs stay still. Put those slopes in a list and you have the **gradient**. It points straight uphill, along the steepest way. Walk against it:

$$\text{new spot} = \text{old spot} - \text{step size} \times \text{gradient}$$

::figure way-down::

### Try this

1. Drag the point around. The arrow always crosses the rings at a right angle. Along a ring the height does not change, so all the change is across it.
2. Go to a far corner. The arrow points at the nearby floor of the valley, not at the bottom itself. Taking ten steps shows the bend in the road.
3. Raise the step size to 1.3 and take ten steps. The walk no longer goes down at all.

### Local advice

The gradient knows only the ground under your feet. It is right about the next small step and says nothing about the one after. That is why training takes thousands of small steps, asking again each time.

In a long, narrow valley this is slow. The steep sides shout and the gentle floor whispers, so the walk zigzags from wall to wall. The lessons on [step size](/bench/lessons/how-big-a-step/) and [momentum](/bench/lessons/three-ways-down/) are about that problem.

### At full size

A language model has billions of knobs, and each gets its own slope, on every step. It sounds hopeless, but the slopes can all be found together for only a few times the price of running the model once. How that works is the [next lesson](/bench/lessons/blame-flows-back/).

## Check yourself

### The gradient at your spot is `(4, −1)`. Which small step lowers the error fastest?
- [ ] Towards (4, −1)
- [x] Towards (−4, 1)
- [ ] Towards (−1, 4)
> The gradient points uphill, so the steepest way down is its exact opposite.

### On a map with rings of equal height, how does the gradient meet the ring you stand on?
- [ ] It runs along the ring
- [ ] It always points at the middle of the map
- [x] It crosses the ring at a right angle
> Moving along the ring changes nothing. Any part of the gradient along it would say otherwise.

### The gradient is a list of zeros. What can you conclude?
- [x] The ground is flat here, which may be a bottom, a top or a saddle
- [ ] You have found the best setting
- [ ] Your step size is too small
> Flat in every direction is all it says. In models with many knobs, saddles are far more common than true bottoms.
