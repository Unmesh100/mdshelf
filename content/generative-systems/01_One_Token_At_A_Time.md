# 01. One Token at a Time

A language model does one thing. Given some text, it says how likely each possible next piece is. Everything else, from poems to working code, comes from doing that over and over.

The hard part is hidden inside the model, but almost every practical question you will face comes back to the simple loop on the outside. Why did the answer cost so much? Why did it change when nothing changed? Why did it stop half-way through a sentence? Why did it state a bus time that does not exist? This chapter takes the loop apart: you will build a tokeniser and a tiny model that writes text, work through temperature and sampling with real numbers, read a model's confidence, budget a context window, and see where invented facts come from.

## The loop that writes text

A model does not write an answer. It writes one *token*, a short piece of text, and then it is asked again. Each turn of the loop has five steps:

1. Take all the text so far: your instructions, the question, and whatever the model has already written.
2. Run the model on it. Out comes one *score* for every token in its vocabulary. The raw scores are often called *logits*.
3. Turn the scores into probabilities.
4. Choose one token, using those probabilities and a few settings.
5. Add the chosen token to the text and go back to step 1, unless the token means "stop" or a length limit has been reached.

![The text so far goes into the model, which gives scores; the scores become odds; one token is chosen and added to the text, and the loop repeats until a stop token or a limit](01-generation-loop.svg)
<p align="center">Figure 1: Every token of an answer goes once around this loop</p>

Here is the loop in slow motion. A rider asks a bus company's assistant "When does the first 42 bus leave?" and the model answers "It leaves at 6:40." The probabilities are illustrative, but their shape is typical.

| Step | Text ends with | Three most likely next tokens | Chosen |
| --- | --- | --- | --- |
| 1 | `leave?` | `It` 0.41, `The` 0.33, `On` 0.09 | `It` |
| 2 | `It` | ` leaves` 0.62, ` departs` 0.21, ` is` 0.08 | ` leaves` |
| 3 | ` leaves` | ` at` 0.71, ` the` 0.12, ` from` 0.08 | ` at` |
| 4 | ` at` | ` 6` 0.38, ` 7` 0.25, ` 5` 0.11 | ` 6` |
| 5 | ` 6` | `:` 0.83, ` am` 0.09, `.` 0.03 | `:` |
| 6 | `:` | `40` 0.22, `30` 0.20, `15` 0.17 | `40` |
| 7 | `40` | `.` 0.74, ` am` 0.15, ` on` 0.04 | `.` |
| 8 | `.` | *stop* 0.88, ` It` 0.06, ` The` 0.03 | *stop* |

Look at steps 4 and 6. Grammar made "leaves at" nearly certain, but the two pieces that carry the actual information were close calls: " 6" had 0.38, and "40" beat "30" by two points. The answer reads just as confidently either way. This table is the whole story of invented facts in miniature, and we return to it at the end of the chapter.

Three more consequences follow straight from the loop.

**The model cannot go back.** Once " 6" is written, every later token is chosen to fit after it. A model that starts with "Yes" will tend to write reasons for yes. This is why Chapter 2, Prompts Are Interfaces, asks for reasoning *before* a verdict.

**Writing costs more than reading.** The model reads your whole prompt in one pass, but must write the answer one token at a time, because each token depends on the one before. A 2,000-token prompt may take half a second to read, and a 500-token answer ten seconds to write. Chapter 8, Fast Enough and Affordable, builds on this.

**Every answer is a sample.** Step 4 chose among several reasonable options. Run the same request again and the dice may fall differently, unless you tell the loop to always take the favourite.

## Tokens

Models do not read letters or words. Text is cut into *tokens*, which are common chunks of characters. A frequent word may be one token, and a rare one may be split into several. A model's *vocabulary* typically has tens of thousands to a couple of hundred thousand tokens, each with a number, and the model only ever sees the numbers.

Why not whole words? There are too many, new ones appear every day, and the model would be helpless with a word it never saw. Why not single characters? Then every answer would need four or five times as many trips around the loop. Chunks in between give the best of both: common words cost one step, and any rare word can still be spelled out from smaller pieces.

### How a tokeniser is learnt

The most common way to choose the chunks is *byte pair encoding*. Start with every word cut into single characters. Count which pair of neighbouring pieces appears most often across all the text, join that pair into one new piece everywhere, and repeat. Each join is called a *merge*, and the list of merges, in order, *is* the tokeniser.

