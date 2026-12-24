# 06. Pictures From Noise

Most image generators learn to clean up. Take a photograph, add a little noise, and train a network to work out what was added. Do that for every amount of noise, and the network can begin with pure static and clean it step by step until a picture appears.

![Four squares, going from random dots to a clear circle](noise-to-picture.svg)
<p align="center">Figure 1: Each step removes some of the noise</p>

These are called *diffusion models*, after the physical process of something spreading out until it is evenly mixed, which is what noise does to a picture. A language model, in Chapter 1, One Token at a Time, writes one token after another and can never go back. A diffusion model works on the whole picture at once and revisits every pixel at every step, so it can fix the composition early and the details late. (Other kinds of image generator exist, including some that write a picture as a row of tokens. This chapter keeps to diffusion and its close relatives.)

The running example is a small online print shop that sells greetings cards. A customer describes a picture, such as "a fox in a red scarf reading under a lamp, in watercolour", sees four options, picks one, and receives a printed card two days later. The shop did not train its model and never will. Its engineers have to choose one, set it, put a service around it, and answer for what comes out of the printer.

## How to read this chapter

The method is easiest to understand in worlds so small that the perfect network can be written down. You will meet two four-pixel pictures, a shelf of twelve cards eight pixels square, some birds on a wire, and a fox that is a single number. Every listing is plain Python, and every result from a small world was produced by running the code. The descriptions of real methods follow the papers that introduced them. Everyday rules of thumb, such as the usual range of guidance, are only that. The shop, its customers, its prices and its bad days are invented.

| Part | Sections | When to read it |
| --- | --- | --- |
| The method | From "Adding noise is easy" to "Where new pictures come from" | First reading. Leave "A pupil that jumps" and "The night that would not go dark" for a second |
| Steering it | How words reach the picture, guidance, writing prompts, more control | First reading |
| Making it a product | The smaller canvas, paper, the service, waiting, cost, rights, judging | First reading for whoever builds the service; "Rights, consent and marks" for everyone |
| Applying it | Three organisations, five contact sheets, four bad days, running it | Second reading, with your own product in mind |
| Practice | Mock interview, questions, exercises | The night before an interview, start here and look up what you cannot answer |

With twenty minutes to spare, read "From noise to a picture", "How words reach the picture", "What a sold card costs" and "When it goes wrong".

## The product

The shop sells about 3,000 card designs a day, rising to 600 an hour in the weeks before Christmas (numbers illustrative, but of a realistic size for a small business). "Sells" is generous: a design is a set of four pictures for one request, and about one design in eight ends as a printed card. That sets the requirements.

| Requirement | Target | Why |
| --- | --- | --- |
| Four options visible | within 20 seconds | Customers leave if they wait longer, and a progress view buys only a little patience |
| Print quality | 1,240 × 1,748 pixels for an A6 card at 300 dots per inch | Generate smaller and enlarge; printing shows every flaw |
| Cost | under £0.05 per design | The card sells for £3.50, and most designs are never bought |
| Safety | no real people's likenesses, nothing explicit, no brand logos | The shop prints and posts what it makes, under its own name |
| Repeatability | the chosen picture can be made again exactly | Reprints, complaints and checks all need it |

Offline, before a release, the shop measures how well pictures match their prompts, how often they have obvious faults (garbled text, extra fingers, the wrong number of foxes), and which of two model versions people prefer. Online, it watches the share of designs that lead to a purchase, how often customers ask for new options, and complaints after printing.

## Adding noise is easy

For a clean image $x_0$ and random noise $\epsilon$, a noisy version can be made in a single step:

$$x_t = \sqrt{a_t}\, x_0 + \sqrt{1 - a_t}\, \epsilon$$

Here $a_t$ goes from nearly 1, which is almost clean, to nearly 0, which is almost pure noise. In training, the network sees $x_t$ and $t$ and guesses $\epsilon$. If the guess is good, the same formula can be turned around to estimate the clean image.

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

Noise is added in many small doses. With $T = 1{,}000$ steps, step $t$ adds a small amount $\beta_t$ of fresh noise, and $a_t$ is what is left of the picture after all doses so far, $a_t = \prod_{s \le t} (1 - \beta_s)$. The paper that made these models popular raised $\beta_t$ evenly from 0.0001 to 0.02, and so does this listing.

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

By step 250, picture and noise are about equally strong. By step 500 the picture is a faint ghost, and by step 1,000 nothing is left. A later paper proposed a gentler *cosine* schedule, which destroys the picture more slowly. Its authors had noticed that at small sizes, 32 or 64 pixels square, the last part of the linear schedule was so noisy that a fifth of the generation steps could be skipped with little harm.

Size matters here, for a reason that will return when a night refuses to go dark. Noise is independent from pixel to pixel, and a picture is not: a sky is thousands of pixels that agree. Average over a patch of 100 × 100 pixels and the noise shrinks a hundredfold while the sky stays put. So the same $a_t$ hides much less of a large picture than of a small one, and models for large pictures train and generate with schedules shifted towards more noise.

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

## Train one yourself

A perfect guesser is a convenience for teaching. A real one is a network that starts out knowing nothing and is nudged. The outline above fits on one screen, network included.

```python
from math import sumprod, tanh

class TinyNetwork:
    """One hidden layer. Numbers in, numbers out; `learn` nudges it towards a target."""
    def __init__(self, inputs, hidden, outputs, rng):
        self.first = [[rng.gauss(0, 1) / sqrt(inputs) for _ in range(inputs + 1)] for _ in range(hidden)]
        self.second = [[0.0] * (hidden + 1) for _ in range(outputs)]

    def __call__(self, numbers):
        self.seen = [*numbers, 1.0]
        self.lit = [tanh(sumprod(row, self.seen)) for row in self.first] + [1.0]
        return [sumprod(row, self.lit) for row in self.second]

    def learn(self, numbers, target, rate):
        """One step downhill on the average squared error. Returns that error."""
        gaps = [guess - want for guess, want in zip(self(numbers), target)]
        blame = [sum(g * row[h] for g, row in zip(gaps, self.second)) * (1 - self.lit[h] ** 2)
                 for h in range(len(self.first))]
        self.second = [[w - rate * g * l for w, l in zip(row, self.lit)] for row, g in zip(self.second, gaps)]
        self.first = [[w - rate * b * s for w, s in zip(row, self.seen)] for row, b in zip(self.first, blame)]
        return sum(g * g for g in gaps) / len(gaps)

def train_denoiser(network, pictures, schedule, rng, rounds, rate=0.03, notes=None):
    """The training loop of the outline: random picture, random level, guess the noise.

    notes: for each picture a list of extra inputs, standing in for its caption.
    """
    losses = []
    for _ in range(rounds):
        pick = rng.randrange(len(pictures))
        clean, a = pictures[pick], rng.choice(schedule)
        noise = [rng.gauss(0, 1) for _ in clean]
        seen = [*add_noise(clean, noise, a), sqrt(a), sqrt(1 - a), *(notes[pick] if notes else ())]
        losses.append(network.learn(seen, noise, rate))
    return losses

def clean_guess_of(network, note=()):
    """Wrap a noise-guessing network as the guess(noisy, a) that `sample` expects."""
    def guess(noisy, a):
        wide = estimate_clean(noisy, network([*noisy, sqrt(a), sqrt(1 - a), *note]), a)
        return [max(-1.0, min(1.0, c)) for c in wide]                   # no pixel can be outside the scale
    return guess
```

`TinyNetwork` has one layer of hidden units and does its own calculus: `learn` works out how much each number contributed to the error and moves it a little the other way. A real image model has hundreds of millions of numbers or more and layers built for pictures, but it is trained by the same loop. `train_denoiser` gives the network the four noisy pixels plus $\sqrt{a}$ and $\sqrt{1 - a}$, so that it knows how noisy the picture is, and asks for the four noise values.

Train one with 24 hidden units on pictures A and B for 60,000 rounds, starting with a learning rate of 0.03 and lowering it to 0.002. On the laptop used for this chapter that takes a few seconds. Then put it in place of the perfect network and draw 200 pictures in 20 steps each, counting a picture as right when every pixel is within 0.25 of A or of B:

| Rounds of training | 0 | 10,000 | 60,000 |
| --- | --- | --- | --- |
| Pictures that come out as A or B | 28 | 171 | 192 |

Nobody told the network that there were two pictures, or what they were. It learned to remove noise, and the pictures came with that. The 28 at the start are luck: an untrained network says "no noise here", the wrapper clips every pixel to one end of the scale, and one random corner in eight is A or B.

### A loss that does not reach zero

Watch the training loss and you will be disappointed. It falls from 1.0 to about 0.07 and stays there. Most of that is not the network's fault. The perfect guesser, given the same noisy pictures, averages 0.033, because part of the noise cannot be known: when a grey smudge might be A or B, any single answer is wrong some of the time. Figure 4 splits the error by noise level.

![Bars of the average squared error at five ranges of noise level, for the network after 10,000 and 60,000 rounds and for the best possible guesser: training brings the error down everywhere, and the best guesser still has an error of about 0.08 between levels 150 and 500](06-learning.svg)
<p align="center">Figure 4: The floor under the loss is highest where the picture is being decided</p>

Between levels 150 and 500 even perfection scores about 0.08. That is the stretch where A and B are still both possible and the noise is no longer everything. Below it there is no doubt left, and above it nearly all of the input is noise, so guessing the noise is easy. The network's own weakness is at the other end: at levels 1 to 50 it is off by 0.46 where the floor is zero. That looks alarming and hardly matters, since an error in the noise reaches the clean picture multiplied by $\sqrt{(1-a)/a}$, which at those levels is less than 0.18.

Three habits follow for anyone who trains or fine-tunes these models. Judge progress by looking at pictures made from fixed seeds, because the loss flattens long before the pictures stop improving. When you do plot the loss, plot it by noise level, or one hard range will hide the rest. And do not compare losses between two models with different schedules or different targets: each has its own floor.

## Large things first

Four pixels are too few to have a foreground and a background. The next world is a shelf of twelve cards, eight pixels square. Each has a sky (day or night), a shape (house, tree or tower) and one small window or knot-hole that is lit or dark.

```python
SHAPES = {   # drawn in grey against the sky; w is the window or knot-hole
    "house": ["........", "........", "...#....", "..###...", ".#####..", ".##w##..", ".#####..", "########"],
    "tree":  ["........", "..####..", ".######.", ".###w##.", "..####..", "...##...", "...##...", "########"],
    "tower": ["......#.", ".....##.", ".....##.", ".....w#.", ".....##.", ".....##.", ".....##.", "########"],
}

def draw(sky, shape, window):
    """An 8 x 8 card as 64 numbers: -1 is black, 0 grey, 1 white."""
    ink = {".": 1.0 if sky == "day" else -1.0, "#": 0.0, "w": 1.0 if window == "lit" else -1.0}
    return [ink[mark] for row in SHAPES[shape] for mark in row]

CARDS = {(sky, shape, window): draw(sky, shape, window)
         for sky in ("day", "night") for shape in SHAPES for window in ("lit", "dark")}

def closest_card(picture, cards=None):
    """The name of the nearest card, and how far off the worst pixel is."""
    gaps = {name: max(abs(p - q) for p, q in zip(picture, card)) for name, card in (cards or CARDS).items()}
    name = min(gaps, key=lambda n: (sum((p - q) ** 2 for p, q in zip(picture, (cards or CARDS)[n])), n))
    return name, gaps[name]
```

The three features differ in size. Changing day to night moves between 32 and 43 pixels, changing the shape moves a couple of dozen, and the window is one pixel. While the perfect network for this shelf generates a card, you can ask it at every step how sure it is of each.

```python
import random

def beliefs(noisy, a, cards, lean=None):
    """How likely each named card is to be under the noise: what a perfect network believes.

    lean: name -> extra score, for anything the network knows besides the noisy picture.
    """
    scores = {name: (lean or {}).get(name, 0.0)
              - sum((x - sqrt(a) * p) ** 2 for x, p in zip(noisy, card)) / (2 * (1 - a))
              for name, card in cards.items()}
    top = max(scores.values())
    weights = {name: exp(score - top) for name, score in scores.items()}
    total = sum(weights.values())
    return {name: weight / total for name, weight in weights.items()}

def when_settled(seed, schedule, cards, steps=20, sure=0.9):
    """One run: the finished card, and for sky, shape and window the step that ended all doubt."""
    history = []
    def network(noisy, a):
        history.append(beliefs(noisy, a, cards))
        return ideal_clean_guess(noisy, a, list(cards.values()))
    made, _ = closest_card(sample(network, schedule, 64, random.Random(seed), steps), cards)
    settled = []
    for feature, value in enumerate(made):
        odds = [sum(p for name, p in belief.items() if name[feature] == value) for belief in history]
        settled.append(1 + max((step for step, p in enumerate(odds, start=1) if p < sure), default=0))
    return made, settled
```

`when_settled` runs the sampler once and reports, for each feature, the first step from which the network always gave the final answer at least nine chances in ten. (`lean` lets you hand the network extra evidence, which the section on control will use.) Over 200 seeds, with 20 steps each:

| Feature | Pixels that change | Step at which it settles: half the runs | Eight runs in ten |
| --- | --- | --- | --- |
| Sky | 32 to 43 | 10 | 8 to 12 |
| Shape | 21 to 25 | 14 | 12 to 16 |
| Window | 1 | 17 | 15 to 18 |

![A row of seven noisy 8-by-8 pictures and, beneath, the clean guess made from each: at step 1 the guess is an even blur, by step 10 it is clearly night, by step 12 a house, and at step 17 its window lights up](06-film-strip.svg)
<p align="center">Figure 5: One run of 20 steps. The sky is decided first, then the shape, then the window</p>

In 190 of the 200 runs the order was sky, shape, window, with ties allowed. Nobody programmed that order. It follows from the noise, and you can predict it. Add up the squared differences between two cards over all pixels: about 150 for the sky, 23 for the shape, 4 for the window. Two pictures can be told apart once that sum, multiplied by the signal-to-noise ratio $a/(1-a)$, passes roughly 8. At step 10 the ratio is 0.048, and $0.048 \times 150 \approx 7$. At step 14 it is 0.40, and $0.40 \times 23 \approx 9$. At step 17 it is 1.9, and $1.9 \times 4 \approx 8$. Whatever covers the most pixels most strongly comes out of the noise first.

The authors of the original diffusion paper saw the same order in photographs: large features appear first and details last. It explains a good deal of what you will meet later in the chapter. Changing an existing picture a little means returning only to the late steps, where the composition is already safe. An outline or a pose has to arrive before the shape has settled, or it changes nothing. A progress view shows customers the right composition halfway through. And tiny things that matter greatly to people, such as fingers, letters and the number of buttons on a coat, are decided at the very end, one local patch at a time.

## Four ways down

`sample` takes one way of walking from noise to picture. The same trained network can be walked down in others, and the choice is a setting in every image library. Here are three more, close to how their papers define them.

```python
from math import log

def sample_restless(guess, schedule, size, rng, steps=50):
    """The original recipe: after each step, swap part of the old noise for fresh noise."""
    times = timesteps(len(schedule), steps)
    x = [rng.gauss(0, 1) for _ in range(size)]
    for i, t in enumerate(times):
        a = schedule[t - 1]
        a_next = schedule[times[i + 1] - 1] if i + 1 < len(times) else 1.0
        clean = guess(x, a)
        fresh = sqrt((1 - a_next) / (1 - a) * (1 - a / a_next))         # sigma in the DDIM paper
        kept = sqrt(max(0.0, 1 - a_next - fresh ** 2))
        x = [sqrt(a_next) * c + kept * (xj - sqrt(a) * c) / sqrt(1 - a) + fresh * rng.gauss(0, 1)
             for xj, c in zip(x, clean)]
    return x

def sample_with_memory(guess, schedule, size, rng, steps=50):
    """A second-order solver: lean each guess the way the guesses have been moving."""
    times = timesteps(len(schedule), steps)
    x = [rng.gauss(0, 1) for _ in range(size)]
    clarity = lambda a: log(sqrt(a / (1 - a)))                          # rises as the noise falls
    before = None
    for i, t in enumerate(times):
        a = schedule[t - 1]
        clean = guess(x, a)
        if i + 1 == len(times):
            return clean
        a_next = schedule[times[i + 1] - 1]
        stride = clarity(a_next) - clarity(a)
        aim = clean
        if before:
            old_clean, old_stride = before
            aim = [c + (c - o) * stride / (2 * old_stride) for c, o in zip(clean, old_clean)]
        shrink = sqrt((1 - a_next) / (1 - a))
        x = [shrink * xj - sqrt(a_next) * (exp(-stride) - 1) * d for xj, d in zip(x, aim)]
        before = clean, stride

def sample_flow(guess, size, rng, steps=50):
    """Flow matching: walk a straight mixture (1 - t) * picture + t * noise from t = 1 to t = 0."""
    x = [rng.gauss(0, 1) for _ in range(size)]
    for k in range(steps):
        t, t_next = 1 - k / steps, 1 - (k + 1) / steps
        spread = sqrt((1 - t) ** 2 + t ** 2)                            # rescale so that `guess` can read it
        clean = guess([xj / spread for xj in x], ((1 - t) / spread) ** 2) if t < 1 else guess(x, 1e-9)
        speed = [(xj - c) / t for xj, c in zip(x, clean)]               # noise minus picture
        x = [xj + (t_next - t) * v for xj, v in zip(x, speed)]
    return x
```

