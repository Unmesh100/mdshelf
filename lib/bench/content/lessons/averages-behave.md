---
title: Averages Behave
subject: chance
order: 3
summary: Take numbers from any odd source and average enough of them. The same bell appears every time.
tries: shake-the-sample, which-button
reads: learning-systems/05-measuring-what-matters
---
A single number from an odd source can be anything. The average of many is far better behaved, in two ways.

First, it settles down. The more numbers go in, the closer the average stays to the true middle. That is the **law of large numbers**.

Second, and this is the strange part, it settles into the *same shape* whatever the source looked like. That is the **central limit theorem**.

::figure averages-pile-up::

### Try this

1. Start with **Long tail** and one number at a time. This is the source, and it looks nothing like a bell.
2. Raise the count to 5, then 15, then 40. The tail melts away.
3. Choose **Two humps** and set the count to 2. There are three humps now. Can you say why? Then go to 20.

### The price of precision

The spread of an average is the spread of one number divided by the square root of how many you took:

$$\text{spread of the average} = \frac{\sigma}{\sqrt{n}}$$

The square root is a hard bargain. To halve your uncertainty you need four times the data. To get ten times the precision, a hundred times. It is why polls stop at a thousand or two thousand people: the next thousand would add little.

### When it does not work

The numbers must be separate from each other. A thousand readings from one patient are not a thousand patients. If they move together, your true sample is much smaller than the count suggests.

And the source must not have too wild a tail. With city sizes or the losses of an insurer, one value can outweigh all the rest together, and the average jumps about for as long as you care to watch.

The training of neural networks leans on this. The gradient from a batch of 256 examples is an average, so it is a noisy but fair stand-in for the gradient over all the data. A batch four times as large only halves the noise.

## Check yourself

### A survey of 400 people has a margin of 5 points. How many do you need for 2.5 points?
- [ ] 800
- [x] 1,600
- [ ] 6,400
> Half the margin takes four times the people, because of the square root.

### Averages of 2 numbers from "Two humps" show three humps. Where does the middle one come from?
- [x] One number from each hump
- [ ] A mistake in the random numbers
- [ ] Two numbers from the larger hump
> Two low ones, two high ones, or one of each. The mixed pairs land in the middle.

### Which sample breaks the promise of the bell curve?
- [ ] 1,000 separate customers with a long tail of spending
- [ ] 200 rolls of a loaded die
- [x] 1,000 readings taken from 3 patients
> Readings from the same person go up and down together. You have something closer to 3 samples than to 1,000.