Here is a tiny version run on a bakery's word list: "bake" 20 times, "baker" 8, "bakes" 6, "cake" 15, "cakes" 9, "bread" 12 and "breads" 3.

### Python
```python
from collections import Counter

def join_pair(pieces, pair):
    """Replace every neighbouring (a, b) in `pieces` with the single piece a + b."""
    joined, i = [], 0
    while i < len(pieces):
        if i + 1 < len(pieces) and (pieces[i], pieces[i + 1]) == pair:
            joined.append(pieces[i] + pieces[i + 1])
            i += 2
        else:
            joined.append(pieces[i])
            i += 1
    return tuple(joined)

def learn_merges(word_counts, rounds):
    """Byte pair encoding in miniature. word_counts: word -> how often it occurs.

    Each round finds the neighbouring pair of pieces seen most often in the
    whole collection and joins it everywhere. Returns the merges in order.
    """
    words = {tuple(word): count for word, count in word_counts.items()}
    merges = []
    for _ in range(rounds):
        pairs = Counter()
        for pieces, count in words.items():
            for pair in zip(pieces, pieces[1:]):
                pairs[pair] += count
        if not pairs:
            break
        best = min(pairs, key=lambda pair: (-pairs[pair], pair))
        merges.append(best)
        words = {join_pair(pieces, best): count for pieces, count in words.items()}
    return merges

def split_word(word, merges):
    """Cut a word into tokens by replaying the learnt merges in order."""
    pieces = tuple(word)
    for pair in merges:
        pieces = join_pair(pieces, pair)
    return list(pieces)
```

`learn_merges` keeps each word as a tuple of pieces together with how often it occurs, so "bake" seen 20 times contributes 20 to the count of each of its pairs. In each round it counts every neighbouring pair, picks the most frequent, and rewrites every word with that pair joined. When two pairs tie, it takes the one that sorts first, so the result never depends on dictionary order. `split_word` tokenises a new word by starting from single characters and replaying the merges in the same order.

In the first round, the pairs `a k` and `k e` both appear 58 times (20 + 8 + 6 + 15 + 9), more than anything else. The tie goes to `a k`. Eight rounds go like this:

| Round | Merge | Count | "bakes" becomes | "bread" becomes |
| --- | --- | --- | --- | --- |
| 1 | `a` + `k` | 58 | b · ak · e · s | b · r · e · a · d |
| 2 | `ak` + `e` | 58 | b · ake · s | b · r · e · a · d |
| 3 | `b` + `ake` | 34 | bake · s | b · r · e · a · d |
| 4 | `c` + `ake` | 24 | bake · s | b · r · e · a · d |
| 5 | `a` + `d` | 15 | bake · s | b · r · e · ad |
| 6 | `b` + `r` | 15 | bake · s | br · e · ad |
| 7 | `br` + `e` | 15 | bake · s | bre · ad |
| 8 | `bre` + `ad` | 15 | bake · s | bread |

![Four rows show the word bakers being joined step by step from single letters into the pieces bake, r and s](01-bpe-merges.svg)
<p align="center">Figure 2: Replaying the merges on "bakers", a word the tokeniser never saw</p>

After eight merges the common words are single tokens, and the plural "s" is its own piece. Words never in the list still work: "bakers" becomes `bake · r · s`, "brake" becomes `br · ake`, and "zebra" becomes `z · e · br · a`, four tokens for five letters, because nothing in a bakery taught the tokeniser about zebras. Single characters are always there to fall back on. Real tokenisers start from bytes rather than letters for the same reason, so that text in any script can be written down.

A real tokeniser differs in scale, not in kind. It learns from billions of words, runs tens of thousands of merges, and usually treats the space before a word as part of the token, so " leaves" and "leaves" are different tokens.

### What tokens mean for you

**Limits and prices are counted in tokens, not words.** For English prose, a rule of thumb is about four characters, or three quarters of a word, per token, so a 1,500-word handbook chapter is roughly 2,000 tokens. Code, tables, URLs and long numbers take more. When the number matters, for a bill or a limit, count with the tokeniser of the model you actually use; the rule of thumb can be out by 30% either way.

**The same sentence can take more tokens in one language than in another.** A tokeniser learns its merges from its training text. If that text was mostly English, English words became whole tokens and words in a less common script stayed in small pieces. A sentence in Bengali might take three times as many tokens as its English translation: three times the price, a third of the room in the context window, and slower answers. Measure tokens per message in each language before you set prices or limits.

