# 01. One Token at a Time

A language model does one thing. Given some text, it says how likely each possible next piece is. Everything else, from poems to working code, comes from doing that over and over.

The hard part is hidden inside the model, but almost every practical question you will face comes back to the simple loop on the outside. Why did the answer cost so much? Why did it change when nothing changed? Why did it stop half-way through a sentence? Why did it state a bus time that does not exist?

This chapter takes the loop apart and rebuilds each piece in plain Python. You will write a tokeniser and find out what it charges a language it seldom saw. You will build three small models: one that remembers a single word, one that remembers eight, and one that learns by itself to look something up in its prompt. You will use them to see where invented facts come from, and what it takes for a model to say "I don't know".

## How to read this chapter

Every listing runs as printed, with no libraries, and every result described as measured came from running it. The models are toys. They are small enough to understand completely, and the text says so wherever a large model behaves differently. When a table shows odds or answers that were written by hand to make a point, it is labelled illustrative. The bus company, the village hall and all the organisations near the end are invented, and so are their figures.

| Part | Sections | When to read it |
| --- | --- | --- |
| The loop | The loop, tokens, bytes, scores, filters, a model in miniature | First reading, in order |
| Inside the model | How far back to look, a model that learns to look back | First reading if you like to know how things work; otherwise a second |
| Whole texts | Likeliest text, repetition, masks, stopping, the same request twice, the whole engine | First reading for anyone who parses or streams a model's output |
| Trust | How sure was it, the context window, where the ability comes from, why it makes things up | First reading; the core of the chapter |
| Practice | Settings, three organisations, five printouts, four bad days, running it | Second reading, with your own product in mind |
| Testing yourself | A mock interview, questions, exercises with answers | The night before an interview, start here and follow what you cannot answer |

With half an hour, read "The loop that writes text", "What tokens mean for you", "When the tail takes over", "Stopping, and text that arrives in pieces" and "Why it makes things up".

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

Look at steps 4 and 6. Grammar made "leaves at" nearly certain, but the two pieces that carry the actual information were close calls: " 6" had 0.38, and "40" beat "30" by two points. The answer reads just as confidently either way. This table is the whole story of invented facts in miniature, and we return to it later.

Three more consequences follow straight from the loop.

**The model cannot go back.** Once " 6" is written, every later token is chosen to fit after it. A model that starts with "Yes" will tend to write reasons for yes. This is why Chapter 2, Prompts Are Interfaces, asks for reasoning *before* a verdict.

**Writing costs more than reading.** The model reads your whole prompt in one pass, but must write the answer one token at a time, because each token depends on the one before. A 2,000-token prompt may take half a second to read, and a 500-token answer ten seconds to write. Chapter 8, Fast Enough and Affordable, builds on this.

**Every answer is a sample.** Step 4 chose among several reasonable options. Run the same request again and the dice may fall differently, unless you tell the loop to always take the favourite.

### The loop as a function

The loop is short enough to write down completely. The model is passed in as a function, so the same loop will drive every model in this chapter.

```python
def write_answer(model, prompt, choose, limit, stop="<stop>"):
    """The whole loop. model(tokens) gives odds for the next token; choose(odds) picks one.

    Returns the tokens written and the reason the loop ended.
    """
    text, written = list(prompt), []
    while len(written) < limit:
        token = choose(model(text))
        if token == stop:
            return written, "stop"
        written.append(token)
        text.append(token)
    return written, "length"

BUS_STEPS = {   # the last token so far -> odds for the next one, copied from the table above
    "leave?": {"It": .41, "The": .33, "On": .09}, "It": {" leaves": .62, " departs": .21, " is": .08},
    " leaves": {" at": .71, " the": .12, " from": .08}, " at": {" 6": .38, " 7": .25, " 5": .11},
    " 6": {":": .83, " am": .09, ".": .03}, ":": {"40": .22, "30": .20, "15": .17},
    "40": {".": .74, " am": .15, " on": .04}, ".": {"<stop>": .88, " It": .06, " The": .03},
}

def favourite(odds):
    """Always take the likeliest token."""
    return max(odds, key=odds.get)
```

`BUS_STEPS` is a script rather than a model, and `lambda text: BUS_STEPS[text[-1]]` turns it into something the loop can call. With `favourite` and a limit of 20, the loop returns `It leaves at 6:40.` in seven tokens with the reason `"stop"`. With a limit of 5 it returns `It leaves at 6:` and the reason `"length"`.

Compare those two results as a caller would. Both are lists of tokens. Both came back without an error. One is an answer and the other is the front half of one, and the only thing that tells them apart is the second value. Real services return the same information under names such as *finish reason* or *stop reason*, and a surprising amount of this chapter is about what happens to people who do not read it.

## Tokens

Models do not read letters or words. Text is cut into *tokens*, which are common chunks of characters. A frequent word may be one token, and a rare one may be split into several. A model's *vocabulary* typically has tens of thousands to a couple of hundred thousand tokens, each with a number, and the model only ever sees the numbers.

Why not whole words? There are too many, new ones appear every day, and the model would be helpless with a word it never saw. Why not single characters? Then every answer would need four or five times as many trips around the loop. Chunks in between give the best of both: common words cost one step, and any rare word can still be spelled out from smaller pieces.

### How a tokeniser is learnt

The most common way to choose the chunks is *byte pair encoding*. Start with every word cut into single characters. Count which pair of neighbouring pieces appears most often across all the text, join that pair into one new piece everywhere, and repeat. Each join is called a *merge*, and the list of merges, in order, *is* the tokeniser.

Here is a tiny version run on a bakery's word list: "bake" 20 times, "baker" 8, "bakes" 6, "cake" 15, "cakes" 9, "bread" 12 and "breads" 3.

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

After eight merges the common words are single tokens, and the plural "s" is its own piece. Words never in the list still work: "bakers" becomes `bake · r · s`, "brake" becomes `br · ake`, and "zebra" becomes `z · e · br · a`, four tokens for five letters, because nothing in a bakery taught the tokeniser about zebras. Single characters are always there to fall back on.

A real tokeniser differs in scale, not in kind. It learns from an enormous amount of text, runs tens of thousands of merges, and usually treats the space before a word as part of the token, so " leaves" and "leaves" are different tokens. It also differs in where it starts, and that turns out to decide who pays what.

## Any script, starting from bytes

"zebra" could be spelled out because its letters were known. What about a letter the tokeniser has never met, such as λ or ब, or an emoji? A tokeniser that starts from characters needs an entry for every character in the world, and Unicode has over 150,000. The usual answer is to start one level lower. Computers already store text as *bytes*, numbers from 0 to 255, in the encoding called UTF-8. An unaccented English letter takes one byte. Greek letters take two, the letters and signs of Hindi three, and most emoji four. If the starting pieces are the 256 possible bytes, there is nothing that cannot be written down.

`join_pair` and `learn_merges` do not care whether the pieces are letters or bytes, so the whole step up is a few lines.

```python
import re

CHUNK = re.compile(r" ?[^\s.,:?!]+|[.,:?!]|\s+")      # a word with the space before it, or a mark

def single_bytes(text):
    """A text as a tuple of one-byte pieces, in UTF-8."""
    return tuple(bytes([number]) for number in text.encode("utf-8"))

class Tokeniser:
    """Text to numbers and back. Starts from the 256 bytes, so any text can be written."""
    def __init__(self, texts, rounds):
        words = Counter(single_bytes(chunk) for text in texts for chunk in CHUNK.findall(text))
        self.merges = learn_merges(words, rounds)
        self.rank = {pair: place for place, pair in enumerate(self.merges)}
        self.pieces = [bytes([number]) for number in range(256)] + [a + b for a, b in self.merges]
        self.number = {piece: number for number, piece in enumerate(self.pieces)}

    def split(self, text):
        """The tokens of `text` as byte strings: always join the pair that was learnt first."""
        result = []
        for chunk in CHUNK.findall(text):
            pieces = single_bytes(chunk)
            while known := [pair for pair in zip(pieces, pieces[1:]) if pair in self.rank]:
                pieces = join_pair(pieces, min(known, key=self.rank.get))
            result += pieces
        return result

    def encode(self, text):
        return [self.number[piece] for piece in self.split(text)]

    def decode(self, numbers):
        return b"".join(self.pieces[number] for number in numbers).decode("utf-8", errors="replace")
```

`split` does not replay every merge as `split_word` did. It looks at the pairs that are present and joins the one learnt earliest, until no known pair is left. The result is the same, and with 50,000 merges and a five-letter word it is thousands of times less work. `encode` gives the numbers a model would see, and `decode` turns numbers back into text.

### What it costs to be the minority

A tokeniser spends its merges on whatever its training text contained most of. To see who loses, take the same 144 bus notices in three languages: "the bus leaves from the harbour at seven" and so on.

```python
import random

PLACES = {"English": "harbour school hospital museum park theatre".split(),
          "Greek": "λιμάνι σχολείο νοσοκομείο μουσείο πάρκο θέατρο".split(),
          "Hindi": "बंदरगाह स्कूल अस्पताल संग्रहालय पार्क थिएटर".split()}
HOURS = {"English": "six seven eight nine ten eleven".split(),
         "Greek": "έξι επτά οκτώ εννέα δέκα έντεκα".split(),
         "Hindi": "छह सात आठ नौ दस ग्यारह".split()}
FORMS = {"English": ["the bus leaves from the {p} at {h}", "the first bus to the {p} is at {h}",
                     "please wait at the {p} until {h}", "no bus stops at the {p} after {h}"],
         "Greek": ["το λεωφορείο φεύγει από το {p} στις {h}", "το πρώτο λεωφορείο για το {p} είναι στις {h}",
                   "παρακαλώ περιμένετε στο {p} μέχρι τις {h}", "κανένα λεωφορείο δεν σταματά στο {p} μετά τις {h}"],
         "Hindi": ["बस {p} से {h} बजे चलती है", "{p} के लिए पहली बस {h} बजे है",
                   "कृपया {p} पर {h} बजे तक प्रतीक्षा करें", "{h} बजे के बाद कोई बस {p} पर नहीं रुकती"]}

def notices(language):
    """The same 144 bus notices, in one language."""
    return [form.format(p=place, h=hour) for form in FORMS[language]
            for place in PLACES[language] for hour in HOURS[language]]

def tokens_each(tokeniser, language):
    """Average tokens in one notice."""
    texts = notices(language)
    return sum(len(tokeniser.encode(text)) for text in texts) / len(texts)

def tokeniser_for(language, share, rng, size=1000, rounds=80):
    """Learn from `size` notices, a `share` of them in `language` and the rest in English."""
    other = round(size * share)
    texts = rng.choices(notices("English"), k=size - other) + rng.choices(notices(language), k=other)
    return Tokeniser(texts, rounds)
```

An average notice is 38 characters in English, 48 in Greek and 36 in Hindi, so on paper the three are much alike. In bytes they are 38, 90 and 93. Now teach the tokeniser 80 merges from 1,000 notices, change how many of those are not in English, and count the tokens in an average notice:

| Share of training text in the other language | English notice | Greek notice | English notice | Hindi notice |
| --- | --- | --- | --- | --- |
| none | 10.5 | 89.6 | 10.5 | 93.2 |
| 5% | 11.2 | 72.4 | 11.0 | 57.3 |
| 20% | 14.5 | 42.8 | 13.8 | 35.2 |
| 50% | 23.1 | 25.9 | 23.1 | 21.1 |
| 100% | 37.9 | 20.9 | 37.9 | 16.0 |

![Two pairs of curves against the share of the training text in the other language. Greek falls from 90 tokens to 21 and Hindi from 93 to 16, while English rises from 10 to 38; the curves cross near one half](01-language-share.svg)
<p align="center">Figure 3: The same notices, dearer or cheaper according to what the tokeniser read</p>

The first row is a tokeniser that has never seen Greek. It works, since every Greek sentence can be spelled in bytes, and each sentence costs as many tokens as it has bytes: more than eight times the English one. At a twentieth of the training text, Greek still costs over six times as much. Equal treatment arrives only at about equal shares, and then English has become twice as dear as it was. A vocabulary has a fixed size, so every merge given to one language is taken from another.

Real vocabularies are a thousand times larger and the effect is milder, but it is the same effect. A study published in 2023 ran the same texts, translated, through 17 tokenisers, and found that some languages needed up to 15 times as many tokens as others. Newer models use larger vocabularies and give other languages a bigger share, so the gap has been closing. It has not closed, and no price list mentions it. The only way to know what your readers' languages cost is to count.

The bytes leave one more trace. In the 5% tokeniser, the Greek letter ο is a token of its own, because it is common. The letter λ is split between two tokens, and neither of them can be printed alone. Remember that when we come to showing text as it arrives.

## What tokens mean for you

**Limits and prices are counted in tokens, not words.** For English prose, a rule of thumb is about four characters, or three quarters of a word, per token, so a 1,500-word handbook chapter is roughly 2,000 tokens. Code, tables, URLs and long numbers take more. When the number matters, for a bill or a limit, count with the tokeniser of the model you actually use; the rule of thumb can be out by 30% either way, and a new version of a model may come with a new tokeniser and a different count for the same text.

**The same sentence costs more in some languages.** A sentence in Bengali might take three times as many tokens as its English translation: three times the price, a third of the room in the context window, and slower answers. Measure tokens per message in each language before you set prices or limits.

**Questions about spelling are oddly hard.** Ask how many times "r" appears in "strawberry" and a model may get it wrong while writing a fluent essay about strawberries. It never saw the letters, only a token or two standing for the whole word. Reversing words, rhymes and anagrams are hard for the same reason. If your product needs letters counted, count them in code.

### Gluing texts together

A prompt is usually assembled from pieces: a template, a document, a question. The tokens of the whole are not always the tokens of the parts laid end to end.

```python
def joins_cleanly(tokeniser, left, right):
    """Does gluing the texts give the same tokens as gluing the token lists?"""
    return tokeniser.split(left + right) == tokeniser.split(left) + tokeniser.split(right)
```

Learn 95 merges from the English notices and try it. "the bus leaves at" and " seven", with the space on the second piece, join cleanly: the result is `the · bus · leaves · at · seven`, where each word after the first carries its space. "the bus leaves at " and "seven", with the space on the first, do not. The left side alone ends in a token that is a bare space, and "seven" without a space in front was never common enough to be learnt, so it falls apart into `s · e · ven`.

The strings look identical when printed. To the model, the second is a strange text in which a space stands by itself, which almost never happened in training. A prompt that ends in a trailing space asks the model to go on from that strange place, with one of the rarer tokens that have no leading space. Quality drops, no error is raised, and nobody can see why. So strip the space at the end of every prompt, and test `joins_cleanly` at the seams of any template you assemble yourself. Chat services insert their own markers between messages, which protects those seams, but not the ones inside your message.

### Digits

Numbers are split in odd places. Many tokenisers allow up to three digits in one token and cut from the left, as they read:

```python
def digit_groups(number, size=3, from_right=False):
    """Cut a run of digits into groups, starting at either end."""
    first = len(number) % size if from_right else 0
    edges = [0] + list(range(first or size, len(number), size)) + [len(number)]
    return [number[a:b] for a, b in zip(edges, edges[1:])]
```

Add 1,234,567 and 89,012 the way you learnt at school, and you line up the units. Cut from the left, the two numbers become `123 · 456 · 7` and `890 · 12`. The last pieces are 7 units and 12 units, and before them stand 456 *tens* and 890 *hundreds*. Nothing in one number lines up with anything in the other. Cut from the right, they are `1 · 234 · 567` and `89 · 012`: thousands under thousands, units under units. That is what the commas in printed numbers have always been for. In a study from 2024, a model that tokenised from the left got 76% of its additions right; writing the same numbers with commas, which forces the cuts to fall every three digits from the right, raised that to 98%.

So if a model must read long numbers, write them with separators, and if it must do sums, hand them to a calculator (Chapter 4, Models That Use Tools). References are worse than sums, because a wrong digit has no neighbours to disagree with it. An account number, a grid reference or a part code that the model copies into its answer should be compared with the original by your own code, every time.

### The shape around the data

When a model writes data, or reads it, you pay for the packaging as well. Here are the same 20 departures in three shapes.

```python
import json

def departures_as(shape, rows):
    """The same departures in three shapes. rows: (route, destination, time, stand)."""
    if shape == "spelled out":
        names = ("route_number", "destination_name", "departure_time", "stand_number")
        return json.dumps([dict(zip(names, row)) for row in rows], indent=2)
    if shape == "short names":
        return json.dumps([dict(zip("rdts", row)) for row in rows], separators=(",", ":"))
    return "\n".join(["route,destination,time,stand"] + [",".join(map(str, row)) for row in rows])
```

| Shape | Characters | Share that is data |
| --- | --- | --- |
| JSON, full names, indented | 2,409 | 12% |
| JSON, one-letter names, no spaces | 808 | 36% |
| One line per departure, names once at the top | 395 | 73% |

Characters are not tokens, and a tokeniser packs runs of spaces and familiar punctuation well, so measure the ratio with your own before you act on it. It will not come out at six to one, but it will not come out even. In a prompt this is worth fixing where a table is long and sent with every request. In an *answer* it matters more, since written tokens are dearer and slower, and a user watches them arrive.

