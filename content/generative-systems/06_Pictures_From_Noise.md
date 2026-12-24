# 06. Pictures From Noise

Most image generators learn to clean up. Take a photograph, add a little noise, and train a network to work out what was added. Do that for every amount of noise, and the network can begin with pure static and clean it step by step until a picture appears.

![Four squares, going from random dots to a clear circle](noise-to-picture.svg)
<p align="center">Figure 1: Each step removes some of the noise</p>

## Adding noise is easy

For a clean image $x_0$ and random noise $\epsilon$, a noisy version can be made in a single step:

$$x_t = \sqrt{a_t}\, x_0 + \sqrt{1 - a_t}\, \epsilon$$

Here $a_t$ goes from nearly 1, which is almost clean, to nearly 0, which is almost pure noise. In training, the network sees $x_t$ and $t$ and guesses $\epsilon$. If the guess is good, the same formula can be turned around to estimate the clean image.

### Python
```python
from math import sqrt

def add_noise(clean, noise, a):
    return [sqrt(a) * x + sqrt(1 - a) * e for x, e in zip(clean, noise)]

def estimate_clean(noisy, guessed_noise, a):
    return [(x - sqrt(1 - a) * e) / sqrt(a) for x, e in zip(noisy, guessed_noise)]
```

One big jump from noise to picture gives a blur, because many pictures are possible and the best single guess is their average. Taking many small steps lets the process settle on *one* of them.

## Following a description

A text encoder turns the prompt into numbers, and the network looks at those numbers while cleaning. To make it pay more attention, it is run twice at each step, once with the prompt and once without. The difference shows which direction the prompt is pulling in, and you exaggerate it:

$$\text{guess} = \text{without} + g \cdot (\text{with} - \text{without})$$

With $g = 1$ this is the plain guided guess. Higher values follow the prompt more closely but give less variety, and pictures start to look harsh.

## Making it affordable

- **Work on a smaller picture.** Compress the image into a compact form, do all the cleaning there, and expand it at the end. A 1024 by 1024 image may become 128 by 128 with several channels.
- **Take fewer steps.** Better solvers need around 20 to 50 steps instead of a thousand. Models trained to take shortcuts can manage with a handful.

## More control

| You want | Approach |
| --- | --- |
| Keep a layout or pose | Give the network an extra input, such as an outline |
| Change one part | Mask it, and clean only inside the mask |
| A certain style or object | Train a small adapter on a few pictures |
| Vary an existing image | Add some noise to it and start from there |

## A service around it

Generation takes seconds, so accept a job, show progress and deliver the result when it is ready. Give each job a seed, so that the same settings can repeat a result. Check the prompt before the work and the picture after it. Mark results as generated, and keep a record of how each one was made.

## Judging pictures

Automatic measures compare the statistics of generated and real sets, or how well an image matches its text. They are good for spotting that something broke. For quality, show people pairs from two versions and ask which they prefer.

## Try it

1. Why would a model trained to remove noise in one step tend to produce blurry faces?
2. A user wants the same character in ten scenes. Which of the controls would you combine?