**Questions about spelling are oddly hard.** Ask how many times "r" appears in "strawberry" and a model may get it wrong while writing a fluent essay about strawberries. It never saw the letters, only a token or two standing for the whole word. Reversing words, rhymes and anagrams are hard for the same reason.

**Numbers are split in odd places.** "123456" may become `123 · 456` in one model and `12 · 345 · 6` in another, so arithmetic on long numbers is unreliable. Hand sums to a calculator (Chapter 4, Models That Use Tools).

**Whitespace matters.** Because the space usually belongs to the *next* word's token, a prompt ending in a trailing space forces the model to continue with one of the rarer tokens that have no leading space. Strip trailing spaces, and be careful when you glue strings together.

## From scores to a choice

For the next position, the model gives every token a score. A higher score means "more likely to come next", but the scores themselves can be any real numbers: 2.0, -1.3, 7.8. The *softmax* function turns them into probabilities that are positive and add up to one. A setting called *temperature*, $T$, controls how sharp they are:

$$p_i = \frac{e^{z_i / T}}{\sum_j e^{z_j / T}}$$

Here $z_i$ is the score of token $i$. Dividing by $T$ before taking the exponential stretches the gaps between scores when $T$ is below 1, and squeezes them when it is above 1. A low temperature makes the favourite even more likely. A high one gives unusual tokens a chance. *Top-p* sampling then removes the long tail: keep the most likely tokens until their total reaches $p$, and choose among those.

### Python
```python
from math import exp

def next_token_odds(scores, temperature=1.0, top_p=1.0):
    """scores: token -> raw score. Returns the odds after both settings."""
    if temperature == 0:
        return {max(scores, key=scores.get): 1.0}
    highest = max(scores.values())
    weights = {t: exp((s - highest) / temperature) for t, s in scores.items()}
    total = sum(weights.values())
    kept, running = {}, 0.0
    for token, weight in sorted(weights.items(), key=lambda item: -item[1]):
        kept[token] = weight / total
        running += weight / total
        if running >= top_p:
            break
    return {token: odds / running for token, odds in kept.items()}
```

Subtracting the highest score first changes nothing in the result and avoids numbers too large to store. Every weight is multiplied by the same factor $e^{-z_{\max}/T}$, which cancels when you divide by the total; without it, a score of 5,000 would ask for $e^{5000}$, which no floating-point number can hold.

Temperature zero means "always take the favourite", so the function returns that one token with odds 1 rather than dividing by zero. Otherwise the loop walks through the weights from largest to smallest, adding each to `kept` until the running total reaches `top_p`, and finally divides by that total so the kept odds add up to one again.

### A worked example

Take the step after " at" in the bus example, simplified to three candidates: " seven" with score 2, " eight" with score 1 and " dawn" with score 0.

At $T = 1$ the weights are $e^0 = 1$, $e^{-1} = 0.368$ and $e^{-2} = 0.135$, which total 1.503. Dividing gives 0.665, 0.245 and 0.090.

At $T = 0.5$ the scores are effectively doubled to 4, 2 and 0. The weights become 1, $e^{-2} = 0.135$ and $e^{-4} = 0.018$, and the odds become 0.867, 0.117 and 0.016. The favourite has gone from two chances in three to nearly nine in ten.

At $T = 2$ the scores are effectively halved to 1, 0.5 and 0, and the odds become 0.506, 0.307 and 0.186. " dawn", which was a one-in-eleven outsider, is now nearly one in five.

![Three groups of bars show the odds of seven, eight and dawn at temperatures 0.5, 1 and 2; the bars even out as temperature rises](01-temperature-bars.svg)
<p align="center">Figure 3: The same three scores at three temperatures</p>

Now add top-p of 0.7. At $T = 1$, " seven" alone gives 0.665, short of 0.7, so " eight" is added and the total reaches 0.910. " dawn" is dropped, and the survivors are rescaled to 0.665 / 0.910 = 0.731 and 0.245 / 0.910 = 0.269. At $T = 0.5$, " seven" alone gives 0.867, which already passes 0.7, so it is the only token left. At $T = 2$, " seven" and " eight" together give 0.813, so they are kept, at 0.622 and 0.378.

Notice the order. Temperature changes the shape first, and top-p then cuts the tail of the *new* shape. A high temperature with a tight top-p is not the same as a low temperature.

### Other ways to cut the tail

