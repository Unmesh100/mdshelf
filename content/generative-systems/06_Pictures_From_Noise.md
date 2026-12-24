# 06. Pictures From Noise

Most image generators learn to clean up. Take a photograph, add a little noise, and train a network to work out what was added. Do that for every amount of noise, and the network can begin with pure static and clean it step by step until a picture appears.

![Four squares, going from random dots to a clear circle](noise-to-picture.svg)
<p align="center">Figure 1: Each step removes some of the noise</p>

These are called *diffusion models*, after the physical process of something spreading out until it is evenly mixed, which is what noise does to a picture. A language model, in Chapter 1, One Token at a Time, writes one token after another and can never go back. A diffusion model works on the whole picture at once and revisits every pixel at every step, so it can fix the composition early and the details late.

The running example is a small online print shop that sells greetings cards. A customer describes a picture, such as "a fox in a red scarf reading under a lamp, in watercolour", sees four options, picks one, and receives a printed card two days later. This chapter takes the method apart with a tiny world of four-pixel pictures, small enough that the perfect cleaning network can be written down exactly. You will watch noise turn into a picture step by step, see why one big jump gives a blur, measure what guidance does to variety, and then build the service around it: cost, control, checks, records and evaluation.

## The product

The shop sells about 3,000 card designs a day, rising to 600 an hour in the weeks before Christmas (numbers illustrative, but of a realistic size for a small business). That sets the requirements.

| Requirement | Target | Why |
| --- | --- | --- |
| Four options visible | within 20 seconds | Customers leave if they wait longer, and a progress view buys only a little patience |
| Print quality | 1,240 × 1,748 pixels for an A6 card at 300 dots per inch | Generate smaller and enlarge; printing shows every flaw |
| Cost | well under £0.05 per design | The card sells for £3.50, and most designs are never bought |
| Safety | no real people's likenesses, nothing explicit, no brand logos | The shop prints and posts what it makes, under its own name |
| Repeatability | the chosen picture can be made again exactly | Reprints, complaints and checks all need it |

Offline, before a release, the shop measures how well pictures match their prompts, how often they have obvious faults (garbled text, extra fingers, the wrong number of foxes), and which of two model versions people prefer. Online, it watches the share of designs that lead to a purchase, how often customers ask for new options, and complaints after printing.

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

Pictures are lists of numbers, one per pixel and colour, scaled to run from −1 (dark) to 1 (bright). The noise is drawn from a standard normal distribution, with mean 0 and spread 1. Take one pixel with value 0.8, a noise draw of −1.2 and $a = 0.64$. Then $x_t = 0.8 \times 0.8 + 0.6 \times (-1.2) = 0.64 - 0.72 = -0.08$: a bright pixel now looks slightly dark. If the network guesses the noise exactly, `estimate_clean` gives back $(-0.08 + 0.6 \times 1.2) / 0.8 = 0.8$. If it guesses −1.0 instead, the estimate is $(-0.08 + 0.6) / 0.8 = 0.65$. A small error in the noise becomes a larger error in the picture when $a$ is small, because of the division by $\sqrt{a}$.

The two square roots are chosen so that the result keeps the same overall spread as the clean picture: $(\sqrt{a})^2 + (\sqrt{1-a})^2 = 1$. The picture fades and the noise grows, but the numbers stay in the same range, which keeps the network's job the same size at every level.

### The schedule

Noise is added in many small doses. With $T = 1{,}000$ steps, step $t$ adds a small amount $\beta_t$ of fresh noise, and $a_t$ is what is left of the picture after all doses so far, $a_t = \prod_{s \le t} (1 - \beta_s)$. A common simple choice raises $\beta_t$ evenly from 0.0001 to 0.02.

### Python
```python
def noise_schedule(steps=1000, first=0.0001, last=0.02):
    """a_t for t = 1..steps: how much of the clean picture is left after t small doses of noise."""
    a, schedule = 1.0, []
    for t in range(steps):
        a *= 1 - (first + (last - first) * t / (steps - 1))
        schedule.append(a)
    return schedule
```