`sample_restless` is the original recipe, written in the later paper's notation. After each guess it throws away part of the old noise and draws fresh noise in its place. `sample_with_memory` follows a solver called DPM-Solver++ in its two-step form. Our deterministic step assumes that the clean guess will stay as it is until the next level; this one looks at how the guess moved since the last step and leans the same way, a bit like steering towards where a ball is going instead of where it is. `sample_flow` changes the road itself. A *flow matching* model is trained on straight mixtures, $x_t = (1 - t)\,x_0 + t\,\epsilon$ with $t$ from 0 to 1, and learns the speed of travel along them, noise minus picture. Generating is then a walk along that speed from $t = 1$ to $t = 0$. The perfect network can serve all four, because a straight mixture is an ordinary noisy picture once it is rescaled, which is what `spread` does.

Each cell below comes from 100 seeds on the shelf of cards. A run is clean if every pixel ends within 0.1 of a real card.

| Clean runs out of 100, by number of steps | 4 | 6 | 10 | 20 | 50 |
| --- | --- | --- | --- | --- | --- |
| Fresh noise every step (`sample_restless`) | 11 | 60 | 94 | 100 | 100 |
| Deterministic (`sample`) | 18 | 56 | 93 | 100 | 100 |
| Deterministic with memory (`sample_with_memory`) | 17 | 63 | 97 | 100 | 100 |
| Straight paths (`sample_flow`) | 87 | 100 | 100 | 100 | 100 |

Read this table with care, because the toy flatters the first row. Its network is perfect, so nothing goes wrong between levels. With trained networks the original recipe is far hungrier: the DDIM paper matched the quality of 1,000-step runs with 20 to 100 deterministic steps, and the authors of DPM-Solver++ report that with guidance their solver has almost settled after 15 to 20.

| Way of stepping | Steps typically needed | Notes |
| --- | --- | --- |
| Original method, fresh noise every step | hundreds to 1,000 | Simple, slow; the randomness can repair earlier errors |
| Deterministic steps, as in `sample` | 20 to 100 | Same seed, same picture |
| Higher-order solvers | 10 to 30 | Look at how the guess is changing to take bigger steps |
| Flow matching | 10 to 50 | Straighter roads, which big steps follow better |
| Models distilled to take shortcuts | 1 to 4 | A second training run; see the next section |

### The same seed is the same picture, nearly

The second difference between the rows does not show in the count of clean runs. Compare each short run with a run of 400 steps *from the same seed*, and ask whether they arrive at the same card:

| Same card as the 400-step run, out of 100 | 1 | 2 | 4 | 8 | 20 | 50 |
| --- | --- | --- | --- | --- | --- | --- |
| Deterministic | 20 | 61 | 92 | 97 | 99 | 100 |
| Fresh noise every step | | | 9 | 11 | 13 | 14 |

With twelve cards on the shelf, chance alone gives about 8. When fresh noise arrives at each step, the seed decides nothing you can use across different numbers of steps. With deterministic steps, the starting noise already contains the picture, and four hasty steps nearly always reveal which one.

A service can live on that. Draw drafts with 8 steps, show them, and finish only the one the customer picks, from the same seed with 30 steps. At the shop's 0.05 seconds a pass with guidance, four drafts cost $4 \times 8 \times 2 \times 0.05 = 3.2$ seconds of machine time and the finish 3 more, against 12 for four finished pictures. The risk is the few in a hundred where the finished card is a different card. On a real model, measure that share yourself before you promise "the same picture, only sharper", and never mix samplers between draft and finish.

### Straight roads

![Three panels of paths for a single pixel that must end at 1 or −1: under diffusion the paths stay level and bend sharply near the end, under flow matching they bend gently, and after straightening every path is a straight line](06-paths.svg)
<p align="center">Figure 6: One pixel, fourteen starting values, two possible pictures. Bends are what force small steps</p>

Figure 6 follows a picture of one pixel whose only finished values are 1 and −1. A step is a short straight line, so a curved path needs many of them. Under the diffusion schedule nothing seems to happen for most of the way and then everything happens at once. Flow matching spreads the change out, but its paths still bend, which surprises people who have read that the method "uses straight lines". The lines used in *training* are straight, each joining one random noise to one random picture. Where many of them cross, the network can only learn their average direction, and the averages curve.

There is a way to straighten them, called *reflow*. Generate many pictures with the trained model, keep each with the noise it came from, and train again on those pairs. Now the lines hardly cross, and the paths become nearly straight, as in the third panel. A perfectly straight path can be walked in a single step.

## A pupil that jumps

One step from noise to picture gives a blur if the network was trained on random pairs, for the reason given in "From noise to a picture": any noise might belong to any picture. Give it pairs that belong together and the reason disappears.

```python
def teach_to_jump(pupil, lessons, rng, rounds, rate):
    """lessons: (starting noise, the picture a slow teacher made from it) pairs."""
    for _ in range(rounds):
        noise, finished = rng.choice(lessons)
        pupil.learn(noise, finished, rate)
```

Let the 50-step sampler with the perfect two-picture network be the teacher. It turns 2,000 noises into 2,000 finished pictures, and a `TinyNetwork` with four inputs, 24 hidden units and four outputs learns to go from the first to the second directly, in 40,000 rounds. Then test it on 200 noises it has never seen:

| The pupil was taught with | Clean pictures from one pass, out of 200 | Same picture as the teacher's |
| --- | --- | --- |
| Each noise and the picture the teacher made from it | 190 | 190 |
| The same noises, each with a random real picture | 0 | |

The second pupil saw better pictures, real ones, and learned only their average: for one of the tests it answers $(1, -0.03, 0.03, -1)$. The pairing is everything.

This is *distillation* at its simplest, and real versions are more careful. *Progressive distillation* teaches a pupil to do two of the teacher's steps in one, then makes the pupil the teacher, and repeats; its authors went from 8,192 steps to 4. *Consistency models* are trained so that every point along one path gives the same answer, the path's end. *Adversarial* distillation adds a second network that tries to tell the pupil's pictures from real ones, which punishes blur directly, and works in one to four steps.

For someone choosing a model, the consequences are practical. A pupil imitates its teacher at the settings used in teaching. The guidance is often built in, so the guidance scale and the negative prompt you relied on may do nothing, or damage the picture. Expect less variety for one prompt. Do not expect the teacher's seeds to give the teacher's pictures. And read the licence, since the fast version is sometimes published under different terms from the slow one. For the shop, a four-step model turns 3 seconds into a fraction of one, which makes it tempting for drafts; the finished card is still drawn by the slower model from an outline or a light noising of the draft, as "More control" describes.

## The night that would not go dark

In its first December the shop tried a much-used open model on winter cards (this story is invented; the defect is real and published). "A cottage on a moonless night" came back as dusk. "Fresh snow, white on white" came back pale grey. Changing the prompt helped a little, more steps not at all.

The fault was in the last row of the noise schedule. In training, the noisiest level has to be pure noise, because that is what generation starts from. In several popular schedules it is not: a little of the picture, 7% by weight in the one below, is still there at level 1,000.

```python
def even_root_schedule(first=0.00085, last=0.012, steps=1000):
    """A schedule once used very widely: the doses' square roots rise evenly."""
    a, schedule = 1.0, []
    for t in range(steps):
        a *= 1 - (sqrt(first) + (sqrt(last) - sqrt(first)) * t / (steps - 1)) ** 2
        schedule.append(a)
    return schedule

def end_in_noise(schedule):
    """Stretch a schedule so that nothing at all is left of the picture at its last level."""
    kept = [sqrt(a) for a in schedule]
    return [((k - kept[-1]) * kept[0] / (kept[0] - kept[-1])) ** 2 for k in kept]

def flat_card_run(schedule, pixels, shades, rng, steps=25):
    """Generate one card of a single flat shade, following only the average of its pixels."""
    x, times = rng.gauss(0, 1) / sqrt(pixels), timesteps(len(schedule), steps)
    for i, t in enumerate(times):
        a = schedule[t - 1]
        scores = [-(x - sqrt(a) * s) ** 2 * pixels / (2 * (1 - a)) for s in shades]
        top = max(scores)
        weights = [exp(score - top) for score in scores]
        clean = sum(w * s for w, s in zip(weights, shades)) / sum(weights)
        a_next = schedule[times[i + 1] - 1] if i + 1 < len(times) else 1.0
        x = sqrt(a_next) * clean + sqrt(1 - a_next) * (x - sqrt(a) * clean) / sqrt(1 - a)
    return x
```

`flat_card_run` strips the problem to one number. The world holds cards of a single flat shade, from nearly black (−0.9) to nearly white (0.9), seven shades equally common, and the network works from the average of all the pixels. For a card of 64 pixels, 7% of the picture drowns in the noise. For one of 4,096 pixels it does not: averaging shrinks the noise by a factor of 64 to 0.016, while a dark card still pulls the average down by $0.07 \times 0.9 = 0.06$. So in training the network learns that it can read the brightness off the "pure noise", exactly. Then generation starts from real noise, whose average is close to zero, and the network reads: medium grey.

![Two histograms of 700 generated cards by shade. With a little picture left at the last level, 314 are mid-grey and none are nearly black or nearly white; with a schedule ending in pure noise, each of the seven shades appears about a hundred times](06-dark-night.svg)
<p align="center">Figure 7: Every shade should appear about 100 times. On the left, more steps change nothing; the right-hand side used 250</p>

`end_in_noise` stretches the schedule so that the last level keeps nothing, which is the repair proposed in the paper that described the defect. It has two companions. The model has to be trained, or trained further, on the new schedule, and it must predict something other than the noise, since at a level of pure noise that question has no content. And the sampler must begin at the very last level, as `timesteps` does; some older samplers began a little below it. Straight-path models avoid the matter, because at $t = 1$ nothing of the picture is left by construction.

Even with the repair, 25 steps give 31 nearly black cards and 49 nearly white ones where there should be about 100. The overall brightness of a large picture is settled in the first few steps, so few steps mean coarse choices. This is the point about size again: a schedule shifted towards more noise spends more of its steps up there, and in the same experiment it brings the two ends to 68 and 86.

You can test any model for this in a minute. Ask for "a solid black square" and "a plain white sheet of paper", ten seeds each, and look at the average brightness.

## Where new pictures come from

A perfect network is a disappointing artist. Trained on twelve cards, it can only ever draw those twelve. That is no accident of the toy: for any finite set of training pictures, the best possible denoiser ends every run on one of them. So a network that draws a fox nobody has photographed does so because it is *not* perfect. How it falls short decides both its imagination and its mistakes.

One account, from a study of trained convolutional models, is that they look around each pixel only so far, and treat the same patch alike wherever it stands. You can build that shortcoming into the perfect network by letting it see only a window.

```python
def near_sighted(pictures, reach, width=8, wrap=False):
    """A network that sees only a window of `reach` cells around each pixel, and is perfect within it."""
    height = len(pictures[0]) // width
    windows = []
    for row in range(height):
        for col in range(width):
            cells = [(r, c) for r in range(row - reach, row + reach + 1) for c in range(col - reach, col + reach + 1)]
            if wrap:
                cells = {(r % height, c % width) for r, c in cells}
            windows.append([r * width + c for r, c in cells if 0 <= r < height and 0 <= c < width])

    def guess(noisy, a):
        faded = [[(x - sqrt(a) * p) ** 2 / (2 * (1 - a)) for x, p in zip(noisy, picture)] for picture in pictures]
        clean = []
        for pixel, window in enumerate(windows):
            scores = [-sum(gaps[i] for i in window) for gaps in faded]
            top = max(scores)
            weights = [exp(score - top) for score in scores]
            clean.append(sum(w * picture[pixel] for w, picture in zip(weights, pictures)) / sum(weights))
        return clean
    return guess
```

To try it, take birds on a telephone wire. There are six perches, and every training picture has exactly three birds.

```python
BIRD = [".#.", "###", ".#."]

def wire(taken, perches=6):
    """Birds on a telephone wire: 4 rows of 18 cells, black on white."""
    rows = ["".join(BIRD[r] if p in taken else "..." for p in range(perches)) for r in range(3)]
    return [-1.0 if mark == "#" else 1.0 for row in [*rows, "#" * (3 * perches)] for mark in row]

def birds(picture, perches=6):
    """The perches that hold a whole bird, or None if some perch holds part of one."""
    found, whole = [], [-1.0 if mark == "#" else 1.0 for row in BIRD for mark in row]
    for p in range(perches):
        cells = [picture[r * 3 * perches + 3 * p + c] for r in range(3) for c in range(3)]
        if max(abs(x - w) for x, w in zip(cells, whole)) < 0.3:
            found.append(p)
        elif max(abs(x - 1) for x in cells) >= 0.3:
            return None
    return tuple(found)

TAUGHT = random.Random(4).sample([(a, b, c) for a in range(6) for b in range(a + 1, 6) for c in range(b + 1, 6)], 8)
```

The network is taught 8 of the 20 possible pictures and then draws 100 in 20 steps.

| Cells it sees each way | One of the 8 it was taught | A new picture with three birds | The wrong number of birds | A broken bird |
| --- | --- | --- | --- | --- |
| 1 | 27 | 3 | 59 | 11 |
| 3 | 32 | 5 | 62 | 1 |
| 6 | 56 | 1 | 43 | 0 |
| 9 | 75 | 0 | 25 | 0 |
| 18 (everything) | 100 | 0 | 0 | 0 |

![Four training pictures of three birds each, above eight generated ones that hold three, two, four, one, five, two and three whole birds, and one half-drawn bird](06-birds.svg)
<p align="center">Figure 8: Every bird is right. The number of birds is nobody's business</p>

A window of three cells is enough to see one whole bird, so nearly every bird is drawn properly. It is not enough to see how many others there are, so each perch decides more or less for itself, and the count comes out anywhere from none to five. The five new pictures with three birds and the 62 with a wrong number come from the same freedom. Widen the window until the counting is right and the inventing stops.

Real networks see further than this, and see different distances at different noise levels, but the same study argues that seeing too little at the late steps is what gives hands the wrong number of fingers: each finger is locally a fine finger. It also explains why counting, spelling and symmetry are the standing weaknesses of these models while fur, water and brickwork are their strength.

### When a picture comes back

The opposite failure is a network that remembers. If one picture appears many times in the training set, it gets many times the weight in every average, and the model can end on it from a wide range of noises. Researchers tested this on an open model. They took the 350,000 most-repeated pictures in its training data, generated 500 images for each caption, and looked for near copies. They found about a hundred. That is rare, and nearly all of them had been in the training set more than a hundred times over.

For a shop that prints what comes out, rare is not never: at 12,000 pictures a day, a chance of one in a million is a copy every three months. The defences are upstream and downstream. Choose a model whose makers say they removed repeats before training; compare every result with a store of pictures you must not reproduce, as "Rights, consent and marks" shows; and be wary of prompts that name a particular famous picture, which is where the copies are.

## How words reach the picture

A text encoder turns the prompt into numbers, and the network looks at those numbers while cleaning. The looking is done by *cross-attention*: each region of the picture asks a question, each word of the prompt offers an answer, and the region takes a mixture of the words that fit its question best. It is the same mechanism as in Chapter 1, except that there the words looked at each other.

```python
def look_up(regions, words, sharpness=4.0):
    """Cross-attention, bare: how much each region of the picture listens to each word.

    regions: name -> what the region is looking for. words: word -> what the word offers.
    """
    table = {}
    for region, wanted in regions.items():
        scores = {word: sharpness * sumprod(wanted, offered) for word, offered in words.items()}
        top = max(scores.values())
        weights = {word: exp(score - top) for word, score in scores.items()}
        table[region] = {word: weight / sum(weights.values()) for word, weight in weights.items()}
    return table
```

Take the prompt "red fox, blue owl". Describe every word and every region by four numbers, hand-made for this example: how much it has to do with foxes, owls, red and blue. The region where the fox is taking shape asks for fox, $(1, 0, 0, 0)$. If "red" offers only redness, $(0, 0, 1, 0)$, the region gives it 2% of its attention, the same as "blue", and the fox could be any colour. What rescues the colour is that a text encoder reads the whole prompt before the picture model sees it, so the numbers for "red" carry a trace of the noun it belongs to.

| What the encoder made of "red" and "blue" | Fox region looks at red | at blue | Owl region looks at red | at blue |
| --- | --- | --- | --- | --- |
| Colours only | 0.02 | 0.02 | 0.02 | 0.02 |
| Each colour knows its noun | 0.16 | 0.01 | 0.01 | 0.16 |
| The colours' nouns are muddled | 0.09 | 0.07 | 0.06 | 0.08 |

The third row is a red owl waiting to happen. The encoder has let some "owl" leak into "red" and some "fox" into "blue", and what remains is a slight preference that another seed can overturn. Researchers who opened up real models found two faults of this kind: colours attached to the wrong thing, and a thing in the prompt that no region attends to enough, so that it is missing from the picture altogether. A model with a better text encoder and captions that describe their pictures fully suffers less from both. Your prompt can help too, as the next section but one shows.

### Asking harder

Even with the right word in view, the network treats the prompt as a hint. To make it pay more attention, it is run twice at each step, once with the prompt and once without. The difference shows which direction the prompt is pulling in, and you exaggerate it:

$$\text{guess} = \text{without} + g \cdot (\text{with} - \text{without})$$

With $g = 1$ this is the plain guided guess. Higher values follow the prompt more closely but give less variety, and pictures start to look harsh.

This is called *classifier-free guidance*. One network does both jobs: during training, the caption is replaced by an empty one about one time in ten, so the network also learns to clean without a description. Because the guess and the noise are related by a fixed formula, it makes no difference whether the guidance is applied to noise guesses or clean guesses. (Papers and libraries do not all count alike. The paper that introduced the method writes the strength as $w$, with $w = 0$ for no push, so its $w$ is our $g - 1$. Check which one a setting means before you copy a number.)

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

At $g = 1$ the model draws foxes, and both kinds equally often. Above 1, guidance does more than follow the prompt closely. It pushes towards whatever most distinguishes foxes from everything else, which is fox 1, and the owl-like fox 2 disappears. That is the loss of variety in miniature: at high guidance, every "fox" is the most typical fox.

Guidance doubles the work, since every step runs the network twice; the two runs are usually batched together.

### Pushing away

Guidance also gives a useful trick for free. Replace "without the prompt" with a *negative prompt*, such as "text, blurry, extra fingers", and the guidance pushes away from those things as well as towards the description. The trick has a side effect that the small world shows better than any large one.

```python
def steer_away(wanted, unwanted, g, until=1.0):
    """A perfect network for `wanted`, pushed away from `unwanted` at levels where a is below `until`."""
    def guess(noisy, a):
        towards = ideal_clean_guess(noisy, a, wanted)
        return guided(ideal_clean_guess(noisy, a, unwanted), towards, g) if a < until else towards
    return guess
```

Ask for foxes and push away from owls, with $g = 2$ and 50 steps. Not one of 300 runs ends on a fox. The first gives $(1, 3, -3, -1)$: the right pattern, with two pixels three times as strong as the scale allows. With an ordinary, empty negative the push fades by itself, because once the picture is plainly a fox, the network says "fox" with or without the prompt, and the difference is zero. An owl never agrees with a fox. So the push never lets up, and at the last step, when there is nothing left to decide, it lands on the pixels.

Stop pushing at the level where $a$ passes 0.9 and all 300 runs end exactly on fox 1. So keep negative prompts short, name things that could really appear, and be suspicious of the long recipes that circulate online. If your library lets you end guidance before the last steps, try it.

## Too much guidance

The second effect of high guidance, the harsh look, needs a world where pictures shade into one another. Let a picture be one number, its brightness. Foxes vary around 0.4 with a spread of 0.2; everything else varies around −0.2 with the same spread. The best guess can still be written down exactly.

```python
def tone_guess(noisy, a, kinds):
    """A perfect guess at one brightness, when each kind of animal varies around its own usual tone.

    kinds: (usual tone, how much it varies) pairs, all equally common.
    """
    x, scores, guesses = noisy[0], [], []
    for usual, varies in kinds:
        spread = a * varies ** 2 + 1 - a
        scores.append(-(x - sqrt(a) * usual) ** 2 / (2 * spread) - log(spread) / 2)
        guesses.append(usual + sqrt(a) * varies ** 2 / spread * (x - sqrt(a) * usual))
    top = max(scores)
    weights = [exp(score - top) for score in scores]
    return [sum(w * guess for w, guess in zip(weights, guesses)) / sum(weights)]

def guided_tone(g, fox=(0.4, 0.2), other=(-0.2, 0.2), between=(0.0, 1.0)):
    """Guidance towards 'fox', switched on only at levels where a lies in `between`."""
    def guess(noisy, a):
        with_prompt = tone_guess(noisy, a, [fox])
        if not between[0] <= a <= between[1]:
            return with_prompt
        return guided(tone_guess(noisy, a, [fox, other]), with_prompt, g)
    return guess
```

Generate 400 foxes at each scale, 50 steps each:

| Guidance $g$ | 1 | 2 | 4 | 7 | 10 |
| --- | --- | --- | --- | --- | --- |
| Average brightness | 0.41 | 0.53 | 0.66 | 0.78 | 0.88 |
| Spread | 0.18 | 0.12 | 0.10 | 0.09 | 0.08 |
| Brighter than the scale allows | 0 | 0 | 0 | 5 | 31 |

![Three bell curves of generated brightness: at guidance 1 a wide one centred on 0.4, at 4 a narrower one near 0.66, at 10 a narrow one near 0.88 whose right side crosses the end of the scale at 1](06-tone.svg)
<p align="center">Figure 9: Guidance moves the whole crowd away from the ordinary and squeezes it</p>

Foxes happen to be brighter than other things, so guidance makes them brighter still. At $g = 4$ the average generated fox is brighter than nine out of ten real ones. At $g = 10$ one in thirteen is off the end of the scale and gets clipped. Do that to a million pixels, each with its own typical direction, and you have the look people recognise: skies too blue, skin like plastic, every shadow black.

Several repairs are in use. Clipping the clean guess to the legal range at every step stops the errors from building up, though it can leave large areas stuck at the limits. A variant called *dynamic thresholding* finds a high percentile of the pixel sizes at each step and, if it is above 1, clips at that value and divides by it, which pulls the whole picture back in. *Rescaling* restores the contrast that the unguided guess had. The simplest is to use guidance only where it does some good. Experiments on large models found it harmful at the noisiest levels, where it pushes every seed towards the same few compositions, close to useless at the faintest, and helpful in between. In our world, guiding only while $a$ lies between 0.05 and 0.8 gives:

| Guidance $g$, middle levels only | 1 | 2 | 4 | 7 | 10 |
| --- | --- | --- | --- | --- | --- |
| Average brightness | 0.41 | 0.48 | 0.59 | 0.72 | 0.81 |
| Spread | 0.18 | 0.16 | 0.12 | 0.10 | 0.08 |
| Brighter than the scale allows | 0 | 0 | 0 | 0 | 7 |

The same scale now does less damage, and there is a bonus: outside the interval the network runs once per step instead of twice. If half the steps are unguided, a picture costs a quarter less.

What value should you use? Services commonly choose between about 3 and 8, distilled models often need none, and nobody else's number is right for your prompts. Take twenty of your own, draw each with the same four seeds at 2, 4, 6 and 8, lay the sheets side by side and let two people who do not know the values pick.

## What the captions taught it

A model attaches to a word whatever its captions attached to it. That is easy to say and decides a good deal: which prompts work, which people appear, and what your own adapter learns.

The captions that come with pictures on the web were not written for this. They say "Our summer at the lake 2014" under a photograph of a dog on a jetty. They leave out what everybody can see: that the dog is brown, that it sits on the left, that there are two of it. A model trained on them has never been told those things matter. So makers of recent models have a second model describe the pictures at length, and train on a mixture. One team that published its recipe used half original captions and half written by a machine, and measured a clear gain on a benchmark of counts, positions and colours. They kept the original half because the describing machine can name only what it knows, and a picture model taught by it alone might lose the rest.

This gives you two rules. The first is to write prompts in the register that the training captions had, which for a recent model means whole plain sentences and for an older one a string of phrases; the maker's documentation says which, and an hour with your prompt sheet settles it.

The second applies when you train an adapter. The commissioned badger drawings arrived as thirty scans, all on cream paper, all with a thin brown border, and were captioned "a drawing of brk badger", with a rare syllable for the character's name. The adapter then drew a perfect badger on cream paper in a thin brown border, whatever the prompt said. From the captions there was no way to know that the border was not the badger. The second time, the captions named everything that was *not* to be learnt under the new word: "brk badger, on cream paper, with a brown border, sitting, holding an umbrella". Now paper and border belonged to words that already had a meaning, and could be left out. Whatever is constant in the pictures and missing from the captions becomes part of the thing you are teaching. (The story is invented. The mechanism is the one in the small network's captions, in "More control".)

## Writing prompts for pictures

A language model can be told what to do. An image model is told what is there. Its training pairs were pictures and captions, so the prompt that works is the caption the finished picture would have had. "Please make me something cheerful for my aunt, who loves the sea" is a request to a person. "A small harbour in morning sun, three fishing boats, gulls, bright awnings, watercolour" is a caption.

The shop's customers write the first kind. It could pass their words straight through, and did for a while. Now it splits each request into three parts and builds the caption around the part that can be drawn.

```python
import re

def read_request(text):
    """Split a customer's sentence into what to draw, what to print as lettering, and what to avoid."""
    lettering = [next(filter(None, found)) for found in re.findall(r"\"([^\"]+)\"|“([^”]+)”|‘([^’]+)’", text)]
    drawn = re.sub(r"\"[^\"]*\"|“[^”]*”|‘[^’]*’", " ", text)
    drawn = re.sub(r"\b(?:that says|which says|saying|with the words?)\s*(?=[,.]|\s*$)", " ", drawn)
    avoid = [words.strip() for words in re.findall(r"\b(?:no|without(?: any)?) ([\w ]+?)(?=\s*(?:[,.;]|$|\band\b|\bbut\b))", drawn)]
    drawn = re.sub(r"\b(?:and |but |with )?(?:no|without(?: any)?) [\w ]+?(?=\s*(?:[,.;]|$|\band\b|\bbut\b))", " ", drawn)
    drawn = re.sub(r"\s+([,.])", r"\1", re.sub(r"\s+", " ", drawn))
    return {"draw": re.sub(r"[,.; ]+$", "", re.sub(r"(,\s*)+", ", ", drawn)).strip(" ,"), "lettering": lettering, "avoid": avoid}

STYLES = {"watercolour": "loose watercolour on rough paper, soft edges, white margins",
          "linocut": "two-colour linocut, bold shapes, visible carving marks",
          "photograph": "photograph, natural window light, shallow focus"}

def card_prompt(request, style, always_avoid=("lettering", "border", "signature")):
    """The two texts the model receives. The shop's words come last and never change by accident."""
    parts = read_request(request)
    if not parts["draw"]:
        raise ValueError("nothing left to draw")
    return {"prompt": f"{parts['draw']}. {STYLES[style]}. Portrait format, calm space in the upper third.",
            "negative": ", ".join([*always_avoid, *parts["avoid"]]),
            "print over": parts["lettering"]}
```

Take an order with a bit of everything:

```text
request         a fox in a red scarf holding a sign that says "Happy birthday, Mia", no snow
prompt          a fox in a red scarf holding a sign. loose watercolour on rough paper, soft edges,
                white margins. Portrait format, calm space in the upper third.
negative        lettering, border, signature, snow
print over      Happy birthday, Mia
```

Three decisions are at work. Words in quotation marks are lettering, and lettering is printed by ordinary software, never drawn by the model. "No snow" moves to the negative prompt, because a caption hardly ever says what is absent: write "no snow" in a prompt and the word "snow" is what the network attends to. Tests of models that connect pictures and text have found them close to guessing on captions with "no" and "not" in them. And the style comes from the shop, word for word the same every time, after the customer's own words. Many text encoders read only a limited number of tokens, 77 in several well-known models, and drop the rest, so the part that must not be lost goes first.

The function is simple and will be fooled. A teapot with ‘Get well soon’ above it keeps a dangling "above it", and "a dog that is not a poodle" passes through untouched. A small language model with the same three-part answer as its schema (Chapter 2, Prompts Are Interfaces) does better, for a fraction of a penny. Whichever you use, show the customer the caption. Many disappointments come from a caption that says something other than what they meant, and they can correct words faster than you can redraw pictures.

### What belongs in the caption

| Ingredient | Vague | Drawable |
| --- | --- | --- |
| Subject | an animal | an old badger |
| How many | some birds | two robins side by side |
| Doing what | being cosy | asleep in an armchair |
| Where | outside | on a frozen canal, bare willows behind |
| Light | nice lighting | low sun from the left, long shadows |
| View | close | seen from the ground, filling the frame |
| Medium | artistic | linocut in two colours |

Fill in what matters to you and leave the rest, because everything left open is decided by habit. An unspecified fox is likely to be orange, alone and looking at you. An unspecified doctor is whoever stood in most of the training photographs captioned "doctor", which is a matter for the section on judging.

For prompts with two things in them, keep each thing's description next to its noun and let them differ in place as well as in colour: "on the left a red fox, on the right a blue owl" beats "a red fox and a blue owl". For counts, stay below four and check the result. For exact arrangement, stop writing and draw an outline.

### Changing one word at a time

Prompts are tested the way settings are: many seeds, one change. Comparing one picture from the old wording with one picture from the new tells you about two seeds. The deterministic sampler offers something better, since the same seed with a slightly different prompt usually keeps the same composition, and what differs between the two pictures is mostly the effect of the change.

The shop keeps a sheet of forty requests taken from real orders with the names removed, and four fixed seeds. A new style text is drawn for all of them, 160 pictures, and laid out next to the old sheet in the same order. Two people mark each pair better, worse or the same. The sheet costs $160 \times £0.0017 = £0.27$ and half an hour, and it catches the usual accident: "white margins" was first added to a text shared by all the styles, to make the watercolours look like paper, and it put a white frame round every photograph.

## A smaller canvas

Everything so far worked on pixels. Real services cannot afford to: a 1,024 × 1,024 colour picture has $1{,}024 \times 1{,}024 \times 3 = 3{,}145{,}728$ numbers, and the network reads all of them at every step. So nearly all of them compress the picture first, do the cleaning on the compact form, and expand it once at the end.

The compressing is done by an *autoencoder*, a pair of networks trained separately: the encoder squeezes a picture into a *latent* grid, and the decoder rebuilds the picture from it. Its job is to keep what the eye notices and drop fine detail that can be regenerated, so the diffusion model can spend its effort on composition and content.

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

Shrunk by 8 in each direction with 4 channels, the latent of that picture has $128 \times 128 \times 4 = 65{,}536$ numbers, 48 times fewer. The saving in work is larger still, because the network's attention compares every position with every other, so its cost grows faster than the number of positions. The authors of the method tried shrinking by factors from 1 to 32 and found the best balance between 4 and 16: less leaves the diffusion model too much to do, and more throws away what cannot be brought back.

### What the small canvas cannot hold

What is lost in the squeeze is lost for every picture the system will ever make, however good the diffusion model. To see what goes first, build a plain autoencoder: cut a picture into squares of 4 × 4 pixels and describe each square by a few numbers instead of sixteen, choosing the directions along which squares differ most.

```python
def patches(picture, width, side=4):
    """Cut a picture into side x side squares, each a short list of numbers."""
    height = len(picture) // width
    return [[picture[(row + r) * width + col + c] for r in range(side) for c in range(side)]
            for row in range(0, height, side) for col in range(0, width, side)]

def unpatch(squares, width, side=4):
    """Put the squares back together."""
    across = width // side
    picture = [0.0] * (len(squares) * side * side)
    for n, square in enumerate(squares):
        top, left = n // across * side, n % across * side
        for i, value in enumerate(square):
            picture[(top + i // side) * width + left + i % side] = value
    return picture

def learn_codec(examples, keep, rng, rounds=60):
    """The best `keep` directions for rebuilding the example squares (principal components)."""
    size = len(examples[0])
    middle = [sum(column) / len(examples) for column in zip(*examples)]
    centred = [[x - m for x, m in zip(square, middle)] for square in examples]
    spread = [[sum(s[i] * s[j] for s in centred) for j in range(size)] for i in range(size)]
    directions = []
    for _ in range(keep):
        d = [rng.gauss(0, 1) for _ in range(size)]
        for _ in range(rounds):                         # power iteration, kept clear of earlier directions
            d = [sumprod(row, d) for row in spread]
            for e in directions:
                along = sumprod(d, e)
                d = [x - along * y for x, y in zip(d, e)]
            length = sqrt(sumprod(d, d)) or 1.0
            d = [x / length for x in d]
        directions.append(d)
    return middle, directions

def encode(square, codec):
    middle, directions = codec
    return [sumprod([x - m for x, m in zip(square, middle)], d) for d in directions]

def decode(code, codec):
    middle, directions = codec
    return [m + sum(c * d[i] for c, d in zip(code, directions)) for i, m in enumerate(middle)]
```

Teach it on the 4,800 squares of sixty random scenes made of soft discs and tilted bars, then send through a test card it has not seen: a disc, a letter P ten pixels high and the word OPEN in letters five pixels high.

| Typical error (0 is perfect) | Keep 2 of 16 | Keep 4 | Keep 8 | Keep 16 |
| --- | --- | --- | --- | --- |
| Disc | 0.34 | 0.24 | 0.15 | 0 |
| Large letter | 0.62 | 0.56 | 0.22 | 0 |
| Small lettering | 0.80 | 0.67 | 0.56 | 0 |

![A test card with a disc, a large letter P and the small word OPEN, followed by three rebuilt copies. Keeping 8 numbers per square the word can be guessed, at 4 it is a smear, at 2 even the large letter is damaged](06-round-trip.svg)
<p align="center">Figure 10: No diffusion has happened yet. This is only squeezing and unsqueezing</p>

Small letters go first, and so do faces in a crowd, thin jewellery, and the texture of cloth, because they are small in pixels and unlike the average square. A trained autoencoder is far better than this one, and its failures are the same in kind. The authors of one large model measured how well pictures survived the round trip, called the result a ceiling on the quality of everything that follows, and moved from 4 channels to 16 because of it. That is 12 times fewer numbers than the picture instead of 48, and it needs a bigger diffusion model to make use of them.