Top-p is one of several filters with one aim: never let the model pick one of the thousands of nonsense tokens that each have a tiny probability but together add up to a real risk. If 99,900 tokens of a 100,000-token vocabulary each have one chance in a million, together they have about one chance in ten, and one bad token can derail everything after it.

*Top-k* keeps the $k$ highest-scoring tokens. *Min-p* keeps every token whose probability is at least a fixed fraction of the favourite's.

### Python
```python
def top_k_odds(scores, k, temperature=1.0):
    """Keep only the k highest-scoring tokens, then share the odds among them."""
    if k < 1:
        raise ValueError("k must be at least 1")
    best = sorted(scores, key=lambda token: (-scores[token], token))[:k]
    return next_token_odds({token: scores[token] for token in best}, temperature)

def min_p_odds(scores, min_p, temperature=1.0):
    """Keep the tokens that are at least `min_p` times as likely as the favourite."""
    odds = next_token_odds(scores, temperature)
    floor = min_p * max(odds.values())
    kept = {token: p for token, p in odds.items() if p >= floor}
    total = sum(kept.values())
    return {token: p / total for token, p in kept.items()}
```

The filters differ in how they react to the model's confidence. Compare two situations. In the first, the model is sure: after "seven o'", the token "clock" has 0.97 and nothing else has more than 0.01. In the second, it is torn: after "leaves at", it gives " seven" 0.436, " eight" 0.292, " half" 0.196, " dawn" 0.059, " Tuesday" 0.013 and " purple" 0.003.

| Filter | When the model is sure | When the model is torn | Weakness |
| --- | --- | --- | --- |
| Top-k, $k = 3$ | keeps "clock" and two 0.01 tokens | keeps seven, eight, half | A fixed count is too many when sure and may be too few when torn |
| Top-p, $p = 0.9$ | keeps only "clock" | keeps seven, eight, half (0.925) | Can let in a long tail when the odds are very flat |
| Min-p, 0.1 | keeps only "clock" | keeps seven, eight, half, dawn (floor 0.044) | Needs tuning alongside temperature |
| Greedy ($T = 0$) | "clock" | always " seven" | No variety; can loop |

Top-p and min-p adapt: one token when the model is sure, several when it is not. Top-k does not, so it is usually combined with another filter. Most services offer temperature and top-p; change one at a time.

### Drawing the token

Once you have the odds, choosing is one random draw. Lay the odds end to end along a line from 0 to 1, pick a random point, and see whose stretch it lands in.

### Python
```python
def pick_token(odds, rng):
    """Choose one token at random, each with its probability in `odds`."""
    if not odds:
        raise ValueError("there is nothing to choose from")
    point = rng.random() * sum(odds.values())
    running = 0.0
    for token, chance in odds.items():
        running += chance
        if point < running:
            return token
    return token  # rounding can leave `point` a hair above the last total
```

Multiplying by the sum, rather than assuming it is exactly 1, and the fallback on the last line both guard against rounding gaps at the end of the line. Passing in `rng`, a `random.Random` object, makes runs repeatable in tests: the same seed gives the same tokens.

### A whole model in miniature

You now have every piece of the loop except the model. The smallest possible model looks only at the previous token and scores each next token by how often it followed that one in some training text. It is called a *bigram* model, and it is enough to watch the loop run.

### Python
```python
from collections import Counter, defaultdict
from math import log

def count_next(sentences):
    """For each token, count the tokens that followed it. <s> starts, </s> ends."""
    follows = defaultdict(Counter)
    for sentence in sentences:
        tokens = ["<s>"] + sentence.split() + ["</s>"]
        for here, after in zip(tokens, tokens[1:]):
            follows[here][after] += 1
    return follows

def generate(follows, rng, temperature=1.0, top_p=1.0, limit=12):
    """Write one sentence, a token at a time, from the counts."""
    token, words = "<s>", []
    while len(words) < limit:
        options = follows.get(token)
        if not options:  # an empty model, or a token never seen with a follower
            break
        scores = {after: log(n) for after, n in options.items()}
        token = pick_token(next_token_odds(scores, temperature, top_p), rng)
        if token == "</s>":
            break
        words.append(token)
    return " ".join(words)
```

`count_next` adds start and end markers so the model learns how sentences begin and when they stop. The score of a next token is the logarithm of its count, deliberately: at temperature 1, softmax of $\log n_i$ gives $n_i / \sum_j n_j$, so the model reproduces exactly the frequencies it saw.