The shortest shape is not always the best. One-letter names save tokens by throwing away meaning, and a model does use names: `departure_time` tells it what belongs there and `d` does not. The third shape keeps the names and says them once. It has its own weakness. In row 60, nothing nearby reminds the model which column it is in, so with many columns, or cells that may be empty, repeating the names buys accuracy. A good compromise is to let the model write the compact lines and have your code turn them into whatever the next program wants.

### Special markers

Besides the learnt pieces, every vocabulary has a few tokens that stand for no text at all: "the document ends here", "the assistant's turn begins". The end-of-text marker is what lets the loop stop. These are the joints of the machinery, and they must not be forgeable. If a customer types the characters `<|end|>` into a form, your tokeniser should produce ordinary tokens for the seven characters and never the marker itself. Hosted services take care of this. If you run a model yourself, find out what your library does with such text, because some turn it into the real marker unless told not to, and then a stranger's message can end your prompt early and begin another. Chapter 9, Keeping People Safe, treats the wider problem of strangers' words in prompts.

A last oddity comes from tokenisers and models being trained separately, on different text. A string that was common in the first and nearly absent from the second gets a token about which the model learnt nothing. Researchers call these *under-trained* or *glitch* tokens, and prompts that contain one can produce bizarre replies. If one particular user name or product code derails an otherwise healthy system, try it with a space in the middle before you suspect your prompt.

## From scores to a choice

For the next position, the model gives every token a score. A higher score means "more likely to come next", but the scores themselves can be any real numbers: 2.0, -1.3, 7.8. The *softmax* function turns them into probabilities that are positive and add up to one. A setting called *temperature*, $T$, controls how sharp they are:

$$p_i = \frac{e^{z_i / T}}{\sum_j e^{z_j / T}}$$

Here $z_i$ is the score of token $i$. Dividing by $T$ before taking the exponential stretches the gaps between scores when $T$ is below 1, and squeezes them when it is above 1. A low temperature makes the favourite even more likely. A high one gives unusual tokens a chance. *Top-p* sampling then removes the long tail: keep the most likely tokens until their total reaches $p$, and choose among those.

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
<p align="center">Figure 4: The same three scores at three temperatures</p>

Now add top-p of 0.7. At $T = 1$, " seven" alone gives 0.665, short of 0.7, so " eight" is added and the total reaches 0.910. " dawn" is dropped, and the survivors are rescaled to 0.665 / 0.910 = 0.731 and 0.245 / 0.910 = 0.269. At $T = 0.5$, " seven" alone gives 0.867, which already passes 0.7, so it is the only token left. At $T = 2$, " seven" and " eight" together give 0.813, so they are kept, at 0.622 and 0.378.

### Other ways to cut the tail

Top-p is one of several filters with one aim: never let the model pick one of the thousands of nonsense tokens that each have a tiny probability but together add up to a real risk.

*Top-k* keeps the $k$ highest-scoring tokens. *Min-p* keeps every token whose probability is at least a fixed fraction of the favourite's.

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

The filters differ in how they react to the model's confidence. Compare two situations, with illustrative odds. In the first, the model is sure: after "seven o'", the token "clock" has 0.97 and nothing else has more than 0.01. In the second, it is torn: after "leaves at", it gives " seven" 0.436, " eight" 0.292, " half" 0.196, " dawn" 0.059, " Tuesday" 0.013 and " purple" 0.003.

| Filter | When the model is sure | When the model is torn | Weakness |
| --- | --- | --- | --- |
| Top-k, $k = 3$ | keeps "clock" and two 0.01 tokens | keeps seven, eight, half | A fixed count is too many when sure and may be too few when torn |
| Top-p, $p = 0.9$ | keeps only "clock" | keeps seven, eight, half (0.925) | Can let in a long tail when the odds are very flat |
| Min-p, 0.1 | keeps only "clock" | keeps seven, eight, half, dawn (floor 0.044) | Needs tuning alongside temperature |
| Greedy ($T = 0$) | "clock" | always " seven" | No variety; can loop |

Top-p and min-p adapt: one token when the model is sure, several when it is not. Top-k does not, so it is usually combined with another filter.

### Drawing the token

Once you have the odds, choosing is one random draw. Lay the odds end to end along a line from 0 to 1, pick a random point, and see whose stretch it lands in.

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

## When the tail takes over

Three candidates make a tidy example and hide the real danger, which is that a vocabulary holds a hundred thousand tokens and nearly all of them are wrong. Each one is hopeless alone. How much do they matter together?

Build a vocabulary with eight sensible tokens, scoring from 14 down to 10.5, and 50,000 senseless ones scoring around zero. The favourite is over a million times as likely as a typical piece of junk.

```python
def long_tail_scores(rng, sensible=8, junk=50_000, lead=14.0):
    """A made-up vocabulary: a few sensible tokens, then thousands that make no sense here."""
    scores = {f"good{i}": lead - i / 2 for i in range(sensible)}
    return scores | {f"junk{i}": rng.gauss(0, 1) for i in range(junk)}

def junk_share(odds):
    """How much of the total chance belongs to tokens that make no sense."""
    return sum(p for token, p in odds.items() if token.startswith("junk"))

def slip_chance(tail, tokens):
    """The chance of at least one draw from a tail of total odds `tail` in so many tokens."""
    return 1 - (1 - tail) ** tokens
```

At temperature 1 the junk holds 2.7% of the total. That sounds safe for one token. But an answer is hundreds of draws, and `slip_chance(0.027, 200)` is 0.996: a 200-token answer is almost certain to contain at least one senseless token, and the model must then write on as if it had meant it. This is why nearly every system that samples also filters.

| Odds in the tail | 20 tokens | 100 tokens | 500 tokens | 2,000 tokens |
| --- | --- | --- | --- | --- |
| 1% | 18% | 63% | 99% | 100% |
| 0.1% | 2% | 10% | 39% | 86% |
| 0.01% | 0.2% | 1% | 5% | 18% |

Now raise the temperature. The scores of the eight good tokens shrink towards zero, and there are only eight of them. The junk was at zero already and there are 50,000 of it.

| Temperature | Junk, no filter | Temperature, then top-p 0.95 | Top-p 0.95, then temperature | Temperature, then min-p 0.05 |
| --- | --- | --- | --- | --- |
| 0.8 | 0.1% | 0% | 0% | 0% |
| 1.0 | 2.7% | 0% | 0% | 0% |
| 1.1 | 7.8% | 3.0% | 0% | 0% |
| 1.2 | 17.8% | 13.4% | 0% | 0% |
| 1.3 | 32.3% | 28.7% | 0% | 0% |
| 1.5 | 62.9% | 60.9% | 0% | 0% |

![A curve of the share of junk against temperature stays near zero until 1, then climbs steeply to 93 percent at 2. The curve for temperature followed by top-p follows it closely from 1.1. The curve for top-p followed by temperature stays at zero](01-tail-takes-over.svg)
<p align="center">Figure 5: A little extra temperature is harmless until, quite suddenly, it is not</p>

Two things in this table surprise people. The first is how sudden the change is. Between 0.8 and 1.0 nothing much happens; between 1.0 and 1.5 the model goes from fluent to babbling. If you have ever turned a temperature up by 0.2 and received nonsense, this is the cliff you walked over, and where it stands differs from model to model.

The second is the third column. Top-p was supposed to remove the tail, and at 1.3 it hardly helps. It keeps tokens until they hold 95% of the total, and once the junk itself holds a third of the total, reaching 95% means letting most of it in. The filter was asked to cut the tail after the temperature had already fed it.

### The order is a setting too

The fourth column uses the same two numbers in the other order: cut first, using the model's own odds, and only then flatten what is left.

```python
def temperature_last(scores, temperature, top_p):
    """The same two settings in the other order: cut the tail first, then change the shape."""
    kept = next_token_odds(scores, 1.0, top_p)
    return next_token_odds({token: scores[token] for token in kept}, temperature)
```

This is not a theoretical choice. At the time of writing, the widely used open-source library Transformers applies temperature first and the filters after it. The equally popular llama.cpp puts temperature last in its default order, and lets you change the order. The same model with "temperature 1.3, top-p 0.95" is a different writer in the two programs. When you move between engines, compare odds on a few fixed prompts, not settings. When you read that somebody recommends a temperature of 1.5, ask what they ran it on.

Below temperature 1 the order hardly matters, because there is no tail left to argue about. Change one setting at a time, and if you want adventurous text, reach for min-p or a filter applied first before you reach for a higher temperature.

Finally, check that you have these dials at all. Several current hosted models, mostly those that think at length before answering, return an error if you send a temperature or a top-p other than the default. For them the choice has been made by the provider, and variety must be asked for in the prompt. The loop underneath is the same, and so is everything else in this chapter.

## A whole model in miniature

You now have every piece of the loop except the model. The smallest possible model looks only at the previous token and scores each next token by how often it followed that one in some training text. It is called a *bigram* model, and it is enough to watch the loop run.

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

At temperature 0 it writes "the bus leaves the bus leaves the bus leaves the bus leaves" until the limit stops it. After "leaves" the favourite is "the", after "the" it is "bus" (tied with "depot", and first), and after "bus" it is "leaves". Greedy decoding has found a cycle with no way out. Large models fall into milder versions, repeating a phrase or paragraph on long outputs at low temperature.

Two faults, then: it forgets everything but one word, and it cannot tell what is so from what sounds right. The next two sections work on the first. The second takes the rest of the chapter.

## How far back should a model look?

The obvious repair is a longer memory. Predict from the last two words, or the last eight. To see what that buys, we need text whose true uncertainty is known, so that we can say how close a model has come to perfect. Real text does not offer that. A made-up notice board in a village hall does.

```python
GROUPS = [   # who meets, their usual room, day and time in the village hall
    ("choir", "chapel", "Tuesday", "seven"), ("band", "barn", "Friday", "eight"),
    ("chess club", "library", "Monday", "six"), ("quilt circle", "studio", "Tuesday", "two"),
    ("film society", "barn", "Friday", "seven"), ("toddler group", "chapel", "Monday", "ten"),
    ("bell team", "tower", "Thursday", "seven"), ("seed swap", "studio", "Saturday", "ten"),
    ("history society", "library", "Thursday", "two"), ("yoga class", "studio", "Monday", "eight"),
    ("drama club", "barn", "Saturday", "two"), ("bee club", "tower", "Friday", "six"),
]
OPENINGS = {"the": .6, "this week the": .2, "as usual the": .2}
VERBS = {"meets": .5, "gathers": .3, "is": .2}
STEADY = 0.9        # how often a group keeps to its usual room, day and time

def hall_notice(rng):
    """One made-up notice. Everything about it is a known random choice."""
    group, *usual = rng.choice(GROUPS)
    room, day, hour = (own if rng.random() < STEADY else rng.choice([g[i] for g in GROUPS])
                       for i, own in enumerate(usual, 1))
    opening = pick_token(OPENINGS, rng)
    verb = pick_token(VERBS, rng)
    return f"{opening} {group} {verb} in the {room} on {day} at {hour}"

def hall_floor():
    """The best perplexity any model could reach on these notices, worked out exactly."""
    nats = lambda odds: -sum(p * log(p) for p in odds if p)
    total = log(len(GROUPS)) + nats(OPENINGS.values()) + nats(VERBS.values())
    length = sum(p * len(words.split()) for words, p in OPENINGS.items())
    for group in GROUPS:
        length += (len(group[0].split()) + 8 + 1) / len(GROUPS)       # eight other words and the end
        for i in (1, 2, 3):
            shares = Counter(g[i] for g in GROUPS)
            odds = [(1 - STEADY) * n / len(GROUPS) + STEADY * (value == group[i]) for value, n in shares.items()]
            total += nats(odds) / len(GROUPS)
    return exp(total / length)
```

A typical notice reads "this week the choir meets in the chapel on Tuesday at seven". Nine times in ten a group is in its usual room, on its usual day, at its usual time. The rest is chance, and `hall_floor` adds up how much chance there is. The answer comes out as a *perplexity*, which the section "How sure was it?" defines properly. For now read it as the number of equally likely words a model is torn between at each step. For these notices the floor is 1.56. A perfect model would still hesitate that much, because the hall really is that unpredictable.

Here is a model with an adjustable memory.

```python
class ReachModel:
    """Predicts the next word from the last `reach` words, leaning on shorter memories when unsure."""
    def __init__(self, sentences, reach, lean=1.0):
        self.reach, self.lean, self.after = reach, lean, defaultdict(Counter)
        self.words = {"</s>"}
        for sentence in sentences:
            tokens = ["<s>"] + sentence.split() + ["</s>"]
            self.words |= set(tokens[1:])
            for place in range(1, len(tokens)):
                for back in range(min(reach, place) + 1):
                    self.after[tuple(tokens[place - back:place])][tokens[place]] += 1

    def chance(self, context, word):
        """The odds of `word` after `context`: its count there, mixed with what a shorter memory says."""
        odds = 1 / (len(self.words) + 1)            # a little is kept for words never seen
        for back in range(min(self.reach, len(context)) + 1):
            seen = self.after.get(tuple(context[len(context) - back:]))
            if not seen:
                break
            total = seen.total()
            odds = (seen[word] + self.lean * odds) / (total + self.lean)
        return odds

    def torn(self, sentences):
        """Perplexity over a set of sentences."""
        chances = []
        for sentence in sentences:
            tokens = ["<s>"] + sentence.split() + ["</s>"]
            chances += [self.chance(tokens[:i], tokens[i]) for i in range(1, len(tokens))]
        return exp(-sum(log(p) for p in chances) / len(chances))
```

`chance` starts from the shortest memory, plain word frequency, and works its way to the longest. At each length it mixes the counts it finds there with the estimate from one word less. If a context was seen a hundred times, its own counts win; if it was seen once, the shorter memory still has half the say; if it was never seen, the loop stops and the shorter memory decides alone. Trained on different amounts of text and tested on 3,000 fresh notices:

| Words remembered | 20 notices read | 100 | 500 | 2,500 | 10,000 |
| --- | --- | --- | --- | --- | --- |
| 0 | 31.0 | 28.1 | 27.8 | 27.7 | 27.7 |
| 1 | 3.80 | 2.48 | 2.35 | 2.32 | 2.32 |
| 2 | 3.33 | 2.14 | 1.97 | 1.95 | 1.95 |
| 4 | 3.91 | 2.13 | 1.82 | 1.75 | 1.74 |
| 6 | 4.00 | 2.17 | 1.81 | 1.66 | 1.62 |
| 8 | 4.02 | 2.22 | 1.90 | 1.69 | 1.59 |

![Curves of perplexity against words remembered, one for each amount of training text. With 20 notices the best is two words and more memory makes it worse. With 10,000 notices the curve keeps falling, with steps at four, six and eight words, almost to the dashed floor at 1.56](01-reach.svg)
<p align="center">Figure 6: More memory helps only a model that has read enough to use it</p>

Read down the last column. Each drop has a reason you can point to. The room depends on the group, whose name stands four words before it, so a memory of four finds it. The day is six words from the name and the hour eight. A model with a memory of two is not badly trained; it is unable to know, whatever it reads.

Now read down the first column. With only 20 notices, a longer memory makes things *worse*. After "the choir meets in the chapel on" the model has perhaps one example to go by, and believes it. This is the bind that held language models back for decades. There are too many long contexts. With 46 words in the vocabulary there are some twenty trillion possible contexts of eight words, and nearly every one that turns up is new. Counting whole contexts cannot scale to a paragraph, let alone a book.

The way out is to stop matching the whole context and to learn which *parts* of it matter. To predict the day, you need the group's name and hardly anything else. A model that could pick out that one word, however far back, would need neither trillions of counts nor a fixed memory.

## A model that learns to look back

That picking out is called *attention*, and it is what lets a large model use the timetable you pasted into its prompt. It is also simple enough to do by hand.

Each earlier position offers two lists of numbers: a *key*, which says what it is about, and a *value*, which says what it has to give. The position that is being written forms a *query*, which says what it is looking for. Multiply the query with each key, number by number, and add up: a large total means a good match. Turn those totals into shares with the same softmax as before. Then blend the values in those shares.

```python
from math import sqrt

def attend(query, keys, values):
    """Compare one query with every key; return the shares and the blend of the values."""
    scores = {place: sum(q * k for q, k in zip(query, key)) / sqrt(len(query))
              for place, key in enumerate(keys)}
    odds = next_token_odds(scores)
    shares = [odds.get(place, 0.0) for place in range(len(keys))]
    blend = [sum(share * value[d] for share, value in zip(shares, values)) for d in range(len(values[0]))]
    return shares, blend
```

Take a query $(2, 1)$ and three positions with keys $(0, 2)$, $(2, 1)$ and $(1, -1)$. The products are $0 + 2 = 2$, $4 + 1 = 5$ and $2 - 1 = 1$. Divide by $\sqrt{2}$, because the vectors have two numbers each, and you get 1.41, 3.54 and 0.71. Without the division, longer vectors would give larger totals and ever sharper shares, whatever the match. Softmax turns the three into shares of 0.10, 0.85 and 0.05. The second position matches, so the blend is mostly the second value. Nothing here says "take the second one". If the same key stood at position 900, it would get the same score.