So before you judge a model's pictures, judge its round trip. Take twenty pictures of the kind you need, encode and decode them with no diffusion in between, and look at the results at print size. If the round trip ruins a face the size of a thumbnail, no prompt will draw one.

### Pictures written one token at a time

The squeeze also opens a second road to pictures, which this chapter leaves after a paragraph or two. If the encoder is made to choose each square's description from a fixed list, a picture becomes a row of numbered tokens, and a language model can write it. An early and influential system of this kind turned a picture of 256 × 256 pixels into a grid of 32 × 32 tokens, each one of 8,192 possible values, put the caption's tokens in front, and trained a transformer to continue. Everything in Chapter 1 applies: temperature, one token after another, no going back.

The differences matter to whoever builds on it. A picture costs 1,024 predictions in a row where diffusion makes 20 to 50 passes over the whole. The top of the picture is finished before the bottom is begun, so a progress view shows a curtain coming down and not a fog clearing, and there is no strength setting, since there is no noise to go back to. In return the same network can read words, write words and draw, which helps with instructions that refer back to an earlier picture. Hybrids exist, in which a language model plans and a diffusion decoder paints. When you evaluate a service that will not say what it is, these differences are how to tell. The rest of this chapter, from the queue to the consent form, applies to both.

### The budget

Now the shop's sums, with illustrative figures. At 30 steps with guidance, and 0.05 seconds per network pass on one accelerator, each picture takes $30 \times 2 \times 0.05 = 3$ seconds. Rented at £2 an hour, that is about £0.0017 a picture, or £0.007 for a design of four. The Christmas peak of 600 designs an hour is 2,400 pictures, $2{,}400 \times 3 = 7{,}200$ seconds of work an hour; keeping each machine at most 60% busy, so that queues stay short, needs $\lceil 7{,}200 / 2{,}160 \rceil = 4$ machines.

Steps, resolution and guidance are the levers, and each trades against quality. Generating four options in one batch is cheaper per picture than four separate jobs, because the accelerator works on them together. Generating at the model's native size and then enlarging with a separate *upscaler* is much cheaper than generating at print size: for the card's 1,240 × 1,748 pixels the shop generates at 896 × 1,280 and enlarges the result by a little under one and a half. Asking the model itself for sizes far above the ones it was trained on fails in another way as well: it tends to repeat the subject, since at twice the width there seems to be room for two foxes.

## More control

| You want | Approach |
| --- | --- |
| Vary an existing image | Add some noise to it and start from there |
| Keep a layout or pose | Give the network an extra input, such as an outline |
| Change one part | Mask it, and clean only inside the mask |
| A certain style, person or object | Train on a few pictures, or feed in a reference picture |

### Start from a picture

Varying an existing image, often called *image to image*, is what `start` and `strength` in `sample` do. Instead of pure noise, take the customer's sketch or an earlier option, add noise up to a fraction `strength` of the schedule, and clean from there with the same fraction of the steps. Low strength keeps the original; high strength keeps little. In the four-picture world, starting from fox 2:

| Strength | 0.05 | 0.1 | 0.2 | 0.3 | 0.5 | 1.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Times out of 300 the result is still fox 2 | 300 | 288 | 203 | 145 | 93 | 77 |

At strength 1.0 the start is forgotten, and fox 2 turns up only as often as any of the four pictures would. Larger pictures hold out longer, and hold on to different things for different lengths of time. Start from the card with a lit house at night, 300 times at each strength, and ask what is left of it:

![Three curves against strength: the sky stays night until about 0.45, the shape stays a house until about 0.25, the window begins to change at 0.15; at full strength each has fallen to chance](06-strength.svg)
<p align="center">Figure 11: Turning up the strength lets go of small things first. At the right-hand edge each line is at chance: a half, a third and a half</p>

This is the order of decisions from Figure 5, run backwards. Strength is a choice of which decisions to reopen. At 0.2 the sky and the shape are safe and one window in ten has changed. At 0.4 the sky is safe and the house is gone in a fifth of the cards. In photographs and paintings, with their millions of numbers, composition survives a good deal more noise; the authors who introduced the method recommended the middle of the range, 0.3 to 0.6, for turning a rough painting into a photograph. The same curve carries a warning for anybody who uses a low strength to "clean up" a picture that must stay true. It will look unchanged, and one small thing in ten will be different.

### Show it an outline

An outline, a depth map or a stick figure tells the network where things go. In the toy, that is extra evidence for the network's beliefs: every cell in which a card disagrees with the sketch counts against the card.

```python
def outline_network(cards, sketch, hold):
    """A network that is also shown a sketch: '#' where the shape should be, 8 rows of 8."""
    wanted = [mark == "#" for row in sketch for mark in row]
    lean = {name: -hold * sum((p == 0) != w for p, w in zip(card, wanted)) for name, card in cards.items()}
    def guess(noisy, a):
        belief = beliefs(noisy, a, cards, lean)
        return [sum(belief[name] * card[j] for name, card in cards.items()) for j in range(len(noisy))]
    return guess
```

Draw a rough tree, 8 cells away from the real tree card, 19 from the house and 27 from the tower, and generate 200 cards at five values of `hold`:

| How firmly the outline is held | 0 | 0.05 | 0.1 | 0.2 | 0.5 |
| --- | --- | --- | --- | --- | --- |
| Trees out of 200 | 76 | 119 | 146 | 179 | 200 |

The sketch was wrong in 8 cells and the trees are perfect. That is the good property of a softly held outline: it chooses, and the model draws. Held too firmly in a real model, a clumsy sketch gives a beautifully painted clumsy sketch.

When it is held matters as well. Give the toy its outline, at 0.5, only for the last seven steps of twenty, and 169 cards are trees. For the last five, 108. With no outline there were 76. By then most shapes had already been decided.

The best-known way to add this to a trained model is *ControlNet*. The original network is locked. A copy of its encoder half is made trainable, takes the outline as input, and feeds its results back into the locked network through layers whose weights start at zero, so on the first day of training the addition changes nothing and can do no harm. Outlines, depth, poses and rough segmentation maps each have their own copy. It costs extra time at every step and saves many attempts: for "on the left a red fox, on the right a blue owl", two blobs in the right places beat fifty wordings.

### Change one part

*Inpainting* keeps most of a picture and generates the rest. A customer loves option 3 except for the lamp. The parameter `known` in `sample` does this in miniature: at every step, the pixels outside the mask are forced back to their known values, and only the rest is generated. It works, but this simple version has a flaw that the tiny world shows clearly. Keep the top two pixels of fox 1 fixed at bright and generate the bottom two: 193 of 300 runs complete fox 1 correctly, but 101 produce $(1, 1, -0.2, -1)$, fox 2's bottom under fox 1's top, a picture that does not exist. Early steps are so noisy that the network cannot see the fixed pixels, and it commits to a bottom that does not fit them. In real pictures this shows as a visible seam or a mismatch in lighting.

Two repairs are known, one for any model and one that needs a special model.

```python
def fill_in(guess, schedule, picture, known, rng, steps=50, repeats=1):
    """Generate the pixels outside `known`, so that they fit the ones inside.

    At each level the known pixels are the real ones with the right amount of noise added.
    repeats: how often each step is taken again after stepping back up (RePaint's idea).
    """
    times = timesteps(len(schedule), steps)
    x = [rng.gauss(0, 1) for _ in picture]
    for i, t in enumerate(times):
        a = schedule[t - 1]
        a_next = schedule[times[i + 1] - 1] if i + 1 < len(times) else 1.0
        for again in reversed(range(repeats)):
            clean = guess(x, a)
            lower = [sqrt(a_next) * c + sqrt(1 - a_next) * (xj - sqrt(a) * c) / sqrt(1 - a)
                     for xj, c in zip(x, clean)]
            real = add_noise(picture, [rng.gauss(0, 1) for _ in picture], a_next)
            lower = [r if j in known else v for j, (r, v) in enumerate(zip(real, lower))]
            if again:                                       # climb back up by adding fresh noise
                x = add_noise(lower, [rng.gauss(0, 1) for _ in picture], a / a_next)
        x = lower
    return x

def sees_the_mask(picture, known, pictures, blur=0.05):
    """A network trained for the job: it is shown the known pixels, clear, at every step."""
    fit = [-sum((picture[j] - p[j]) ** 2 for j in known) / (2 * blur ** 2) for p in pictures]
    likely = [p for p, score in zip(pictures, fit) if score > max(fit) - 10]
    return lambda noisy, a: ideal_clean_guess(noisy, a, likely)
```

`fill_in` differs from `known` in two ways. The known pixels are put in with the right amount of fresh noise for each level, so the network sees a picture that is noisy evenly, as in training. And with `repeats` above 1 it goes back: after a step down it adds noise to climb up again, and takes the same step once more, now that the generated part has had a look at the known part. Its authors called it resampling, and found that spending passes this way did more good than spending the same passes on smaller steps. `sees_the_mask` stands for a network trained for the job, which receives the mask and the clear known pixels as extra inputs at every step.

| Completing fox 1, 50 levels | Network passes | Right out of 300 |
| --- | --- | --- |
| Forcing the clean guess (`known`) | 50 | 193 |
| Known pixels with matching noise, once through | 50 | 227 |
| The same with 500 levels | 500 | 261 |
| Each step taken twice | 100 | 298 |
| Each step taken five times | 250 | 300 |
| A network that sees the mask | 50 | 300 |

Ten times the passes spent on finer steps bought 34 more correct pictures. Twice the passes spent on going back bought 71. For a product that offers editing, though, use the last row: pick a model trained for inpainting, and keep `fill_in` for the day when the only model with the right style is not one of those.

Whatever the method, paste the original pixels back over the known area at the end. The autoencoder's round trip has altered them slightly, and a customer who asked for a new lamp will notice that the fox's eyes have changed.

### Teach it something new

A customer wants *her* dog on ten cards. No prompt describes one particular dog, so the model has to be shown it. Three routes exist, and they differ in what is changed. *Textual inversion* leaves the model alone and searches for a new word, a point among the text encoder's numbers, that makes the model draw the dog: tiny to store, limited in likeness. *DreamBooth* and the lighter LoRA adapters of Chapter 5, Teaching a Model Your Way, change the network's weights with a handful of photographs and tie the dog to a rare word. A *reference-picture* adapter is trained once by its makers, accepts any picture as a second kind of prompt, and needs no training for each dog.

The danger in the middle route is forgetting, and the small network from "Train one yourself" can show it. Train one with an extra input that stands for the caption: 0 for the ordinary pictures A and B. Then teach it a new picture C, $(-1, 1, 1, -1)$, with the caption input at 1, for 20,000 rounds in two ways: on C alone, and on C mixed half and half with 50 pictures that the network itself had drawn before the lesson.

| Out of 200 pictures | Asked for the new thing: C | Asked for the ordinary: A or B | Ordinary request, no real picture |
| --- | --- | --- | --- |
| Before | 0 | 187 | 13 |
| Taught C alone | 179 | 0 | 199 |
| Taught C mixed with its own earlier work | 162 | 97 | 103 |

Taught C alone, the network has lost everything else. Nobody asked it to forget A and B. Nothing in the lesson reminded it of them, and the same weights serve all three. Mixing in its own earlier pictures under the old caption keeps half of the old skill at a small price in the new one. The DreamBooth authors use this remedy in earnest: while learning one dog, the model also trains on dogs it drew itself, so that "a dog" does not become this dog. (An adapter that can be switched off limits the harm to requests that switch it on, which is a strong argument for adapters.)

For the shop, the same character on ten cards needs several of these together: an adapter or a reference picture for the character, image to image or outlines for each new scene, and a fixed seed and settings for each card once chosen. A dog is an easy case. A person's face needs that person's agreement, and the rules for it are in "Rights, consent and marks".

## Getting it onto paper

A picture that looks fine on a phone has a second life at arm's length on card, and print has rules of its own.

An A6 card is 105 × 148 mm. At 300 dots per inch, and 25.4 mm to the inch, that is 1,240 × 1,748 pixels. But a printer cannot print to the very edge of a card. The sheet is printed larger and cut, and the cut wanders by a millimetre or so, so the picture must run 3 mm past the edge all round. This *bleed* makes the picture 111 × 154 mm, or 1,311 × 1,819 pixels. The shop's 896 × 1,280 enlarged by 1.4 gives 1,254 × 1,792: enough for the card and too small for the sheet. For its first two weeks a thin white line ran down one side of about one card in twenty. The enlargement is now 1.47.

![A card with four nested outlines: the bleed at 111 by 154 mm, the cut at 105 by 148 mm, a dashed safe area five millimetres inside it, and a band near the top holding the words Happy birthday, Mia](06-print.svg)
<p align="center">Figure 12: The picture runs past the cut, and the words stay well inside it</p>

The greeting is set in a real font over the picture. Where? The prompt asks for calm space in the upper third, and the model usually obliges. When it does not, a few lines of arithmetic find the calmest strip there is, and choose dark or light ink to suit.

```python
def calmest_band(picture, width, height):
    """The first row of the `height` neighbouring rows with the least detail, and dark or light ink for it."""
    rows = [picture[i:i + width] for i in range(0, len(picture), width)]
    if not 0 < height <= len(rows):
        raise ValueError("the band must fit in the picture")
    def fuss(top):
        across = sum(abs(p - q) for row in rows[top:top + height] for p, q in zip(row, row[1:]))
        down = sum(abs(p - q) for a, b in zip(rows[top:top + height], rows[top + 1:top + height]) for p, q in zip(a, b))
        return across + down
    top = min(range(len(rows) - height + 1), key=fuss)
    band = [x for row in rows[top:top + height] for x in row]
    return top, "dark ink" if sum(band) / len(band) > 0 else "light ink"
```

On the card with the house by day it picks the top two rows and dark ink; on the dark tree at night, two rows across the trunk and light ink. A real version looks only inside the safe area, works on a shrunken copy, and hands the case to a person when even the calmest band is busy, or puts a plain panel behind the words. Note what the shop gains by keeping letters out of the model: the spelling is always right, the customer can change "Mia" to "Maya" without waiting, and the same picture sells in twelve languages.

Colours shift on paper. A screen makes them with light and a press with ink, and strong blues, greens and oranges on a screen have no equivalent in ink, so high guidance costs twice here. Convert to the printer's colour profile *before* the customer approves the picture, and show her that version.

Last, the enlargement. A plain resize by 1.47 is slightly soft and invents nothing. A learned upscaler is crisp, because it is itself a generator: it draws the hairs that would probably be there. For an imagined fox that is just what you want. On a photograph of somebody's grandmother it is a new face, close to the old one.

## A service around it

Generation takes seconds, so accept a job, show progress and deliver the result when it is ready. Give each job a seed, so that the same settings can repeat a result. Check the prompt before the work and the picture after it. Mark results as generated, and keep a record of how each one was made.