Train it on six sentences from the bus company's notices: "the bus leaves the depot at seven" (twice), "the bus leaves the depot at eight", "the bus waits at the station", "the night bus leaves at midnight" and "the depot opens at six". After "the", the counts are bus 4, depot 4, station 1 and night 1. After "at", they are seven 2, and one each for eight, the, midnight and six.

At temperature 1 it writes lines like "the night bus waits at seven" and "the depot opens at seven". Neither is in the training text; both are fluent, and both are unsupported. Each step was a likely next word given the previous word. This is invented fact in its purest form, and a large model does the same with far more context and polish.

At temperature 0 it writes "the bus leaves the bus leaves the bus leaves the bus leaves" until the limit stops it. After "leaves" the favourite is "the", after "the" it is "bus" (tied with "depot", and first), and after "bus" it is "leaves". Greedy decoding has found a cycle with no way out. Large models fall into milder versions, repeating a phrase or paragraph on long outputs at low temperature. *Repetition penalties*, which lower the score of tokens already used, and a modest temperature both help.

### Stopping

The loop ends in one of three ways, and your code should always find out which.

1. The model chose its *end-of-text* token. This is the normal finish.
2. The output matched a *stop sequence* you supplied, such as `</answer>`. The service stops there and usually does not include the sequence itself.
3. The answer reached the *maximum number of tokens* you allowed.

The third case is the dangerous one, because the text simply ends, mid-word if need be. Most services report a *finish reason* with each answer. If it says the length limit was hit, do not pass the answer to a JSON parser or show it as complete. Raise the limit, ask for less, or continue with a second request.

Even at temperature zero, do not promise identical answers. Small differences in how the hardware adds numbers can change a close decision. Floating-point addition is not exactly associative, the order of additions depends on how requests were grouped on the machine, and a difference in the sixth decimal place can flip a near tie. After one token differs, everything after it can differ too. If you need repeatable output, store it.

## How sure was it?

Many services return each chosen token's probability as a *log probability*, its natural logarithm. The probability of a whole answer is the product of its tokens' probabilities, which soon becomes too small to store; the sum of logarithms does not.

Suppose a four-token answer had probabilities 0.9, 0.6, 0.8 and 0.5. The whole answer had probability $0.9 \times 0.6 \times 0.8 \times 0.5 = 0.216$, and log probability $\ln 0.216 = -1.532$. Since every probability is at most 1, every log probability is at most 0, and closer to 0 means more confident.

Longer answers always score lower, since every extra token multiplies by something below 1. To compare answers of different lengths, use the average per token, or its friendlier form, the *perplexity*:

$$\text{perplexity} = \exp\left(-\frac{1}{n}\sum_{i=1}^{n} \ln p_i\right)$$

Perplexity reads as "how many equally likely choices the model was torn between, on average, at each step". For the four tokens above, the average is $-1.532 / 4 = -0.383$, and the perplexity is $e^{0.383} = 1.47$, about one and a half options. A perplexity of 1 means it was certain every time.

### Python
```python
from math import exp, log

def sequence_logprob(chances):
    """Log probability of a whole answer, from the probability of each token."""
    return sum(log(p) for p in chances)

def perplexity(chances):
    """How many equal choices the model was torn between, on average, per token."""
    if not chances:
        raise ValueError("an empty answer has no perplexity")
    return exp(-sequence_logprob(chances) / len(chances))
```

Log probabilities help in three ways. **Scoring fixed choices:** if a model labels a support message `refund`, `delay` or `other`, read the probability of each label rather than trusting one sampled answer; `delay` at 0.51 deserves a second look, at 0.98 probably not. **Finding the weak spot:** in the bus example, " 6" (0.38) and "40" (0.22) stand out from their neighbours, and highlighting such tokens points a reviewer to likely guesses. **Watching for change:** if the average drops after a prompt or model change, the model is less sure of itself on your traffic.

Treat these numbers as hints, not truth. A model can be confidently wrong, especially about a fact it has often seen stated wrongly. The later stages of training also tend to make probabilities more extreme, so 0.9 from a chat model does not mean "right nine times in ten". Before using probabilities as confidence, group your own labelled answers by stated probability and count how often each group was actually right.

## The context window

The maximum length a model can handle is its *context window*. It is measured in tokens and covers everything: instructions, documents, history *and* the answer being written. With an 8,000-token window and a 7,600-token prompt, the answer can have at most 400 tokens, whatever limit you set.