Who decides what the queries, keys and values are? Training does. The next model proves it. Its prompts are little timetables: five routes, each followed by a time, and then the number of one route. It should answer with that route's time. The routes are numbered 0 to 11 and there are twelve possible times. Every prompt pairs them *afresh*, so there is no fact to memorise. Route 7 leaves at a different time in every example, and the only way to do better than guessing is to look.

```python
class LookupModel:
    """One attention step that must learn to find 'route, time' pairs in its prompt.

    Every route and time starts as random numbers. Nothing tells the model to look back.
    """
    def __init__(self, routes, times, size, rng):
        table = lambda count: [[rng.gauss(0, 0.5) for _ in range(size)] for _ in range(count)]
        self.ask, self.key = table(routes), table(routes)       # a route when asked for, and when listed
        self.value, self.out = table(times), table(times)       # a time when listed, and when written

    def forward(self, pairs, asked):
        shares, blend = attend(self.ask[asked], [self.key[r] for r, _ in pairs], [self.value[t] for _, t in pairs])
        odds = next_token_odds({t: sum(a * b for a, b in zip(row, blend)) for t, row in enumerate(self.out)})
        return shares, blend, odds

    def learn(self, pairs, asked, answer, rate):
        """One step of gradient descent on -log(odds of the right time). Returns that loss."""
        shares, blend, odds = self.forward(pairs, asked)
        size, root = len(blend), sqrt(len(blend))
        errors = [odds.get(t, 0.0) - (t == answer) for t in range(len(self.out))]
        pull = [sum(e * row[d] for e, row in zip(errors, self.out)) for d in range(size)]
        toward = [sum(p * v for p, v in zip(pull, self.value[t])) for _, t in pairs]
        middle = sum(s * w for s, w in zip(shares, toward))
        query, asked_change = self.ask[asked], [0.0] * size
        for (route, time), share, w in zip(pairs, shares, toward):
            slope = share * (w - middle) / root               # how the loss moves with this score
            key, value = self.key[route], self.value[time]
            for d in range(size):
                asked_change[d] += slope * key[d]
                key[d] -= rate * slope * query[d]
                value[d] -= rate * share * pull[d]
        for d in range(size):
            query[d] -= rate * asked_change[d]
        for e, row in zip(errors, self.out):
            for d in range(size):
                row[d] -= rate * e * blend[d]
        return -log(odds.get(answer, 1e-12))

def shuffled_timetable(routes, times, rows, rng):
    """A prompt: some routes, each with a time drawn afresh, and one of them asked for."""
    pairs = [(route, rng.randrange(times)) for route in rng.sample(range(routes), rows)]
    return pairs, *rng.choice(pairs)
```

`forward` is the model: one attention step, then one softmax over the twelve times. `learn` is what pre-training does, on a scale you can read. It works out how much each number contributed to the loss, $-\ln(\text{odds of the right time})$, and moves each number a little in the direction that lowers it. If you would rather skip the algebra, the only thing you need from it is that every change comes from the error on the next token. Nobody wrote a rule about looking.

With vectors of twelve numbers, a rate of 0.1 and one fresh timetable per step, tested on 1,000 timetables that were not used in training:

| Steps | Loss | Right time | A time that is in the prompt | Shares on the five rows of one test prompt |
| --- | --- | --- | --- | --- |
| 0 | 2.50 | 11% | 45% | 0.22, 0.30, **0.15**, 0.11, 0.23 |
| 100 | 2.30 | 20% | 74% | 0.22, 0.30, **0.15**, 0.11, 0.22 |
| 250 | 2.03 | 38% | 96% | 0.22, 0.27, **0.19**, 0.10, 0.21 |
| 500 | 1.02 | 79% | 100% | 0.24, 0.22, **0.26**, 0.10, 0.19 |
| 750 | 0.16 | 99% | 100% | 0.18, 0.15, **0.49**, 0.06, 0.12 |
| 3,000 | 0.00 | 100% | 100% | 0.10, 0.10, **0.70**, 0.03, 0.07 |