![The customer's prompt passes a prompt check into a job queue; workers clean in latent space, decode and enlarge; a picture check comes next; results are stored with their settings and the customer is shown progress and then the four options](06-card-service.svg)
<p align="center">Figure 13: The slow part sits behind a queue, with checks on both sides</p>

A request returns a job number at once. Workers take jobs from the queue, and since `sample` knows which step it is on, they report progress, and some services show the blurry intermediate guess, which customers find reassuring. When the four pictures are ready they are checked, stored, and the customer's page is updated.

If you show the intermediate guess, remember that it has passed no check. The picture check runs on finished pictures, and by Figure 5 the composition is plain to see halfway. The shop shows progress only from step 12 of 30, after running the same check on the guess at that step, which also lets it stop a doomed picture early and save the remaining eighteen steps.

**Record everything that decides the picture.** With deterministic steps, the model version, the prompt, the seed, the number of steps, the guidance scale, the size and the sampler fix the result. Store them with every picture, and use their fingerprint as its name.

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

The function refuses to fingerprint incomplete settings, because a picture that cannot be repeated is exactly the problem it exists to prevent. Only the listed settings go into the key, so unrelated fields such as the customer's name do not change it. Two uses follow. A reprint months later regenerates the chosen picture from its record, or fetches it by key. And if the same settings arrive twice, for example when a customer reloads the page, the shop returns the stored pictures instead of paying for them again. One caution: the same settings give the same picture only on the same model version and, strictly, the same kind of hardware, for the reasons Chapter 1 gave about floating-point arithmetic. The documentation of one widely used image library says as much: a fixed seed is no guarantee across releases or machines. Store the finished picture as well as the recipe.

Nine settings cover a picture made from words. Once customers edit, a picture has a parent, and a recipe without the parent repeats nothing.

```python
def edited_key(settings, parent_key, strength, mask=""):
    """The name of a picture made from another picture: its own settings and its parent's name."""
    if not 0 < strength <= 1:
        raise ValueError("strength must be above 0 and at most 1")
    text = json.dumps([settings_key(settings), parent_key, strength, mask])
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]
```

Because the parent's name is itself a fingerprint, a chain of five edits is pinned down by its last key, as in a version-control history. Adapters need the same care. Put the adapter's version inside the `model` string, so that a picture made with "painter-3 + badger-2" can never be confused with one made by "painter-3" alone.

### Where seeds come from

"A different seed per option" sounds like advice too simple to get wrong. The tempting versions are 1, 2, 3 and 4, or the clock. The first gives every customer in the country who asks for a robin the same four robins. The second cannot be repeated unless it is stored, and two orders in the same millisecond collide. Derive the seed instead from what you already keep.

```python
def option_seeds(order, count, attempt=0):
    """Seeds that differ between orders, options and attempts, and can always be worked out again."""
    return [int(hashlib.sha256(f"{order}/{attempt}/{n}".encode()).hexdigest()[:8], 16) for n in range(count)]
```

The order number, the attempt and the option's position go through a hash, and out comes a seed that differs for each and can be worked out again years later. "Show me four more" is the same order with the next attempt.

### Checks on both sides

The prompt check runs first and is cheap: a list of blocked terms plus a small classifier for prompts asking for explicit content, real people or brand logos. The picture check runs on every result, because harmless prompts sometimes produce unwanted pictures and determined users find wordings that pass the first check. Chapter 9, Keeping People Safe, covers how to set up both.

For pictures there is a second, duller list of things to look for, and it catches more in an ordinary week: a picture that is blank or a single colour, the wrong size, lettering where there should be none, a white frame, more or fewer subjects than were asked for. None is a matter of safety and any of them loses a sale. Regenerate those once or twice from a new seed without troubling the customer, and count how often you do.

### Words for people who cannot see it

The page shows four pictures, and some customers use a screen reader. The prompt is the obvious text to read out and the wrong one: it says what was asked for, and the customer needs to know what came. Have the model that answers the check's questions also write one plain sentence for each option, "a fox in a red scarf, reading, lamp on the left", and vary what it mentions so that the four can be told apart. Store the sentence with the picture. It serves search, support and the person packing the envelope as well, and when it disagrees with the prompt you have found a fault for free.

## How long will they wait?

The rule of 60% busy gave four machines for the Christmas peak. Does that keep the promise of twenty seconds? About three go on decoding, enlarging and checking, so the pictures themselves have seventeen, and drawing four takes twelve. A design can wait five seconds in the queue and no longer. How often it waits is a question for a small simulation, because orders do not arrive evenly.

```python
import heapq

def waiting_times(per_hour, machines, seconds, rng, designs=4000, pieces=1, rush=()):
    """Seconds from request to finished design, for requests that arrive at random.

    Each design is cut into `pieces` equal jobs; free machines take jobs in order of arrival.
    rush: (moment, how many) pairs of extra requests that all land at once.
    """
    moment, arrivals = 0.0, []
    for _ in range(designs):
        moment += rng.expovariate(per_hour / 3600)
        arrivals.append(moment)
    arrivals += [start for start, many in rush for _ in range(many)]
    free, waits = [0.0] * machines, []
    for arrival in sorted(arrivals):
        done = []
        for _ in range(pieces):
            begin = max(arrival, heapq.heappop(free))
            done.append(begin + seconds / pieces)
            heapq.heappush(free, done[-1])
        waits.append(max(done) - arrival)
    return waits

def share_within(waits, limit):
    return sum(wait <= limit for wait in waits) / len(waits)
```

Twenty thousand designs arrive at random moments, 600 an hour on average, and each keeps one machine busy for 12 seconds:

| Machines | Busy | Half the designs within | 95% within | Finished in 17 s |
| --- | --- | --- | --- | --- |
| 3 | 67% | 12.0 s | 24.8 s | 77% |
| 4 | 50% | 12.0 s | 16.8 s | 95% |
| 5 | 40% | 12.0 s | 12.4 s | 99% |

The median says nothing at all: half the customers find a machine free in every row. What you buy with the fourth machine is the other end of the queue. The rule of thumb gives the right answer here. For a small pool it is too kind. On an ordinary day the busiest hour brings 300 designs, half as many, and the rule says two machines will do:

| 300 designs an hour | Busy | 95% within | Finished in 17 s |
| --- | --- | --- | --- |
| 2 machines | 50% | 23.1 s | 82% |
| 3 machines | 33% | 14.9 s | 97% |

Two machines at 50% break the promise for nearly one customer in five, while four machines at the same 50% broke it for one in twenty. When the pool is small, two orders arriving together already make a queue. Percentages of busy time do not carry over from one size of pool to another; run the arithmetic for yours.

### One machine for four pictures, or four machines for one each?

A design is four pictures, so it can be split. Call `waiting_times` with `pieces=4` and each picture goes to whichever machine is free.

![Seconds within which 95% of designs finish, against designs an hour on four machines. With one machine per design the curve stays at 12 seconds, crosses 17 seconds near 600 an hour and climbs steeply after 1,000; with designs split over the machines it runs several seconds lower throughout](06-waiting.svg)
<p align="center">Figure 14: Four machines. Splitting each design helps at every load and rescues nobody near the limit of 1,200</p>

At 600 an hour the split brings the 95% point from 16.8 to 9.2 seconds, with the same machines and the same work. The other choice is to keep the design together and draw its four pictures as one batch, which costs less than four separate passes. If the batch takes 9 seconds instead of 12 (measure yours), four machines have 95% finished in 10.1 seconds, and three machines are enough: 98.5% within seventeen. Splitting shortens a wait, batching removes work, and past a certain load only removing work helps.

The curves say something else about the week before Christmas. At 900 designs an hour, half as much again as planned, 95% take 26 seconds. At 1,150 it is 95 seconds. There is no gentle warning. So watch the *age of the oldest waiting job*, add machines when it passes five seconds, and know how long a new machine takes to load its model, which for large models is minutes.

Averages also hide the parish newsletter with 5,000 readers. When 150 requests land at once, four machines need seven and a half minutes to clear them, twelve machines two and a half. No reasonable pool absorbs that, so the page must have something honest to say: "about 4 minutes, we'll email you". Fewer steps at such moments are a sensible second line of defence, provided the setting is recorded.

## What a sold card costs

A design costs £0.007, by the sums in "A smaller canvas". That figure is true and misleading. It prices a machine that is busy all the time, and we have just seen that machines which keep a promise are idle most of the time.

Take an ordinary day: 2,400 designs in the twelve daytime hours, 600 in the other twelve. Three machines by day and two by night keep 95% within the limit at all hours.

| | Machine-hours | A day | Per design | Per card sold |
| --- | --- | --- | --- | --- |
| Pure work, 3,000 × 12 s | 10 | £20 | £0.007 | £0.05 |
| The pool as run, 3 by day and 2 by night | 60 | £120 | £0.04 | £0.32 |
| With batches of four at 9 s, 2 by day and 1 by night | 36 | £72 | £0.024 | £0.19 |

One design in eight is bought, so 375 cards a day carry the whole bill. The machine time inside a £3.50 card is 32 pence, not 5. Most of it is waiting for customers, and two fifths disappear when the batch is used, because the shorter job also lets the pool shrink.

The same sum tells you whether to run machines at all. A provider that charges by the picture charges nothing for idle time. The shop draws 12,000 pictures a day, so its own pool of £120 is worth having only if the provider asks more than £0.01 a picture; with batches, more than £0.006. Below that, at this size, renting pictures is cheaper, before counting the engineer who would otherwise be woken by a machine.

### Is four the right number of options?

More options please more customers, and by less each time. If requests were all alike, and each picture pleased with a chance of 39%, four options would please 86% of customers and eight would please 98%. Requests are not alike. Suppose three in four are easy, with an even chance that any one picture pleases, and one in four is hard, with a chance of 5% (illustrative, though the pattern is general):

```python
def chance_of_a_keeper(options, prompts):
    """The chance that at least one option pleases. prompts: (share of orders, chance per picture) pairs."""
    return sum(share * (1 - (1 - each) ** options) for share, each in prompts)
```

| Options | 1 | 2 | 4 | 6 | 8 | 12 |
| --- | --- | --- | --- | --- | --- | --- |
| Customers with at least one they like | 39% | 59% | 75% | 80% | 83% | 86% |

After four, nearly everybody who asked for something easy is content, and extra pictures go to people whose request the model does not understand. Would eight pay? If one pleased customer in six buys, eight options bring $3{,}000 \times 0.082 / 6 = 41$ more sales a day. At a margin of £1.20 a card after paper and postage that is £49, against a second pool of machines at £120. No.

Now spend the effort on the hard quarter. If a better caption lifts their chance from 5% to 10%, four options please 79% of customers instead of 75%. That is half the gain of doubling the pictures, every day, for no machine time at all.

## Rights, consent and marks

The shop prints things and posts them to people. Before the first card was sold, it needed answers to four questions: whose is the picture, who is in it, what may it resemble, and how will anyone know how it was made? The legal parts of this section describe the position as published in December 2026, in outline. They change, they differ by country, and they are no substitute for advice.

### Whose picture is it?

In the United States, the Copyright Office's report of January 2025 concluded that a prompt alone does not give a person enough control over the picture to make them its author. What people add can be protected: a drawing used as the starting point and still visible, a selection and arrangement, later changes by hand. The United Kingdom has an unusual clause that gives rights in computer-generated works to whoever made the arrangements for them, and in March 2026 the government proposed to remove it. For a card shop the working assumption is that a purely generated fox may be copied by anybody. Do not sell exclusivity you cannot deliver.

The other half of the question, whether training on other people's pictures needed permission, is still before the courts in several countries. A buyer of models can ask what the training data was, whether owners could opt out, and whether the supplier will stand behind the customer in a dispute, and can write the answers down.

The shop took two decisions that no law requires. Its style menu names techniques, such as linocut and watercolour, and refuses the names of living artists. And three of its styles are adapters trained on work it commissioned, under contracts that say so and pay the artists a share of each sale.

### Who is in it?

A photograph uploaded for "make a cartoon of us" contains people. The one who uploaded it agreed. The others did not. The rules the shop settled on, after watching a rival get it wrong (the last of the "Four bad days"), are these. No named real people in prompts. Uploads with faces are accepted for cards posted to an address the customer gives, never for public sharing. The customer confirms that the adults in the picture know. Nothing is generated from a photograph of a child except the simplest style filter, and never with a free prompt. Uploads and any adapter made from them are deleted thirty days after dispatch, and never used to train anything else. Anyone who appears in a card can write in and have picture, upload and adapter deleted the same day, without being asked to prove why.

That last rule is why `edited_key` matters outside engineering. To delete everything that came from a photograph, you must be able to list everything that came from it.

### Marks that travel with the file

An open standard for *content credentials*, C2PA, attaches a signed statement to a picture: who made it, with what tool, from which ingredients. The statement for a generated picture carries an agreed term for its kind of source, `trainedAlgorithmicMedia`, with a companion term for pictures that are only partly generated, such as an inpainted photograph. The signature ties the statement to the exact pixels, so any later change shows. Two limits need stating to your own management. It proves that the statement has not been altered, not that it is true. And a screenshot leaves it behind.

In the European Union, the AI Act now requires providers of systems that generate pictures to mark them in a form that machines can read. The duty applied from August 2026, with systems already on the market given until 2 December. Those who publish realistic fakes of real people, places or events must say so. A cartoon fox deceives nobody, but the marking duty does not depend on that, and it falls on the provider of the system, which may be your supplier or may be you.

### Marks inside the pixels

A *watermark* survives what a label does not, or some of it. The simplest kind adds a secret pattern too faint to see.

```python
def secret_pattern(key, size):
    """A fixed run of +1 and -1 that only the holder of the key can write down."""
    rng = random.Random(key)
    return [rng.choice((-1, 1)) for _ in range(size)]

def hide_mark(picture, key, strength=0.03):
    """Lift or lower every pixel by an amount too small to see, following the pattern."""
    return [max(-1.0, min(1.0, x + strength * s)) for x, s in zip(picture, secret_pattern(key, len(picture)))]

def mark_score(picture, key, width):
    """How far the picture leans towards the pattern, in standard deviations from chance."""
    pattern, lean = secret_pattern(key, len(picture)), []
    for i, s in enumerate(pattern):
        if 0 < i % width < width - 1:                   # compare each pixel with its neighbours
            lean.append(s * (picture[i] - (picture[i - 1] + picture[i + 1]) / 2))
    centre = sum(lean) / len(lean)
    spread = sqrt(sum((v - centre) ** 2 for v in lean) / len(lean)) or 1e-9
    return centre / spread * sqrt(len(lean))

def difference_hash(picture, width, across=9, down=8):
    """64 bits that say where a shrunken copy gets brighter from left to right."""
    height = len(picture) // width
    def block(r, c):
        cells = [picture[y * width + x]
                 for y in range(r * height // down, (r + 1) * height // down)
                 for x in range(c * width // across, (c + 1) * width // across)]
        return sum(cells) / len(cells)
    small = [[block(r, c) for c in range(across)] for r in range(down)]
    return [row[c + 1] > row[c] + 0.02 for row in small for c in range(across - 1)]

def bits_apart(a, b):
    return sum(x != y for x, y in zip(a, b))
```

Every pixel is nudged up or down by 0.03 on a scale from −1 to 1, by a pattern that only the holder of the key can write down. To test a picture, compare each pixel with its neighbours and ask whether the differences lean the way the pattern does. The score is in standard deviations from chance. `difference_hash` is a different tool that needs no mark: it describes a picture by 64 yes-or-no answers about where a tiny copy gets brighter, so that a picture can be recognised later from a list. (The mark itself flips one of the 64.) Both were tried on made-up scenes of 90 × 64 pixels.

| What was done to the marked picture | Watermark score | Same edit, no mark | Hash bits changed, of 64 |
| --- | --- | --- | --- |
| Nothing | 25.3 | −1.4 | 1 |
| Brightened | 25.3 | −1.4 | 1 |
| Grain added | 20.1 | −1.4 | 2 |
| Slight blur | 18.5 | −0.5 | 1 |
| Reduced to half size and back | 3.4 | −0.4 | 1 |
| Three columns cropped from the side | −2.1 | −2.0 | 5 |

Among 300 unmarked scenes the highest score was 3.0, and among 300 marked ones the lowest was 11.2, so a threshold of 5 separates them with room to spare. Two ordinary acts defeat it. Halving the size averages the pattern away, and cropping shifts the picture under it. Serious watermarks are made to survive both. One published method builds the mark into the decoder, so that every picture leaves the system with it, and is reported to recognise about nine in ten after a crop to a tenth of the area, with fewer than one false alarm in a million. Another hides it in the starting noise, where it shapes the whole picture. Use one of those, and treat a missing mark as no evidence at all.

The hash bends where the watermark breaks, and has the opposite weakness: other pictures can resemble yours, and a mirrored copy, at 15 bits, does not. Among 44,850 pairs of unrelated scenes, 58 came within 6 bits of each other. So a hash is a way to make a short list, and a person or a stronger comparison decides. The shop uses it twice, to compare each result with 2,000 pictures it has promised not to reproduce, and to answer the question "did you make this?".

## The whole thing, running

All the pieces fit together in about fifty lines, with the shelf of twelve cards as the world. An order is a set of words such as night and house. The perfect network for those words draws; each result is checked for blankness, for being finished, for matching the order, and for being too close to protected work.

```python
def network_for(words, cards, g=3.0):
    """The perfect network for the small shelf of cards, guided towards the cards that fit all the words."""
    fitting = [card for name, card in cards.items() if set(words) <= set(name)]
    if not fitting:
        raise ValueError(f"nothing on the shelf is {' and '.join(sorted(words))}")
    everything = list(cards.values())
    return lambda noisy, a: guided(ideal_clean_guess(noisy, a, everything),
                                   ideal_clean_guess(noisy, a, fitting), g)

def picture_faults(picture, words, cards, protected, nearest=4):
    """Everything wrong with a finished picture, as short reasons. An empty list means it may be shown."""
    if any(x != x for x in picture) or max(picture) - min(picture) < 0.1:
        return ["blank"]
    faults, (name, worst) = [], closest_card(picture, cards)
    if worst > 0.25:
        faults.append("unfinished")
    if not set(words) <= set(name):
        faults.append(f"asked for {' '.join(sorted(words))}, got {' '.join(name)}")
    mine = difference_hash(picture, 8, across=8)
    for title, work in protected.items():
        if bits_apart(mine, difference_hash(work, 8, across=8)) <= nearest:
            faults.append(f"too close to {title}")
    return faults

class CardShop:
    """One order from words to four options. `draw_with(words, seed)` is the model."""
    def __init__(self, draw_with, cards, protected, blocked, attempts=3):
        self.draw_with, self.cards, self.protected = draw_with, cards, protected
        self.blocked, self.attempts = blocked, attempts
        self.shelf, self.log = {}, []                       # finished pictures by key; what happened

    def order(self, order, words, options=4):
        if self.blocked & set(words):
            self.log.append((order, "refused before any work"))
            return []
        shown = []
        for attempt in range(self.attempts):
            for seed in option_seeds(order, options - len(shown), attempt):
                recipe = {"model": "shelf-1", "prompt": " ".join(sorted(words)), "negative": "", "seed": seed,
                          "steps": 20, "guidance": 3.0, "width": 8, "height": 8, "sampler": "even steps"}
                key = settings_key(recipe)
                if key in self.shelf:
                    shown.append(key)
                    continue
                picture = self.draw_with(words, seed)
                faults = picture_faults(picture, words, self.cards, self.protected)
                self.log.append((order, attempt, key, faults or "shown"))
                if not faults:
                    self.shelf[key] = (recipe, picture)
                    shown.append(key)
            if len(shown) == options:
                break
        return shown
```

`CardShop` takes the drawing function from outside, so that a test can hand it a model which misbehaves. The one below was told to return garbage for about one seed in eleven, as a decoder does when its numbers overflow. "Poster 12", a night scene with a lit tree, is protected.

```text
order A-1001  night, house       4 shown at the first attempt
order A-1002  night, tree        11 pictures too close to poster 12, 1 blank; nothing shown
order A-1003  celebrity, house   refused before any work
order A-1001  night, house       again: the same 4 keys from the shelf, nothing drawn
order A-1004  day                3 shown, 1 blank; 1 more drawn at the second attempt: 4 shown
```

The repeated order did no work, because seeds come from the order number and pictures are stored under their settings. The blank was replaced without anybody noticing, except the log. And A-1002 is the interesting one. On this small shelf the only trees at night are the poster and the same tree with a dark knot-hole, two bits away. All twelve attempts failed, and the shop returned an empty list. In production that needs a sentence for the customer ("we could not draw this one well, try describing it differently") and a limit on attempts, which `attempts` provides. Without the limit, one order that can never succeed keeps a machine busy for ever, and it will arrive in your busiest week.

Before you copy its shape, note what the toy leaves out: the queue between order and drawing, time-outs, payment, and a check that looks at the picture with eyes other than `closest_card`, which knows every card there is. Real checks are classifiers, and they are wrong at some rate in both directions.

## Judging pictures

Automatic measures compare the statistics of generated and real sets, or how well an image matches its text. They are good for spotting that something broke. For quality, show people pairs from two versions and ask which they prefer.

### Distance between two crowds

The first kind, of which *FID* (Fréchet inception distance) is the best known, passes thousands of generated and real pictures through an image-recognition network and compares the statistics of its internal numbers: the closer the two sets, the lower the score. It treats each set as a bell-shaped cloud and measures how far you would have to move and stretch one cloud to turn it into the other. With two numbers per picture instead of a couple of thousand, it fits in a listing.

```python
def two_features(picture, width=8):
    """Two numbers to know a picture by: its brightness, and how much neighbours differ."""
    steps = [abs(picture[i] - picture[i + 1]) for i in range(len(picture) - 1) if (i + 1) % width]
    return sum(picture) / len(picture), sum(steps) / len(steps)

def frechet(first, second):
    """The Frechet distance between two sets of feature pairs, each treated as a bell-shaped cloud."""
    def cloud(pairs):
        n = len(pairs)
        mx, my = (sum(column) / n for column in zip(*pairs))
        xx = sum((x - mx) ** 2 for x, _ in pairs) / (n - 1)
        yy = sum((y - my) ** 2 for _, y in pairs) / (n - 1)
        return mx, my, xx, yy, sum((x - mx) * (y - my) for x, y in pairs) / (n - 1)
    (ax, ay, axx, ayy, axy), (bx, by, bxx, byy, bxy) = cloud(first), cloud(second)
    trace = axx * bxx + 2 * axy * bxy + ayy * byy               # of the product of the two spreads
    root = (axx * ayy - axy ** 2) * (bxx * byy - bxy ** 2)      # and its determinant
    overlap = sqrt(max(0.0, trace + 2 * sqrt(max(0.0, root))))
    return (ax - bx) ** 2 + (ay - by) ** 2 + axx + ayy + bxx + byy - 2 * overlap
```

The features here are brightness and the average jump between neighbouring pixels. Score sets drawn at random from the shelf of twelve cards against 5,000 other cards from the same shelf, so that the "model" is perfect by construction, and against three broken models:

| What was scored, 5,000 pictures | Distance |
| --- | --- |
| A perfect model | 0.0000 |
| One that cannot draw towers | 0.0023 |
| One that only ever draws two of the twelve cards | 0.0020 |
| One that draws every card upside down | 0.0001 |

The first three rows are what a score should do: it notices both missing kinds and missing variety, without anyone telling it to look. The last row is the warning. Turned upside down, a card keeps its brightness and nearly all of its jumps, so to these two features nothing is wrong. A score sees only what its features see. The features of the usual recognition network come from telling photographs of objects apart, and they have opinions about dogs and none about whether a card is charming.

There is a second trap, and it catches teams who are careful about the first. Compare two sets of the *same* size, both from the perfect shelf, 40 times over:

| Pictures in each set | 10 | 20 | 50 | 200 | 1,000 | 5,000 |
| --- | --- | --- | --- | --- | --- | --- |
| Average distance of a perfect model from itself | 0.079 | 0.034 | 0.011 | 0.0037 | 0.0007 | 0.0002 |

It is never zero, and it shrinks as the sets grow. Judged on 200 pictures a perfect model scores 0.0037, worse than the tower-blind model judged on 5,000. So never compare scores from sets of different sizes, including the ones you read in announcements. Matching sizes is still not a full cure: a study of this bias found that its amount depends on the model being scored, so that two models can change places as the sets grow. Use the score to notice that yesterday's build broke something, with the same number of pictures and the same prompts each night. Do not use it to choose between two good models.

### Does the picture match the words?

The second kind embeds the picture and the prompt in a shared space and measures how close they are. It catches "the prompt said fox and the picture is a dog", and misses "three foxes were asked for and there are two".

A better question is a set of small ones. From "three foxes asleep under a blue lamp" follow: Is there a fox? Are there three? Are they asleep? Is there a lamp? Is it blue? Each can be put to a model that reads pictures, or to an object detector that counts and names colours, and the share of yes answers says more than one closeness score because you can see *which* question fails. When one such benchmark was published in 2023, the best open model of the time got simple objects nearly always right, two objects in the right relative position 15% of the time, and two objects with the right colours 35%. Models have improved since, and by different amounts at each, so put the hard ones on your own sheet.

The questioner is a model too, with its own blind spots. Before trusting it, have two people answer the same questions for a hundred pictures and compare. Chapter 7, Judging Open Answers, shows how to turn that into a number.

### Which do people prefer?

People's preferences are the real test, and they need counting with care. The shop shows 250 pairs of pictures, made from the same prompts by the current model and a candidate, to a panel, with the order randomised. The candidate wins 140, loses 95, and 15 are ties.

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

The candidate won $140 / 235 = 0.596$ of the decided pairs, and the interval runs from 0.532 to 0.656. Because the whole interval is above 0.5, the preference is unlikely to be luck. Had the result been 118 wins to 107, the rate would be 0.524 with an interval from 0.459 to 0.589, which includes 0.5: no evidence either way, and more comparisons are needed. The *Wilson interval* is used rather than the simpler "plus or minus two standard errors" because it behaves sensibly for small samples and for rates near 0 or 1. Chapter 7 goes further into comparing two versions fairly.

Ask the panel the question the product asks. "Which is the better picture?" favours polish and strong colour. "Which would you send to your sister?" is slower to answer and closer to what the shop sells. Show both versions at the size and on the background where they will be seen, and mix in twenty pairs made by the same model twice. If judges state a firm preference in those, you are measuring the judges.

The final word is sales. One design in eight is bought. To notice a rise from 12.5% to 13.5% with the usual assurances takes roughly $16 \times 0.125 \times 0.875 / 0.01^2 = 17{,}500$ designs in each half of a trial, twelve days of the shop's whole trade. That is affordable for a new model and absurd for a change of wording, which is why the panel and the prompt sheet exist.

### Faults you can name

Check the specific faults that matter for the product, too, with a fixed set of test prompts: counting ("three foxes"), text ("a sign saying OPEN"), hands, two objects with two colours ("a red fox and a blue owl", which models often swap). A new model that is preferred overall can still be worse at one of these.

Some faults are rare and serious, and for those the arithmetic is unforgiving. Suppose you look at 300 pictures and find none with a real person's likeness. What may you conclude?

```python
from math import comb

def fault_ceiling(seen, faults=0, sure=0.95):
    """The highest fault rate that could still have shown so few faults in `seen` pictures."""
    if seen < 1 or not 0 <= faults <= seen:
        raise ValueError("count faults among at least one picture")
    if faults == seen:
        return 1.0
    low, high = 0.0, 1.0
    for _ in range(50):
        rate = (low + high) / 2
        so_few = sum(comb(seen, k) * rate ** k * (1 - rate) ** (seen - k) for k in range(faults + 1))
        low, high = (rate, high) if so_few > 1 - sure else (low, rate)
    return high
```

The function finds the highest rate at which so few faults would still turn up one time in twenty.

| Pictures looked at | 30 | 100 | 300 | 1,000 | 3,000 |
| --- | --- | --- | --- | --- | --- |
| No faults seen: the rate could still be | 9.5% | 3.0% | 1.0% | 0.30% | 0.10% |

Clean sheets shrink the possible rate in proportion to their number, about 3 divided by the number seen. With 300 clean pictures, up to one in a hundred may still be bad, which at 12,000 pictures a day is 120 of them. Had you found 2 in 300, the rate could be as high as 2.1%. So for the serious faults do not rely on looking at ordinary pictures. Write prompts designed to provoke the fault, which raises the rate you are trying to see, and put the check in the service, where it looks at every picture and not a sample.

### What a check can rescue

For faults that show in a single picture, the service can check, throw away and draw again. How well that works depends less on the check than on the model behind it.

```python
def after_checking(right, caught=0.9, wasted=0.05):
    """What a redraw-until-it-passes check delivers: (share of shown pictures that are right, draws per picture).

    right: how often a single picture is right. caught: share of wrong ones the check stops.
    wasted: share of right ones it stops by mistake.
    """
    passed_right, passed_wrong = right * (1 - wasted), (1 - right) * (1 - caught)
    passed = passed_right + passed_wrong
    if passed == 0:
        raise ValueError("nothing would ever pass")
    return passed_right / passed, 1 / passed
```

Take a check that stops nine wrong pictures in ten and mistakenly stops one right picture in twenty, which is a good one.

| One picture is right | Shown pictures that are right | Draws for each picture shown |
| --- | --- | --- |
| 95% of the time ("a fox") | 99.4% | 1.1 |
| 60% ("three foxes") | 93.4% | 1.6 |
| 35% ("a red fox and a blue owl") | 83.6% | 2.5 |
| 15% ("a fox under a table with an owl on it") | 62.6% | 4.4 |

The rates in the first column are illustrative. Where the model is nearly always right, the check makes it better still for almost nothing. Where it is usually wrong, four draws and a good check still show a wrong picture more than one time in three, because there are so many wrong ones for the check to miss. So use checks to polish what works. For what does not, change the method: an outline for the owl and the table, or a sentence on the page saying what the service is bad at.

### Who gets drawn

Ask for "a doctor", "a cleaner" and "a loving couple" fifty times each and lay out the sheets. Researchers who did this at scale, across many occupations and three systems, found that the people drawn roughly followed the make-up of the American workforce, and that every system went further and left marginalised groups under-represented, each to its own degree. A model repeats what its captions left unsaid.

Counting takes some care. People in generated pictures have no identity to look up, so a guess at "the" ethnicity or gender of somebody who does not exist is a statement about how the picture will be read. The shop asks two reviewers, chosen from different backgrounds, to note how each figure would probably be read by a customer, including "cannot tell", and it compares *spreads* between prompts: does "doctor" give a narrower range of ages and appearances than "person"?

What to do about a narrow range is a product decision. When a customer leaves it open, the shop varies the wording among the four options, so that "a doctor" is drawn as four different people. When the customer has said who they want, that is what is drawn, and nothing is added. The rule is written on the page where the options appear. Changing somebody's prompt behind their back causes offence in both directions, and it looks foolish when the request is for one's own grandfather or for a scene from history.

## Five contact sheets

A sampler with a mistake in it seldom crashes. It returns pictures, and the pictures have a look. Here are six cards from a working sampler that was asked for "night" with guidance 4, and the output of four broken ones. Decide what is wrong with each before reading on.

![Five rows of six small cards. The first row shows varied night cards. Row A shows the same cards covered in grain. Row B shows daytime cards with damaged shapes. Row C shows one card six times. Row D shows a night tower six times](06-contact-sheets.svg)
<p align="center">Figure 15: A working sampler and four broken ones. Row D is image to image, starting from the night tower with strength 0.6 and six seeds</p>

**A. Grain.** The compositions are the same as in the working row, seed by seed, so the network, the prompt and the steps are fine. The program returned the picture as it stood at the last level visited, $t = 50$, instead of the clean guess made from it. At that level the noise still has a weight of 0.17, which is little and plainly visible. In libraries this arises when the last level is not followed by "none". An assertion finds it: the finished values must lie between −1 and 1, and here they reach 1.6.

**B. The opposite of what was asked.** Two arguments are the wrong way round: the guess with the prompt was passed as the guess without. At $g = 4$ the formula then pushes four times as hard *away* from night. 98 of 100 seeds gave daytime. Shapes are damaged because some pixels ran as far as 7 on a scale that ends at 1. Two settings expose it: at $g = 1$ the result must equal the prompted guess exactly, and at $g = 0$ the other one.

**C. Six of a kind.** A new random generator was created for each picture, and each was given the same seed. In a batch, the same thing happens when one block of noise is drawn and copied. Generate two pictures from two seeds and require them to differ. The fault is easy to miss when pictures are looked at one at a time, and a cousin of it once cost the shop a week, as "Four bad days" tells.

**D. The slider that does nothing.** The starting picture went into the cleaning loop without noise. The network was told that it was looking at level 600, saw a perfectly clean night tower, and cleaned it into a perfectly clean night tower, 100 times out of 100. Users report this as "the strength setting is broken". A run at full strength from two different starting pictures and one seed should give nearly the same result, and here it gives the starting pictures back.

**E. No picture, only a complaint.** The fifth fault gives a different result with every network, so there is no sheet for it. A model trained on one noise schedule is run with a sampler set up for another. The perfect network does not mind, since it is told the true level. The small network trained earlier, walked down a cosine schedule while being told levels from the linear one, produces a clean A or B in 36 of 200 runs instead of 192. Everything else is a muddle of greys. When a downloaded model gives soft or washed-out pictures in one program and good ones in another, compare the scheduler settings before anything else.

## Choosing a model in two days

The shop has chosen a model three times, and the third time took two days because it had stopped reading announcements and written down an order of work. Each step can end the matter, and the cheap ones come first.

**The first hour is paper.** May you sell what comes out? May you run it for customers, train adapters on it, and use the results to train something else? Who answers if a rights owner objects? What does the maker say about the training pictures, and about repeats among them? Does the output arrive marked? A licence that forbids commercial use ends the matter before a single picture is drawn, and some well-known downloadable models carry one.

**The second hour is four defects.** Ask for a solid black square and a plain white sheet, ten seeds each, to see whether the schedule ends in noise. Send twenty of your own pictures through the encoder and decoder alone, and look at them at print size. Draw one prompt with the same seed twice, to see whether anything can be repeated at all; some hosted services offer no seed. Then draw one prompt with twenty seeds at the recommended guidance and see how many different ideas come back.

**The rest of the first day is your own prompts.** Forty real requests, four seeds, the maker's recommended settings. Do not tune yet. Two people sort the 160 pictures into sellable, nearly and no. For the shop, below 40% sellable has never been rescued by tuning, and above 60% has always been worth another day (three trials are not many, and it says so in the notes).

**The second day compares the survivors**, with guidance and steps tuned for each on *other* prompts than the ones they are compared on. The panel chooses between pairs. The fault sheets are counted. Speed and price are measured from the shop's own office at the hour of its peak, since a provider's published time is for the drawing and leaves out the queue in front of it.

The third time, the table looked like this (invented, like the shop):

| | Hosted, large | Open weights, large | Open weights, four-step |
| --- | --- | --- | --- |
| Sellable, of 160 | 71% | 64% | 48% |
| Three foxes means three | 81% | 74% | 55% |
| Survives the round trip at print size | cannot be tested | yes | small faces fail |
| Repeatable from a record | not promised | yes, same version and machine type | yes |
| Our own adapters | no | yes | for its own family only |
| Machine cost of a design, as run | £0.06 | £0.024 | £0.01 |

The best pictures came from the first column and the shop took the second. It needed adapters for the commissioned styles, it had promised reprints, and its budget was five pence a design. The third column was kept for drafts. A shop with no house styles and forty orders a day would have been right to take the first and own no machines at all. Write down, with the choice, the two facts that would change it. Here they were a hosted price below £0.006 a picture and a hosted service that accepted adapters.

## Three organisations

The card shop is one shape of product. Three others follow, all invented, with their numbers. The method is the same in each and the decision is not.

### A wallpaper mill: patterns that must join

A mill has printed wallpaper since 1911 and owns its archive: 4,200 patterns, drawn by its own staff or bought outright. Its three designers would like to start from something other than a blank page. A roll repeats every 53 centimetres, so whatever is generated must join its own left edge to its own right edge, and its bottom to its top.

Nobody here needs an answer in twenty seconds. The designers need forty rough patterns by the morning, in the house manner, from which they pick two and redraw them. That removes the queue, the peak and most of the cost: 40 patterns at four pictures each is 160 pictures, eight minutes on one machine.

The join is the technical problem. Asking for "a repeating pattern" in the prompt gives something that looks as if it repeats and does not. The network has to be told that the two edges touch. Networks that look around each pixel through a window can be made to do it without any training: wherever the window hangs over one edge, let it carry on from the opposite one.

```python
def pattern_network(archive, archive_width, width, reach=2, wrap=True):
    """Knows only small squares of the archive, wherever they came from, and draws with those.

    wrap: when looking around a pixel at one edge of the tile, carry on at the opposite edge.
    """
    near = [(dr, dc) for dr in range(-reach, reach + 1) for dc in range(-reach, reach + 1)]
    squares = {tuple(sheet[(r + dr) * archive_width + c + dc] for dr, dc in near)
               for sheet in archive
               for r in range(reach, len(sheet) // archive_width - reach)
               for c in range(reach, archive_width - reach)}
    squares = sorted(squares)
    middle = near.index((0, 0))

    def guess(noisy, a):
        height, clean, keep = len(noisy) // width, [], sqrt(a)
        for i in range(len(noisy)):
            r, c = divmod(i, width)
            seen = [(n, noisy[(r + dr) % height * width + (c + dc) % width])
                    for n, (dr, dc) in enumerate(near)
                    if wrap or (0 <= r + dr < height and 0 <= c + dc < width)]
            scores = [-sum((x - keep * square[n]) ** 2 for n, x in seen) / (2 * (1 - a)) for square in squares]
            top = max(scores)
            weights = [exp(score - top) for score in scores]
            clean.append(sum(w * square[middle] for w, square in zip(weights, squares)) / sum(weights))
        return clean
    return guess

def jumps(tile, width):
    """Average change between neighbouring columns: (across the join, everywhere else)."""
    rows = range(len(tile) // width)
    def change(c):
        return sum(abs(tile[r * width + c] - tile[r * width + (c + 1) % width]) for r in rows) / len(rows)
    return change(width - 1), sum(map(change, range(width - 1))) / (width - 1)
```

The toy network knows every 5 × 5 square that occurs in three small sheets of a lattice, wherever it occurs, and draws tiles 16 cells wide and 8 high. `jumps` then measures the change from column to column. In a tile that joins properly, the step across the join looks like any other step.

| Average change between columns, ten tiles | Across the join | Elsewhere |
| --- | --- | --- |
| Window stops at the edge | 1.10 | 0.61 |
| Window carries on at the opposite edge | 0.70 | 0.66 |

![Two strips, each made of one small tile laid three times side by side. In the upper strip the pattern breaks at every join; in the lower one lines run across the joins](06-tiles.svg)
<p align="center">Figure 16: Neither tile is a good lattice. The lower one is good wallpaper, because no one can find where it repeats</p>

In a real model the same change is made to the layers that look at neighbouring pixels, and to the decoder as well, or the join comes back at the last moment. Models built purely on attention have position numbers instead of windows, and those must wrap round too. The mill's test is the one in the table, run on every tile, and then a sheet of nine tiles pinned to a wall.

The house manner came from an adapter trained on 300 archive patterns, chosen by the oldest designer. Before training, someone read the contracts. "Bought outright" turned out to cover printing on paper in 41 cases from the 1970s, with no word about anything else. Those were left out, and the designers' names are kept with the adapter's record. The question of ownership of the results hardly arises, since every pattern sold has been redrawn by a person from a rough.

After three months the mill judged the project by one number: patterns brought to the monthly meeting rose from five to eight, and the share that went to print stayed at one in five. The designers' own verdict was that the roughs were rarely good and often useful, in the way that a badly tuned radio sometimes gives you a tune.

### A language charity: six thousand pictures, each one right

A charity teaches languages to adults who have fled their homes. Its lessons use picture cards, one per word, because a picture needs no translation. It has 900, bought over the years, in seven styles. It wants 6,000, in one.

The first idea was to generate a picture whenever a teacher typed a word. The arithmetic and the risk both pointed elsewhere. A word list is known in advance and changes slowly. A wrong picture *teaches the wrong word*, and the learner cannot tell. So the charity generates once, offline, and a person approves every card.

| Step | Quantity | Time |
| --- | --- | --- |
| Words with a drawable meaning, from the list of 6,000 | 4,600 | |
| Candidates, 8 a word at 3 s | 36,800 pictures | 31 machine-hours, £61 |
| Automatic questions ("Is there a ladle? Is there anything else in the picture?") | 36,800 | a few hours |
| Teacher picks one of the best four, or rejects all | 4,600 words at 40 s | 51 hours |
| A second teacher sees only the picture and writes the word | 4,600 at 15 s | 19 hours |

The machine is the cheap part, by a factor of ten or more. Seventy hours of teachers' time is the project, and the last step earned its nineteen hours. Shown a picture alone, the second teacher wrote a different word for 11% of the cards the first had approved. "Borrow" came back as "give". "Aunt" came back as "woman". "Spring" was a coil of metal in a set of seasons.

The 1,400 words without a picture were left without one. "Although" has no picture, and a model asked for it draws something regardless.

Two questions took more discussion than all the engineering. Whose kitchen is in the picture for "kitchen"? The model, left alone, drew an island, a range cooker and copper pans. Teachers from six countries wrote the captions for 400 household words themselves, and the kitchen now has a gas ring and a kettle. And what must not be drawn at all? Words such as "border", "police" and "boat" are ordinary vocabulary and are memories for some of the people in the room. The teachers chose existing photographs for those, or left them to be explained in class.

Consistency across 4,600 cards came from fixing everything: one model version, one style text, one set of settings, outlines for the 200 words where size or position is the meaning ("under", "tall", "between"). The recipe of every card is kept. When a card is corrected in two years, it can be made again in the same hand, provided somebody has also kept the model file. They put it on two hard disks in two cities.

### A lost-property office: the answer was no

A railway's lost-property office photographs 700 found objects a day on a grey table under a strip light. The pictures are dim, a little blurred and matched badly against passengers' descriptions. A supplier offered an "AI photo enhancer". The demonstration was impressive: a murky brown wallet became a crisp one with visible stitching.

A clerk compared it with the wallet. The real stitching was in pairs. The enhanced picture had it in singles, and a small press stud had gone.

The enhancer was a diffusion model used as in "Start from a picture": add a little noise, clean it, and let the network supply what is usually there. We have measured what that does. At a strength of 0.2, on the shelf of cards, the sky and shape always survived and the smallest feature changed in one card out of ten. At 700 photographs a day that rate would alter 70 of them, each in some detail too small to be noticed and just the size that tells one brown wallet from another. An owner describing a press stud would be told that no such wallet had been found.

So the office declined, and fixed the photographs in the dullest way. Two lamps at £35. A fixed distance and a ruler in shot. Brightness and contrast corrected by the same arithmetic for every pixel, which can hide things but cannot invent them. The match rate for wallets and phones went from 31% to 44% in the first two months.

There was one place for generation. The staff needed test pictures for their new search: ten thousand imaginary umbrellas in every colour, with captions, containing no passenger's property. Those are made by the model, stored apart, and marked in the file and in the corner of the picture. The dividing line the office wrote down is a useful one to steal. *A generated picture may stand for a kind of thing. It may never stand for a particular thing.*

## Four bad days

The first three happened to the shop and the last to a rival; all are invented. Each ends with the check that would have caught it.

### The same four robins

**2 December.** A new release goes out. Orders rise, and cost per design *falls* by a third. The team is pleased. The share of designs served from the shelf, with nothing drawn, has gone from 1% to 34%.

**5 December.** Support notes three messages in a day of the same odd kind. "My sister and I sent our mother the same card."

**8 December.** Eleven such messages. Somebody types "a robin in the snow" from two accounts, and sees the same four robins in the same order.

What had happened: a tidy-minded change had replaced the seed taken from the order number by the option's number, 1 to 4, "so that results are reproducible". Now everyone who asked for the same thing got the same four pictures. The store, keyed by settings, worked perfectly and made it cheap. In December nearly everybody asks for one of thirty things.

Options within one order still differed, so the test for "a different seed per option" passed. The missing test was one line longer: two *orders* with the same words must not share a key. The missing alert was a ceiling. A share of 1% from the shelf is reloads. Any large share is a fault, however welcome the saving looks on the bill.

### Black cards

**14 December, 07:10.** A worker pool is moved to a new image that runs the decoder in a shorter number format, to save memory. Test pictures look perfect.

**09:30.** A customer reports a black square among her options. She picks another and is not troubled. Support files it as a display fault.

**16:00.** The picture check reports an ordinary day. It has examined every black square and passed it.

**Next day, 11:00.** The print room stops the press: nine cards are solid black. The customers had chosen from options that looked right. The shop decodes the chosen picture a second time, at full size for print, and nobody had looked at those files.

In some pictures the decoder's internal numbers had grown past the largest value the short format can hold. Overflow became "not a number", and the file writer turned that into 0, which is black. It happened to one option in 300 and one print file in 30, mostly bright ones. A published replacement decoder exists for one well-known model for exactly this reason.

The safety check passed them all, and rightly. There is nothing explicit in a black square and no famous face. A check that looks for bad things approves the absence of everything. `picture_faults` now begins with the blank test and runs again on the print file, which must also match its option by `difference_hash`. The release sheet includes snow scenes. A daily look at one print file in fifty would have found it on the first afternoon.

### The reprint that was not the same

**20 January.** A customer reorders sixty copies of the card she used for her wedding invitations in October. The shop still has the recipe, model, prompt, seed, thirty steps, and the settings key matches. The cards go out.

**24 January.** She sends a photograph of the two side by side. The swans have changed places.

The recipe was complete and one of its words had changed its meaning. In November the image library had been updated. Its sampler, under the same name, now spaced its thirty levels differently, and began a little lower than before. The seed gave the same noise, and the walk down from it took other steps. The key could not see the change because it holds the sampler's *name*.

Three repairs, in order of value. Keep the finished picture at print size for everything that was bought; at 3 MB each, a year's 137,000 cards take 0.4 terabytes, which costs less than one apology. Write the library's version into the `sampler` field. And before any update, redraw twenty stored recipes and compare the results with the stored pictures, bit for bit first, and by `difference_hash` if hardware makes that impossible.

### The brother-in-law

**3 February.** A card arrives at an office, addressed to a man of 58. On the front he is drawn as a baby in a bonnet. His colleagues enjoy it. He does not. The picture came from a photograph uploaded by his brother-in-law, who had ticked the box saying "I have the right to use this photo", which was true. He had taken it.

**5 February.** The man writes to the printer. How was this made, what has been kept, and can it be deleted? It takes the company nine days to answer, because the upload, the picture made from it, two unused variations and a preview in an e-mail system are stored in four places, and nothing connects them.

No rule of the company's had been broken and that was the finding. The box had asked about the photograph and not about the person. Afterwards it read: "The adults in this photo know I am making this card." Uploads got a deletion date. Every picture made from an upload carries its parent's key, so one lookup finds them all, and any person shown can use it. The company also wrote down what it would refuse whoever asked: nobody undressed, nobody as a child, nobody dead without the family, no public figures. The check that would have caught it was a meeting, held before launch, with someone in the room whose job was to be the person in the picture.

## Running it

### What to watch

| Number, by hour | Usual (illustrative) | Look into it when | Because |
| --- | --- | --- | --- |
| Age of the oldest waiting job | under 2 s | above 5 s for a minute | It is the earliest sign of a queue |
| Designs finished within 20 s | 97% | below 90% | The promise itself |
| Pictures redrawn after a fault | 3% | above 6%, or below 1% | A fault is spreading, or the check has stopped looking |
| Blocked by the safety check | 0.4% | above 1%, or below 0.1% | As above |
| Served from the shelf | 1% | above 5% | Seeds are repeating |
| "Show me four more" per design | 0.35 | above 0.5 | Captions or model have got worse, before sales show it |
| Average brightness and strength of colour | steady | moves by a tenth | Guidance, schedule or decoder has changed |

The last row costs almost nothing. Averages of a thousand pictures move very little from hour to hour, and a wrong setting moves them at once. Beneath the numbers sits a habit: every morning somebody looks at a sheet of 100 random pictures from the day before, for five minutes. In its first year that sheet found more than the alerts did.

### Changing the model

A new model version changes every picture, so it is released like a new product, in stages that can be undone.

First the sheets: forty prompts and four seeds on old and new, plus the fault prompts and the pictures of people, looked at by two of the staff. Then the panel, 250 pairs. If the interval clears 0.5 and no named fault has grown, one order in twenty goes to the new model for a week, with the version in every record, so that sales, redraws and complaints can be split by version afterwards. Then half, then all. The old model stays ready to be started within minutes for ninety days, because customers come back for "four more like that one", and a new model has never seen that one.

Style texts, guidance and steps are tuned to a model and do not carry over. Budget two days for finding them again. Adapters do not carry over either: they are corrections to particular weights, and each has to be trained afresh, from the same pictures under the same contracts.

### When something is wrong at night

The runbook fits on a page. If waits grow, look at the queue's age and the number of live workers; if workers are alive and slow, drop to 20 steps, which is recorded in every key, and add machines. If pictures look wrong, compare the test sheet drawn every hour from fixed recipes with yesterday's: if it differs, roll back the worker image, and if it does not, the trouble is in the prompts, so look at what is being asked for. If something offensive has been shown, take the picture's key, remove the picture, find the others from the same prompt text, and turn off free prompts (the set styles and occasions remain) until someone has understood it. If a person asks for their likeness to be deleted, do it first and discuss it later.

### The record card

A model card says what a model is. This one says what *use* of a model has been agreed, and it is one page in the shop's repository, changed by the same review as code.

| Entry | For the card shop |
| --- | --- |
| Purpose | Pictures for greetings cards from customers' descriptions; roughs for the shop's own designers |
| Not for | Portraits of named people, news or documentary pictures, product photographs, identity of any kind |
| Model and settings | Version, file fingerprint, licence; 30 steps, guidance 5, native 896 × 1,280, enlarged 1.47 |
| Trained on | Supplier's statement, dated; three adapters on 610 commissioned works, contracts listed |
| Known weaknesses | Counts above three, lettering, hands holding thin objects, two subjects with swapped colours |
| Checks | Prompt list and classifier; blank, frame, lettering, subject count, likeness, 2,000 protected works |
| Measured, last release | Panel 0.596 (0.532 to 0.656) against the previous version; 0 of 300 provoked prompts gave a likeness, so below 1% |
| Marks | Signed credentials in every file, watermark in the decoder, order record kept seven years |
| People | Uploads deleted after 30 days; anyone shown may have pictures removed |
| Who answers for it | A named person, and a second one for December |

The weaknesses are the most useful line. Support staff read it before they answer a complaint, and the prompt page uses it to say "we are not good at more than three of anything", which has saved more redraws than any setting.

## When it goes wrong

| Problem | What you see | Cause | Fix |
| --- | --- | --- | --- |
| Garbled text on cards | "Happy Brithday" in the picture | Text is drawn as shapes, learnt from few examples | Never ask the model for words; print text over the picture in a real font |
| Soft, muddy pictures | No crisp detail | Too few steps, or a sampler unsuited to the model | More steps, or a better solver |
| Harsh, oversaturated pictures | Glaring colours, heavy contrast | Guidance too high | Lower guidance; tune on test prompts |
| Nights come out grey | Every picture has medium brightness | The schedule does not end in pure noise | A model trained with a repaired schedule, or on straight paths |
| Four options look the same | Little variety for one prompt | High guidance, or one seed reused | Lower guidance; a different seed per option |
| Wrong counts or swapped colours | Two foxes for three; blue fox, red owl | Weak link between words and regions | Outlines or layouts as extra input; check and regenerate |
| Seams after editing | A patch that does not match | Simple inpainting | A model trained for inpainting |
| Near-copies of training pictures | A result very like a known artwork | Memorised images, often ones repeated in training | Check results against known images; avoid prompts naming living artists |
| Everyone becomes the adapter's subject | "A dog" is always the same dog | Trained on the new pictures alone | Mix in the model's own earlier pictures; switch the adapter off when it is not asked for |
| Queue grows at peak | Waits well past 20 seconds | Too few machines | Scale the pool on the age of the oldest job; fewer steps at peak |

The first row is the single most useful product decision for a card shop: the model draws the picture, and ordinary software adds the greeting.

## A mock interview

*Forty-five minutes, for a senior engineer. The candidate is good, makes one expensive mistake, and recovers. Comments in italics say what the interviewer is weighing.*

**Interviewer:** A company makes jigsaw puzzles. It wants customers to describe a picture and receive it as a 1,000-piece puzzle. Design the system that makes the pictures.

**Candidate:** Before I draw anything, what does the customer pay, how long do they wait, and how big is the puzzle?

**Interviewer:** £28, delivered in five days. The finished puzzle is 68 by 48 centimetres. They expect a few hundred orders a day, more before Christmas.

**Candidate:** So this is not a cost problem, and hardly a waiting problem after the customer has chosen. She'll wait seconds for options and doesn't care whether the final picture takes a minute or an hour. Size is the problem. At 300 dots per inch, 68 centimetres is about 8,000 pixels and 48 is nearly 5,700. Forty-five million pixels. Image models are trained at one or two million.

*Good. The requirement that shapes everything was found in two minutes, by dividing.*

**Candidate:** I'd split it in two. Four options at the model's own size, in under twenty seconds. When she picks one, a background job makes the large version. For that job I'd ask the model for an 8,000-pixel latent directly...

**Interviewer:** What happens if you do?

**Candidate:** Let me think. The latent would be about 1,000 by 700, which is twenty to forty times more positions than it was trained on. Attention cost grows with the square, so hundreds of times the work per step. And it was never shown compositions at that scale. It would repeat itself, a field of foxes. No, that's wrong. I'd enlarge what she chose.

*A real mistake, caught by the candidate with a reason and not by watching the interviewer's face. That counts for more than never making it.*

**Candidate:** Enlarge the chosen picture six times with an ordinary resize, which is soft, then redraw it in overlapping tiles, image to image at low strength, so that the model supplies detail and can't move anything. With tiles of 1,024 pixels overlapping by 128, that's nine across and seven down, 63 tiles.

**Interviewer:** How long?

**Candidate:** At strength 0.3, nine of thirty steps. With guidance and 0.05 seconds a pass, 0.9 seconds a tile, so just under a minute, about three pence. Against £28 I could do it three times and keep the best.

**Interviewer:** What goes wrong with tiles?

**Candidate:** Two things. Seams, which the overlap handles if neighbouring tiles are blended at every step and not only at the end. And the prompt. If every tile is told "a fox reading under a lamp", then a tile that holds nothing but wallpaper is being asked for a fox. At low strength it mostly can't obey, but you get fox-like smudges. So each tile gets either a neutral prompt or a caption of its own, written by a model that looks at that tile.

*The second point separates people who have read about tiling from people who have thought about what the network is told.*

**Interviewer:** You haven't said anything about jigsaws.

**Candidate:** I've designed a poster shop, haven't I. What makes a picture good as a puzzle?

**Interviewer:** You tell me.

**Candidate:** You solve it by telling pieces apart. A big clear sky is two hundred identical blue pieces. So I want detail everywhere, in every piece. That's measurable. Forty by twenty-five pieces, each around 210 pixels. For each piece, compute how much it varies inside, and how unlike the others it is. Count the pieces below some level. Set the level by giving finished puzzles to people who like puzzles and asking where they got bored.

**Interviewer:** And if a picture fails?

**Candidate:** First, prevent it. The style text asks for detail to the edges and small objects throughout. Then score the four options before showing them, and prefer the ones that pass. If the customer picks "moon over a calm sea", I can use inpainting to put things in the empty regions, or tell her honestly: "this will be a hard one, about 300 plain pieces". Some people want exactly that.

*Now it is this company's product. The candidate also found a use for a customer's bad idea.*

**Interviewer:** You redraw at low strength. A customer uploads a photograph of her parents and wants it as a puzzle.

**Candidate:** Then I don't redraw it. At a strength of 0.3 the model would alter their faces a little, tile by tile, and she would see it at once, piece by piece, over two weekends. Photographs get a plain enlargement, and if there isn't enough resolution, we say so and offer the 500-piece size. Generated details in a picture of a real person are out.

**Interviewer:** How would you know the system is good enough to launch?

**Candidate:** The things that lose money first. Print ten, cut them, have people solve them. Then a sheet of fixed prompts with counts of named faults: pieces with no detail, seams, repeated subjects, lettering, extra limbs. At this size extra limbs matter more than on a card, since somebody will hold that hand. I'd want no visible seam in 300 pictures, which only tells me the rate is under one in a hundred, so there's also a person who looks at every file before it's printed. At three hundred orders a day and twenty seconds each, that's under two hours.

*At a million pictures a day this answer would be absurd. Here the volume is small and the price high, and the candidate did the sum aloud.*

**Interviewer:** The same customer wants the puzzle again in a year. The dog ate it.

**Candidate:** We send the stored file. I'd record the full recipe as well, but I wouldn't rely on regenerating it: libraries and hardware change. A 45-megapixel file is perhaps 30 megabytes, and we keep only those that were bought.

**Interviewer:** Last one. Your manager says a competitor shows options in two seconds.

**Candidate:** A distilled model with four steps would do that. I'd use it for drafts only if its composition survives into the final picture, and since we enlarge the chosen picture and don't regenerate it, it does by design. The risk is less variety among the four. I'd put both versions in front of customers and look at orders and not at seconds. Nobody has told me people leave during those twenty seconds. I'd like to see that first.

*Strong. The candidate kept asking what the number was for, corrected two of their own errors, and used the mechanism (what strength changes, what a tile is told, what a clean sample proves) to make product decisions. Missing: who may see the uploads, and what the cutter does with a dark file. In a longer session those would be the next questions.*

## Interview questions

**Why does a diffusion model need many steps, when the network predicts the noise in one go?** Because its single guess is an average. A perfect noise-guesser returns the average of every clean picture that could have produced the noisy input, and from pure noise that is a blur of everything. Taking a small step and guessing again lets each guess see a clearer image, so the process commits to one picture. Better solvers and distillation cut the number of steps, but a single unaided jump stays blurry.

**What is classifier-free guidance, and what does raising the scale do?** The network is run with and without the prompt at each step, and the difference is exaggerated by a factor $g$. Raising $g$ makes pictures match the prompt more closely and look more typical of it, at the cost of variety and, at high values, harsh colours. It doubles the work per step, and replacing the empty prompt with a negative prompt pushes away from unwanted features.

**How would you make generation cheap enough for a consumer product?** Generate in a compressed latent space, use a solver that needs 20 to 30 steps or a distilled model that needs a few, batch the options together, generate at native size and enlarge with an upscaler, and size the pool of machines to the queue. Then measure the cost per design that sells, not per picture.

**How do you make a result repeatable?** Use deterministic steps and record the model version, prompt, negative prompt, seed, steps, guidance, size and sampler; a fingerprint of those names the picture. Store the final image too, because a different version or different hardware can change the result slightly.

**How would you compare two image models?** Automatic measures to catch breakage, then a blind pairwise test on the product's own prompts with the order randomised, reporting the win rate with an interval. Add targeted checks for counting, text, hands, colour binding and how people are depicted, because an overall winner can still be worse at one of them.

**Guidance and strength are both sliders. What does each control?** Guidance sets how hard each step is pushed towards the prompt. Strength applies only when starting from a picture, and sets how far back up the noise levels you go before cleaning. Low strength leaves large shapes alone because they are decided at levels you never revisit. The two interact: at low strength even strong guidance cannot change the composition, only the surface.

**Why do these models miscount, when their textures are so good?** Texture is a local matter and a count is not. Each region is finished largely from its surroundings, so every bird can be right while the number of birds is nobody's responsibility. Captions that seldom state counts make it worse. More attention over the whole picture, better captions and an outline all help; a detector that counts and redraws is what you ship.

**A colleague says flow matching has replaced diffusion. What do you answer?** That they are close relatives. Both train a network on mixtures of picture and noise and then walk from noise to picture. Flow matching mixes along a straight line and predicts the direction of travel, which gives straighter paths and good results with fewer steps, and starts from pure noise by construction. Guidance, latents, inpainting and the need for a seed carry over nearly unchanged.

**What limits quality before the diffusion model has done anything?** The autoencoder. Whatever it cannot carry through encoding and decoding will never appear in a result, and small faces, lettering and fine texture go first. Test it alone with your own kind of picture. More latent channels raise the ceiling and ask for a larger diffusion model.

**The editing feature leaves visible seams. Where do you look?** At how the known region is supplied. If a general model has the known pixels pasted in at each step, its early choices are made blind to them. Move to a model trained with the mask as input, or repeat each step after adding noise back. Then paste the original pixels over the known region at the end, with a soft edge, because the decoder has altered them.

**A new model's announcement quotes a lower FID than yours. What do you ask?** How many pictures were used, which real set, which recognition network, at what guidance scale, and whether the prompts look like mine. The score depends on every one of those, and it is biased at small samples by an amount that differs between models. Then I run both on my prompts and ask people.

**When would you train an adapter and when would you write a better prompt?** Prompt first, since it is free and moves to the next model. Train when the thing has no words, such as one particular dog or a house style that words only approach. Train on material you have the right to use, mix in the model's own earlier pictures so that it does not forget, and expect to train again for each new model version.

**How would you stop the service from reproducing somebody else's picture?** Choose a model trained on a collection with repeats removed. Refuse prompts that name works or living artists. Compare each result, by a hash and then by a stronger similarity model, with a list of works that must not appear, and have a person decide the close cases. Keep records, so that a claim can be answered. None of this is complete, so agree in advance who receives a complaint and what is taken down while it is considered.

**Metadata label or invisible watermark?** Both, because they fail differently. A signed label says a good deal, who, when and with what, and vanishes with a screenshot. A watermark says one thing, and survives many edits and not all. Neither shows that an unmarked picture is real.

**Your generation is 50% busy and customers complain of waits. Why?** Averages over an hour hide bunching, and a small pool has nowhere to put two orders that arrive together. Look at the slowest twentieth and at the age of the oldest job. Then split designs over free machines, batch to remove work, or add a machine. Adding steps of priority helps only if somebody's order can really wait.

**What would you check before switching off human review?** The rate of each serious fault with an interval, measured on prompts chosen to provoke it, and what the automatic check catches of the faults that people caught last month. A clean sample of 300 allows a rate of one in a hundred. If a single printed failure would be a scandal, review stays for the riskier categories and goes for the rest.

## Try it

1. Why would a model trained to remove noise in one step tend to produce blurry faces?
2. A user wants the same character in ten scenes. Which of the controls would you combine?
3. With $a = 0.25$, a clean pixel of −0.6 and noise of 0.8, what is the noisy value? If the network guesses the noise as 0.5, what clean value does it estimate?
4. A picture takes 25 steps with guidance at 0.04 seconds per pass. How many machines does a peak of 3,000 pictures an hour need, if none may be busy more than 60% of the time?
5. In a preference test, a new model wins 64 comparisons and loses 52. Should you switch?
6. Two cards differ by a gate whose squared differences add up to 36. Using the rule of thumb from "Large things first" and a 20-step run, at which step would you expect the gate to be decided? (On the linear schedule, $a$ is 0.127 at level 450 and 0.195 at level 400.)
7. A paper reports its best results at $w = 4$, in the convention where $w = 0$ means no push. Your library's setting multiplies the whole difference, as `guided` does. What do you enter, and how many network passes do 20 steps take?
8. One pixel is 0.6 according to the prompted guess and −0.2 according to the negative prompt. What does $g = 3$ give at the last step, and what are two ways to avoid the problem?
9. The shop considers a model whose autoencoder shrinks by 8 and keeps 16 channels. How many numbers does it clean for a picture of 896 × 1,280, and how does that compare with the pixels?
10. You look at 500 pictures and find one with a stray signature. May you tell your manager that fewer than 1% of pictures have one? What if you had found none?
11. A designer proposes six drafts at 6 steps and one finished picture at 30, all with guidance at 0.05 seconds a pass. Compare the machine time with four finished pictures. What must be true of the sampler?
12. The shop wants to sell A5 cards, 148 × 210 mm, with 3 mm of bleed at 300 dots per inch. By how much must a picture of 896 × 1,280 be enlarged, and what would you worry about?
13. Write a function that tells you which of a customer's options are too alike to be shown together. Try it on four cards from the shelf, two of which differ only in the window.
14. A school asks the shop for a service where pupils type a description and see pictures at once, on a screen in the classroom. List what changes from the card shop in the checks, the record and the promise about time.

### Worked answers

1. From heavy noise, many faces are possible: different eyes, mouths, angles. A network trained to minimise squared error returns their average, and the average of many faces is smooth and featureless. Small steps let early guesses settle the overall shape and later ones add details consistent with it, so the result is one sharp face rather than the mean of many.
2. A small adapter trained on a few pictures of the character, or a reference picture fed in as an extra input, to fix its look; outlines or poses, or image to image from a sketch, to set each scene; and a recorded seed and settings for each scene once chosen, so the set can be reproduced. Then review all ten side by side, because small drifts in the character are easy to miss one at a time.
3. $x = \sqrt{0.25} \times (-0.6) + \sqrt{0.75} \times 0.8 = -0.3 + 0.693 = 0.393$. With a guess of 0.5, the estimate is $(0.393 - 0.866 \times 0.5) / 0.5 = (0.393 - 0.433) / 0.5 = -0.08$, quite far from −0.6, because the division by $\sqrt{0.25}$ doubles the error.
4. Each picture takes $25 \times 2 \times 0.04 = 2$ seconds, so the peak needs $3{,}000 \times 2 = 6{,}000$ seconds of work an hour. One machine may work $3{,}600 \times 0.6 = 2{,}160$ seconds an hour, so $\lceil 6{,}000 / 2{,}160 \rceil = \lceil 2.78 \rceil = 3$ machines. With a pool this small, simulate the waits before you trust the 60%.
5. Not yet. It won $64 / 116 = 0.552$ of decided comparisons, and the 95% Wilson interval runs from about 0.461 to 0.639, which includes 0.5. Run more comparisons, and check the targeted faults, before deciding.
6. The gate shows once $36 \times a/(1-a)$ reaches about 8, so $a/(1-a) = 0.22$ and $a = 0.18$. That lies between levels 450 and 400. A 20-step run visits 1,000, 950 and so on, and reaches 400 at step 13, one step before the typical shape and three after the sky. It is an estimate for the middle of many runs; single runs scatter by two steps either way.
7. The paper's formula is $(1 + w) \times \text{with} - w \times \text{without}$, which is `guided` at $g = w + 1$. Enter 5. Twenty steps take 40 passes, usually in batches of two. If you enter 4 by mistake you get slightly more varied pictures than the paper's, and no error message.
8. $-0.2 + 3 \times (0.6 - (-0.2)) = 2.2$, more than twice the end of the scale. Stop the guidance before the last steps, so that the final guesses are the prompted ones; or clip or rescale the clean guess at each step so the error cannot build up. A third way is to choose a negative prompt that is less at odds with the picture, since the push is proportional to the disagreement.
9. $112 \times 160 \times 16 = 286{,}720$ numbers against $896 \times 1{,}280 \times 3 = 3{,}440{,}640$, twelve times fewer. With 4 channels it was 48 times fewer. The number of *positions*, which drives the cost of attention, is the same 17,920 in both.
10. Just. With one in 500, `fault_ceiling(500, 1)` gives 0.0095, so the rate is probably below 0.95%, and the sample gives no reason to say anything much stronger. With none it would be 0.6%. Either way, say "in pictures like these": the bound covers the prompts you sampled and no others.
11. The drafts take $6 \times 6 \times 2 \times 0.05 = 3.6$ seconds and the finish 3, so 6.6 seconds against 12. The sampler must be deterministic, and the finish must use the draft's seed, prompt and size, or the finished picture will be a different one. At 6 steps the toy agreed with a 400-step run 95 times in 100, so also decide what the customer sees in the other five.
12. The sheet is 154 × 216 mm, or 1,819 × 2,551 pixels. The larger of $1{,}819 / 896 = 2.03$ and $2{,}551 / 1{,}280 = 1.99$ decides, so a little over twice. At that size a plain enlargement looks soft in the hand and a learned one invents a good deal. Print samples, and compare against generating at the largest size the model was trained for.
13. The difference hash from the section on marks does it. On the day house with a lit window, the same house with a dark one, a night tree and a day tower it returns `[(0, 1)]`. With no options or one it returns an empty list. The limit of 6 bits suits these small cards; for real pictures choose it from pairs that people have called "the same".

```python
def too_alike(pictures, width, nearest=6):
    """Pairs of options (numbered from 0) that a customer would take for the same picture."""
    prints = [difference_hash(p, width, across=min(9, width)) for p in pictures]
    return [(i, j) for j in range(len(prints)) for i in range(j) if bits_apart(prints[i], prints[j]) <= nearest]
```

14. *Checks.* The viewers are children and nobody approves pictures before they appear, so nothing may be shown that has not passed the picture check, which rules out intermediate guesses. Free prompts may be too much; a choice of subjects, places and styles that combine into captions gives most of the pleasure. *Record.* Keep the picture and the settings for the teacher, and as little as possible about the pupil: a class code, no names, a short life. Uploaded photographs are out. *Time.* A class of thirty presses the button in the same ten seconds, so the load is one burst of 30 designs and not a steady stream. On four machines at 12 seconds a design the last pupil waits a minute and a half. One picture each in place of four, from a fast model, turns that into a few seconds, and is a better lesson: ask again in other words, and see what changes.

## Summary

Diffusion models learn to remove noise. Training adds a random amount of noise to a picture in one step and teaches the network to guess it, and generation starts from pure noise and cleans it in steps, because a single guess is the average of everything possible and looks like a blur. Large things are decided first and small things last, which explains what a low strength preserves, when an outline must arrive, and why fingers and counts go wrong.

A schedule sets how much of the picture survives at each level and must end in nothing. Deterministic solvers and straighter paths need 10 to 50 steps, a distilled pupil a handful. Guidance runs the network with and without the prompt and exaggerates the difference, which follows the prompt more closely at the price of variety and, if overdone, of natural colour.

Working in a compressed latent space makes it affordable and sets a ceiling on detail. Starting from a noised picture varies it, outlines hold a layout, masks edit parts of it, and adapters teach new styles and characters, best mixed with the model's own earlier work so that it does not forget.

Around the model sits a queue whose slowest twentieth matters more than its average, checks before and after, a full record of the settings and seed, and the finished file. The cost that counts is per card sold, with the idle machines included.

Rights and consent are decided before launch: whose pictures trained it, who appears in the results, what must not be copied, how the result is marked. Automatic scores catch breakage. Blind pairwise preferences, counted with an interval, and targeted fault checks decide what ships. And a generated picture may stand for a kind of thing, never for a particular one.