Why a limit at all? To choose each token, the model compares it with every earlier token, so work and memory grow with the length of the text. Windows keep growing, but every prompt token still costs money and time on every request, and facts buried in the middle of a very long context are often used less reliably than facts near the start or end. A bigger window is a convenience, not a reason to stop choosing what goes in.

So treat the window as a budget. Here is a plan for the bus company's assistant on a model with an 8,000-token window:

| Part | Tokens | Notes |
| --- | --- | --- |
| Instructions | 1,200 | Fixed; same for every request |
| Passages from the timetable and rules | 2,400 | Four passages of about 600 tokens (Chapter 3, Answers From Documents) |
| Reserved for the answer | 1,000 | Generous; most answers use 150 |
| Conversation history | 3,400 | Whatever is left: 8,000 − 1,200 − 2,400 − 1,000 |

History grows without limit, so it is the part you trim. The simplest rule keeps the newest turns that fit.

### Python
```python
def history_budget(window, instructions, passages, answer_reserve):
    """Tokens left for conversation history once everything else has its share."""
    left = window - instructions - passages - answer_reserve
    if left < 0:
        raise ValueError(f"over the window by {-left} tokens before any history")
    return left

def fit_history(turns, budget, count_tokens):
    """Keep the newest turns that fit in `budget`. Turns are oldest first."""
    kept, used = [], 0
    for turn in reversed(turns):
        cost = count_tokens(turn)
        if used + cost > budget:
            break
        kept.append(turn)
        used += cost
    return kept[::-1]

def rough_tokens(text):
    """A quick estimate for English prose: about four characters per token."""
    return -(-len(text) // 4)
```

`fit_history` walks backwards from the newest turn and stops at the first one that does not fit. It stops rather than skipping, on purpose: skipping a long turn to keep an older short one would leave a hole in the conversation. The result is reversed so it reads oldest first again. `rough_tokens` uses negative floor division to round up, since a budget should never be underestimated; use the real tokeniser when you can.

Trace it with six turns of 900, 450, 1,300, 600, 800 and 350 tokens, oldest first, and a budget of 3,400. Walking backwards: 350 (total 350), 800 (1,150), 600 (1,750), 1,300 (3,050). The next turn back has 450 tokens, and 3,050 + 450 = 3,500 is over the budget, so it stops. The model sees the last four turns, 3,050 tokens, and 350 tokens of the history budget go unused.

![A bar for an 8,000-token window is divided into instructions, passages, the four newest turns, a small unused gap and the answer reserve; the two oldest turns sit outside the bar](01-context-budget.svg)
<p align="center">Figure 4: The 8,000-token budget, with the two oldest turns dropped</p>

Dropping old turns loses information: if the rider gave their stop name in the first message, it is gone. Larger systems keep a running summary of older turns, written by the model, or store facts such as "home stop: Elm Road" separately and insert them every time. Both cost tokens, and summaries can distort details, so test them like any other part of the prompt.

## Where the ability comes from

A model is made in stages. First it reads a very large amount of text and learns to predict it, which teaches grammar, facts and patterns. Then it is shown examples of good answers to requests. Finally it is adjusted using judgements about which of two answers is better. The first stage gives knowledge, and the later ones give manners.

The first stage, *pre-training*, is the bigram model scaled up beyond recognition. The model is shown a passage, asked for its odds on each next token, and corrected. Its error is the *cross-entropy*: the average of $-\ln p$ over the tokens that actually came next. A true next token given probability 0.25 costs $-\ln 0.25 = 1.39$; one given 0.9 costs only 0.11. Training nudges every number in the model to lower the average cost over trillions of tokens. The exponential of that average is the perplexity from earlier, so "lower loss" and "less torn between choices" are the same thing.

To predict text well, a model must pick up grammar, facts ("the capital of Peru is" has one good continuation), patterns of reasoning and styles. None of it is stored as a list of facts; it is spread across the model's numbers, which is why the model cannot simply look a fact up. A model after pre-training alone, a *base model*, is a document continuer, not an assistant: give it "When does the first 42 bus leave?" and it may continue with three more questions, because on the web questions often come in lists.

| Stage | What it learns from | What it adds | What goes wrong without it |
| --- | --- | --- | --- |
| Pre-training | Huge amounts of ordinary text | Language, facts, patterns, styles | Nothing works at all |
| Instruction tuning | Tens of thousands of written requests with good answers | Following requests; the shape of a helpful reply | It continues your text instead of answering it |
| Preference tuning | Pairs of answers, with a judgement of which is better | Helpfulness, tone, refusing harmful requests | Answers are correct but rambling, rude or unsafe |