| Step $t$ | $a_t$ | Picture weight $\sqrt{a_t}$ | Noise weight $\sqrt{1 - a_t}$ | Signal to noise, $a_t / (1 - a_t)$ |
| --- | --- | --- | --- | --- |
| 1 | 0.9999 | 1.000 | 0.010 | 9,999 |
| 100 | 0.897 | 0.947 | 0.321 | 8.7 |
| 250 | 0.524 | 0.724 | 0.690 | 1.1 |
| 500 | 0.079 | 0.280 | 0.960 | 0.085 |
| 750 | 0.0034 | 0.058 | 0.998 | 0.0034 |
| 1,000 | 0.00004 | 0.006 | 1.000 | 0.00004 |

![Two curves over the thousand steps: the picture's weight falls from 1 towards 0 while the noise weight rises from 0 towards 1, crossing near step 260](06-noise-schedule.svg)
<p align="center">Figure 2: The picture fades and the noise takes over; most of the change happens in the first half</p>

By step 250, picture and noise are about equally strong. By step 500 the picture is a faint ghost, and by step 1,000 nothing is left. Many later models use a gentler *cosine* schedule, which destroys the picture more slowly at the start, because with this linear one the last few hundred steps are nearly all noise and teach the network little.

## What the network learns

Training repeats one simple step millions of times. In outline:

```text
take a clean picture x0 and its caption from the training set
pick a step t at random from 1 to T, and draw noise e
make the noisy picture xt = sqrt(a_t) * x0 + sqrt(1 - a_t) * e
ask the network to guess e from xt, t and the caption
loss = the average of (guess - e) squared over every pixel
nudge the network's numbers to make the loss smaller
```

No step needs the previous one, so training is easy to spread across many machines. Asking for the noise rather than the clean picture is mostly a matter of convenience: the noise always has the same spread, whatever the step, so the network's output stays in a fixed range. The two are interchangeable through `estimate_clean`, and some models are trained to predict the clean picture or a mixture of both instead.

What does a perfect noise-guesser do? It cannot know which picture a given noisy image came from; many pictures could have produced it. The best it can do, in the sense of the smallest average squared error, is guess the *average* of all the clean pictures that could have produced this noisy one, each weighted by how likely it is. In a world of only a few pictures that average can be computed exactly, which gives a perfect network to experiment with.

### Python
```python
from math import exp

def ideal_clean_guess(noisy, a, pictures):
    """The best possible guess at the clean picture, in a world that holds only `pictures`."""
    scores = [-sum((x - sqrt(a) * p) ** 2 for x, p in zip(noisy, picture)) / (2 * (1 - a))
              for picture in pictures]
    top = max(scores)
    weights = [exp(s - top) for s in scores]
    total = sum(weights)
    return [sum(w * picture[j] for w, picture in zip(weights, pictures)) / total
            for j in range(len(noisy))]
```

For each candidate picture, the score is the logarithm of how likely the noise would have been to turn that picture into `noisy`: the further `noisy` is from the faded picture $\sqrt{a}\,p$, the less likely, and the more noise there is, the less any distance matters. Subtracting the top score before taking exponentials is the same trick as the softmax in Chapter 1: it changes nothing in the result and prevents overflow. The guess is the weighted average of the pictures.

The tiny world holds two pictures of 2 × 2 pixels, listed top-left, top-right, bottom-left, bottom-right. Picture A, $(1, 1, -1, -1)$, is bright on top. Picture B, $(1, -1, 1, -1)$, is bright on the left. They agree on two pixels and disagree on the other two. Take the noisy picture $(0.9, 0.3, -0.5, -0.6)$. At $a = 0.5$, moderate noise, it is much closer to faded A than to faded B; the weights come out about 0.91 for A and 0.09 for B, and the guess is $(1, 0.81, -0.81, -1)$, nearly A. At $a = 0.01$, the same noisy picture tells you almost nothing: the weights are 0.54 and 0.46, and the guess is $(1, 0.08, -0.08, -1)$, almost exactly the average of A and B. The pixels where they agree are certain; the ones where they disagree are grey.

## From noise to a picture

One big jump from noise to picture gives a blur, because many pictures are possible and the best single guess is their average. Taking many small steps lets the process settle on *one* of them.

Each step of generation does three things. Ask the network for its guess at the clean picture. Work out the noise that guess implies. Then rebuild a slightly *less* noisy image from the same guess and the same noise, at the next noise level down. This deterministic version of the step is called DDIM; the original method also added a little fresh noise at every step, which needs more steps for the same quality.

### Python
```python
def timesteps(total, steps):
    """`steps` evenly spaced noise levels from `total` down towards 1, noisiest first."""
    if not 1 <= steps <= total:
        raise ValueError("steps must be between 1 and the number of noise levels")
    return [round(total - k * total / steps) for k in range(steps)]

def sample(guess, schedule, size, rng, steps=50, start=None, strength=1.0, known=None):
    """Clean noise into a picture in `steps` large, deterministic steps.

    guess(noisy, a) is the network: its guess at the clean picture.
    start and strength: begin from an existing picture with only some noise added.
    known: {position: value} for pixels to keep, when filling in the rest.
    """
    if not 0 < strength <= 1:
        raise ValueError("strength must be above 0 and at most 1")
    times = timesteps(round(len(schedule) * strength), max(1, round(steps * strength)))
    noise = [rng.gauss(0, 1) for _ in range(size)]
    x = noise if start is None else add_noise(start, noise, schedule[times[0] - 1])
    for i, t in enumerate(times):
        a = schedule[t - 1]
        clean = guess(x, a)
        if known:
            clean = [known.get(j, c) for j, c in enumerate(clean)]
        noise_now = [(xj - sqrt(a) * cj) / sqrt(1 - a) for xj, cj in zip(x, clean)]
        a_next = schedule[times[i + 1] - 1] if i + 1 < len(times) else 1.0
        x = [sqrt(a_next) * cj + sqrt(1 - a_next) * ej for cj, ej in zip(clean, noise_now)]
    return x
```

`timesteps` picks which noise levels to visit. A model trained on 1,000 levels does not have to visit all of them: 50 evenly spaced levels, 1,000, 980, 960 and so on down to 20, work nearly as well. `sample` starts from pure noise, or from an existing picture (see "More control" below). At each level it asks for the clean guess, recovers the implied noise with the formula from `estimate_clean` rearranged, and rebuilds the image at the next level, so the image keeps its noise "direction" while the picture's share grows. After the last level, `a_next` is 1, so what is returned is the final clean guess itself. The `rng` is passed in, so the same seed always gives the same picture.

Here is one run with only five steps, using the perfect network for the two-picture world and seed 3:

| Step | Noise level $t$ | $a_t$ | Clean guess |
| --- | --- | --- | --- |
| 1 | 1,000 | 0.00004 | (1, 0.01, −0.01, −1) |
| 2 | 800 | 0.0015 | (1, 0.09, −0.09, −1) |
| 3 | 600 | 0.026 | (1, 0.34, −0.34, −1) |
| 4 | 400 | 0.195 | (1, 0.83, −0.83, −1) |
| 5 | 200 | 0.659 | (1, 1.00, −1.00, −1) |

![Two 2-by-2 pictures, A bright on top and B bright on the left, their grey average labelled as the result of one jump, and a row of five guesses that sharpen from the average into A](06-one-jump.svg)
<p align="center">Figure 3: The first guess is the average of everything possible; each step commits a little more</p>

The first guess is the blur, the average of A and B. But the image built from it carries a slight lean towards A, from the random start, and each later guess sees that lean more clearly through less noise, so it leans further. By the fifth step the guess is A. Stop after one step and you keep the blur.

How many steps are enough? Run 200 seeds at each setting and count how many end within 0.01 of a real picture:

| Steps | 1 | 2 | 3 | 5 | 10 | 20 | 50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Clean results out of 200 | 0 | 0 | 4 | 98 | 193 | 200 | 200 |

With 50 steps every run ends exactly on A or B, 100 times each. Real models behave the same way in kind: too few steps gives soft, muddy pictures; beyond a point, more steps add time and nothing else.

| Way of stepping | Steps typically needed | Notes |
| --- | --- | --- |
| Original method, fresh noise every step | hundreds to 1,000 | Simple, slow; the randomness helps variety |
| Deterministic steps, as in `sample` | 20 to 50 | Same seed, same picture; the basis of most services |
| Higher-order solvers | 10 to 30 | Look at how the guess is changing to take bigger steps |
| Models distilled to take shortcuts | 1 to 4 | A second training run teaches a student to jump; some loss of detail and variety |
| *Flow matching* | 10 to 30 | Trains straight paths from noise to picture, which are easier to follow in big steps |

## Following a description

A text encoder turns the prompt into numbers, and the network looks at those numbers while cleaning. To make it pay more attention, it is run twice at each step, once with the prompt and once without. The difference shows which direction the prompt is pulling in, and you exaggerate it:

$$\text{guess} = \text{without} + g \cdot (\text{with} - \text{without})$$

With $g = 1$ this is the plain guided guess. Higher values follow the prompt more closely but give less variety, and pictures start to look harsh.

This is called *classifier-free guidance*. One network does both jobs: during training, the caption is replaced by an empty one about one time in ten, so the network also learns to clean without a description. The text encoder's numbers reach the network through *cross-attention*, which lets each region of the picture look up the words most relevant to it, so "red" can attach to the scarf rather than to the fox. Because the guess and the noise are related by a fixed formula, it makes no difference whether the guidance is applied to noise guesses or clean guesses.

### Python
```python
def guided(without, with_prompt, g):
    """Classifier-free guidance: exaggerate the difference the prompt makes."""
    return [u + g * (c - u) for u, c in zip(without, with_prompt)]

def guided_guess(pictures, labels, label, g):
    """A perfect network for a labelled tiny world, guided towards one label."""
    chosen = [p for p, name in zip(pictures, labels) if name == label]
    return lambda noisy, a: guided(ideal_clean_guess(noisy, a, pictures),
                                   ideal_clean_guess(noisy, a, chosen), g)
```

To see the effect, give the tiny world four pictures with labels. Pretend the first two are foxes: fox 1 is A, $(1, 1, -1, -1)$, and fox 2 is $(1, 0.2, -0.2, -1)$, a softer version. The other two are owls: B, and $(-1, -1, 1, 1)$, bright at the bottom. Fox 2 is the fox that looks most like an owl. Now generate 300 pictures for the prompt "fox" at several guidance scales:

| Guidance $g$ | Fox 1 | Fox 2 | Owls |
| --- | --- | --- | --- |
| 0 (prompt ignored) | 71 | 78 | 151 |
| 1 | 150 | 150 | 0 |
| 2 | 235 | 65 | 0 |
| 4 | 297 | 3 | 0 |
| 7 | 300 | 0 | 0 |

At $g = 1$ the model draws foxes, and both kinds equally often. Above 1, guidance does not merely follow the prompt more closely. It pushes towards whatever most distinguishes foxes from everything else, which is fox 1, and the owl-like fox 2 disappears. That is the loss of variety in miniature: at high guidance, every "fox" is the most typical fox. Real models also show a second effect the tiny world is too small to show: colours and contrast are pushed to extremes, which is the harsh look. Services commonly use values between about 3 and 8, and the right value depends on the model, so tune it on your own prompts.

Guidance doubles the work, since every step runs the network twice; the two runs are usually batched together. It also gives a useful trick for free. Replace "without the prompt" with a *negative prompt*, such as "text, blurry, extra fingers", and the guidance pushes away from those things as well as towards the description.

## Making it affordable

- **Work on a smaller picture.** Compress the image into a compact form, do all the cleaning there, and expand it at the end. A 1024 by 1024 image may become 128 by 128 with several channels.
- **Take fewer steps.** Better solvers need around 20 to 50 steps instead of a thousand. Models trained to take shortcuts can manage with a handful.

The compressing is done by an *autoencoder*, a pair of networks trained separately: the encoder squeezes a picture into a *latent* grid, and the decoder rebuilds the picture from it. Its job is to keep what the eye notices and drop fine detail that can be regenerated, so the diffusion model can spend its effort on composition and content.

### Python
```python
from math import ceil

def latent_numbers(width, height, shrink=8, channels=4):
    """How many numbers the cleaning works on once the encoder has compressed the picture."""
    return (width // shrink) * (height // shrink) * channels

def seconds_per_image(steps, seconds_per_pass, guidance=True):
    """Network passes times the time per pass; guidance needs two passes per step."""
    return steps * (2 if guidance else 1) * seconds_per_pass

def machines_needed(images_per_hour, seconds_each, busy_share=0.6):
    """Machines needed so that none is busy more than `busy_share` of the time."""
    return ceil(images_per_hour * seconds_each / (3600 * busy_share))
```

A 1,024 × 1,024 colour picture has $1{,}024 \times 1{,}024 \times 3 = 3{,}145{,}728$ numbers. Shrunk by 8 in each direction with 4 channels, the latent has $128 \times 128 \times 4 = 65{,}536$, 48 times fewer. The saving in work is larger still, because the network's attention compares every position with every other, so its cost grows faster than the number of positions. Newer autoencoders often keep 16 channels for better detail, which is still 12 times fewer numbers than the picture.

Now the shop's budget, with illustrative figures. At 30 steps with guidance, and 0.05 seconds per network pass on one accelerator, each picture takes $30 \times 2 \times 0.05 = 3$ seconds. Rented at £2 an hour, that is about £0.0017 a picture, or £0.007 for a design of four. The Christmas peak of 600 designs an hour is 2,400 pictures, $2{,}400 \times 3 = 7{,}200$ seconds of work an hour; keeping each machine at most 60% busy, so that queues stay short, needs $\lceil 7{,}200 / 2{,}160 \rceil = 4$ machines. For the rest of the year one or two will do, so the shop scales the pool with the queue.

Steps, resolution and guidance are the levers, and each trades against quality. Generating four options in one batch is cheaper per picture than four separate jobs, because the accelerator works on them together. Generating at the model's native size and then enlarging with a separate *upscaler* is much cheaper than generating at print size, and for the card's 1,240 × 1,748 pixels the shop generates at 896 × 1,280 and enlarges by 1.4.

## More control

| You want | Approach |
| --- | --- |
| Keep a layout or pose | Give the network an extra input, such as an outline |
| Change one part | Mask it, and clean only inside the mask |
| A certain style or object | Train a small adapter on a few pictures |
| Vary an existing image | Add some noise to it and start from there |

**Varying an existing image**, often called *image to image*, is what `start` and `strength` in `sample` do. Instead of pure noise, take the customer's sketch or an earlier option, add noise up to a fraction `strength` of the schedule, and clean from there with the same fraction of the steps. Low strength keeps the original; high strength keeps little. In the four-picture world, starting from fox 2:

| Strength | 0.05 | 0.1 | 0.2 | 0.3 | 0.5 | 1.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Times out of 300 the result is still fox 2 | 300 | 288 | 203 | 145 | 93 | 77 |

At strength 1.0 the start is forgotten, and fox 2 turns up only as often as any of the four pictures would. Real pictures have millions of numbers rather than four, so their layout survives far more noise: strengths of 0.3 to 0.6 typically keep the composition and change the style.

**Changing one part**, *inpainting*, is what `known` does in miniature: at every step, the pixels outside the mask are forced back to their known values, and only the rest is generated. It works, but this simple version has a flaw that the tiny world shows clearly. Keep the top two pixels of fox 1 fixed at bright and generate the bottom two: 193 of 300 runs complete fox 1 correctly, but 101 produce $(1, 1, -0.2, -1)$, fox 2's bottom under fox 1's top, a picture that does not exist. Early steps are so noisy that the network cannot see the fixed pixels, and it commits to a bottom that does not fit them. In real pictures this shows as a visible seam or a mismatch in lighting. Models trained for inpainting fix it by taking the mask and the known pixels as extra inputs, so the network sees them clearly at every step.

**Keeping a layout** uses an extra network that feeds an outline, a depth map or a pose skeleton into the main one at every step. **A style or an object** can be taught with a LoRA adapter, exactly as in Chapter 5, Teaching a Model Your Way, trained on a few dozen pictures. For the shop, a customer who wants the same fox on ten cards needs all of these together: an adapter or a reference picture for the character, image to image or outlines for each new scene, and a fixed seed and settings for each card once chosen.

## A service around it

Generation takes seconds, so accept a job, show progress and deliver the result when it is ready. Give each job a seed, so that the same settings can repeat a result. Check the prompt before the work and the picture after it. Mark results as generated, and keep a record of how each one was made.

![The customer's prompt passes a prompt check into a job queue; workers clean in latent space, decode and enlarge; a picture check comes next; results are stored with their settings and the customer is shown progress and then the four options](06-card-service.svg)
<p align="center">Figure 4: The slow part sits behind a queue, with checks on both sides</p>

A request returns a job number at once. Workers take jobs from the queue, and since `sample` knows which step it is on, they report progress, and some services show the blurry intermediate guess, which customers find reassuring. When the four pictures are ready they are checked, stored, and the customer's page is updated.

**Record everything that decides the picture.** With deterministic steps, the model version, the prompt, the seed, the number of steps, the guidance scale, the size and the sampler fix the result. Store them with every picture, and use their fingerprint as its name.

### Python
```python
import hashlib
import json

NEEDED = ("model", "prompt", "negative", "seed", "steps", "guidance", "width", "height", "sampler")

def settings_key(settings):
    """A fingerprint of everything that decides the picture: same key, same picture."""
    missing = [name for name in NEEDED if name not in settings]
    if missing:
        raise ValueError(f"cannot repeat a picture without {missing}")
    text = json.dumps({name: settings[name] for name in NEEDED}, sort_keys=True)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]
```

The function refuses to fingerprint incomplete settings, because a picture that cannot be repeated is exactly the problem it exists to prevent. Only the listed settings go into the key, so unrelated fields such as the customer's name do not change it. Two uses follow. A reprint months later regenerates the chosen picture from its record, or fetches it by key. And if the same settings arrive twice, for example when a customer reloads the page, the shop returns the stored pictures instead of paying for them again. One caution: the same settings give the same picture only on the same model version and, strictly, the same kind of hardware, for the reasons Chapter 1 gave about floating-point arithmetic. Store the finished picture as well as the recipe.

**Check before and after.** The prompt check runs first and is cheap: a list of blocked terms plus a small classifier for prompts asking for explicit content, real people or brand logos. The picture check runs on every result, because harmless prompts sometimes produce unwanted pictures and determined users find wordings that pass the first check. Chapter 9, Keeping People Safe, covers how to set up both.

**Mark results as generated.** Write a statement into the file's metadata saying which tool made it and when, using one of the open standards for content credentials, and consider an invisible watermark as well, since metadata is easily stripped. For printed cards the shop also keeps its own record linking each order to its settings key.

## Judging pictures

Automatic measures compare the statistics of generated and real sets, or how well an image matches its text. They are good for spotting that something broke. For quality, show people pairs from two versions and ask which they prefer.

The first kind, of which *FID* (Fréchet inception distance) is the best known, passes thousands of generated and real pictures through an image-recognition network and compares the statistics of its internal numbers: the closer the two sets, the lower the score. It needs thousands of pictures, says nothing about any single one, and depends on what the recognition network happens to notice. The second kind embeds the picture and the prompt in a shared space and measures how close they are. It catches "the prompt said fox and the picture is a dog", and misses "three foxes were asked for and there are two".

People's preferences are the real test, and they need counting with care. The shop shows 250 pairs of pictures, made from the same prompts by the current model and a candidate, to a panel, with the order randomised. The candidate wins 140, loses 95, and 15 are ties.

### Python
```python
def win_interval(wins, losses, z=1.96):
    """Share of decided comparisons won, with a Wilson interval (95% by default); ties left out."""
    n = wins + losses
    if n == 0:
        raise ValueError("no decided comparisons")
    p = wins / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return p, centre - half, centre + half
```

The candidate won $140 / 235 = 0.596$ of the decided pairs, and the interval runs from 0.532 to 0.656. Because the whole interval is above 0.5, the preference is unlikely to be luck. Had the result been 118 wins to 107, the rate would be 0.524 with an interval from 0.459 to 0.589, which includes 0.5: no evidence either way, and more comparisons are needed. The *Wilson interval* is used rather than the simpler "plus or minus two standard errors" because it behaves sensibly for small samples and for rates near 0 or 1. Chapter 7, Judging Open Answers, goes further into comparing two versions fairly.

Check the specific faults that matter for the product, too, with a fixed set of test prompts: counting ("three foxes"), text ("a sign saying OPEN"), hands, two objects with two colours ("a red fox and a blue owl", which models often swap), and how people are shown when the prompt does not say (ask for "a doctor" 50 times and count who appears). A new model that is preferred overall can still be worse at one of these.

## When it goes wrong

| Problem | What you see | Cause | Fix |
| --- | --- | --- | --- |
| Garbled text on cards | "Happy Brithday" in the picture | Text is drawn as shapes, learnt from few examples | Never ask the model for words; print text over the picture in a real font |
| Soft, muddy pictures | No crisp detail | Too few steps, or a sampler unsuited to the model | More steps, or a better solver |
| Harsh, oversaturated pictures | Glaring colours, heavy contrast | Guidance too high | Lower guidance; tune on test prompts |
| Four options look the same | Little variety for one prompt | High guidance, or one seed reused | Lower guidance; a different seed per option |
| Wrong counts or swapped colours | Two foxes for three; blue fox, red owl | Weak link between words and regions | Outlines or layouts as extra input; check and regenerate |
| Seams after editing | A patch that does not match | Simple inpainting | A model trained for inpainting |
| Near-copies of training pictures | A result very like a known artwork | Memorised images, often ones repeated in training | Check results against known images; avoid prompts naming living artists |
| Queue grows at peak | Waits well past 20 seconds | Too few machines | Scale the pool on queue length; fewer steps at peak |

The first row is the single most useful product decision for a card shop: the model draws the picture, and ordinary software adds the greeting. It is cheaper, it always spells correctly, and the customer can edit the words without generating a new picture.

## Interview questions

**Why does a diffusion model need many steps, when the network predicts the noise in one go?** Because its single guess is an average. A perfect noise-guesser returns the average of every clean picture that could have produced the noisy input, and from pure noise that is a blur of everything. Taking a small step and guessing again lets each guess see a clearer image, so the process commits to one picture. Better solvers and distillation cut the number of steps, but a single unaided jump stays blurry.

**What is classifier-free guidance, and what does raising the scale do?** The network is run with and without the prompt at each step, and the difference is exaggerated by a factor $g$. Raising $g$ makes pictures match the prompt more closely and look more typical of it, at the cost of variety and, at high values, harsh colours. It doubles the work per step, and replacing the empty prompt with a negative prompt pushes away from unwanted features.

**How would you make generation cheap enough for a consumer product?** Generate in a compressed latent space, use a solver that needs 20 to 30 steps or a distilled model that needs a few, batch the options together, generate at native size and enlarge with an upscaler, and size the pool of machines to the queue. Then measure the cost per design that sells, not per picture.

**How do you make a result repeatable?** Use deterministic steps and record the model version, prompt, negative prompt, seed, steps, guidance, size and sampler; a fingerprint of those names the picture. Store the final image too, because a different version or different hardware can change the result slightly.

**How would you compare two image models?** Automatic measures to catch breakage, then a blind pairwise test on the product's own prompts with the order randomised, reporting the win rate with an interval. Add targeted checks for counting, text, hands, colour binding and how people are depicted, because an overall winner can still be worse at one of them.

## Try it

1. Why would a model trained to remove noise in one step tend to produce blurry faces?
2. A user wants the same character in ten scenes. Which of the controls would you combine?
3. With $a = 0.25$, a clean pixel of −0.6 and noise of 0.8, what is the noisy value? If the network guesses the noise as 0.5, what clean value does it estimate?
4. A picture takes 25 steps with guidance at 0.04 seconds per pass. How many machines does a peak of 3,000 pictures an hour need, if none may be busy more than 60% of the time?
5. In a preference test, a new model wins 64 comparisons and loses 52. Should you switch?

### Worked answers

1. From heavy noise, many faces are possible: different eyes, mouths, angles. A network trained to minimise squared error returns their average, and the average of many faces is smooth and featureless. Small steps let early guesses settle the overall shape and later ones add details consistent with it, so the result is one sharp face rather than the mean of many.
2. A small adapter trained on a few pictures of the character, or a reference picture fed in as an extra input, to fix its look; outlines or poses, or image to image from a sketch, to set each scene; and a recorded seed and settings for each scene once chosen, so the set can be reproduced. Then review all ten side by side, because small drifts in the character are easy to miss one at a time.
3. $x = \sqrt{0.25} \times (-0.6) + \sqrt{0.75} \times 0.8 = -0.3 + 0.693 = 0.393$. With a guess of 0.5, the estimate is $(0.393 - 0.866 \times 0.5) / 0.5 = (0.393 - 0.433) / 0.5 = -0.08$, quite far from −0.6, because the division by $\sqrt{0.25}$ doubles the error.
4. Each picture takes $25 \times 2 \times 0.04 = 2$ seconds, so the peak needs $3{,}000 \times 2 = 6{,}000$ seconds of work an hour. One machine may work $3{,}600 \times 0.6 = 2{,}160$ seconds an hour, so $\lceil 6{,}000 / 2{,}160 \rceil = \lceil 2.78 \rceil = 3$ machines.
5. Not yet. It won $64 / 116 = 0.552$ of decided comparisons, and the 95% Wilson interval runs from about 0.461 to 0.639, which includes 0.5. Run more comparisons, and check the targeted faults, before deciding.

## Summary

Diffusion models learn to remove noise. Training adds a random amount of noise to a picture in one step and teaches the network to guess it, and generation starts from pure noise and cleans it in steps, because a single guess is the average of everything possible and looks like a blur. A schedule sets how much of the picture survives at each level, and deterministic solvers need 20 to 50 levels, or a handful after distillation. Guidance runs the network with and without the prompt and exaggerates the difference, which follows the prompt more closely at the price of variety. Working in a compressed latent space, with fewer steps, batches and an upscaler, makes it affordable. Starting from a noised picture varies it, masks edit parts of it, and extra inputs and adapters fix layouts, styles and characters. Around the model sits a queue, checks before and after, a full record of the settings and seed, and provenance marks. Automatic scores catch breakage, while blind pairwise preferences, counted with an interval, and targeted fault checks decide what ships.
