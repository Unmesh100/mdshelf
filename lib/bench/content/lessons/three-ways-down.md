---
title: Three Ways Down
subject: optimising
order: 2
summary: In a long, narrow valley plain steps crawl. Remembering where you were going helps, and so does giving each weight its own pace.
tries: adam-step, warm-up-then-rest
reads: learning-systems/04-from-baseline-to-model
---
The valley in the figure is sixty times as steep across as it is along. Loss surfaces are full of shapes like that. The steep walls limit how far you may step, and the gentle floor needs you to go far.

::figure three-ways::

### Try this

1. Press **Play** and watch all three from the start.
2. Stop at 10 steps. The plain steps have spent their time bouncing from wall to wall.
3. Go to 50 steps and compare the errors. Plain steps have stopped bouncing, and now they crawl.

### Plain steps

Move against the slope, forget, repeat. Across the valley the slope keeps changing sign, so much of the effort is spent going back and forth.

### Momentum

Keep a running total of past slopes and move by that:

$$v \leftarrow 0.8\,v + \text{slope} \qquad w \leftarrow w - \text{rate} \times v$$

Think of a heavy ball. Pushes to the left and right cancel out, and pushes along the valley add up. The price is that a heavy ball does not stop at the bottom. It rolls past and has to come back.

### Adam

Keep two running averages for *each* weight: one of its slope, and one of its slope squared. Divide the first by the square root of the second. A weight with large slopes takes smaller steps, and one with tiny slopes takes larger ones, so all weights move at about the same pace. It heads straight for the bottom instead of falling into the valley first.

### Which one?

This is one valley with one set of rates, so do not read a ranking into it. As a rule of thumb, Adam works with little tuning, and nearly all language models are trained with a version of it. Plain steps with momentum are still a good choice for image networks, and cost less memory: Adam stores two extra numbers for every weight.

## Check yourself

### Why does momentum help in a narrow valley?
- [ ] It makes the learning rate larger
- [x] Side-to-side pushes cancel, and pushes along the valley add up
- [ ] It finds the bottom exactly
> The running total keeps what past slopes agree on and forgets what they do not.

### What does Adam do for a weight whose gradients are always tiny?
- [ ] Leaves it alone
- [ ] Resets it now and then
- [x] Gives it steps about as large as the others get
> Dividing by the typical size of its own gradient evens out the pace.

### A model has 1 billion weights. How many extra numbers does Adam keep while training?
- [x] 2 billion
- [ ] 1 billion
- [ ] Only a few, whatever the size
> One average of the gradient and one of its square, for each weight. That is a large part of the memory training needs.