The later stages change behaviour much more than knowledge. People tend to prefer answers that sound confident and complete, which is part of why a model produces a smooth answer where "I don't know" would be more honest. Chapter 5, Teaching a Model Your Way, returns to this.

Pre-training text is collected up to some date, the *knowledge cutoff*, and the model knows nothing after it, including last month's timetable change. Anything that changes faster than models are retrained must be supplied in the prompt.

## Why it makes things up

The model produces *likely* text, and a wrong statement can be very likely. It has no separate store of facts to check. When it lacks the answer, a smooth guess is often the most probable continuation.

Go back to the table at the start. The first 42 bus really leaves at 5:55, but the model has never seen that timetable. It has seen thousands of others in which first buses leave around six, so " 6" is likely after "leaves at", and ":40" is a likely way to finish a time. Every step was reasonable; the result is precise, well-formed and false, and nothing in it shows that two steps were close calls.

Several mechanisms make this worse. **Rare facts are weakly learnt:** one bus route's timetable may have appeared a handful of times in training, or never, so the odds are shaped by similar facts about other places. **The pressure to answer:** the later training stages reward helpful-sounding answers, so unless the model was taught when to decline, an answer of the right shape beats a refusal. **Errors snowball:** once it has written "the depot closed in 2019", the most likely continuation is a consistent story about why. **Sources are invented the same way:** ask for references and you get text shaped like references, because the shape is easy to predict and the exact title of a real paper is not.

Lowering the temperature does not fix this. At temperature zero the model gives the most typical guess, every time. Temperature controls variety, not truth. What helps is changing the situation so that the true answer becomes the likely one.

| Remedy | How it helps | Where in this book |
| --- | --- | --- |
| Put the facts in the prompt | The answer can be copied from the text rather than recalled | Chapter 3, Answers From Documents |
| Let it look things up or calculate | The model asks a reliable system instead of guessing | Chapter 4, Models That Use Tools |
| Allow and reward "I don't know" | A refusal becomes a likely, acceptable continuation | Chapter 2, Prompts Are Interfaces |
| Check the output | Claims are compared with sources before anyone sees them | Chapter 7, Judging Open Answers |
| Ask several times and compare | Disagreement between samples signals a guess | This section |

The last remedy uses the loop's randomness as a tool. When the model knows something, different samples tend to agree on it. When it is guessing, the guesses scatter. Ask the same question five times at a normal temperature and measure the agreement.

### Python
```python
from collections import Counter

def agreement(answers):
    """The most common answer, ignoring case and outer spaces, and its share."""
    if not answers:
        raise ValueError("no answers to compare")
    counts = Counter(answer.strip().lower() for answer in answers)
    best, times = counts.most_common(1)[0]
    return best, times / len(answers)
```

Asked five times, a guessing model might say 6:40, 6:15, 6:40, 5:50 and 7:00. `agreement` returns ("6:40", 0.4), a weak majority and a clear signal not to state the answer as fact. It costs five answers instead of one, so use it where errors are expensive, or offline to find the questions your system tends to guess at. Compare the extracted fact, not whole sentences: `agreement` only lowers case and trims spaces, so "6:40" and "6.40" still count as different.

## Choosing settings for a product

| Task | Temperature | Top-p | Other settings | Reason |
| --- | --- | --- | --- | --- |
| Pulling fields from a form | 0 to 0.2 | default | Tight token limit; JSON schema | There is one right answer; variety only adds errors |
| Labelling messages | 0 | default | Read label probabilities | Same input should get the same label |
| Writing code | 0.2 | 0.95 | Stop sequence at end of block | Mostly one good way, with small room for alternatives |
| Chat assistant | 0.5 to 0.8 | 0.9 to 0.95 | Repetition penalty for long replies | Natural, varied phrasing; facts come from the prompt |
| Naming a new bus route | 0.9 to 1.2 | 0.95 | Ask for 20 names in one request | You want surprise, and you will pick by hand |

Two habits apply everywhere. Set the maximum tokens to fit the job, not the model's limit, to cap both cost and runaway loops. And store every setting, the prompt version and the model name with every answer, so that when something changes you can tell the model, the prompt and the dice apart.

## Common mistakes