![Above, five bars of attention over the rows of a small timetable before and after training: at first the shares are uneven and unrelated to the question, afterwards the asked route's row holds 0.70. Below, two curves over 1,000 training steps: answers that are some time from the prompt reach 96 percent by step 250, and answers that are the right time follow later](01-lookup.svg)
<p align="center">Figure 7: It learns to copy from the prompt first, and to copy the right thing second</p>

The bold share belongs to the route that was asked for. The model learns in two stages. By step 250 it has discovered that the answer is always *some* time from the prompt, and it says one of the five while hardly knowing which. There is something to gain from that alone: guessing evenly among all twelve times costs $\ln 12 = 2.48$, and evenly among the five in the prompt only $\ln 5 = 1.61$. Only then does the matching of queries to keys pay off, and between steps 250 and 750 the right row lights up.

There are 118 billion different prompts of this kind. The model saw 3,000 and is right on all 1,000 it had never seen, because it did not learn facts about buses. It learnt how to use a table. That is the difference between the two ways a language model can know something, and it is worth keeping separate in your mind. What it picked up in training is stored in its numbers, vaguely and for good. What stands in the prompt is read at the moment of writing, exactly, by a mechanism like this one. When you put a fact into the prompt you are asking the model to do the thing it is best at.

A full-sized model stacks this step many times. Each *layer* holds dozens of attention steps side by side, each with its own queries and keys, followed by a stage that works on each position alone. The toy was given a head start: the key of a time already knew which route stood before it. In a real model an earlier layer does that by attending to the token before, and a later layer then searches for the match. Researchers who take trained models apart have found exactly this pair and call it an *induction head*.

### Where order comes in

One thing is missing from `attend`, and it is easy to overlook. Shuffle the earlier positions and the blend comes out the same, because the shares go with the keys and not with their places. For the timetable that is right, since the order of the rows means nothing. For language it would be fatal. "The bus waits for the tram" and "the tram waits for the bus" hold the same words.

So a position has to leave a mark on the numbers. Most open models of recent years do it by *turning*. Take the numbers of each query and key two at a time, treat each pair as an arrow on a sheet of paper, and turn the arrow by an angle that grows with its position in the text.

```python
from math import cos, sin

def turned(arrow, place, step=0.5):
    """Turn a pair of numbers by an angle that grows with its place in the text."""
    x, y, angle = *arrow, place * step
    return [x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle)]
```

What this buys is best seen in the score. Let a query and a key both be the arrow $(1, 0)$. Standing at the same place, they score 1. With the key one place further back the score is 0.88, two places back 0.54, three places back 0.07. Those are the scores at position 10, and at position 500 they are exactly the same. When both arrows turn, only the *difference* of the angles is left, so "the word just before me" looks the same everywhere in a book. Real models give each pair of numbers its own speed. Fast pairs tell neighbours apart, and slow ones tell this page from the last.

There is a practical consequence. A model trained on texts of up to 8,000 tokens has never compared two tokens that stand 50,000 places apart, and for the slow pairs that is an angle it has never met. Nothing stops you from running it on such a text, and its attention goes wrong. A long context window is therefore something that a model is *trained* for, and not a number that you can simply raise in a settings file. The training need not start from nothing. A paper from 2023 squeezed the positions of a long text into the range that the model already knew, by turning the arrows in smaller steps, and about a thousand steps of further training were enough to make that work. When a small open model is offered with a much longer window, ask how the extra length was obtained, and test it at that length.

### What it cannot say

Before you trust the toy too much, ask it about a route that is not in its timetable. It answers anyway. Over 1,000 such prompts the average odds of its favourite are 0.69, and in one prompt out of five it is more than 90% sure. It has no way to say "not listed", because nothing in its training ever called for one. Hold on to that; we will teach it.

## The likeliest text is seldom the best

Taking the favourite token at every step sounds like a way to get the most likely *answer*. It is not, and the difference shows up in the plainest of tasks.

A garden centre sorts customers' messages with a model that must answer `delay`, `delivery` or `refund`. The tokeniser cuts the first two into `del · ay` and `del · ivery`, and the last into `ref · und`. For one message the model's odds, illustrative here, are these: the answer starts with `del` 0.60 or `ref` 0.40; after `del` comes `ay` 0.55 or `ivery` 0.45; after `ref` comes `und`, always.

![A tree of tokens. From the start, del has odds 0.60 and ref 0.40. From del, ay has 0.55 and ivery 0.45, giving whole labels at 0.33 and 0.27. From ref, und is certain, giving 0.40. The greedy path to delay is marked, and so is the likelier label refund](01-label-tree.svg)
<p align="center">Figure 8: The favourite first token leads to the second-best label</p>

Greedy decoding takes `del`, then `ay`, and answers `delay`. The odds of that label are $0.60 \times 0.55 = 0.33$. The odds of `refund` are 0.40. The model thinks "refund" is the likeliest answer and says "delay", because two weaker answers happen to share their first token.

```python
def label_odds(model, prompt, labels):
    """The odds of whole labels. labels: name -> its tokens. Multiplies along each one."""
    chance = {}
    for name, tokens in labels.items():
        text, chance[name] = list(prompt), 1.0
        for token in tokens:
            chance[name] *= model(text).get(token, 0.0)
            text.append(token)
    total = sum(chance.values())
    return {name: c / total for name, c in chance.items()}

def widest(model, prompt, width, limit, stop="<stop>"):
    """Beam search: keep the `width` best unfinished texts at each step. Best finished ones first."""
    open_texts, done = [(0.0, [])], []
    for _ in range(limit):
        longer = [(score + log(p), written + [token]) for score, written in open_texts
                  for token, p in model(list(prompt) + written).items() if p > 0]
        longer.sort(key=lambda item: -item[0])
        done += [(score, written[:-1]) for score, written in longer[:width] if written[-1] == stop]
        open_texts = [item for item in longer[:width] if item[1][-1] != stop]
        if not open_texts:
            break
    return sorted(done, key=lambda item: -item[0])
```

`label_odds` follows each label to its end and multiplies, which is the right thing to do whenever the possible answers are few and known. If you cannot run the model yourself and get only the first token's odds, give the labels different first tokens. `A`, `B` and `C`, with their meanings in the prompt, are ugly and correct.

`widest` handles the case where the answers cannot be listed. It carries several unfinished texts along at once, extends each by every possible token, and keeps the best few. This is *beam search*. With a width of 3 it finds `refund`. With a width of 1 it is greedy decoding, and finds `delay`.

### Why nobody uses it for prose

If looking for the likeliest whole text beats grabbing the likeliest token, why not write everything that way? Run `widest` on the bus company's bigram model, whose notices are five to seven words long, and ask for its most probable complete sentence. With a width of 50 it returns "the station". Two words, at odds of 0.10, level with "the depot at seven". It has found that every extra word multiplies the odds by something below one, and that the best way to keep them high is to say almost nothing. People who build translation systems met the same effect in earnest: a study from 2019 searched exhaustively for the likeliest output of a translation model and found that for more than half of the sentences it was the empty one.

There is a deeper reason, and a coin will show it. Take one that lands heads six times in ten, and throw it 100 times. The single most likely sequence is 100 heads in a row, since at every throw heads is the favourite. Its probability is $0.6^{100}$, or about $7 \times 10^{-23}$. You will never see it. What you will see, 97% of the time, is between 50 and 70 heads in some jumbled order. Each jumbled sequence is less likely than all heads, but there are so many of them that together they are nearly everything.

Human writing is like the jumble. It is made of mostly expected words with a surprise every so often, and the surprises are where the content is. The likeliest text has no surprises, so it is bland, short or stuck in a circle. Researchers named this *degeneration* in 2019 and proposed top-p sampling as the cure: draw at random, as the coin does, but from a list with the senseless tail removed.

So the choice of method follows from the question. If there is one right answer and you can name the candidates, compare whole answers. If there is one right answer and you cannot, use a low temperature. If there are a thousand good answers, sample.

## When it repeats itself

The bigram model at temperature 0 circled for ever. The usual remedy is to make used tokens less attractive. A *frequency penalty* lowers a token's score a little each time it has been used. A *presence penalty* lowers it once, however often it appears.

```python
def penalised(scores, written, frequency=0.0, presence=0.0):
    """Lower the score of every token already written: per use, and once for being used at all."""
    uses = Counter(written)
    return {token: score - frequency * uses[token] - presence * (uses[token] > 0)
            for token, score in scores.items()}
```

Even a small dose cures the bus company. With a frequency penalty of 0.1, greedy decoding writes "the bus leaves the depot at seven" and stops. The second time it needs a word after "the", "bus" has been used and "depot" has not, and the tie goes the other way.

Now give the same medicine to a patient who was not ill. Suppose the model has the day's timetable in its prompt, one departure every twenty minutes, and is asked to copy it out. It knows exactly what to write. The right character scores 5 and all the others 0, which gives it over 90% of the odds every time.

```python
def dictation(target, lead=5.0):
    """A model that knows exactly what to write: the right character leads the others by `lead`."""
    letters = sorted(set(target))
    return lambda text: {c: lead * (c == target[len(text)]) for c in letters}
```

The timetable runs from 06:00 to 11:40. Here are the first twelve times of the greedy output, with three settings of the frequency penalty:

```text
0.0   06:00 06:20 06:40 07:00 07:20 07:40 08:00 08:20 08:40 09:00 09:20 09:40
0.3   06:00 06:20 06:40 07:00 07:20 07:40 08:00 18:29 08:41 99:01 09:21 49:46
0.5   06:00 06:20 06:40 07:00 07:21 87:49 08:19 08:21 48:49 09:12 69:27 09:41
```

The penalty does not know a rut from a timetable. After ten zeros, another zero costs 5 points at a penalty of 0.5, which is the whole lead that the right answer had. The first departures are perfect, the errors begin part-way down the list, and "07:21" looks no more suspicious than "07:20". Anyone who checks the first few lines will approve it.

Tables, code, lists, legal wording and anything that repeats by nature need a penalty of zero. If your service applies one by default, find out. If a chatty assistant falls into loops, a small penalty or a slightly higher temperature will help there, and the safest cure of all is a modest limit on the length, which turns an endless answer into a short bad one.

The exact rule differs between programs too. The version above subtracts. Another common version, called a *repetition penalty*, divides the scores of used tokens by a number such as 1.1 if they are positive and multiplies them if they are negative. A setting of 1.1 is mild in one scheme and drastic in the other.

## Writing inside the lines

Chapter 2 asks the model for a fixed shape, such as JSON that follows a schema, and mentions that some services can force it. The forcing happens here, between the scores and the choice. Before each draw, every token that would break the shape is removed. This is called *constrained decoding* or a *mask*.

```python
def masked_odds(scores, allowed, temperature=1.0):
    """Odds among the allowed tokens, and how much of the model's own odds the mask left alone."""
    before = next_token_odds(scores)
    kept = {token: score for token, score in scores.items() if token in allowed}
    if not kept:
        raise ValueError("the mask leaves nothing to write")
    return next_token_odds(kept, temperature), sum(before.get(token, 0.0) for token in kept)

def next_pieces(written, answers, vocabulary):
    """Tokens that keep `written` on the way to at least one of the allowed answers."""
    return {token for token in vocabulary if token and any(a.startswith(written + token) for a in answers)}
```

`next_pieces` finds the allowed tokens when the permitted answers can be listed. Suppose a form accepts `stable`, `serious` or `critical`, and nothing has been written yet. A vocabulary with pieces such as `s`, `sta`, `se`, `ser`, `crit` and `stable` may begin with any of them, since each is the start of an allowed answer. Once `se` is written, only a piece like `rious` keeps it on the path. For a full grammar such as JSON, engines do the same thing with a machine that tracks which brackets are open, and work out the masks for each of its states in advance, so that the step costs next to nothing.

The result always fits the form. What happens to the truth? A mountain rescue team has a model read phone notes and fill in the casualty's condition. For one call nobody asked how the casualty was. Left alone, the model wants to write "not recorded". Its first-token scores, illustrative, give `not` 77% and `The` 16%, while `stable`, `serious` and `critical` share about 6%. The form allows only those three. After the mask, `stable` has 61%, and at temperature 0 the form says *stable*.

It is a perfectly valid form, and nobody ever said the casualty was stable. The mask took a model that was trying to say "I don't know" and made it say something else. The number that gives it away is the second one that `masked_odds` returns: only 0.063 of the model's own odds were on anything the form allows. A mask that removes a few per cent of the odds is steering. A mask that removes 94% is overruling.

Adding `unknown` to the list is the obvious repair, and by itself it hardly helps: the model was not about to write that word, so `unknown` gets 13% and `stable` still wins with 53%. The model has to be *told*, in the prompt, that "unknown" is what to write when the notes do not say. Then the odds that were on "not recorded" move to a word that the form accepts. So three rules for every constrained field:

1. Every field that can be missing has a value that says so.
2. The prompt names that value and says when to use it.
3. If you run the model yourself, record how much of the odds each mask left. A field where that number is often small is a field where the form and the facts disagree.

One more trap, smaller and common: do not constrain a model that has not been told about the shape. If it is about to write a friendly paragraph and the mask only allows `{`, the whole answer is written in a voice that the model finds strange, and strange text goes with worse content. Ask for the shape and enforce it.

## Stopping, and text that arrives in pieces

The loop ends in one of three ways, and your code should always find out which.

1. The model chose its *end-of-text* token. This is the normal finish.
2. The output matched a *stop sequence* you supplied, such as `</answer>`. The service stops there and usually does not include the sequence itself.
3. The answer reached the *maximum number of tokens* you allowed.

The third case is the dangerous one, because the text simply ends, mid-word if need be. Most services report a *finish reason* with each answer. If it says the length limit was hit, do not pass the answer to a JSON parser or show it as complete. Raise the limit, ask for less, or continue with a second request.

The second case has a trap of its own. A stop sequence stops the loop wherever it appears, including in places you did not think of. A blank line is a popular choice, and works until the first answer that has two paragraphs.

### Showing text while it is written

People prefer to see words as they come, so most assistants send each token to the screen at once. Two things go wrong when you do this naively.

The first we have met. With a byte-level tokeniser, a token can hold half of a character. Send ` λ` to a screen as two separate tokens and the reader sees two black diamonds with question marks. The second is the stop sequence. It rarely arrives in one token. If you show each token as it comes, the reader sees `</ans` before your code has recognised `</answer>`.

Both have the same cure: show only what can no longer change.

```python
import codecs

class SafeStream:
    """Turns token bytes into text that is safe to show now, and stops at a stop sequence."""
    def __init__(self, stops=()):
        self.stops, self.held, self.stopped = tuple(stops), "", None
        self.decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")

    def push(self, piece, last=False):
        """Take the bytes of one token; return the text that can be shown."""
        if self.stopped is not None:
            return ""
        self.held += self.decoder.decode(piece, final=last)     # keeps half a character back
        found = [(place, stop) for stop in self.stops if (place := self.held.find(stop)) >= 0]
        if found:
            place, self.stopped = min(found)
            ready, self.held = self.held[:place], ""
            return ready
        keep = 0 if last else max((n for stop in self.stops for n in range(1, len(stop))
                                   if self.held.endswith(stop[:n])), default=0)
        ready = self.held[:len(self.held) - keep]
        self.held = self.held[len(self.held) - keep:]
        return ready
```

Python's incremental decoder keeps an unfinished character to itself until the missing bytes arrive. Then `push` looks for a stop sequence in what it holds. If there is none, it keeps back the longest ending that might be the beginning of one, and releases the rest. Follow it with the stop sequence `</answer>`:

| Token arrives | Shown now | Held back |
| --- | --- | --- |
| `It costs ` | `It costs ` | |
| `4 <` | `4 ` | `<` |
| ` 5, so yes.` | `< 5, so yes.` | |
| `</` | | `</` |
| `ans` | | `</ans` |
| `wer` | | `</answer` |
| `>` | | stop; the held text is dropped |

![Seven tokens arrive along a timeline. The first row shows each token as it arrives, the second what is shown to the reader and the third what is held back. A less-than sign is held for one step and then released; the pieces of the closing tag are held and never shown](01-held-back.svg)
<p align="center">Figure 9: A false alarm costs one token of delay; a real stop is never seen</p>

The `<` in "4 < 5" was a false alarm, and it cost the reader one token of delay. At 40 tokens a second that is a fortieth of a second. When the text ends, call `push` once more with `last=True` to release whatever is still held, or the reader will lose the last character of any answer that happens to end in `<`.

The same pattern serves other checks on text in flight, such as holding back anything that might turn into a telephone number. Hold only what is needed, and know what you will do at the end.

## The same request twice

Set the temperature to zero, send the same prompt twice, and you may still get two different answers. This surprises everyone once. The loop always takes the favourite, so where is the chance?

It is in the scores. A score is the sum of a great many products, and computers do not add exactly. Each partial sum is rounded, so the total depends on the order in which the numbers were added. Try it in Python: `(0.1 + 0.2) + 0.3` and `0.1 + (0.2 + 0.3)` differ in the last digit. A graphics processor adds in many lanes at once and combines the lanes at the end, and the number of lanes in use depends on how many other people's requests are being processed alongside yours.

```python
import struct

def half(x):
    """Round to 16-bit floating point, a common format for a model's numbers."""
    return struct.unpack("e", struct.pack("e", x))[0]

def add_in_lanes(numbers, lanes):
    """Add in `lanes` running totals, then add those up: what parallel hardware does."""
    totals = [0.0] * lanes
    for place, number in enumerate(numbers):
        totals[place % lanes] = half(totals[place % lanes] + number)
    result = 0.0
    for total in totals:
        result = half(result + total)
    return result

def flip_rate(gap, rng, trials=400, terms=256):
    """Two scores differ by `gap`. How often does adding in another order change the winner?"""
    flips = 0
    for _ in range(trials):
        first = [half(rng.gauss(0, 0.5)) for _ in range(terms)]
        second = list(first)
        rng.shuffle(second)
        second[0] = half(second[0] - gap)
        wins = {add_in_lanes(first, lanes) > add_in_lanes(second, lanes) for lanes in (1, 8, 32)}
        flips += len(wins) > 1
    return flips / trials
```

`flip_rate` makes two scores whose true totals differ by a known gap, adds each up with 1, 8 and 32 lanes, and asks whether the three runs agree on the winner.

| True gap between the two best scores | Odds of the pair, if there were only two | Runs that disagree on the winner |
| --- | --- | --- |
| 0.01 | 0.502 and 0.498 | 55% |
| 0.02 | 0.505 and 0.495 | 26% |
| 0.05 | 0.512 and 0.488 | 4% |
| 0.1 | 0.525 and 0.475 | 0.3% |
| 0.2 | 0.550 and 0.450 | 0% |

The toy exaggerates, because real hardware usually keeps its running totals in a wider format. The shape is right. Rounding never overturns a clear decision. It settles near ties, and a long answer contains a few. In an experiment published in 2025, a large open model was given the same question 1,000 times at temperature 0. All the answers agreed for the first 102 tokens. At the 103rd, 992 of them went one way and 8 the other, and by the end there were 80 different texts. The authors traced it to batching: the number of requests processed together varied with the load on the server. With code that computed the same result for any batch, at some cost in speed, all 1,000 came out identical.

What to do about it:

- Never write a test that compares a model's answer with a stored string. Compare what it means: the extracted field, the label, the number.
- If the same input must give the same output tomorrow, *store* the output. A seed offered by a hosted service makes repeats more likely and does not promise them.
- Treat a flip as information. A question whose answer changes between identical runs is one where the model had two favourites. That is worth more to you than the answer.

## The whole engine, running

All the pieces are on the table, so put them together. This is a complete, small inference engine: scores from a model, a penalty, a mask, a filter, a temperature, a draw, and a record of what happened.

```python
def run_request(scorer, prompt, limit, rng, temperature=1.0, min_p=0.0, frequency=0.0,
                allowed=lambda written: None, stop="</s>"):
    """One request from start to finish. Returns (tokens, finish reason, trace).

    Order at each step: penalty, mask, filter, temperature, draw. The trace keeps, for every
    token, the model's own odds, how many choices were left, and the share the mask allowed.
    """
    text, written, trace = list(prompt), [], []
    while len(written) < limit:
        raw = scorer(text)
        own = next_token_odds(raw)
        scores = penalised(raw, written, frequency)
        permitted = allowed(written)
        share = 1.0 if permitted is None else masked_odds(raw, permitted)[1]
        if permitted is not None:
            scores = {token: score for token, score in scores.items() if token in permitted}
        kept = min_p_odds(scores, min_p)
        odds = next_token_odds({token: scores[token] for token in kept}, temperature)
        token = pick_token(odds, rng)
        trace.append((token, own.get(token, 0.0), len(odds), share))
        if token == stop:
            return written, "stop", trace
        written.append(token)
        text.append(token)
    return written, "length", trace

def scorer_from(model):
    """Turn a ReachModel into a function from a text to raw scores."""
    return lambda text: {word: log(model.chance(text, word)) for word in sorted(model.words)}
```

The filter comes before the temperature, for the reason given in "When the tail takes over". The trace records the model's *own* odds, before any of our interference, because that is what tells you how the model felt about a token.

Train a `ReachModel` with a memory of eight words on 2,500 village hall notices and give it the start of a sentence: "the drama club meets in the". At temperature 0 it writes "barn on Saturday at two" and stops, which is where the drama club usually is. Now suppose the hall's booking form accepts weekdays only, so somebody adds a mask: after "on", nothing but Monday to Friday. Here are both traces.

| Token | Model's own odds | | Token with the mask | Model's own odds | Share the mask allowed |
| --- | --- | --- | --- | --- | --- |
| `barn` | 0.92 | | `barn` | 0.92 | 1.00 |
| `on` | 1.00 | | `on` | 1.00 | 1.00 |
| `Saturday` | 0.93 | | `Friday` | 0.03 | **0.07** |
| `at` | 1.00 | | `at` | 1.00 | 1.00 |
| `two` | 0.97 | | `six` | 0.44 | 1.00 |
| *stop* | 1.00 | | *stop* | 1.00 | 1.00 |

The mask did its job, and the form is valid. The sentence is wrong twice. "Friday" is the first error, and the trace shows it plainly: the mask left 7% of the odds, and the day that was chosen had 3%. The second error is the interesting one. Nobody touched the hour. But the hour is chosen to fit the text so far, and the text now says Friday. The model's memory of eight words reaches back only to "club meets in the barn on Friday at", and it had read six notices with those words: three about the drama club, at two, and three about the bee club, at six. The tie went to six. One forced word has pulled in another false one, at respectable odds of 0.44. The loop cannot go back, so instead of correcting a wrong word it writes something that agrees with it.

If you had only the finished text, you would see a well-formed notice. With the trace, two numbers point at the exact token where things went wrong and say that our own rule did it. The right behaviour for this form was to offer a value for "not on a weekday", or to stop and tell a person that the notice does not fit.

### Why thinking on paper helps

The engine also explains something that seems like magic, which is that models do better on hard questions when they write out their working. Each token costs one pass through the model, and one pass is a fixed amount of work, whether the next token is a full stop or the answer to a page of arithmetic. A question that needs more work than one pass can hold cannot be answered in one token, however clever the model. Written steps are more passes, and each one can read the results of those before it. The page is the model's scratch memory, and the only one it has.

The same picture shows the price. Steps can go wrong, and a wrong step is read by all the later ones.

```python
def chain_success(right, steps, caught=0.0):
    """The chance that a chain of steps ends well, if each is right with odds `right` and a
    share `caught` of the wrong ones is noticed and repaired on the way."""
    return (1 - (1 - right) * (1 - caught)) ** steps
```

| Each step right | 5 steps | 20 steps | 50 steps | 50 steps, when 80% of slips are caught |
| --- | --- | --- | --- | --- |
| 90% | 59% | 12% | 0.5% | 36% |
| 99% | 95% | 82% | 61% | 90% |
| 99.9% | 100% | 98% | 95% | 99% |

A model that is right 99 times in 100 at each step loses four answers in ten over a chain of 50. If it notices four slips out of five, it loses one in ten. That is why models trained to reason at length spend many of their tokens going back over what they have written, and why a check in code half-way along, such as a sum that must balance, is worth more than a better model at the end.

## How sure was it?

Many services return each chosen token's probability as a *log probability*, its natural logarithm. The probability of a whole answer is the product of its tokens' probabilities, which soon becomes too small to store; the sum of logarithms does not.

Suppose a four-token answer had probabilities 0.9, 0.6, 0.8 and 0.5. The whole answer had probability $0.9 \times 0.6 \times 0.8 \times 0.5 = 0.216$, and log probability $\ln 0.216 = -1.532$. Since every probability is at most 1, every log probability is at most 0, and closer to 0 means more confident.

Longer answers always score lower, since every extra token multiplies by something below 1. To compare answers of different lengths, use the average per token, or its friendlier form, the *perplexity*:

$$\text{perplexity} = \exp\left(-\frac{1}{n}\sum_{i=1}^{n} \ln p_i\right)$$

Perplexity reads as "how many equally likely choices the model was torn between, on average, at each step". For the four tokens above, the average is $-1.532 / 4 = -0.383$, and the perplexity is $e^{0.383} = 1.47$, about one and a half options. A perplexity of 1 means it was certain every time.

```python
def sequence_logprob(chances):
    """Log probability of a whole answer, from the probability of each token."""
    return sum(log(p) for p in chances)

def perplexity(chances):
    """How many equal choices the model was torn between, on average, per token."""
    if not chances:
        raise ValueError("an empty answer has no perplexity")
    return exp(-sequence_logprob(chances) / len(chances))
```

Log probabilities help in three ways. **Scoring fixed choices:** if a model labels a support message `refund`, `delay` or `other`, read the probability of each whole label with `label_odds` rather than trusting one sampled answer; `delay` at 0.51 deserves a second look, at 0.98 probably not. **Finding the weak spot:** in the bus example, " 6" (0.38) and "40" (0.22) stand out from their neighbours, and highlighting such tokens points a reviewer to likely guesses. **Watching for change:** if the average drops after a prompt or model change, the model is less sure of itself on your traffic.

An average hides the weak spot, though. The eight tokens of "It leaves at 6:40." have a perplexity of 1.8, which sounds confident. The one pair of tokens that a rider will act on had odds of $0.38 \times 0.22$, about one in twelve. When you highlight doubt, look for the *least* likely tokens and ask what they carry. A doubtful "It" or "The" is a matter of style. A doubtful number, name or "not" is a matter of fact.

### One meaning, many wordings

The odds belong to strings, and people ask about meanings. Suppose that you could see the odds of every whole answer to "When is the first 42?" The figures are illustrative:

| Answer | Odds | | Answer | Odds |
| --- | --- | --- | --- | --- |
| 7:00 | 0.22 | | 7.00 | 0.06 |
| 6:40 | 0.18 | | seven o'clock | 0.05 |
| 6.40 | 0.12 | | something else | 0.17 |
| 06:40 | 0.11 | | twenty to seven | 0.09 |

The likeliest string is "7:00". Now add up the strings that say the same thing.

```python
def odds_by_meaning(odds, meaning):
    """Add up the odds of all the wordings that mean the same. meaning(wording) names the meaning."""
    total = Counter()
    for wording, chance in odds.items():
        total[meaning(wording)] += chance
    return dict(total)
```

Twenty to seven has 0.50 and seven o'clock 0.33. The model believes in 6:40, and the most probable string says otherwise, because the vote for 6:40 was split four ways. This is `delay`, `delivery` and `refund` again, one level up.

It follows that a low probability for a long answer means very little. There may be ten thousand ways to say the same correct thing, each with a tiny share. Only when the wording is pinned down do odds speak about facts. So ask for one fixed form ("the time as HH:MM, nothing else") in any request whose odds you mean to read. If you cannot, draw several answers, reduce each to its meaning with code, and count the meanings.

### Is 0.9 really nine in ten?

Treat these numbers as hints, not truth. A model can be confidently wrong, especially about a fact it has often seen stated wrongly. The later stages of training also tend to distort them. The developers of one well-known large model reported in 2023 that its stated odds matched its accuracy closely after the first stage of training, and that the match became worse in the later stages, the ones that make it pleasant to talk to.

A model whose stated odds match how often it is right is called *calibrated*. You can check this with a few hundred labelled examples, and often repair it with a single number. Here is a made-up classifier that sorts messages to a housing association into four labels. Its ranking is honest, but its scores are two and a half times too large, so it boasts.

```python
def reliability(claims, bins=5):
    """claims: (stated odds, was it right). Per band: how many, average stated, share right."""
    bands = defaultdict(list)
    for stated, right in claims:
        bands[min(int(stated * bins), bins - 1)].append((stated, right))
    return {band: (len(rows), sum(s for s, _ in rows) / len(rows), sum(r for _, r in rows) / len(rows))
            for band, rows in sorted(bands.items())}

def calibration_gap(claims, bins=10):
    """The average distance between stated odds and the share right, weighted by band size."""
    return sum(n * abs(stated - right) for n, stated, right in reliability(claims, bins).values()) / len(claims)

def fit_temperature(examples, low=0.2, high=10.0):
    """examples: (scores, right label). The temperature whose odds fit the right labels best."""
    def loss(temperature):
        total = 0.0
        for scores, right in examples:
            top = max(scores.values())
            total += log(sum(exp((s - top) / temperature) for s in scores.values())) - (scores[right] - top) / temperature
        return total
    for _ in range(40):                                  # the loss has one valley: close in on it
        a, b = low + (high - low) / 3, high - (high - low) / 3
        low, high = (low, b) if loss(a) < loss(b) else (a, high)
    return (low + high) / 2

def triage_messages(count, rng, boast=2.5):
    """Made-up labelled messages. The scores rank the labels well but are `boast` times too big."""
    rows = []
    for _ in range(count):
        honest = {label: rng.gauss(0, 1.3) for label in ("repair", "rent", "neighbours", "other")}
        right = pick_token(next_token_odds(honest), rng)
        rows.append(({label: boast * score for label, score in honest.items()}, right))
    return rows

def claims_at(rows, temperature):
    """The favourite label of each row: its odds at this temperature, and whether it was right."""
    claims = []
    for scores, right in rows:
        label, odds = next(iter(next_token_odds(scores, temperature).items()))
        claims.append((odds, label == right))
    return claims
```

`fit_temperature` reuses the dial from the start of the chapter for a new purpose. Nothing is sampled. It looks for the temperature at which the *right* labels receive the highest odds overall, on examples whose answers you know. This is called *temperature scaling*. It cannot change which label comes first, since dividing all scores by the same number keeps their order, so accuracy stays where it was. Only the honesty of the odds changes.

Fitted on 2,000 messages, it finds a temperature of 2.59, close to the 2.5 that was built in. On 5,000 others:

| Stated odds of the top label | As delivered: messages | Average stated | Actually right | After fitting: messages | Average stated | Actually right |
| --- | --- | --- | --- | --- | --- | --- |
| 0.2 to 0.4 | 86 | 0.37 | 0.24 | 669 | 0.36 | 0.37 |
| 0.4 to 0.6 | 894 | 0.52 | 0.42 | 2,387 | 0.50 | 0.50 |
| 0.6 to 0.8 | 1,240 | 0.70 | 0.46 | 1,450 | 0.69 | 0.70 |
| 0.8 to 1.0 | 2,780 | 0.93 | 0.69 | 494 | 0.87 | 0.89 |

![Stated odds along the bottom and the share actually right up the side, with a diagonal for perfect honesty. The dots of the model as delivered lie well below the diagonal, for example 0.97 stated and 0.75 right. After fitting they lie on it](01-reliability.svg)
<p align="center">Figure 10: One number moves the dots onto the line; no label changes</p>

Suppose the association decides to route a message without a person looking whenever the model is at least 80% sure. As delivered, that covers 2,780 messages, more than half of them, and 31% go to the wrong team. After fitting it covers 494, and 11% go wrong, which is what was asked for. The model has not become better. It has stopped overstating what it can do, and the association can see that at the standard it wants, this model can handle a tenth of the post rather than half.

With 50 examples in place of 2,000, the fitted temperature came out anywhere between 1.7 and 3.0 in repeated trials; with 200, between 2.2 and 2.7. A few hundred labelled examples are the least you should bring. Fit again after every change of model or prompt, because the correction belongs to that pair.

A chat model asked in words "how sure are you, from 0 to 100?" returns a different thing: more generated text. It may be useful, and it may be the number that usually follows such questions. Test it in the same way, against labelled answers, before you use it to decide anything.

## The context window

The maximum length a model can handle is its *context window*. It is measured in tokens and covers everything: instructions, documents, history *and* the answer being written. With an 8,000-token window and a 7,600-token prompt, the answer can have at most 400 tokens, whatever limit you set.

Why a limit at all? To choose each token, the model compares it with every earlier token, so work and memory grow with the length of the text. Windows keep growing, but every prompt token still costs money and time on every request. A bigger window is a convenience, not a reason to stop choosing what goes in.

So treat the window as a budget. Here is a plan for the bus company's assistant on a model with an 8,000-token window:

| Part | Tokens | Notes |
| --- | --- | --- |
| Instructions | 1,200 | Fixed; same for every request |
| Passages from the timetable and rules | 2,400 | Four passages of about 600 tokens (Chapter 3, Answers From Documents) |
| Reserved for the answer | 1,000 | Generous; most answers use 150 |
| Conversation history | 3,400 | Whatever is left: 8,000 − 1,200 − 2,400 − 1,000 |

History grows without limit, so it is the part you trim. The simplest rule keeps the newest turns that fit.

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
<p align="center">Figure 11: The 8,000-token budget, with the two oldest turns dropped</p>

### What a conversation forgets

Dropping old turns loses information: if the rider gave their stop name in the first message, it is gone. There are three common ways to hold on to it, and they fail differently.

The first is a *running summary*. Whenever turns fall out of the window, the model rewrites the summary to include them. This works well in a demonstration of 15 turns. Over 60 turns it is a copy of a copy of a copy, because each rewriting reads the last summary and not the conversation. Suppose that each rewriting drops or bends a given detail one time in 25. That sounds careful, and here is what it does to a detail as it ages.

```python
def recall_after(turns_ago, way, window=12, slip=0.04, every=8, noted=0.97):
    """The chance that a detail from so many turns ago can still be used."""
    outside = max(0, turns_ago - window)            # turns since it left the window
    if way == "newest turns":
        return 1.0 if outside == 0 else 0.0
    if way == "card":                               # written down once, by code or by the model
        return noted
    rewrites = {"rewritten every turn": outside,
                "rewritten every eighth turn": -(-outside // every),
                "appended": min(1, outside)}[way]
    return (1 - slip) ** rewrites
```

| The detail was given | 5 turns ago | 20 | 30 | 60 |
| --- | --- | --- | --- | --- |
| Newest 12 turns only | 100% | 0% | 0% | 0% |
| Summary, rewritten every turn | 100% | 72% | 48% | 14% |
| Summary, rewritten every eighth turn | 100% | 96% | 88% | 78% |
| Summary that is only ever added to | 100% | 96% | 96% | 96% |
| A card of named facts | 97% | 97% | 97% | 97% |

The odds are illustrative and the pattern is not. Rewriting eight turns at a time, instead of one, turns 14% into 78% without a better model or a longer window. Adding a new paragraph for each batch and never touching the old ones does better still, at the price of a summary that grows. And for the few facts that you know you will need, such as a name, an address, an allergy or a decision, none of this is good enough. Store them in named fields, check them in code, show them to the user, and insert them in every request.

Whichever you choose, test it with a long conversation. Put a detail in the second turn, chat about other things for 40 turns, and ask for it. Then *change* the detail in turn 20 and ask again, because the usual way for a memory to fail in earnest is to remember the old value.

### Tokens you pay for and never see

Many current models write a long private passage of reasoning before the answer, as Chapter 2 mentions. For the loop this is nothing new: they are tokens like any others, chosen one at a time, only marked as not for the reader. For the budget it changes three things.

They are charged as output tokens, the dearer kind, whether or not the service lets you read them. They usually count against the same maximum that you set for the answer. And they come first. So a limit of 500, ample for a 150-token answer, can be used up before the first visible word, and you receive an empty answer, a finish reason that says "length", and a bill for 500 tokens. If you switch from a model that answers at once to one that thinks first, revisit every limit in your code before you revisit a single prompt. Log the two counts separately if your service reports them, and look at the ratio: a feature that thinks for 2,000 tokens to write 40 is either solving something hard or using the wrong model.

### More text, less attention

The other cost of a long context does not appear on the bill. Return to the shares of attention. The item that matches the query has a score some way above the others. Call that its *lead*. If there are $n$ other items, its share is $e^{\text{lead}} / (e^{\text{lead}} + n)$.

```python
def attention_share(lead, others):
    """The share a matching item gets if its score is `lead` above each of `others` items."""
    return exp(lead) / (exp(lead) + others)
```

| Lead of the match | 10 other tokens | 100 | 1,000 | 10,000 | 100,000 |
| --- | --- | --- | --- | --- | --- |
| 4 | 85% | 35% | 5% | 0.5% | 0.1% |
| 6 | 98% | 80% | 29% | 4% | 0.4% |
| 8 | 100% | 97% | 75% | 23% | 3% |
| 10 | 100% | 100% | 96% | 69% | 18% |

![Four S-shaped curves of the share of attention on the matching item against the number of other tokens, on a scale from 1 to a million. Each curve is flat near one hundred percent and then falls; a lead of 4 falls below half at 55 other tokens, 6 at about 400, 8 at about 3,000 and 10 at about 22,000](01-dilution.svg)
<p align="center">Figure 12: A match that is clear among a hundred tokens can drown among a hundred thousand</p>

A match with a lead of 8 is as good as certain among a hundred tokens and has 3% of the attention among a hundred thousand. Nothing about the fact changed. It has more company. Leads are largest for exact, distinctive matches, such as an error code, and smallest for loose ones, such as "anything in these minutes that bears on parking".

A real model has many layers and many attention steps, and it is trained to widen the lead where that matters, so you cannot read its limits off this table. But published measurements point the same way. A study published in 2023 gave models a set of documents, only one of which held the answer, and moved it around. Accuracy was best when that document came first or last and fell when it stood in the middle. Later tests, on models with much larger windows, still find that the same question gets worse answers as the text around it grows, and that near misses, passages that resemble the answer without being it, do more harm than unrelated text.

So before you send everything, ask what a sentence does for the answer. If you must send much, put the question and the most important material at the end or the start, and mark sections with plain headings that the question can match. And test at the length you will really use: a prompt that works on a three-page sample says little about page 70 of a 200-page file.

## Where the ability comes from

A model is made in stages. First it reads a very large amount of text and learns to predict it, which teaches grammar, facts and patterns. Then it is shown examples of good answers to requests. Finally it is adjusted using judgements about which of two answers is better. The first stage gives knowledge, and the later ones give manners.

The first stage, *pre-training*, is what `LookupModel.learn` did, scaled up beyond recognition. The model is shown a passage, asked for its odds on each next token, and corrected. Its error is the *cross-entropy*: the average of $-\ln p$ over the tokens that actually came next. A true next token given probability 0.25 costs $-\ln 0.25 = 1.39$; one given 0.9 costs only 0.11. Training nudges every number in the model to lower the average cost over trillions of tokens. The exponential of that average is the perplexity from earlier, so "lower loss" and "less torn between choices" are the same thing.

To predict text well, a model must pick up grammar, facts ("the capital of Peru is" has one good continuation), patterns of reasoning and styles. None of it is stored as a list of facts; it is spread across the model's numbers, which is why the model cannot simply look a fact up. A model after pre-training alone, a *base model*, is a document continuer, not an assistant: give it "When does the first 42 bus leave?" and it may continue with three more questions, because on the web questions often come in lists.

| Stage | What it learns from | What it adds | What goes wrong without it |
| --- | --- | --- | --- |
| Pre-training | Huge amounts of ordinary text | Language, facts, patterns, styles | Nothing works at all |
| Instruction tuning | Tens of thousands of written requests with good answers, or many more | Following requests; the shape of a helpful reply | It continues your text instead of answering it |
| Preference tuning | Pairs of answers, with a judgement of which is better | Helpfulness, tone, refusing harmful requests | Answers are correct but rambling, rude or unsafe |

Many recent models get a further round of practice on problems whose answers can be checked by a program, such as sums and code, and are rewarded when they arrive at the right one. That is where the long private reasoning comes from. It makes them better at working things out, and it does not hand them facts they never read.

The later stages change behaviour much more than knowledge. People tend to prefer answers that sound confident and complete, which is part of why a model produces a smooth answer where "I don't know" would be more honest. Chapter 5, Teaching a Model Your Way, returns to this.

Pre-training text is collected up to some date, the *knowledge cutoff*, and the model knows nothing after it, including last month's timetable change. Anything that changes faster than models are retrained must be supplied in the prompt.

## Why it makes things up

The model produces *likely* text, and a wrong statement can be very likely. It has no separate store of facts to check. When it lacks the answer, a smooth guess is often the most probable continuation.

Go back to the table at the start. The first 42 bus really leaves at 5:55, but the model has never seen that timetable. It has seen thousands of others in which first buses leave around six, so " 6" is likely after "leaves at", and ":40" is a likely way to finish a time. Every step was reasonable; the result is precise, well-formed and false, and nothing in it shows that two steps were close calls.

Several mechanisms make this worse. **The pressure to answer:** the later training stages reward helpful-sounding answers, so unless the model was taught when to decline, an answer of the right shape beats a refusal. **Errors snowball:** once it has written "the depot closed in 2019", the most likely continuation is a consistent story about why. **Sources are invented the same way:** ask for references and you get text shaped like references, because the shape is easy to predict and the exact title of a real paper is not. And the largest of them is simple rarity, which we can measure.

### Rare facts

Here is a region with 400 bus routes. Text about it mentions a first departure 2,000 times. A few routes are talked about constantly and most hardly ever, which is how talk works, and one mention in ten quotes an old timetable. The model remembers what it read about each route, and for a route it seldom saw, it leans on what is usual for all of them.

```python
CLOCK = [f"{hour}:{minute:02d}" for hour in (5, 6, 7) for minute in range(0, 60, 5)]

def route_mentions(routes, mentions, rng, stale=0.1):
    """Text about bus routes: a few are mentioned constantly, most hardly ever.

    Returns (true first bus per route, list of (route, time) as mentioned). A share of the
    mentions quote an old timetable.
    """
    usual = [1 + 6 * (time.endswith("0")) for time in CLOCK]     # round times are commoner
    draw = lambda: rng.choices(CLOCK, usual)[0]
    truth, old = [draw() for _ in range(routes)], [draw() for _ in range(routes)]
    weights = [1 / (rank + 1) for rank in range(routes)]
    said = [(r, old[r] if rng.random() < stale else truth[r]) for r in rng.choices(range(routes), weights, k=mentions)]
    return truth, said

class MemoryModel:
    """Knows only what it read. For a route it seldom saw, it leans on what is usual for all routes."""
    def __init__(self, said, lean=1.0):
        self.all, self.own, self.lean = Counter(time for _, time in said), defaultdict(Counter), lean
        for route, time in said:
            self.own[route][time] += 1

    def odds(self, route):
        seen, total = self.own[route], self.all.total()
        return {time: (seen[time] + self.lean * n / total) / (seen.total() + self.lean)
                for time, n in self.all.items()}
```

Ask it for the first bus on every route at temperature 0, and sort the answers by how often the route was mentioned:

| Times mentioned | Routes | Answers that are right | Average odds of the answer given |
| --- | --- | --- | --- |
| never | 89 | 4% | 0.18 |
| once | 97 | 88% | 0.52 |
| 2 or 3 | 118 | 93% | 0.65 |
| 4 to 9 | 65 | 97% | 0.76 |
| 10 or more | 31 | 100% | 0.86 |

![Pairs of bars for five groups of routes. The share of right answers rises from 4 percent for routes never mentioned to 88 percent for one mention and 100 percent for ten or more. The model's own odds rise more slowly, from 0.18 to 0.86](01-facts-seen.svg)
<p align="center">Figure 13: The answers all look alike; what stands behind them does not</p>

It answers all 400 questions in the same form and the same tone, and 107 of the answers are wrong. For the 89 routes that it never read about, it says "5:40" every time, because the most talked-about route in the region happens to leave at 5:40. That is what an invented fact looks like from the inside: the usual answer, given to an unusual question.

A large language model needs far more than one mention to hold on to a fact, but the slope is the same. A study of question answering, published in 2023, found accuracy closely tied to how many documents in the training text bore on the question, and estimated that growing the models would be a hopelessly expensive way to fix the rare end. Letting them look documents up made them depend far less on what they had read. A mathematical paper from the same period explains why no cleverness in training removes the effect. For facts without any pattern, such as birthdays or bus times, a model whose odds are honest must produce false ones at about the rate at which such facts appeared exactly once in its reading.

Lowering the temperature does not fix this. At temperature zero the model gives the most typical guess, every time. Temperature controls variety, not truth. What helps is changing the situation so that the true answer becomes the likely one.

| Remedy | How it helps | Where in this book |
| --- | --- | --- |
| Put the facts in the prompt | The answer can be copied from the text rather than recalled | Chapter 3, Answers From Documents |
| Let it look things up or calculate | The model asks a reliable system instead of guessing | Chapter 4, Models That Use Tools |
| Allow and reward "I don't know" | A refusal becomes a likely, acceptable continuation | Below, and Chapter 2, Prompts Are Interfaces |
| Check the output | Claims are compared with sources before anyone sees them | Chapter 7, Judging Open Answers |
| Ask several times and compare | Disagreement between samples signals a guess | Below |

### Ask several times

When the model knows something, different samples tend to agree on it. When it is guessing, the guesses scatter. Ask the same question five times at a normal temperature and measure the agreement.

```python
def agreement(answers):
    """The most common answer, ignoring case and outer spaces, and its share."""
    if not answers:
        raise ValueError("no answers to compare")
    counts = Counter(answer.strip().lower() for answer in answers)
    best, times = counts.most_common(1)[0]
    return best, times / len(answers)
```

Asked five times, a guessing model might say 6:40, 6:15, 6:40, 5:50 and 7:00. `agreement` returns ("6:40", 0.4), a weak majority and a clear signal not to state the answer as fact. Tried on all 400 routes, with five draws at temperature 1 for each:

| The five answers | Routes | The commonest answer is right |
| --- | --- | --- |
| All different | 44 | 7% |
| Two agree | 120 | 42% |
| Three agree | 88 | 84% |
| Four agree | 93 | 97% |
| All agree | 55 | 98% |

That is a useful alarm, and it works even with a service that shows you no probabilities. Know its two limits. It costs five answers instead of one, so use it where errors are expensive, or offline to find the questions your system tends to guess at. And it detects *uncertainty*, not falsehood. In the last row, one route's five matching answers were wrong, because its only mention in the text had quoted the old timetable. A mistake that the model read often, or learnt firmly, will be repeated five times out of five with perfect confidence.

Compare the extracted fact, not whole sentences: `agreement` only lowers case and trims spaces, so "6:40" and "6.40" still count as different.

### Teach it a way to say no

`LookupModel` could not say "not listed". Give it the words and a reason to use them. Every timetable now ends with one extra row that says "not listed", and in one training example out of five the route asked for is missing, so that this row is the right answer.

```python
def timetable_with_gaps(routes, times, rows, rng, missing=0.2):
    """As before, but one line always says 'not listed', and sometimes that is the right answer."""
    pairs, asked, answer = shuffled_timetable(routes, times, rows, rng)
    if rng.random() < missing:
        asked = rng.choice([route for route in range(routes) if route not in dict(pairs)])
        answer = times                                  # one number past the real times
    return pairs + [(routes, times)], asked, answer
```

After 4,000 steps it was tested on 2,000 new timetables, half of them without the route that was asked for. It gave the right time on all 1,030 that had one and said "not listed" on all 970 that did not. The architecture is the same and so is the number of steps. What changed is that saying no was sometimes the right answer.

You cannot retrain the model you rent, but you can do the same thing in a prompt. Offer the words, say when they apply, and show an example in which they are the correct answer. If you do train or tune a model, look at your examples and count the refusals. A set in which every question has an answer teaches the model that every question has an answer.

### Why guessing pays

There is one more pressure, and it comes from us. Most tests of language models give a point for a right answer and nothing for a wrong one or for "I don't know". Under those rules a guess can only help, and a model tuned to do well on such tests learns to guess. A paper from 2025 argues that this is a main reason why the habit survives all the later training, and that the scoring should change.

Charge for mistakes and the arithmetic changes. If a wrong answer costs $c$ points, then answering with a chance $p$ of being right earns $p - c(1 - p)$ on average, which is above zero only when $p > c / (1 + c)$.

```python
def worth_answering(chance, wrong_cost):
    """Should we answer, if a right answer earns 1, silence 0 and a wrong one -wrong_cost?"""
    return chance > wrong_cost / (1 + wrong_cost)

def marked(results, line, wrong_cost):
    """results: (odds, was it right). Points if everything with odds below `line` is left blank."""
    return sum(1 if right else -wrong_cost for odds, right in results if odds >= line)
```

Mark the 400 answers, leaving blank those whose odds fall below a line:

| Line | Right | Wrong | Blank | Points if a mistake costs 0 | 1 | 3 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Answer everything | 293 | 107 | 0 | **293** | 186 | −28 | −670 |
| 0.3 | 289 | 22 | 89 | 289 | **267** | 223 | 91 |
| 0.5 | 280 | 16 | 104 | 280 | 264 | **232** | **136** |
| 0.7 | 127 | 0 | 273 | 127 | 127 | 127 | 127 |

If mistakes are free, the reckless model wins. If a mistake is as bad as a right answer is good, it loses to a model that stays silent on the routes it has never heard of. If a mistake is three times as bad, it would have been better to switch the reckless one off.

Decide the price of a mistake in your product before you compare models or prompts, and put it into the score. Teams that measure only "share of questions answered correctly" are running the first column, and they will choose, with great care, the system that bluffs best.

## Choosing settings for a product

| Task | Temperature | Top-p | Other settings | Reason |
| --- | --- | --- | --- | --- |
| Pulling fields from a form | 0 to 0.2 | default | Tight token limit; JSON schema | There is one right answer; variety only adds errors |
| Labelling messages | 0 | default | Read label probabilities | Same input should get the same label |
| Writing code | 0.2 | 0.95 | Stop sequence at end of block; no repetition penalty | Mostly one good way, with small room for alternatives |
| Chat assistant | 0.5 to 0.8 | 0.9 to 0.95 | Small repetition penalty if long replies loop | Natural, varied phrasing; facts come from the prompt |
| Naming a new bus route | 0.9 to 1.2 | 0.95 | Ask for 20 names in one request | You want surprise, and you will pick by hand |

These are starting points for engines that still offer the dials. To tune them, take 30 real inputs, run each at three settings, print the answers without saying which is which, and have two people who know the work mark them. That takes an afternoon and beats any table, this one included.

### Sizes to carry in your head

None of these settings matters if the project cannot be paid for. A few sizes are enough to tell a cheap idea from an impossible one. These are for English prose at three quarters of a word per token; multiply by your own measured factor for other languages.

| Text | Words | Tokens |
| --- | --- | --- |
| A tweet-length message | 30 | 40 |
| A page of a report | 450 | 600 |
| An hour of conversation, transcribed | 9,000 | 12,000 |
| A novel of ordinary length | 90,000 | 120,000 |
| A megabyte of plain text | 170,000 | 230,000 to 250,000 |

Use them like this. A local radio station has 2,000 hours of recorded interviews, already transcribed, and would like a five-line summary of each hour. That is 2,000 × 12,000 = 24 million tokens to read and perhaps 2,000 × 120 = 240,000 to write. At £1 and £4 per million, illustrative prices, the reading costs £24 and the writing £1. The money is no obstacle, so the meeting can move on to what matters, such as who checks the names. Now somebody asks for a chat with the whole archive. Putting 24 million tokens into every prompt is far beyond the windows commonly offered at the time of writing, and would cost £24 a question if it were not. That design needs a search in front of it (Chapter 3, Answers From Documents). Two sums on the back of an envelope have settled the shape of both projects.

### Three experiments for your own model

The toys in this chapter are honest about mechanisms and silent about *your* model. Three short experiments fill most of the gap. Each takes under an hour.

**Count your languages.** Take 50 real messages in each language you serve, and count the tokens with the tokeniser or the counting service that belongs to your model. Write down the average and the longest. If the dearest language costs more than twice the cheapest, look at every limit and every history budget in your code with that number in hand.

**Look for the near ties.** Take 20 real prompts and run each ten times at temperature 0, or at the default if you have no dial. Sort the prompts by how many different *facts* came back. Prompts with one answer are fine. For the others, find the token where the answers part. It is usually a number or a name, and it shows you what the model was never told.

**Ask what is not there.** Write ten questions about your material whose answer is missing from the prompt, and mix them with ten whose answer is present. Count four things: right answers, wrong answers, correct refusals, and refusals of questions that could have been answered. If the model invents on more than one of the ten, repair the prompt before you ship anything else, and keep these 20 questions for every later version.

### Two habits

Set the maximum tokens to fit the job, not the model's limit, to cap both cost and runaway loops. And store every setting, the prompt version and the model name with every answer, so that when something changes you can tell the model, the prompt and the dice apart.

## Three organisations, three uses of the loop

The same loop serves all three of these, and the right settings differ each time, for reasons that have little to do with the model. The organisations are invented, and so are their figures, except where a number is marked as computed by the chapter's code.

### A mountain rescue team's call sheet

Forty volunteers answer about 310 calls a year. After each one, somebody must fill in a form of 14 fields for the regional office from the notes taken at the telephone. It takes 35 minutes, usually at three in the morning after a night on the hill, so it is done two days late or not at all.

The first question was where a model may *not* be used. During a rescue, a wrong grid reference sends eleven people up the wrong valley, so the model does not touch anything live. It drafts the form afterwards, and a volunteer who was there reads it and signs it. That decision removed most of the risk before anybody chose a temperature.

The settings follow from the task. There is one right value for each field, so the temperature is zero. The form is enforced with masks. The first version had no way to leave a field empty, and in a test on 120 old call sheets, 1,680 fields, it invented 61 values: a condition nobody had reported, a party size nobody had asked about. With "not stated" added to every field and explained in the prompt, the inventions fell to 9.

Then the opposite fault appeared. The notes said "she is chatting and complaining about the cold", and the model, newly cautious, wrote "not stated" under condition. So each field now has a companion, *words from the notes*, which is filled in first. The model quotes "chatting and complaining about the cold" and then chooses "stable". Writing the quotation first matters, for the reason given at the start of the chapter: the loop cannot go back, so the evidence has to be on the page before the verdict is.

Numbers got a check of their own, since a slip in a digit is invisible.

```python
def unsupported_numbers(form, notes):
    """Runs of digits in the form that never occur in the notes, spaces and dashes aside."""
    squeeze = lambda text: re.sub(r"(?<=\d)[ -](?=\d)", "", text)
    heard = re.findall(r"\d+", squeeze(notes))
    return {field: run for field, value in form.items()
            for run in re.findall(r"\d+", squeeze(value)) if run not in heard}
```

Given the notes "Caller at NY 215 072, two in party, one 54 yrs, slipped 20:40. Call back on 07700 900 461" and a form that says NY 215 027, it returns the grid reference with its run of digits, `215027`, and nothing else. The telephone number passes although its spaces moved. "Two in party" becoming "2" would be flagged, wrongly, and the team decided it could live with that.

What about confidence? The plan was to fit a temperature on old forms and mark every field below 0.8 for attention. It was dropped. Every form is read by a person anyway, so nobody needed to know whether 0.8 meant eight in ten. They needed to know *where to look first*. The form shows the two weakest fields in a different colour, whatever their odds. Ranking is enough when a person sees everything, and it needs no calibration.

Forms now take 11 minutes and arrive the same day. What persuaded the volunteers was the companion field. A tired person can check a value against five quoted words, and will not check it against two pages.

### A puppet theatre that needs names

A touring theatre is building an outdoor trail with 200 small wooden characters in the trees, and each needs a name. The director wrote a prompt, ran it 200 times with the service's default settings, and got Bramble 38 times.

Each request is a separate draw from the same odds, and the favourite of one is the favourite of all. If Bramble has odds of 0.19, then 38 Brambles in 200 is exactly what to expect. We can work out what 200 draws should bring. Take a made-up set of scores in which 400 fresh names fall off slowly from the obvious ones, and 20,000 senseless tokens lie underneath.

```python
def name_scores(rng, fresh=400, junk=20_000):
    """Made-up scores for one-shot name ideas: a few obvious ones, many fresh ones, and rubbish."""
    scores = {f"fresh{i}": 9.0 - 1.1 * log(i + 1) for i in range(fresh)}
    return scores | {f"junk{i}": rng.gauss(-3, 1) for i in range(junk)}

def expected_haul(odds, requests):
    """Expected distinct fresh names, and expected rubbish, from so many separate requests."""
    fresh = sum(1 - (1 - p) ** requests for name, p in odds.items() if name.startswith("fresh"))
    return fresh, requests * junk_share(odds)

def distinct_from_lists(odds, names_each, lists, rng):
    """Ask for lists instead of single names: within one list the model does not repeat itself."""
    got = []
    for _ in range(lists):
        used = set()
        while len(used) < names_each:
            used.add(pick_token(odds, rng))
        got += used
    return len({name for name in got if name.startswith("fresh")}), sum(name.startswith("junk") for name in got)
```

A name with odds $p$ turns up at least once in 200 requests with probability $1 - (1 - p)^{200}$. Add that up over all the names and you have the expected number of different ones. Computed for four temperatures, with the last column averaged over five simulated runs:

| Temperature | 200 single requests: different names, rubbish | The same with min-p 0.01 | Ten lists of 20 |
| --- | --- | --- | --- |
| 0.7 | 36, 0 | 16, 0 | 77, 0 |
| 1.0 | 78, 8 | 45, 0 | 100, 12 |
| 1.3 | 94, 40 | 95, 0 | 98, 50 |
| 1.5 | 89, 71 | 123, 0 | 93, 73 |

![Different fresh names from 200 requests against temperature. Without a filter the curve climbs to 94 at temperature 1.3 and then falls, while the amount of rubbish climbs past it. With min-p of 0.01 the curve keeps climbing to about 138 and the rubbish stays at zero until temperature 1.8](01-names-curve.svg)
<p align="center">Figure 14: Heat alone buys variety for a while, and then buys rubbish</p>

Without a filter there is a best temperature. Beyond it, extra heat goes to the junk and the number of good names *falls*. With min-p the good names keep coming. The last column shows the cheapest trick of all. Inside one list the model can see what it has already written, so it does not repeat itself, and ten requests for twenty names beat two hundred requests for one, at a twentieth of the reading.

The theatre's service offered only a temperature, so they asked for lists at 1.0 and pasted the names already taken into each new request. That gave them plenty of different names, and the puppet maker, who had to paint them on wood, accepted 31.

"They're all the same name," she said. She was right. Bramble, Thistle, Fern and Mossy are different strings and one idea. More heat would not have helped, because it reshuffles the odds that this prompt sets up, and the prompt said "forest". So they changed the prompt for each list instead. Every request named three objects chosen at random from the theatre's own store cupboard: a bellows, a cracked teapot, a harbour lamp. Now each list started from a different place. She accepted 88 of the next 200, Tidewick and Old Bellamy Spout among them.

Temperature is the easiest source of variety and the weakest. If you want answers that differ in substance, make the *questions* differ.

### A repairs line in four languages

A housing association has 9,000 homes. Tenants report repairs in a chat, and the assistant finds out what is broken, where, how urgent it is and when someone can call. It had been tested thoroughly, in English. After three months, the share of reports booked without a telephone call was 71% for tenants writing in English, 69% in Polish, 52% in Somali and 44% in Bengali.

The staff supposed that the model's Bengali was weak. A Bengali-speaking repairs officer read 50 conversations and said that it was rather good, but that the assistant "forgets who it is talking to". So the team counted tokens, which nobody had done.

| | English | Polish | Somali | Bengali |
| --- | --- | --- | --- | --- |
| Tokens in an average message | 60 | 95 | 120 | 190 |
| Turns that fit in the history budget of 3,400 | 28 | 17 | 14 | 8 |
| Replies that hit the 150-token limit | 1% | 9% | 21% | 34% |
| Cost of an eight-turn conversation | £0.018 | £0.021 | £0.024 | £0.030 |

A conversation lasts nine turns on average, and tenants give their address in the first. In English the address was always in view. In Bengali it had usually been dropped by the time the assistant came to book, so it asked again, and then again. And a third of its replies stopped in the middle of a sentence, because 150 tokens had been chosen by looking at English ones.

Neither fault raised an error. Neither had anything to do with language ability. Both were token budgets that had been written as if a token were the same amount of speech for everyone.

The last row of the table is worth a pause, because it ended an argument about cost before it began. At illustrative prices of £1 per million tokens read and £4 per million written, a Bengali message is over three times as long in tokens, and the conversation costs 1.7 times as much, because the 1,500 tokens of instructions, sent every turn, are the same for everybody. With 1,100 Bengali conversations a month, the difference is about £14. No one would wish to save that by giving some tenants a shorter memory.

Four changes followed.

- The facts of a report (address, fault, urgency, times) moved out of the conversation into a small card that the program fills in and inserts into every request. No turn that matters can now fall off the end.
- Limits are set from the dearest language: 95% of good Bengali replies are under 420 tokens, so the limit is 500 for everyone. Nobody pays for a limit that is not reached.
- Finish reasons are counted per language, with an alarm at 2%.
- The model's confidence in "urgent" is corrected with a temperature fitted for each language. English needed 1.6 and Bengali 2.9: the model boasted more in the language it knew less well. A single correction for everyone had been hiding that.

Three months later the figures were 72%, 71%, 66% and 64%. The two that had been lowest gained most and are still lower. The rest of the gap is not about tokens. Reading further conversations showed that many Somali speakers prefer to telephone once a repair is complicated, and that the assistant took some polite Bengali phrasings of a serious leak for minor ones. The first is a choice to respect. The second is work for next month, with examples written by the repairs officer.

### Side by side

| | Rescue call sheet | Puppet theatre | Repairs line |
| --- | --- | --- | --- |
| Good answers per question | One | Hundreds | One set of facts, many phrasings |
| Temperature | 0 | 1.0, with varied prompts | 0 for the facts, 0.6 for the replies |
| What a mask is for | Every field, with "not stated" | Nothing | The card, not the conversation |
| How confidence is used | To rank fields for a reader | Not at all | A corrected threshold, per language |
| The number that mattered | Invented values per form | Names the painter accepts | Reports booked, per language |
| What nearly went wrong | A form that could not say "nobody told us" | Turning up the heat | Averages that hid two languages |

## Five printouts to diagnose

Most mysteries about a model's output are solved by looking at the tokens instead of the text. Here are five printouts, made up for practice. Each comes with the complaint that arrived with it. Decide what is wrong before you read the paragraph below it.

**"The deposit letters stop in the middle."**

```text
visible text     ... and the remainder of your deposit will be retur
tokens used      400 of 400   (visible 61, reasoning 339)
finish reason    length
```

The limit of 400 looks generous for a 90-token letter. But 339 of the tokens went on reasoning that nobody saw, and the letter got what was left. Raising the limit fixes it today. The lasting fix is to budget the two separately, and to refuse to post any letter whose finish reason is "length".

**"The hall assistant told someone the wrong day."**

```text
The 0.97 | hall 0.95 | is 0.99 | free 0.96 | on 0.98 | Thursday 0.31 | . 0.90
                                            second choice: Tuesday 0.29
```

Six tokens of grammar at over 0.9, and one token of fact at 0.31 with a rival two points behind. The model does not know which day the hall is free. No prompt wording will tell it. It needs the calendar in its prompt, or a tool that reads it. Notice how a single average over the sentence, a perplexity of 1.23, would have looked like confidence.

**"Our dashboard says refund 0.81, but the messages it sends to refunds are half wrong."**

```text
labels            refund, replace, delay
first token odds  re 0.81 | del 0.19
after "re"        fund 0.52 | place 0.48
```

The dashboard reads the odds of the first token and prints the name of the label it finally wrote. But `re` begins two labels. The odds of *refund* are $0.81 \times 0.52 = 0.42$, of *replace* 0.39 and of *delay* 0.19. The model was torn, and the dashboard hid it. Multiply along the whole label, or give the labels different first tokens.

**"It greets the customer and then says nothing."**

```text
visible text     Dear Mrs Achterberg,
finish reason    stop sequence "\n\n"
```

Nothing is wrong with the model. After the greeting comes a blank line, and somebody had made a blank line the stop sequence, back when the assistant wrote single paragraphs. Use a marker that cannot occur in the text, or none, and rely on the end-of-text token.

**"The two prompts are identical and the answers are not."**

```text
old   Your   answer   :
new   Your   answer   [C2]   [A0]   :
```

They print identically and are not the same. Somebody edited the template in a program that puts a *no-break space* before a colon, as French printing does. It is a different character, stored as the two bytes C2 and A0, and this tokeniser had no merge for it. For cases like this, keep a small tool to hand:

```python
def first_difference(left, right):
    """Where two token lists part company: the position and the next few tokens of each, or None."""
    for place in range(max(len(left), len(right))):
        if left[place:place + 1] != right[place:place + 1]:
            return place, left[place:place + 3], right[place:place + 3]
    return None
```

Give it the tokens of the prompt that worked and of the prompt that does not. Position 0 means that the system message changed. A position deep in the middle points at the piece of the template that was glued there. `None` means that the prompts really are the same, and you should look at the settings and the model name.

## Four bad days

The incidents are invented and the mechanisms are not. Each begins with what people saw.

### The menus that ended early

A company cooks lunch for 41 schools. Every evening a model turns tomorrow's menu into a short notice for parents in English, Polish and Tamil. The last line lists what the meal contains: nuts, milk, egg.

| When | What happened |
| --- | --- |
| 3 March | The service starts. The limit is set at 160 tokens, because the longest of 30 English trials took 131 |
| 3 to 19 March | Notices go out in three languages. English parents are pleased. The other two groups say nothing |
| 20 March | A father telephones: "The Tamil one never says what is in it. Is that on purpose?" |
| 20 March, an hour later | A cook compares the versions. Every Tamil notice lacks the last line. Some Polish ones do too |
| 21 March | The limit is raised to 600, and any notice whose finish reason is "length" is held back |

![Lengths of 400 notices in each language against a limit of 160 tokens. All the English ones, around 97 tokens, are to its left. About one in eight of the Polish ones, around 139, lies beyond it. Nearly all the Tamil ones, around 234, lie beyond it](01-cut-short.svg)
<p align="center">Figure 15: One limit, three languages; everything to the right of the line lost its ending</p>

What makes this case frightening is how well it was hidden. The text that remained was correct and well written. The model puts the most important line last, the service cuts from the end, and the cut fell just after the pudding, at a full stop, often enough to look finished. The reason "length" had been returned with every single one of those notices. Nobody had written the line of code that looks at it.

Nobody was hurt. The changes went further than the limit. Allergens are now copied from the kitchen's own database by the program and printed above the notice, since they were never something to be *written* at all. The model was asked for prose and is now given only prose. And the first lines of the test set are the longest menus in the most expensive language.

### The same settings on a new engine

A puzzle magazine drafts 600 clue ideas a night with an open model on its own machine, at temperature 1.3 and top-p 0.95. Editors keep about one in twelve. In June the team moved to a faster engine. The model file was the same, and the settings were copied with care.

The next morning hardly one draft survived to its last word: "Flower found in a cathedral, wax Nebraska the the of". Suspicion fell on the model file, which had been converted to a more compact number format for the new engine. The team converted it again, more precisely. No change. They went back to the original format, and lost four days and most of the speed they had gained. No change.

On the fifth day an engineer stopped reading drafts and asked a narrower question: do the two engines disagree about the *scores*, or about what happens to them afterwards? She sent both the same ten prompts and printed the twenty highest raw scores for the next token. They matched to two decimals. The model was innocent. Whatever was wrong came after it.

The old engine applied the temperature last. The new one applied it first. At 1.3, that is the difference between the two middle columns of the table in "When the tail takes over": a tail that is gone, and a tail that holds more than a quarter of the odds. With temperature 1.0 and min-p 0.05 on the new engine, editors were soon keeping one draft in ten, better than before.

What she did on the fifth day belongs in every migration on the first: compare the raw scores, then the odds after the filters, then the text. The first of the three to differ tells you where to look.

### The space nobody could see

A charity that advises on benefits receives 700 letters a day. A model gives each one of nine labels, and the odds of the label decide whether a person checks it. In a monthly sample of 200 letters, the labels had been right 93% of the time.

On 2 May an adviser improved the wording of the prompt in the web page where prompts were kept. The new wording was tested on five letters and all five came out right. In the sample drawn on 21 May, 168 of 200 were right, or 84%.

What people believed, in order: that the new wording was worse; that spring letters are different; that the provider had changed the model without telling them. The first was tested by putting the old wording back, by copying it out of an old email *into the same web page*. Accuracy stayed at 84%, which seemed to clear the wording and convict the provider.

The web page was the culprit. Its editor quietly replaced the ordinary space before a colon with a no-break space. The prompt had ended in "Label :" for a year, and the model had always gone on from there with one of the nine labels. Now the text before the colon was one that it had hardly ever seen, and the odds after it were flatter. The right label still came first most of the time, so nothing looked broken. It took nineteen days and one run of `first_difference` on the logged tokens of 1 May and 3 May.

Prompts now live in files beside the code, and a test refuses any character outside a short list. The sample of 200 is drawn weekly, since 9 points on 200 letters is far outside what chance does and would have been plain in the first week. And the team has a new rule about ruling things out: undoing a change means restoring the exact bytes, by copying the logged prompt and not the email.

### The night of the long summaries

A county archive had 9,000 letters to summarise, one night, by the cheapest means: a small open model that had never been tuned to chat, shown three examples of a letter followed by `<summary>` and a short summary. A summary takes about 180 tokens, so at £4 per million the job should have cost £6.50. The code stopped the model at `</summary>`.

| Time | What happened |
| --- | --- |
| 17:40 | An archivist tidies the examples in the prompt and renames the tag to `<note>`. The stop sequence in the code still says `</summary>` |
| 18:00 | The job starts, 64 letters at a time. For each one the model writes a good note, then `</note>`, and carries on: it writes *another letter*, of its own invention, and a note about that, and another |
| 18:13 | The first batch is finished, after 32,000 tokens a letter, the largest limit the model allows |
| 23:00 | The machine is running flat out, which is what the operator expects of a night job |
| 07:30 | The spending limit of £500 is reached, and the service refuses further requests |
| 09:00 | The archive opens to find 3,900 summaries, most of them followed by dozens of letters that nobody ever sent |

The model did precisely what a base model does. Its prompt was a document in which letters and notes alternate, and it continued the document. Nothing in it ever learnt that one is enough. The stop sequence was the only thing that ended an answer, and it lived in a different file from the tag that it was meant to match.

The worst consequence was not the bill. The invented letters were plausible, with local surnames and dates, and for two days they sat in the archive's search index. Removing them took longer than writing the summaries by hand would have taken for that shelf.

Two repairs cost nothing. The tag and the stop sequence are now one constant, used in both places. The limit is 400 tokens, chosen for the job, which would have turned the disaster into 9,000 slightly untidy notes and a bill under £15. A third needs a line of code: every night job checks its first 50 results before it goes on, and stops itself if they are three times longer than planned.

## Running it

Four habits keep a feature built on this loop in order: record enough to replay any answer, watch how answers end, test the ordinary code around the model, and treat a change of model as a change of everything.

### What to record

For each call, one record like this one from the invented menu service, with the text itself kept separately under the rules that your users were promised (Chapter 9, Keeping People Safe):

```text
when            2026-11-03T08:14:22Z       feature         menu-notice
model           small-2026-08              prompt version  p-4f21 (bytes hashed)
temperature     0.4                        top-p           0.95
max tokens      600                        seed            none
tokens read     1,310 (1,180 from cache)   tokens written  233 (reasoning 0)
finish reason   stop                       language        ta
weakest token   "10:30" at 0.41            seconds         5.9
```

Each entry is there because a story above needed it. The prompt version is a hash of the *bytes*, so that an invisible space changes it. Written tokens are split into reasoning and visible, for the letter that ran out of room. The language is there because every average in this chapter that hid something hid it behind a language. The weakest token, when the service returns odds, is the quickest way into a wrong answer.

### Watch how answers end

The share of answers cut off by the limit is the cheapest alarm there is, and it must be counted per group: by feature, by language, by model. The difficulty is small numbers. If one answer in 200 is normally cut, is three in 200 today a fault or luck?

```python
from math import comb

def chance_of_at_least(count, total, usual):
    """The probability of `count` or more events in `total` tries, if each has odds `usual`."""
    return 1 - sum(comb(total, k) * usual ** k * (1 - usual) ** (total - k) for k in range(count))

def ending_report(calls, usual=0.005, doubt=0.01):
    """calls: (group, finish reason). Groups cut off more often than luck allows: group -> (cut, all)."""
    total, cut = Counter(group for group, _ in calls), Counter(group for group, why in calls if why == "length")
    return {group: (cut[group], n) for group, n in total.items()
            if cut[group] and chance_of_at_least(cut[group], n, usual) < doubt}
```

Three or more in 200 would happen by luck on about 8 days in 100, so it is not worth waking anyone. Five or more would happen on fewer than 4 days in 1,000. `ending_report` stays silent for the first and speaks for the second. With a line that adapts to the size of the group, the same alarm serves the language with 5,000 calls a day and the one with 40.

| Watch | Normal in the menu service | Look into it when | First suspects |
| --- | --- | --- | --- |
| Share cut off, per language | Under 0.5% | `ending_report` names a group | A new template, a longer source, a model that reasons |
| Tokens written, median and 99th percentile | 233 and 310 for Tamil | The 99th doubles | A loop, a lost stop sequence |
| Tokens read | 1,310 | It moves by a tenth | A template or document grew |
| Average log probability, where offered | −0.21 | It falls by 0.05 for a day | Changed input, changed prompt bytes, changed model |
| Same 50 prompts, run nightly | 47 to 50 pass | Below 45 | The provider, your last release |

The figures belong to the invented menu service. The last row is the one that settles arguments: it uses fixed inputs, so if it moves, the change is on the machine's side and not in the world.

### Testing code that has a model in it

You cannot write a unit test for a poem, but most of what goes wrong around a model is ordinary code, and it can be tested with ordinary tests. Replace the model with a script that behaves badly on purpose. This function decides what a reader may see and whether to call it finished:

```python
def deliver(pieces, reason, stops=()):
    """Token bytes and the finish reason in; the text to show and whether it is a whole answer out."""
    stream = SafeStream(stops)
    shown = "".join(stream.push(piece) for piece in pieces) + stream.push(b"", last=True)
    finished = reason == "stop" or stream.stopped is not None
    return shown, finished and bool(shown.strip())
```

And here are six awkward models to try it on, with `</answer>` as the stop sequence. Each is two lines in a test file.

| Awkward model | What it sends | Reason | Shown | Whole? |
| --- | --- | --- | --- | --- |
| Never stops | "la " 400 times | length | all 400 | no |
| Says nothing | no tokens at all | stop | nothing | **no** |
| Splits letters | "Żółw", one byte at a time | stop | Żółw | yes |
| Dribbles the tag | `Yes.</`, then `ans`, then `wer> and more` | length | Yes. | yes |
| Is cut inside a letter | "café" without its last byte | length | caf and a replacement mark | no |
| Ends like a tag | `is x <` | stop | `is x <` | yes |

The second row is the one that most code gets wrong. The reason is "stop", there was no error, and there is nothing there. The last row is the one that loses a character if you forget to say when the text has ended. Add a seventh whenever production teaches you one. None of this needs a real model, so it runs in milliseconds with every change to your code, and it leaves the slow, costly tests on real models free to ask the only question that needs them: is the text any good?

### Changing the model

A new model is a new tokeniser, a new set of habits and often a new set of dials. Go through this list even for a version that the provider calls compatible.

1. Count tokens again, per language, on 100 stored inputs. Reset every limit from the 99th percentile, not from a memory of the old model.
2. Check which settings it accepts, and whether it reasons before answering.
3. Compare label tokens. Two labels that began differently may now share a first token.
4. Fit confidence again. An old temperature on a new model is a wrong number with a respectable history.
5. Run the fixed prompts through both, and read the 20 that differ most. Do not only count them.
6. Move a small share of real traffic first, and keep the old model ready until a full week, with its weekend, has passed.

### Ten questions for a design review

Put these to anyone who proposes a feature built on a language model, yourself included. Each has a story in this chapter behind it.

1. *Which statements in the output must be true, and where does each come from?* If the answer is "the model knows", there is no source.
2. *What does it write when it has nothing to say?* Ask to see an example.
3. *What is the longest good answer, in tokens, in the most expensive language?* A limit without that number is a guess.
4. *What does the program do when the finish reason is "length"?* "It hasn't happened" means that nobody has looked.
5. *Which parts of the output does code check, and against what?* Digits, names and totals first.
6. *Which settings differ from the default, and what went wrong without them?* A setting without a story was copied from somewhere.
7. *What does the stated confidence decide, and on which labelled examples was it tested?*
8. *If the same request came twice, would a difference matter?* If so, where is the first answer stored?
9. *What will the prompt look like after 30 turns?* Print one.
10. *Which group of users would be the last to complain?* Look at their output first.

The last one catches more than the other nine together. The Tamil-speaking parents and the Bengali-speaking tenants saw the fault on the first day. Nobody had asked them.

## Common mistakes

| Mistake | What you see | Fix |
| --- | --- | --- |
| Budgeting in words, not tokens | Requests fail or cost more than planned, especially in other languages | Count with the model's own tokeniser; measure each language |
| High temperature for factual tasks | The same question gets different facts | Lower it, and supply the facts in the prompt |
| Expecting temperature 0 to be repeatable | Tests fail at random | Store outputs; compare meaning, not exact text |
| Ignoring the finish reason | Truncated JSON breaks the parser; answers end mid-sentence | Check it on every call; handle "length" explicitly |
| Trusting token probabilities as confidence | High-probability wrong answers slip through | Check how well probabilities match accuracy on your own data |
| Letting history grow until it hits the window | Errors after long chats; old turns crowd out documents | Give each part of the prompt a fixed budget |
| A repetition penalty left on for tables and code | Lists that go wrong towards the end | Zero for anything that repeats by nature |
| A forced format with no way to say "unknown" | Perfect forms full of invented values | Add the value, and explain it in the prompt |
| Copying settings from one engine to another | Fluent before, babble after | Compare the odds after the filters on a few prompts |

## A mock interview

The setting is new. Between the lines are notes on what the interviewer is weighing.

**Interviewer:** We publish knitting patterns. A designer gives us a chart, a grid of symbols, and a technical editor writes it out in words: "Row 1: knit 2, purl 2, repeat to end." We sell in six languages. I'd like a model to write the text. How would you approach it?

**Candidate:** What happens today when a pattern has a mistake in it?

**Interviewer:** Someone reaches row 60 of a jumper, finds the stitches don't add up, and unpicks a week of evenings. Then they write to us. We print a correction and lose a customer.

**Candidate:** So a wrong number is expensive and it is found late, by the customer. A clumsy sentence is cheap. That splits the job for me. Which stitches, how many, which rows: that is in the chart already, as data. I wouldn't ask a language model to produce it. I'd turn the chart into row instructions with ordinary code, and use the model for what is really writing, such as the introduction, the notes on yarn, and explaining an unusual stitch.

*A strong opening. Many candidates start by choosing a model. This one asked what a mistake costs, and removed the riskiest part from the model's hands in the first two minutes.*

**Interviewer:** That's sensible, but our designers' charts are not all data. About a third arrive as a photograph of squared paper with notes in pencil. And the house style for rows varies: "k2, p2" in English, other abbreviations in German, and some languages that write it out. We did try simple templates. They came out stiff, and wrong in Finnish.

**Candidate:** Then the model has a part in the rows after all. I'd split that in two. Reading the photograph into a grid is one step, and a person confirms the grid against the picture, because everything rests on it. From the grid, code makes a plain structure: row number, a list of stitches with counts, what repeats and how often. The model turns that structure into a sentence in the target language and style. Then code reads the sentence back and compares.

**Interviewer:** Reads it back how?

**Candidate:** The abbreviations are a small fixed set per language, so a parser is feasible: `k2` is two stitches, `yo` adds one, `k2tog` removes one. It expands the sentence, counts the stitches, and checks two things. The row must equal the structure it came from, and it must use up exactly the stitches that the row before left on the needle. I'd never ask the model whether the row adds up. It doesn't see stitches. It sees tokens like `k2tog`, or perhaps `k · 2 · tog`, and arithmetic over those is unreliable.

*Good. The candidate used a fact about tokens to justify a design, and did not recite it for its own sake.*

**Interviewer:** What settings would you use for the row sentences?

**Candidate:** Temperature zero, and a low frequency penalty, say 0.3, so it doesn't drone.

**Interviewer:** Here is a sleeve. Forty rows of "knit 2, purl 2, repeat to end".

**Candidate:** Ah. No. The penalty would be a disaster here. Every row uses the same few tokens, and by row ten the right token would have been used so often that the penalty overtakes its lead. It would start writing "knit 3" somewhere in the middle, exactly where nobody looks. Penalty zero. In this product, droning is correct.

*A wrong turn, corrected at once. The interviewer picked the example to give the candidate a chance to see it, and seeing it is what earns the mark.*

**Candidate:** I'd go further. Forty identical rows shouldn't be generated forty times. The structure says "rows 1 to 40, the same", and the sentence should too. That's shorter, clearer, and it is what a good technical editor would write.

**Interviewer:** Would you constrain the output?

**Candidate:** For the row sentences, yes, if we can run the model ourselves. The abbreviations and numbers could be masked to the ones in the structure for that row. If the row contains only `k` and `p` with twos, then nothing else can be written. But I'd watch the share of the odds that the mask leaves. If the model keeps wanting to write something the mask forbids, then either the structure is wrong or the model hasn't understood the style, and I want that logged and not smoothed over.

**Interviewer:** Suppose we use a hosted service that offers only a schema and nothing about shares.

**Candidate:** Then a schema for the shape, and the parser behind it for the truth. If the parser objects, one retry with the objection included. After that, a person. I'd expect the retries to be rare, and if they aren't, the count tells us so.

**Interviewer:** Six languages. Anything change?

**Candidate:** Everything counted in tokens. I'd take twenty finished patterns, count tokens in all six, and set the limits from the longest language, at its 99th percentile. A pattern is long, perhaps 3,000 words, so in the dearest language it could be 10,000 tokens or more. I'd write it section by section, not in one request: yarn notes, back, front, sleeves. If one section is cut off, I lose one section, and I'll know, because I'd check the finish reason on each.

**Interviewer:** Why not in one go? Wouldn't it be more consistent?

**Candidate:** It would help the style, a little. But a long answer has more chances to go wrong, and the attention available for the structure of row 87 thins out as thousands of tokens of earlier rows pile up. For consistency I'd put a short glossary in every request: how we say "stocking stitch" and "cast off" in this language. That is cheaper than hoping it remembers.

*The candidate names a mechanism and offers a cheaper alternative, without being asked for either. The interviewer has stopped steering and started asking about edges, which is a good sign.*

**Interviewer:** An editor complains that the same pattern, run twice, gives different wording. She has to read it all again.

**Candidate:** She's right to complain. Temperature zero won't guarantee it, because a hosted model can flip a near tie from run to run, depending on what else is on the machine. So don't run it twice. Store each section with a fingerprint of what went in: the structure, the glossary, the prompt, the model. If none of those has changed, serve the stored text. If the designer changes row 12, only the section with row 12 is written again, and we show the editor the difference and not the pattern.

**Interviewer:** The marketing team would like the introductions to be livelier.

**Candidate:** That's a different task and it gets different settings. Several drafts at a normal temperature, and somebody picks. If the drafts all sound alike, I'd change what goes into the prompt before I touched the temperature: the designer's note, the place the pattern is named after, last year's best introductions.

**Interviewer:** How will you know that it works?

**Candidate:** For rows, the parser gives an exact answer: the share of patterns with no stitch error, and I'd want that at 100% on a set of 200 old patterns before launch, since the check is what guarantees it. The model's quality shows up in a different number, how often the check had to step in. For the prose, native-speaking knitters compare the model's section with an editor's without knowing which is which. And after launch, the number I'd take to your director is corrections printed per hundred patterns, by language. If Finnish is three times the others, the average will hide it.

**Interviewer:** Last one. A knitter asks the assistant on your site, "Can I use thinner yarn for this?" What should it do?

**Candidate:** That isn't in the pattern, and the model will have a fluent opinion. I'd let it explain the principle, that thinner yarn gives a smaller, looser garment unless you change the needles, and say that this pattern hasn't been tested that way. What I wouldn't let it do is produce new stitch counts. If people ask that often, it's a product: our code can recompute a pattern for a different gauge, and the model can explain the result.

*The answer keeps the line that was drawn in the first two minutes: code owns the numbers. With more time, the interviewer would have asked about photographs that the reading step gets wrong, and about who owns a pattern's text if a designer objects to the model's wording.*

## Interview questions

**Explain temperature to a product manager.** It controls how adventurous the model is when it picks each word: low means it nearly always takes the most likely word, high means it sometimes takes less likely ones. Low for answers that must be consistent, higher where variety is the point.

**Top-k or top-p?** Top-k keeps a fixed number of candidates; top-p keeps however many cover a fixed share of the probability, so it adapts to the model's confidence. I would use top-p (or min-p), leave top-k off or generous, and tune on a test set one setting at a time. I would also find out whether the engine applies the temperature before or after them.

**The same question gave two different answers at temperature 0. Is that a bug?** Not necessarily. The scores can differ slightly between runs, depending on how requests are batched on the hardware, and a near tie can flip one token and everything after it. If the answers differ in substance, the model was torn on this question, which is worth fixing at the source: supply the fact, or constrain the format.

**How would you estimate the monthly token cost of a new feature?** Requests per month, times prompt and answer tokens per request, measured with the real tokeniser on real samples, times their prices (answer tokens usually cost several times more, and hidden reasoning is charged as answer). Then add retries, multi-sample checks and a margin for long conversations, and measure each language separately.

**Why does a model invent facts, and what reduces it?** For a fact it never learnt, a plausible guess is more likely than an admission of ignorance, and lowering temperature only makes the guess consistent. Supplying the facts, giving it tools, explicitly allowing "I don't know" and checking answers against sources all help.

**What is attention, in a minute, to somebody who writes ordinary software?** A soft dictionary lookup. Every earlier token offers a key and a value; the current position forms a query. An ordinary dictionary returns the value whose key is equal. Attention scores every key against the query, turns the scores into shares that add up to one, and returns the values mixed in those shares. Queries, keys and values are produced by learnt numbers, so what counts as a match is learnt too.

**Why do tokenisers work on bytes?** So that nothing is unrepresentable. With 256 starting pieces, any text in any script can be encoded, including typing mistakes and emoji. The price is that rare scripts fall back to two or more tokens per character, and that a single token may be half a character, which code that displays a stream must handle.

**Would you use beam search for a chat assistant?** No. It looks for the likeliest whole text, and for open questions that text is short and bland. Good writing is made of mostly likely words with some unlikely ones. I would sample. I would compare whole candidates when the possible answers are few and fixed, such as labels, where greedy decoding can pick the wrong one because two labels share a first token.

**A model returns valid JSON every time and the data is often wrong. What do you look at?** First, whether the schema has room for "not stated", because a forced field with no such value turns ignorance into an invention. Then whether the prompt explains that value. Then the finish reasons, in case values are being cut. Then the input: is the fact in there at all? Valid JSON tells you about the mask, not about the model.

**How would you decide whether 0.8 from this model means anything?** Collect a few hundred labelled examples from real traffic, group them by stated odds and compare each group with the share that was right. If the groups are off in a consistent direction, fit one temperature on half of them and check it on the other half. Repeat after any change of model or prompt, and per language if there are several. Until then I would use the odds only to rank.

**What does a longer context window change in a design?** It removes some cutting and joining, and it lets whole documents be read together. It does not remove cost or delay, both of which grow with what you send, and a detail competes with everything around it. I would still choose what goes in, and I would test at the length I expect in production, with near misses in the text.

**An answer arrives empty, with no error. Name three causes.** A model that reasons first spent the whole limit before writing anything visible. A stop sequence matched at the first character, often a newline. Or the first token chosen was the end-of-text marker, which happens when the prompt already looks finished, for example because it ends with a complete reply. The finish reason and the token counts tell the three apart.

**Fine-tuning made the answers better and the confidence useless. Why?** The odds after training reflect the examples and the judgements used in it. If every training answer is confident, the model learns that answers are confident. Accuracy and calibration are separate properties, so measure both. A fitted temperature usually repairs most of it, for labels and short answers.

**Someone proposes asking the model five times and taking the majority. When is that good value?** When errors are expensive, the answer is short and comparable, and the model's mistakes scatter, as they do for guessed numbers and names. It is poor value when the mistakes agree, as with outdated facts or a misleading prompt, since five copies of one error look like certainty. I would try it on a labelled set and compare it with spending the same money on putting the fact in the prompt.

**What would you put in a log line for every call, if you could keep only six things?** The model name, a hash of the exact prompt template, the settings, tokens read and written, the finish reason, and the language or customer group. With those I can explain most changes in cost, most cut-off answers and most sudden drops. The text itself matters more than any of them, but it is personal data and lives under different rules.

## Try it

1. Three tokens have scores 2, 1 and 0. What are their odds at temperature 1? What happens at 0.5?
2. Why might a model that writes well fail to count the letters in a word?
3. With scores 3, 1 and 0, which tokens survive top-p of 0.8 at temperature 1, and with what odds?
4. A support message in English averages 60 tokens. The same messages in another language average 170. Your plan assumed 100 tokens per message on average and half the traffic in each language. Is the budget right?
5. A conversation has turns of 500, 2,000, 300, 300 and 400 tokens, oldest first, and the history budget is 2,500. Which turns does `fit_history` keep? Would skipping be better here?
6. A lamp shop's word list holds "lamp" 6 times, "lamps" 4 times and "clamp" 3 times. Work out the first three merges by hand, using the tie rule of `learn_merges`. How are "clamps" and "camp" then cut?
7. Three tokens x, y and z have scores 3, 2 and 0. Apply temperature 2 and top-p 0.9 in both orders. Who survives in each?
8. After your filters, 0.05% of the odds at each token still belong to nonsense. You will accept at most one answer in twenty with a senseless token in it. How long may answers be?
9. A model labels letters. The first token is `in` 0.50, `com` 0.35 or `praise` 0.15. After `in` come `voice` 0.60 and `quiry` 0.40; after `com` always comes `plaint`. What does greedy decoding answer, and what is the likeliest label?
10. A frequency penalty of 0.25 is on, and the right token always leads an unused rival by 4 points. The model copies a table with three commas in every row. In which row can a comma first go wrong?
11. Work out one attention step by hand: query $(1, 2)$; keys $(2, 0)$, $(1, 1)$ and $(0, -1)$; values 10, 20 and 30.
12. `SafeStream` watches for a blank line, `"\n\n"`. The pieces arrive as `"Row one.\n"`, `"Row two."`, `"\n"`, `"\nRow three."`. What is shown after each?
13. In your logs, 50 answers were given with stated odds between 0.9 and 1.0, 0.95 on average, and 41 of them were right. Is the model boasting, or could that be bad luck?
14. You move to a model that reasons before it answers. On your test inputs the visible answers average 140 tokens, with a 99th percentile of 300. The hidden reasoning averages 900, with a 99th percentile of 2,400. What limit do you set, and what happens to the cost of writing?
15. Write `answer_or_silence(answers, need)`, which returns the commonest of several sampled answers if its share is at least `need`, and `None` otherwise. Ask `MemoryModel` for every route five times and answer only when three of the five agree. If a mistake costs 3 points, is this better or worse than the line of 0.5 on the model's own odds?

### Worked answers

1. At temperature 1 the odds are 0.665, 0.245 and 0.090, as computed in the worked example. At 0.5 the gaps double, giving 0.867, 0.117 and 0.016: the favourite becomes much stronger and the last token nearly disappears.
2. A word may be a single token, so its letters are never in front of the model; it must recall each token's spelling indirectly. Writing well needs only knowledge of which tokens follow which, and that it has.
3. The weights are 1, $e^{-2} = 0.135$ and $e^{-3} = 0.050$, total 1.185, so the odds are 0.844, 0.114 and 0.042. The first token alone reaches 0.844, which passes 0.8, so it is the only survivor, with odds 1.
4. No. The real average is $(60 + 170) / 2 = 115$ tokens per message, 15% over plan, and the messages in the second language cost nearly three times as much as the English ones. Budget each language separately.
5. Walking back: 400, 300, 300 (total 1,000), then 2,000 would make 3,000, over 2,500, so it keeps the last three turns. Skipping the long turn to keep the 500-token one would fit, but leaves a hole where the long turn was; if that held the rider's question, the answer would make no sense. Summarise a huge turn instead.
6. The pairs `l a`, `a m` and `m p` all occur 13 times. The tie goes to the one that sorts first, `a m`. Now `l am` and `am p` tie at 13, and `am p` sorts first. The third merge is `l` with `amp`. So "clamps" becomes `c · lamp · s`, and "camp" becomes `c · amp`. The shop never sold a camp bed, and the piece "amp" was learnt on the way to "lamp" all the same: every merge leaves its halves in the vocabulary.
7. At temperature 1 the odds are 0.705, 0.259 and 0.035. At temperature 2 they flatten to 0.547, 0.331 and 0.122. With the temperature first, x and y reach only 0.878, short of 0.9, so z is kept too, with its 12%. With the filter first, x and y reach 0.965 and z is dropped; then the temperature is applied to the two that are left, giving 0.622 and 0.378. Same settings, and in one order a token with a score three points below the best is written one time in eight.
8. You need $(1 - 0.0005)^n \ge 0.95$, so $n \le \ln 0.95 / \ln 0.9995 = 102.6$. Answers of up to 102 tokens. That is one good paragraph, which shows how small a leak has to be. Halving the leak doubles the length.
9. Greedy takes `in`, then `voice`, and answers "invoice", whose odds are $0.50 \times 0.60 = 0.30$. "Inquiry" has 0.20 and "praise" 0.15. The likeliest label is "complaint", at 0.35. The letter a charity or a shop would least like to misfile is the one that greedy decoding hides.
10. The lead of 4 is used up after 16 commas, when the comma ties with its rival. Five rows use 15. The first comma of row 6 is written with a penalty of 3.75 and is safe; the second comma of row 6 is a tie, and the third is lost. A sample of the first five rows would have looked perfect.
11. The products are $1 \cdot 2 + 2 \cdot 0 = 2$, $1 + 2 = 3$ and $-2$. Divided by $\sqrt{2}$ they are 1.414, 2.121 and −1.414. Softmax gives shares of 0.324, 0.657 and 0.019, and the blend is $3.24 + 13.14 + 0.57 = 16.95$. The answer is not any of the three values. With shares this mild, attention returns a mixture; training has to widen the leads before it returns something close to a copy.
12. First "Row one.", with the line break held back, since it may be the start of a blank line. Then a line break and "Row two.", because the held character turned out to be innocent. Then nothing, with one line break held. Then nothing, and the stream stops: the held break and the new one form the blank line, and "Row three." is never shown.
13. If each answer were right with odds 0.95, then 41 or fewer right out of 50 would happen by luck less than once in a thousand times. So it is boasting, at least in this band. The correction is another matter: 41 of 50 is a rough estimate of the true rate, and anything from about 0.7 to 0.9 would be compatible with it. Collect more labels before you fit a temperature.
14. The limit has to cover both. The two 99th percentiles add up to 2,700, and a limit of about 3,000 leaves a margin. Watch the share cut off, since the two need not peak together. The tokens written rise from 140 to 1,040 per answer, so the cost of writing goes up more than seven times, and so does most of the waiting. If the test set does not show a clear gain, keep the reasoning for the requests that need it.
15. The function stands below this list. With the same five draws as in the table of agreement, 236 routes get an answer, 218 of them right and 18 wrong, for $218 - 54 = 164$ points. The line of 0.5 on the model's own odds gave 280 right and 16 wrong, for 232 points. Five samples cost five times as much and tell you less than the odds they were drawn from, which is no surprise once you say it aloud. Sampling is for the services that do not show you the odds, and for long answers, where the odds of one wording say little about the odds of one meaning.

The function for exercise 15:

```python
def answer_or_silence(answers, need):
    """The commonest answer if enough of the samples agree on it, otherwise None."""
    best, share = agreement(answers)
    return best if share >= need else None
```

## Summary

A language model scores every possible next token, turns the scores into odds, picks one and repeats. Text is cut into tokens learnt from frequent chunks of bytes, so costs, limits and speed are all measured in tokens, and a language that the tokeniser seldom saw pays more for the same sentence.

Temperature reshapes the odds, and top-p, top-k and min-p cut off the unlikely tail, which would otherwise take over as the temperature rises. The order in which an engine applies them matters. Greedy decoding is consistent but can loop, and can miss the likeliest whole answer. Penalties cure loops and damage tables. A mask makes the shape right and says nothing about the content, so give every field a way to say "not stated".

Find out why each answer ended. Show only text that can no longer change. Do not expect identical answers, even at temperature zero.

Attention lets a model find and copy what stands in its prompt, facts it never saw in training included. The context window is a budget shared by instructions, documents, history, hidden reasoning and the answer, and a detail has to compete with everything around it.

Log probabilities say how torn the model was. Whether 0.9 means nine in ten has to be measured, and can often be repaired with one number. A model makes things up because plausible text and true text are different things, most of all for facts it seldom read. The cures, in the chapters that follow, all work by making the true answer, or an honest "I don't know", the plausible one.