| Mistake | What you see | Fix |
| --- | --- | --- |
| Budgeting in words, not tokens | Requests fail or cost more than planned, especially in other languages | Count with the model's own tokeniser; measure each language |
| High temperature for factual tasks | The same question gets different facts | Lower it, and supply the facts in the prompt |
| Expecting temperature 0 to be repeatable | Tests fail at random | Store outputs; compare meaning, not exact text |
| Ignoring the finish reason | Truncated JSON breaks the parser; answers end mid-sentence | Check it on every call; handle "length" explicitly |
| Trusting token probabilities as confidence | High-probability wrong answers slip through | Check how well probabilities match accuracy on your own data |
| Letting history grow until it hits the window | Errors after long chats; old turns crowd out documents | Give each part of the prompt a fixed budget |

## Interview questions

**Explain temperature to a product manager.** It controls how adventurous the model is when it picks each word: low means it nearly always takes the most likely word, high means it sometimes takes less likely ones. Low for answers that must be consistent, higher where variety is the point.

**Top-k or top-p?** Top-k keeps a fixed number of candidates; top-p keeps however many cover a fixed share of the probability, so it adapts to the model's confidence. I would use top-p (or min-p), leave top-k off or generous, and tune on a test set one setting at a time.

**The same question gave two different answers at temperature 0. Is that a bug?** Not necessarily. The scores can differ slightly between runs, depending on how requests are batched on the hardware, and a near tie can flip one token and everything after it. If the answers differ in substance, the model was torn on this question, which is worth fixing at the source: supply the fact, or constrain the format.


**How would you estimate the monthly token cost of a new feature?** Requests per month, times prompt and answer tokens per request, measured with the real tokeniser on real samples, times their prices (answer tokens usually cost several times more). Then add retries, multi-sample checks and a margin for long conversations, and measure each language separately.

**Why does a model invent facts, and what reduces it?** For a fact it never learnt, a plausible guess is more likely than an admission of ignorance, and lowering temperature only makes the guess consistent. Supplying the facts, giving it tools, explicitly allowing "I don't know" and checking answers against sources all help.


## Try it

1. Three tokens have scores 2, 1 and 0. What are their odds at temperature 1? What happens at 0.5?
2. Why might a model that writes well fail to count the letters in a word?
3. With scores 3, 1 and 0, which tokens survive top-p of 0.8 at temperature 1, and with what odds?
4. A support message in English averages 60 tokens. The same messages in another language average 170. Your plan assumed 100 tokens per message on average and half the traffic in each language. Is the budget right?
5. A conversation has turns of 500, 2,000, 300, 300 and 400 tokens, oldest first, and the history budget is 2,500. Which turns does `fit_history` keep? Would skipping be better here?

### Worked answers

1. At temperature 1 the odds are 0.665, 0.245 and 0.090, as computed in the worked example. At 0.5 the gaps double, giving 0.867, 0.117 and 0.016: the favourite becomes much stronger and the last token nearly disappears.
2. A word may be a single token, so its letters are never in front of the model; it must recall each token's spelling indirectly. Writing well needs only knowledge of which tokens follow which, and that it has.
3. The weights are 1, $e^{-2} = 0.135$ and $e^{-3} = 0.050$, total 1.185, so the odds are 0.844, 0.114 and 0.042. The first token alone reaches 0.844, which passes 0.8, so it is the only survivor, with odds 1.
4. No. The real average is $(60 + 170) / 2 = 115$ tokens per message, 15% over plan, and the messages in the second language cost nearly three times as much as the English ones. Budget each language separately.
5. Walking back: 400, 300, 300 (total 1,000), then 2,000 would make 3,000, over 2,500, so it keeps the last three turns. Skipping the long turn to keep the 500-token one would fit, but leaves a hole where the long turn was; if that held the rider's question, the answer would make no sense. Summarise a huge turn instead.

## Summary

A language model scores every possible next token, turns the scores into odds, picks one and repeats. Text is cut into tokens learnt from frequent chunks of characters, so costs, limits and speed are all measured in tokens, and they differ by language. Temperature reshapes the odds, top-p, top-k and min-p cut off the unlikely tail, and greedy decoding is consistent but can loop. Log probabilities and perplexity measure how torn the model was: a hint, not a guarantee. The context window is a budget shared by instructions, documents, history and the answer. Pre-training gives knowledge, and the later stages give manners, but none of it is a database. A model makes things up because plausible text and true text are different things, and the cures, in the chapters that follow, all work by making the true answer the plausible one.
