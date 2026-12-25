# 08. Fast Enough and Affordable

A demo serves one person who is happy to wait. A product serves thousands who are not. The difference is mostly about how tokens are read and written.

This chapter follows a ferry company whose assistant answers questions about sailings, bookings and changes. On a normal day it holds about 40,000 conversations of four turns each, and one in ten of them falls in the busiest hour. On a stormy morning, when sailings are cancelled at six o'clock, five times as many people arrive in that hour, all wanting to rebook. The assistant must answer them quickly, and the bill must stay sensible.

You will meet the ferry in two shapes. For most of the chapter it pays a provider for each token. In some sections it runs a small open model on a rented card, because that is the easiest place to see why providers charge and behave as they do.

## How to read this chapter

Prices, hardware figures and traffic in this chapter are illustrative, chosen to be roughly realistic; put in your own. The examples use a large model at £2 per million input tokens and £8 per million output tokens, with input read from a cache at £0.20, and a small model at a tenth of those prices. The listings are plain Python and every result quoted came from running them. The serving engine is a toy with a made-up clock: it shows the shape of what real engines do, and its numbers are not a forecast for your hardware. Where I describe how a real engine or provider behaves, I read its documentation or the original paper in December 2026. Such rules change, so read them again before you build on them.

| Part | Sections | When to read it |
| --- | --- | --- |
| Measuring | What fast enough means; a stopwatch in the right place; reading and writing | First reading |
| Reading once | The cache, shared beginnings, the provider's rules, long conversations | First reading. This is where the easy money is |
| Doing less | Shorter prompts and answers, stored answers, cost per success, routing | First reading |
| Serving many | Batching, a small engine, guessing ahead | Second reading; skip it if you will never run a model |
| The whole product | Streaming, the request around the model, limits, budgets, hosted or your own, load tests | Second reading, with your own traffic figures beside you |
| Applying | Three organisations, five bad days, seven readings, running it, a mock interview, questions, exercises | The night before an interview, start at "Seven readings" and go back for what you cannot explain |

If you have twenty minutes, read "A stopwatch in the right place", "Share the work of reading", "Do less work", "Know your costs" and "Plan for limits".

## What fast enough means

"Fast" is several numbers, and each matters for a different reason:

| Measure | What the user feels | Ferry target |
| --- | --- | --- |
| Time to first token | Is anything happening? | Under 1 second for most, under 2 for 95% |
| Time per token | Does the text keep up with my reading? | Under 50 ms, that is, at least 20 tokens a second |
| Total time | When can I act on the answer? | Under 6 seconds for a typical answer |
| Cost per conversation | Nothing; the business feels it | Under 2p on average |

Set targets on percentiles, not averages. The book *Systems at Scale* (Chapter 2, Rough Numbers) explains why the slow tail matters, and the next section shows how an average can hide it.

### Where the targets come from

Targets should come from people, and there is good evidence to start from. The usability writer Jakob Nielsen, building on work by Robert Miller in 1968 and Stuart Card and colleagues in 1991, gives three limits for any computer system. Up to about 0.1 seconds, an answer feels instant. Up to about 1 second, a person notices the delay and keeps their train of thought. At about 10 seconds their attention goes elsewhere, and anything longer needs a sign of progress. So the first token belongs under one second, and nothing should leave the screen still for ten.

For the flow of text, the yardstick is reading. A review of 190 studies by Marc Brysbaert, published in 2019, puts silent reading of English non-fiction at 238 words a minute on average. That is four words a second, or about 5.3 tokens. A model that writes 20 tokens a second is already four times faster than its reader. Beyond that, speed buys little for someone who reads every word, and a good deal for someone who skims, or who is waiting for the last line of a table.

Published benchmarks give a second opinion. MLPerf, the industry's shared benchmark, first tested a 70-billion-parameter model with limits of 2 seconds to the first token and 200 milliseconds per token. In 2025 it added an interactive version with 450 milliseconds and 40 milliseconds, after looking at how people used chat products. Both apply at the 99th percentile. For the same model, what counts as interactive has become four or five times stricter in about a year.

### Three readers, three targets

The same assistant can have three clocks.

- **A person reading a chat.** The first token matters most, and then a flow above reading pace.
- **A program reading JSON.** Nothing is usable until the last bracket. Only the total time counts, and a fast start is worth nothing.
- **A person listening on the telephone.** Speech runs at about 150 words a minute, slower than reading, so any model keeps up. The first *sentence* is everything, because the voice cannot start with half of one. The theatre near the end of this chapter is built around that.

Write the target down for each feature with its reader beside it. "The assistant should be fast" has started many projects that made the wrong number smaller.

## A stopwatch in the right place

Most teams' first measurement is wrong, in one of two ways. Either it is taken on the server, which does not see the mobile network, or it is a single number called latency. Take the time on the reader's device as each piece of text arrives, and keep all of the times.

```python
from itertools import pairwise
from math import ceil

def stream_report(sent, arrivals):
    """What one reader felt, from the clock times at which the tokens reached them."""
    if not arrivals:
        raise ValueError("no token arrived")
    gaps = [later - earlier for earlier, later in pairwise(arrivals)]
    return {"first": arrivals[0] - sent, "total": arrivals[-1] - sent,
            "per_token": sum(gaps) / len(gaps) if gaps else 0.0,
            "longest_gap": max(gaps, default=0.0)}

def percentile(values, share):
    """The smallest value that at least `share` of all the values do not exceed."""
    if not values:
        raise ValueError("no values")
    return sorted(values)[max(0, ceil(share * len(values) - 1e-9) - 1)]

def reader_waits(arrivals, pace=5.3):
    """Seconds a reader is left without words after the first one, reading `pace` tokens a second."""
    if not arrivals:
        return 0.0
    ready, waited = arrivals[0], 0.0
    for arrived in arrivals:
        waited += max(0.0, arrived - ready)
        ready = max(ready, arrived) + 1 / pace
    return waited
```

`stream_report` turns the arrival times of one answer into four numbers. `per_token` leaves out the first token, because the first wait belongs to reading and queueing. Tools disagree about this. The benchmark that comes with the vLLM engine divides the time after the first token by the number of tokens minus one, as here; other tools divide the whole time by all the tokens, which mixes the two and makes short answers look slow. When you compare two measurements, first ask how each was made.

`reader_waits` asks the question that matters: how long is a person left with nothing to read? It walks through the text at reading pace, and adds up the time spent waiting for a token that has not come yet.

Here are four answers of 150 tokens. All of them finish 4.54 seconds after the question was sent, so a chart of total time shows four identical points.

| Answer | First token | Average per token | Longest gap | Reader left waiting after the start |
| --- | --- | --- | --- | --- |
| Even | 0.79 s | 25 ms | 0.03 s | 0 |
| Slow to start | 2.79 s | 12 ms | 0.01 s | 0 |
| A pause of 1.5 s after 100 tokens | 0.79 s | 25 ms | 1.52 s | 0 |
| The same pause after 4 tokens | 0.79 s | 25 ms | 1.52 s | 0.81 s |

![Four charts of tokens against time. In each, a solid line shows tokens arriving and a dashed one tokens being read. The even answer pulls far ahead of the reader. The slow one starts two seconds late and then pulls ahead. A pause after 100 tokens is a flat step that the reader never reaches. A pause after four tokens is a flat step that the reader runs into](08-stopwatch.svg)
<p align="center">Figure 1: The same finishing time, felt four different ways</p>

The third and fourth answers have the same four statistics. The reader of the third never notices the pause, because 100 tokens are nineteen seconds of reading and the text is far ahead by then. The reader of the fourth is stopped after three words. So do not raise an alarm on every gap. Measure the gaps in the first twenty tokens separately, and treat later ones as a sign about the engine and not about the reader.

### The average that hid a tenth of the customers

Suppose that 90 requests take 0.6 seconds to the first token and 10 take 4 seconds. The mean is 0.94, under the ferry's target of one second. The median is 0.6. `percentile(times, 0.95)` is 4.0, twice the limit. Every one of those statistics is correct, and only the last would make anyone look.

Then split the percentile before you start to explain it. Ferry staff found that nine of the ten slow requests in such a sample came from conversations of more than fifteen turns, and the tenth from a phone at sea. Neither is a problem with the model. The useful fields to store with every request are the ones that let you make that split:

| Field | What it separates |
| --- | --- |
| Feature and prompt version | One slow feature from a slow service |
| Input tokens, and how many came from the cache | Long prompts from cold ones |
| Output tokens, with hidden reasoning counted apart | Long answers from slow writing |
| Time in our own queue, time to first token, time of last token | Waiting, reading and writing |
| Finish reason, and whether the reader was still there | Completed answers from cut or abandoned ones |
| Model name and version, as the reply reports it | A change on the provider's side |

Log the numbers, and not the text. A log of prompts is a copy of everything customers have ever typed, with all that follows from that (Chapter 9, Keeping People Safe).

### Did it really get faster?

A change goes live at noon. The 95th percentile over the hundred requests before was 0.33 seconds, and over the hundred after it is 0.06. Champagne?

Both of those figures come from the same unchanged machine. They are two of 58 samples that I cut from one run of the toy engine you will meet later, at 48 requests a second. Over the whole run, the 95th percentile is 0.13 seconds. In runs of a hundred requests it wandered from 0.06 to 0.33. That should be no surprise, since the 95th percentile of a hundred numbers rests on the five largest, and slow requests come in clumps: a queue that is long for one customer is long for the next.

So compare like with like and use plenty of it. Send alternate conversations to the old version and the new one during the same hours, for at least a day. Count thousands of requests, not hundreds. Compare the 50th percentile as well, which is steadier. And if the difference disappears when you leave out one bad quarter of an hour, there was no difference; there was a bad quarter of an hour.

### One row of the log

Here is such a row, made up, for the fourth message of a ferry conversation:

```text
feature       assistant        prompt version  41     kind        what to bring
model asked   large            model served    large, version of 2 September
own queue     0.04 s           first token     0.23 s last token  4.05 s
input         3,830 tokens     from the cache  3,616  fresh       214
output        152 tokens       hidden          0      finish      stop
attempts      1                reader left     no     cost        £0.00237
```

It is worth being able to read one aloud. The prompt has 3,830 tokens, so this is a fourth turn. All of it came from the cache except the last answer, the new question and a few tokens at the end of a block. Reading 214 tokens takes 0.04 seconds, and with the network that is the 0.19 between our queue and the first token. Then 151 more tokens came in 3.82 seconds, 25 milliseconds each. The cost is $214 \times 2 + 3{,}616 \times 0.2 + 152 \times 8$ over a million. More than half of it is the answer.

Once a month, add up the cost column and compare it with the invoice. The ferry's first comparison was 9% short. The missing calls came from a notebook on somebody's laptop and from retries inside a library, which nobody had logged because nobody knew that they existed. A log that agrees with the invoice to within a per cent or two can be trusted for everything else in this chapter.

## Reading is quick, writing is slow

The model reads the whole prompt at once and writes the answer one token at a time. So there are two delays to think about:

- **Time to first token,** which grows with the length of the prompt.
- **Time per token,** which sets how fast the text flows.

$$\text{total} \approx \text{first token} + \text{tokens written} \times \text{time per token}$$

```python
def answer_times(prompt_tokens, answer_tokens, read_rate, write_rate, overhead=0.0):
    """Seconds until the first token appears, and until the answer is complete.

    read_rate and write_rate are tokens per second; overhead covers the network,
    queueing and anything else that happens before the model starts reading.
    """
    first = overhead + prompt_tokens / read_rate
    return first, first + answer_tokens / write_rate
```

The first prompt of a ferry conversation has 3,200 tokens. Of these, 3,000 are the same for everyone: instructions, policies and the day's timetable. The other 200 are the customer's booking, 140, and the question, 60. Suppose the hosted model reads 5,000 tokens a second, writes 40 a second, and the network and queue add 0.15 seconds. The first token arrives after $0.15 + 3{,}200 / 5{,}000 = 0.79$ seconds.

| Answer length | First token | Complete |
| --- | --- | --- |
| 100 tokens | 0.79 s | 3.29 s |
| 150 tokens | 0.79 s | 4.54 s |
| 400 tokens | 0.79 s | 10.79 s |

Writing dominates. Going from 400 tokens to 150 saves over six seconds; halving the prompt would save 0.32. A prompt of 12,000 tokens, from pasting in the whole season's timetable, would push the first token to 2.55 seconds, which is when people start to wonder whether anything is happening.

![A time line for one request: 0.15 seconds of network and queue, 0.64 seconds reading the prompt, the first token at 0.79 seconds, then 150 tokens at 25 milliseconds each until 4.54 seconds; a second line shows the same request writing 400 tokens and finishing at 10.79 seconds](08-request-timeline.svg)
<p align="center">Figure 2: Where the seconds go for one answer</p>

### Why writing is slow

Writing each token uses every number in the model, and those numbers live in the accelerator's memory. For one conversation, the speed of writing is set mainly by how fast the weights can be read from memory, not by how fast the arithmetic is done. Reading a prompt is different: all its tokens are processed together, so each weight read from memory is used thousands of times, and the arithmetic becomes the limit.

```python
def write_ceiling(parameters, bytes_each, bandwidth):
    """Most tokens per second one conversation can be written at, if writing each
    token means reading every weight from memory once. Bandwidth in bytes per second."""
    return bandwidth / (parameters * bytes_each)

def read_seconds(parameters, prompt_tokens, operations_per_second, utilisation=0.4):
    """Rough time to read a prompt: about two operations per parameter per token."""
    return 2 * parameters * prompt_tokens / (operations_per_second * utilisation)
```

Take an accelerator with 80 GB of memory that moves about 3 TB a second and does about 1,000 trillion operations a second at 16-bit precision. An 8-billion-parameter model at 2 bytes per number is 16 GB, so one conversation can be written at most at $3 \times 10^{12} / (16 \times 10^9) = 187.5$ tokens a second. Stored at 1 byte per number, the ceiling doubles to 375. A 70-billion-parameter model needs 140 GB, so it is split across two cards; with 6 TB a second of memory traffic between them, the ceiling is about 43 tokens a second, close to the hosted model above.

Reading 3,000 tokens takes the 8-billion-parameter model about $2 \times 8 \times 10^9 \times 3{,}000 / (10^{15} \times 0.4) = 0.12$ seconds, and the 70-billion one about 1.05 seconds on one such card. The `utilisation` of 0.4 admits that real work never keeps the arithmetic units fully busy. These estimates ignore the attention work, which grows with the length of the context and matters for very long prompts.

They are rough, but they explain the shape of everything else in this chapter. Writing for one person wastes the arithmetic units, which stand idle while the weights are fetched. The cure is to write for many people at once, and most of the rules that providers set, from cache discounts to batch prices, follow from trying to do that.

## Remember what has been read

To write each token, the model looks back at all the earlier ones. For every token in the text, in every layer, it has worked out a *key* and a *value*: the key says what the token has to offer, and the value is what it passes on. (Chapter 1, One Token at a Time, builds a model that looks back in this way.) The keys and values of earlier tokens never change when a new token is added, so an engine works them out once and keeps them. This store is the *KV cache*.

A tiny model shows that the store changes the work and nothing else.

```python
import random
from math import exp, log

class Lookback:
    """One attention head over a tiny vocabulary. Counts the key and value pairs it works out."""
    def __init__(self, size, rng):
        table = lambda: [[rng.gauss(0, 1) for _ in range(size)] for _ in range(size)]
        self.keys, self.values, self.queries, self.made = table(), table(), table(), 0

    def next_token(self, last, pairs, rng):
        """Weigh every earlier token's value by how well its key suits the last token's query."""
        fits = [sum(q * k for q, k in zip(self.queries[last], key)) for key, _ in pairs]
        weights = [exp(fit - max(fits)) for fit in fits]
        mixed = [sum(w * value[i] for w, (_, value) in zip(weights, pairs)) / sum(weights)
                 for i in range(len(self.keys))]
        return rng.choices(range(len(mixed)), [exp(score) for score in mixed])[0]

    def write(self, prompt, count, keep, seed=1):
        """Write `count` tokens after a prompt of at least one.

        With keep=True, earlier keys and values are stored and reused.
        """
        text, stored, rng = list(prompt), [], random.Random(seed)
        for _ in range(count):
            if not keep:
                stored = []
            for token in text[len(stored):]:
                stored.append((self.keys[token], self.values[token]))
                self.made += 1
            text.append(self.next_token(text[-1], stored, rng))
        return text[len(prompt):]
```

`write` can be run both ways. With `keep=False`, it forgets everything after each token and works out all the keys and values again, as a naive program would. Give it a prompt of 300 tokens and ask for 50:

| | Tokens written | Key and value pairs worked out |
| --- | --- | --- |
| Forgetting after every token | 4, 23, 21, 6, 13, 13, … | 16,225 |
| Keeping them | 4, 23, 21, 6, 13, 13, … | 349 |

The two texts are identical, because the numbers that went into every choice are identical. For the ferry's first answer, 3,200 tokens of prompt and 150 written, the same count is 491,175 pairs against 3,349. Without the cache, chat with a large model would not be a product.

The price is memory, which grows with every token in every open conversation. It is often what limits how many people one machine can serve.

```python
def cache_bytes_per_token(layers, kv_heads, head_size, bytes_each=2):
    """Memory the KV cache needs for one token: a key and a value, per head, per layer."""
    return 2 * layers * kv_heads * head_size * bytes_each

def conversations_that_fit(memory, weights, spare, per_token, tokens_each):
    """How many conversations of `tokens_each` tokens fit in what the weights leave."""
    room = memory - weights - spare
    if room <= 0:
        raise ValueError("the weights leave no room for a cache")
    return int(room // (per_token * tokens_each))

def held_in_blocks(tokens, block=16):
    """Tokens of cache a conversation holds when memory is handed out in blocks."""
    return -(-tokens // block) * block
```

Take shapes typical of an 8-billion-parameter open model: 32 layers, 8 key-value heads, 128 numbers per head, 2 bytes per number. Each token needs $2 \times 32 \times 8 \times 128 \times 2 = 131{,}072$ bytes, 128 KiB. A conversation of 4,000 tokens holds about half a gigabyte.

On the 80 GB card, the weights take 16 GB; keep 4 GB spare for working space, and 60 GB is left for the cache. That fits 114 conversations of 4,000 tokens. The 8 heads matter here. Such a model has 32 heads that ask questions, and lets each group of four share one set of keys and values, a design called *grouped-query attention* (Ainslie and colleagues, 2023). With a set for every head, each token would need four times as much and only 28 conversations would fit.

### How the memory is handed out

Four turns into a ferry conversation the prompt has grown to 3,980 tokens. Averaged over the four turns, a conversation holds about 3,590 while its answer is being written. How many fit now depends on the bookkeeping.

A simple server reserves room for the longest conversation it allows, say 8,192 tokens, the moment a conversation starts. Only 55 fit, and 56% of the reserved space is empty. This waste was measured in 2023 by the authors of vLLM (Kwon and colleagues): in the systems they profiled, only 20 to 38% of the cache memory held actual tokens. Their remedy, *PagedAttention*, is borrowed from operating systems. Memory is handed out in small blocks as each conversation grows, and a table for each conversation says where its blocks are. With blocks of 16 tokens a conversation of 3,590 holds 3,600, and 127 fit.

Blocks bring a second gift. If two conversations begin with the same text, their tables can point at the same blocks. All ferry conversations begin with the same 3,000 tokens, which fill 187 blocks. Those 2,992 tokens are held once, and each conversation adds only its own 608. Now 747 fit.

![An 80 GB bar split into 16 GB of weights, 4 GB spare and 60 GB of cache. Below it, three ways to use the cache: reserving 8,192 tokens each holds 55 conversations, with 56 percent of the space empty; blocks of 16 tokens hold 127; blocks with the shared beginning stored once hold 747](08-kv-memory.svg)
<p align="center">Figure 3: The same 60 GB of cache, used in three ways</p>

Same card, same model, nearly fourteen times the people. Two consequences follow for anyone who writes prompts. Long conversations are expensive in memory as well as in money: one conversation of 100,000 tokens holds about 13 GB, a fifth of the cache. And a prompt whose beginning is shared is cheap for the machine to hold as well as to read, which is why providers are willing to charge you less for it.

## Share the work of reading

If many requests begin with the same long text, the work of reading it can be shared. Put the fixed part first, such as instructions, examples and documents, and the part that varies last.

The reason lies in the last section. A token's key and value depend on every token before it. So stored work can be reused only for an identical *beginning*: change one token, and everything after it is different. vLLM's design notes describe how an engine does this. It cuts the prompt into blocks, and files each full block under a hash of its tokens and of everything before it. A new request looks its blocks up one by one from the start and stops at the first that is missing.

```python
def prefill_work(prompts, block=16):
    """Tokens each prompt must read afresh, if every full block read before is kept.

    A block can be reused only when it and everything before it match exactly, so
    each block is filed under the block that came before it. The last token is
    always read, because the model needs its scores to start writing.
    """
    known, work = {}, []
    for tokens in prompts:
        parent, reused = 0, 0
        for start in range(0, len(tokens) - len(tokens) % block, block):
            key = (parent, tuple(tokens[start:start + block]))
            if key in known:
                reused += block
            else:
                known[key] = len(known) + 1
            parent = known[key]
        work.append(len(tokens) - min(reused, max(len(tokens) - 1, 0)))
    return work
```

Each block's key is the pair (number of the block before it, the tokens in it), so a block matches only if everything before it matched too. After the first miss, the chain gets a new number that nothing else shares, and reuse stops. Only full blocks are stored, so the last partial block is always read again.

Run 1,000 first questions from ferry customers through `prefill_work`:

| Layout | Tokens read for the first request | For each later one | Total for 1,000 |
| --- | --- | --- | --- |
| Fixed part first | 3,200 | 208 | 210,992 |
| Customer details first | 3,200 | 3,200 | 3,200,000 |
| The time, to the minute, at the top; 20 requests a minute | 3,200 | 208, or 3,200 each new minute | 357,600 |

With the fixed part first, 2,992 tokens are reused, and each request reads only 208: 15 times less work than putting the customer's details first. The first token arrives after $0.15 + 208 / 5{,}000 = 0.19$ seconds in place of 0.79. A timestamp at the top lets only requests in the same minute share. A date that changes once a day costs one full read a day, which is harmless. It is anything that changes per request or per minute that does the damage, so put it at the end.

![Two layouts of the same prompt for three requests: with customer details first, every request differs from its first token and all 3,200 tokens are read each time; with the fixed 3,000 tokens first, they are read once and shared, and each later request reads only its own 208 tokens](08-prefix-order.svg)
<p align="center">Figure 4: Only an identical beginning can be shared</p>

### What quietly changes a beginning

Nobody puts a random number at the top of a prompt on purpose. These do the same thing, and each looks innocent in a code review.

| What it looks like | Why the beginning differs |
| --- | --- |
| A list of ports built from a Python `set` | The order of strings in a set can differ from one process to the next |
| JSON written from a database row | Fields come in whatever order the query returned them |
| Tool definitions added when a customer has a vehicle | Providers place tools before everything else, so the whole prompt changes |
| "You are helping Mrs Doyle" in the first line | One prefix for each customer |
| A test group that gets a different instruction | Two prefixes. That is fine for a large group, and a full read each time for a tiny one |
| Spaces or line endings that depend on the machine | Different tokens that no human eye will see |

Sort every list, fix the order of fields, and build the fixed part in one function that receives no request data at all. Then no caller can put a name into it.

## Renting the provider's memory

Hosted services share this work for you and pass on much of the saving. I read the caching pages of three large providers in December 2026, those of Anthropic, Google and OpenAI. They agree on the principle, that only an exact beginning counts, and differ on nearly everything a budget depends on.

| Question to ask | What the three pages said |
| --- | --- |
| Do I have to mark where the shared part ends? | One asks for a mark in the request, or a switch that places it for you. One does it by itself. One does both, depending on the model |
| How long must the beginning be? | From 512 to 4,096 tokens, depending on the model. Shorter ones are simply not cached, and at least one page says plainly that there is no error |
| What does reading from the cache cost? | A tenth of the input price or less; the newest models are cheaper still |
| What does writing to it cost? | 1.25 times the input price on two of them, and on the third from January 2027. A longer life costs more: 2 times for an hour on one, 2.5 times for twelve hours on another |
| How long does it last? | From five minutes to half an hour by default, renewed by use on some. One promised nothing at all on the day I read it |
| Who shares it with me? | Nobody outside your own organisation or project |

The page that asks for a mark also has a trap worth knowing whatever provider you use. An entry is written at the mark and nowhere else. If you put the mark after the customer's question, you store a beginning that nobody will ever send again, pay the higher price for writing it, and never get a reading back. The mark belongs after the last thing that is the same for the next request.

### When does paying to write pay back?

If writing costs 1.25 and reading 0.1, the scheme is worth using only when enough requests arrive before the entry expires. If requests come at random, the chance that the next one arrives in time is easy to compute.

```python
def warm_share(per_hour, minutes):
    """Chance that a prefix is still cached when the next request comes, if requests arrive at
    random, `per_hour` on average, and every use restarts a life of `minutes`."""
    return 1 - exp(-per_hour * minutes / 60)

def prefix_price(per_hour, minutes, write=1.25, read=0.1):
    """Average price of a prefix token, where 1 is the price of an ordinary input token."""
    share = warm_share(per_hour, minutes)
    return share * read + (1 - share) * write

def busy_enough(minutes, write=1.25, read=0.1):
    """Requests an hour above which paying to write the cache is cheaper than not using it."""
    return -log(1 - (write - 1) / (write - read)) * 60 / minutes
```

`warm_share` is the chance that at least one request arrives within the life of the entry, for arrivals at random, when every use starts the life again. `prefix_price` mixes the two prices by that chance. `busy_enough` solves for the rate at which the mixture costs exactly 1, the price of not bothering.

| Requests an hour with the same beginning | Entry lives 5 minutes, write 1.25 | Entry lives an hour, write 2 |
| --- | --- | --- |
| 1 | 1.16 | 0.80 |
| 3 | 1.00 | 0.19 |
| 6 | 0.80 | 0.10 |
| 12 | 0.52 | 0.10 |
| 60 | 0.11 | 0.10 |

![Two falling curves of the price of a prefix token against requests an hour. The five-minute entry falls below the price of no cache at 2.9 requests an hour and reaches a tenth of it at about a hundred. The one-hour entry starts higher, crosses at 0.7 an hour and is near a tenth by five an hour](08-warm-cache.svg)
<p align="center">Figure 5: Below three requests an hour, a five-minute cache costs more than none</p>

The ferry has at least a hundred conversations an hour even at night, so its fixed part is always warm. A feature used by six harbour masters is not. For that one, buy the longer life, or accept the full price and move on: 3,000 tokens at £2 a million is 0.6 of a penny.

Conversations have their own clock. The booking and the earlier turns are shared with nobody, so the only request that can reuse them is the same customer's next message. If the customer goes to find a credit card and comes back after six minutes, a five-minute entry has gone. The fixed part is still warm, thanks to everyone else, and only the customer's own few hundred tokens are read again.

For the rest of this chapter I leave the charge for writing out, to keep the sums short. It would add 0.04 of a penny to a ferry conversation that costs 0.91 of a penny, and change no decision.

### Warming up before the crowd

A cache that is cold at six in the morning is cold for whoever asks first, and for everyone who arrives in the same second, because an entry can be used only once the first reply has begun. For a crowd that comes on the hour, send one request with the real fixed part a minute earlier. Some services let you ask for no output at all, so that you pay for the write and nothing more.

Keeping a prefix warm all night by sending a request every four minutes costs 3,000 cached tokens each time, 15 times an hour: about 0.9 of a penny an hour. That is cheap. It is also usually pointless, because the first customer of the morning pays only 0.6 seconds and 0.6 of a penny for a cold start. Do it where a slow first answer is the whole product, such as a voice line.

### A cache tells tales

Whoever shares a cache with you can learn something by timing it. If a prompt that begins "Patient: Janet Marsh, diagnosis:" comes back quickly, somebody has sent that beginning recently. In late 2024, Gu and colleagues tested 17 providers this way, found caching at 8, and at 7 of them found that customers were sharing one cache. They told the providers before they published, and several changed their systems. The documentation of the large ones now says who shares with whom.

If you run your own engine for several customers, the same question is yours. vLLM accepts a `cache_salt` with each request, which is mixed into the hash of the first block, so that only requests with the same salt can share. Give each customer organisation its own salt. You lose the sharing between customers and keep the sharing within each, which is nearly all of it.

## Long conversations

Every turn of a chat sends the whole conversation again. The fixed part is sent every turn, and each earlier question and answer is sent once for every later turn, so the tokens read grow with the square of the number of turns.

```python
def chat_tokens(fixed, asked, answered, turns, cached=False, own=0):
    """Tokens over a whole chat in which every turn sends everything so far again.

    `fixed` is the same for everyone; `own` (a customer's booking) is the same for the
    whole chat. Returns (read afresh, read from the cache, written). With cached=True,
    whatever an earlier request already sent, including the fixed part, comes from the
    cache, and only the previous answer and the new question are read afresh.
    """
    fresh = from_cache = 0
    for turn in range(1, turns + 1):
        prompt = fixed + own + (turn - 1) * (asked + answered) + asked
        new = own + asked if turn == 1 else asked + answered
        if cached:
            fresh, from_cache = fresh + new, from_cache + prompt - new
        else:
            fresh += prompt
    return fresh, from_cache, turns * answered

def price(fresh, from_cache, written, read_price=2.0, cache_price=0.2, write_price=8.0):
    """Pounds for some tokens. Prices are per million: the ferry's large model by default."""
    return (fresh * read_price + from_cache * cache_price + written * write_price) / 1e6
```

At turn $t$ the prompt holds the fixed part, the booking, $t-1$ earlier exchanges and the new question. With caching, the previous request's prompt is already stored, so only the previous answer and the new question are new. That is a best case: it assumes that the customer replies before the entry expires.

With 3,000 fixed tokens, 140 of booking, 60-token questions and 150-token answers, at the large model's prices:

| Turns | Read | Written | Cost | Read afresh with cache | Cost with cache |
| --- | --- | --- | --- | --- | --- |
| 1 | 3,200 | 150 | £0.0076 | 200 | £0.0022 |
| 4 | 14,060 | 600 | £0.0329 | 830 | £0.0091 |
| 8 | 31,480 | 1,200 | £0.0726 | 1,670 | £0.0189 |
| 16 | 76,400 | 2,400 | £0.1720 | 3,350 | £0.0405 |
| 30 | 187,350 | 4,500 | £0.4107 | 6,290 | £0.0848 |

The second line is the ferry's ordinary conversation, and it is worth remembering: 3.3 pence without the cache, and 0.9 with it. At 40,000 conversations a day, that is £1,317 or £364 a day. Over a thirty-day month it is about £39,500 or £10,900. The order of the prompt is worth £28,600 a month.

Doubling the turns from 8 to 16 more than doubles the reading. Caching cuts the cost about four times, but the growth remains. Cap the history with the budget from Chapter 1, summarise old turns, or start a fresh conversation when the topic changes. One warning goes with that advice: dropping the oldest turn at every step changes the beginning at every step, and throws the discount away. Chapter 4, Models That Use Tools, puts numbers on it under "Folding too often costs more than not folding". Let the history grow, and cut it rarely and in large pieces.

## Do less work

There are five ways to do less, and they are worth trying in this order, because each one down the list costs more care.

1. **Do not call the model.** A rule or a stored answer may do.
2. **Ask for less.** Say how long the answer should be.
3. **Send less.** Trim the history and pass on only the passages that matter.
4. **Do it later.** Work without a deadline can often run in batches at a lower price.
5. **Call a smaller model.** Send easy requests to a small one and hard ones to a large one, and test the split carefully.

Before you start, find out where a saved token is worth most. Add one token to one place in the prompt or answer, run the month again with `chat_tokens` and `price`, and take the difference:

![Four bars showing what one more token costs the ferry in a month: 96 pence in the fixed part, 3 pounds 12 in the booking, 11 pounds 4 in the question, and 46 pounds 32 in the answer](08-token-worth.svg)
<p align="center">Figure 6: One token more, in four places, for a month of 1.2 million conversations</p>

The bars differ by a factor of 48. A token in the fixed part is read 4.8 million times a month, almost always from the cache. A token in the answer is written at the highest price and then read again as part of the history in every later turn. So a week spent trimming a cached prompt by a third, 1,000 tokens, saves £960 a month, and one sentence that shortens answers from 150 tokens to 100 saves £2,316, and takes 1.25 seconds off every reply. If your prompt is not cached, the first bar is ten times longer, and trimming moves up the list.

### Asking for less

"Be brief" does little, because the model cannot know what you mean by it. These work better, and are easy to test:

- Give a shape: "Answer in at most three sentences. Put the answer itself in the first."
- Give one example of the right length. Models copy the length of examples more faithfully than they follow a number.
- Offer the rest: "If there is more to say, end by offering it in one short question."
- Forbid the usual padding by name: repeating the question, restating the policy, wishing the customer a pleasant journey.

The token limit is a backstop and not an instruction. The model does not see it coming, so a tight limit gives you the first half of a long answer. The ferry sets it to 300, twice the usual length, and checks the finish reason on every call (Chapter 1): an answer cut off by the limit must not be shown as complete.

Short can also be too short. If the answer leaves something out, the customer asks again, and the extra turn costs about 0.2 of a penny. The shorter answer saved 0.05. So if one reader in four has to ask again because of the cut, the saving is gone, and so is their patience. When you shorten answers, watch the average number of turns.

Models that think before they answer need a separate look. Their reasoning is charged as output (Chapter 1), and it can be many times longer than the answer. Most services offer a setting for how much effort to spend. Set it for each feature, not once for the product: a question about cabin sizes needs none, and rebooking a lorry and two cars across a tidal timetable may need a good deal.

### Ask for the change, not the whole

When the reader is a program, there is another kind of waste to look for. The harbour office uses the assistant to update notices: "the 14:10 now leaves at 14:40, tell the people with vehicles to queue at gate B". The first version sent the notice, 900 tokens long, and asked for the corrected notice back. The model wrote 900 tokens to change twelve words. It took over 22 seconds, and now and then it improved a sentence that nobody had asked it to touch.

The second version asks for a list of replacements: the old words exactly as they stand, and the new ones. That is about 60 tokens and one and a half seconds. Code applies them, and refuses if the old words do not occur exactly once. The cost falls from 0.94 of a penny to 0.27, the untouched text is certain to be untouched, and the office sees the change at a glance.

The same thought applies to records. Field names are written out in every answer, so `{"customer_requested_departure_time": "14:10"}` pays for a long name each time that it is used. Short names in the model's output, turned into long ones by your code, are free. So is leaving out what you know already: the model need not repeat the booking number that you gave it. And if it must choose from a list, let it answer with one word, and do not ask for an explanation that no one will read. If you do want the reason, for finding mistakes later, ask for it first and in ten words, since a reason written after the choice cannot have influenced it.

### A prompt on a diet

The ferry's fixed part had grown for a year, and everyone was afraid to touch it. Two people spent an afternoon with it, a month of logged questions and one question: when a rule is taken out, which of the 300 test conversations change? The figures are invented; the method is the point.

| Part | Tokens | A month's cost | What they found | What they did | After |
| --- | --- | --- | --- | --- | --- |
| Instructions | 640 | £614 | Eleven of 31 rules changed no test answer | Removed those, one at a time | 420 |
| Four example dialogues | 520 | £499 | Two taught the same as the others | Kept two | 260 |
| Policies | 980 | £941 | Four policies covered 91% of the questions that needed any | Kept those four, moved the rest to a search | 610 |
| Today's sailings | 860 | £826 | Used by 70% of conversations | Kept, in a tighter format | 610 |

The tighter format is worth a look, since it cost nothing. The sailings had been pasted as JSON, with the field names repeated for each of 38 sailings. As a table with one header line, the same facts took 250 tokens fewer.

They stopped at 1,900 tokens, which saves about £1,060 a month. Would they do it again for that? The person who led it said she would have done it for nothing. With twenty rules in place of 31, the assistant broke fewer of them, and the next person to add one could read the whole prompt in a minute. She also learnt where to stop. Their provider's minimum for caching was 1,024 tokens. Had they cut to 1,000, every token would have gone back to full price, and the shorter prompt would have cost over three times as much as the long one.

That arithmetic is worth doing for any prompt near the line. At a tenth of the price for cached tokens, 1,000 uncached tokens cost as much as 10,000 cached ones. (The rest of this chapter keeps the prompt of 3,000 tokens, so that its sums go on agreeing with each other.)

## Answers you already have

"Is the 07:30 from Port Ellis running?" is a lookup in the sailings table, answered by a template, in milliseconds, for nothing. A few rules or a small classifier send such questions straight to the table. For anything that a database knows exactly, this is better than a model in every way: faster, cheaper, and right.

Between that and a full call to the model there are several places where earlier work can be kept. They differ mainly in how wrong they can make you.

| What is kept | Looked up by | What a hit saves | How it goes wrong |
| --- | --- | --- | --- |
| The whole answer | The exact question, and everything the answer depended on | The call | Stale after a change; leaks if the key leaves out who asked |
| An answer to a *similar* question | Closeness of meaning | The call | A right answer to a different question |
| The result of a tool or a search | Its inputs | Time before the model starts | Stale; harmless if the life is short |
| The embedding of a text | The text and the model's version | A small call | Hardly at all |
| The reading of a prompt's beginning | The exact tokens | Most of the reading | Never: the result is the same |

The last row is the safest and the first two are the riskiest, which is the opposite of how they are usually advertised. Chapter 3, Answers From Documents, shows what belongs in the key of a stored answer, and what happened when a manager's answer reached a driver. Chapter 10, A Museum Guide, shows how to choose the line above which two questions count as the same. What I add here is the money, because it changes how much care the second row deserves.

```python
def answer_cache_value(requests, hit_share, wrong_share, saved, harm):
    """Pounds gained or lost by reusing answers. wrong_share: share of the hits that return
    the answer to a different question; `harm` is what one of those costs."""
    hits = requests * hit_share
    return hits * saved - hits * wrong_share * harm
```

A ferry request costs about 0.23 of a penny. A wrong answer about a sailing, given confidently, can cost a missed boat, and in calls to the office about 80 pence at the least. Put both in: of 160,000 requests a day, say 20% are answered from a store of similar questions, and one in a hundred of those hits is wrong. `answer_cache_value(160000, 0.2, 0.01, 0.0023, 0.80)` is −£182. The store saves £74 a day in calls and does £256 of damage.

One wrong hit cancels about 350 right ones. "Can I bring my dog?" and "Can I bring my dog's bed?" are close in meaning and have different answers. So are the same question asked before and after the noon timetable, and by a foot passenger and a lorry driver. To break even, fewer than three hits in a thousand may be wrong, and few teams measure theirs that finely.

There is still a good case for stored answers, and it rests on speed and care, not on money. Take the thirty questions that come up most, have the harbour office write the answers, and serve those by exact match on a cleaned-up question, or through buttons under the first message. They appear at once, they are right, and somebody has signed them.

## Know your costs

Work out the price per *successful task*, not per call. A cheap model that needs three attempts and a human check may cost more than an expensive one that is right the first time.

```python
def cost_per_success(prompt_tokens, answer_tokens, price_in, price_out, success_rate, rescue_cost):
    """Prices are per million tokens. A failed task costs `rescue_cost` to put right."""
    call = (prompt_tokens * price_in + answer_tokens * price_out) / 1_000_000
    return call + (1 - success_rate) * rescue_cost
```

At the ferry, a failed rebooking goes to an agent: 2 minutes at £24 an hour, so £0.80. A rebooking request has a 4,000-token prompt and a 300-token answer. (I leave the cache out of this section, so that every line can be checked by hand.) On the test set, the large model gets 95% right and the small one 80%:

| Model | Price of the call | Failures | Cost per task |
| --- | --- | --- | --- |
| Large | £0.0104 | 5% × £0.80 = £0.040 | £0.0504 |
| Small | £0.00104 | 20% × £0.80 = £0.160 | £0.1610 |

The small model's call is ten times cheaper, and the task three times dearer. Even for easy questions, with a 3,200-token prompt, an 80-token answer and success rates of 99% and 98%, the large model costs £0.0150 per task and the small one £0.0167: one extra failure in a hundred, at 80p each, outweighs the whole price difference.

There is a quick test that needs no table. Divide the difference in price by the cost of a failure.

```python
def affordable_gap(dear_call, cheap_call, failure_cost):
    """How much less often a cheaper model may succeed before its failures eat the saving.

    A failure must cost something: with failure_cost=0 there is nothing to weigh."""
    return (dear_call - cheap_call) / failure_cost
```

For a rebooking, that is $0.00936 / 0.80$, or 1.2 percentage points. If the small model succeeds more than 1.2 points less often, use the large one. Measuring a difference that small takes thousands of test cases (Chapter 7, Judging Open Answers), so when failures are dear, the honest answer to "is the small model good enough?" is often "we cannot tell, so no".

When failures are cheap, the same sum says the opposite. If a poor answer costs only a rephrased question, worth perhaps 5 pence of a customer's goodwill, the affordable gap is nearly 19 points. The deciding number is the cost of a failure, and it is the one that is missing from most comparisons of models. Ask the people who clear up the failures. They usually know it to the minute.

### Retrying

If a check catches failures, as in Chapter 7, you can try again before calling a person.

```python
def cost_with_retries(call, success_rate, attempts, rescue_cost):
    """Expected cost of a task when a check spots failures, the call is repeated
    up to `attempts` times in all, and a person rescues what is still wrong."""
    if attempts < 1:
        raise ValueError("need at least one attempt")
    fail = 1 - success_rate
    calls = sum(fail ** i for i in range(attempts))
    return calls * call + fail ** attempts * rescue_cost
```

The second call happens only if the first failed, with chance $1 - s$; the third if both failed, $(1 - s)^2$; and a person is needed if all of them failed. With three attempts, the small model's rebooking cost falls from £0.161 to £0.0077, below the large model's £0.0110.

That result is only as good as its assumption: that each attempt fails independently. Usually it does not. A rebooking that the small model got wrong because it misread a vehicle will be misread again. Measure it: rerun the failed cases and count how many now succeed. If only 20% of the retries succeed, and not 80%, the cost of the small model with three attempts is £0.104, twice that of asking the large one once. Chapter 2's rule, repair at most twice, then fall back, applies here too.

A better second attempt is a different one: the same question to the larger model, with the check's complaint attached. That is the subject of the next section.

## Send it to the right model

If some requests are easy and some hard, it seems wasteful to send all of them to the large model. There are two ways to divide them. A *router* looks at the request and chooses a model before anything is written. A *cascade* asks the small model first, checks the answer, and asks the large one only if the check fails.

Both have been studied. FrugalGPT (Chen, Zaharia and Zou, 2023) trained a cascade that, on its test sets, matched the best single model of the day at up to 98% less cost. RouteLLM (Ong and colleagues, 2024) trained routers on people's preferences between answers and cut costs by more than half in some cases without losing quality. Read such numbers beside the price of *your* failures, since these studies count the price of calls and a score for quality, and nobody in them has to be telephoned.

Here is a small world to try both in.

```python
def made_requests(count, rng, noise=0.12):
    """Invented requests: (how hard, how hard it looks, small succeeds?, large succeeds?).

    Most are easy. Both models fail more on hard ones, the small one much more. A single
    draw decides both, so what the large model fails the small one fails too.
    """
    requests = []
    for _ in range(count):
        hard = rng.betavariate(1.2, 3.0)
        luck = rng.random()
        requests.append((hard, hard + rng.gauss(0, noise),
                         luck < 0.998 - 0.75 * hard ** 2, luck < 0.999 - 0.15 * hard ** 2))
    return requests

def routed_cost(requests, line, small=0.00104, large=0.0104, rescue=0.80):
    """Average pounds per task if requests that look harder than `line` go to the large model.

    Needs at least one request. Returns (share sent to the small model, share of failures,
    cost per task).
    """
    sent = [looks <= line for _, looks, _, _ in requests]
    failed = sum(not (s if cheap else l) for cheap, (_, _, s, l) in zip(sent, requests))
    share, wrong = sum(sent) / len(requests), failed / len(requests)
    return share, wrong, share * small + (1 - share) * large + wrong * rescue

def cascade_cost(requests, rng, catch, false_alarm, small=0.00104, large=0.0104, rescue=0.80):
    """Small model first; a check passes its answer or sends the request on to the large one.

    catch: share of wrong answers the check notices. false_alarm: share of right ones it rejects.
    Needs at least one request. Returns (share that needed only the small model, share of
    failures, cost per task).
    """
    stayed = failed = 0
    for _, _, small_right, large_right in requests:
        if rng.random() < (false_alarm if small_right else catch):
            failed += not large_right
        else:
            stayed += 1
            failed += not small_right
    share, wrong = stayed / len(requests), failed / len(requests)
    return share, wrong, small + (1 - share) * large + wrong * rescue
```

`made_requests` invents tasks with a hidden difficulty. Most are easy. The small model succeeds on 91% of them overall and the large one on 98%, and nearly all of the gap is in the hard ones. The router does not see the difficulty. It sees how hard the request *looks*, which is the truth plus some error, as it would be for any classifier. `routed_cost` draws a line: whatever looks harder goes to the large model. `cascade_cost` tries the small one first, with a check that catches a share of the wrong answers and rejects a share of the right ones. Over 40,000 requests, with a failure at 80 pence and at 5:

| Design | Answered by the small model | Failures | Cost, failure 80p | Cost, failure 5p |
| --- | --- | --- | --- | --- |
| Large model for all | 0% | 2.1% | 2.70p | 1.14p |
| Router, cautious line | 22% | 2.3% | 2.65p | 0.95p |
| Router, middle line | 56% | 3.4% | 3.21p | 0.68p |
| Router, bold line | 90% | 6.8% | 5.63p | 0.54p |
| Small model for all | 100% | 9.3% | 7.57p | 0.57p |
| Cascade, check catches 90% | 82% | 2.8% | 2.53p | 0.43p |
| Cascade, check catches 50% | 86% | 5.6% | 4.77p | 0.53p |

![Two charts of cost per task against the share of requests sent to the small model. When a failure costs 80 pence the curve is flat up to about 25 percent and then climbs steeply; its best point saves almost nothing. When a failure costs 5 pence the curve falls to about half at 90 percent. In both, trying the small model first and checking its answer lies below the curve](08-routing.svg)
<p align="center">Figure 7: The same two models and the same router; only the cost of a failure differs</p>

At 80 pence, the best possible line saves 2% over using the large model for everything. At 5 pence it halves the cost. So the first question about a router is not how accurate it is. It is whether you are on the left picture or the right one.

The cascade does better than the router in both, because it judges an answer that exists, and that is easier than judging a question in advance. It leans entirely on its check. When the check catches only half of the wrong answers, the cascade at 80 pence costs nearly twice what the large model does. And it has a cost that the table leaves out: a request that fails the check has waited for two answers. Where people are watching, run a cascade only if the small model's answer and the check together take less than a second.

### Practical matters

**Route by what the request is, before how hard it looks.** The ferry's list has seven kinds of question, found by reading 500 of them. "Rebook a vehicle" always goes to the large model, "what can I bring aboard" always to the small one, and only the kinds in the middle need a classifier. A list of kinds can be read and argued with by the harbour office. A score between 0 and 1 cannot.

**Send doubtful ones up.** The two mistakes do not cost the same. A needless trip to the large model costs a penny; a needless failure costs eighty.

**Do not change model in the middle of a conversation without a reason.** The cache belongs to one model. On changing, the whole history is read afresh by the new one, and the customer may notice a change of manner. Route the conversation at its first message, and move it only upwards.

**Watch each branch on its own.** A router hides a failing model behind a healthy average. Report success by kind of question and by the model that answered. Keep sending a random 1% of small-model requests to both, so that you will know when the gap has moved.

**Teach the small one.** If one kind of question is common and narrow, and the small model fails it, training it on the large model's checked answers may close the gap for good. That is distillation, and Chapter 5, Teaching a Model Your Way, says when it pays.

## Work in groups

From here to the end of "Guess, then check", the ferry has rented a card and runs a small open model for its easy questions. Skip these three sections if you will always pay by the token, but come back to them the first time that a provider's answers slow down at noon.

Writing one token for 64 conversations reads the weights once, the same as for one, so the batch costs little more than a single conversation. If a group had to start and finish together, though, short answers would wait for long ones. Servers therefore let requests join and leave the group after each token. The idea was set out for language models in a system called Orca (Yu and colleagues, 2022), under the name *iteration-level scheduling*. Most people now call it *continuous batching*.

```python
import heapq

def serve(lengths, slots, continuous=True):
    """The step at which each request finishes, if all arrive at step 0 and
    request i needs lengths[i] steps of writing.

    Static batching starts the next group only when the whole group is done.
    Continuous batching hands a freed slot to the next waiting request at once.
    """
    if slots < 1:
        raise ValueError("need at least one slot")
    finish = [0] * len(lengths)
    if not continuous:
        start = 0
        for first in range(0, len(lengths), slots):
            group = range(first, min(first + slots, len(lengths)))
            for i in group:
                finish[i] = start + lengths[i]
            start += max(lengths[i] for i in group)
        return finish
    free_at = [0] * slots  # a heap of the steps at which slots fall free
    for i, length in enumerate(lengths):
        start = heapq.heappop(free_at)
        finish[i] = start + length
        heapq.heappush(free_at, finish[i])
    return finish
```

In static batching, requests are taken in groups of `slots`, and the next group starts when the longest member of the current one finishes. In continuous batching, `free_at` is a heap of the steps at which each slot becomes free; each waiting request takes the slot that frees soonest.

Eight requests arrive together, needing 40, 300, 60, 80, 250, 50, 120 and 30 tokens, and the server has 4 slots:

| | Last finish | Average finish | Share of slot-steps used |
| --- | --- | --- | --- |
| Static | step 550 | step 266 | 42% |
| Continuous | step 300 | step 153 | 78% |

In static batching, the first group runs for 300 steps because of one long answer, while three slots sit idle after steps 40, 60 and 80; request 5, needing 250 steps, cannot start until step 300 and finishes at 550. In continuous batching, it takes the slot freed at step 40 and finishes at 290. Request 6 finishes at 110 instead of 350.

![Two time lines of four slots each. Static batching runs requests 1 to 4 until step 300, leaving slots empty after short requests finish, then requests 5 to 8 until step 550. Continuous batching fills each slot as soon as it frees and finishes everything by step 300](08-batching.svg)
<p align="center">Figure 8: The same eight requests, batched two ways</p>

### Choosing the group size

Bigger groups mean more tokens per second overall and slightly slower text for each person. A step takes longer as the batch grows, because each conversation adds its own cache to read and its own arithmetic. For the 8-billion-parameter model on one card, suppose a step takes 7 ms plus 0.1 ms per conversation in the batch, an illustrative model that you would replace with measurements:

| Batch | Step | Tokens a second, each person | Tokens a second, in total |
| --- | --- | --- | --- |
| 1 | 7.1 ms | 141 | 141 |
| 16 | 8.6 ms | 116 | 1,860 |
| 64 | 13.4 ms | 75 | 4,776 |
| 128 | 19.8 ms | 51 | 6,465 |
| 180 | 25.0 ms | 40 | 7,200 |
| 300 | 37.0 ms | 27 | 8,108 |

```python
def largest_batch(base_ms, per_request_ms, slowest_ms, memory_cap):
    """The biggest batch whose step stays within `slowest_ms` and fits in memory,
    if one step takes base_ms + per_request_ms * batch."""
    by_speed = int((slowest_ms - base_ms) / per_request_ms + 1e-9)
    return max(0, min(by_speed, memory_cap))
```

The tiny addition before rounding down stops a result like 1.9999999999999998 from becoming 1. The ferry wants its own model to write at least as fast as the hosted one, 25 ms a token. If each conversation holds its own copy of the 3,000 fixed tokens, 127 fit, and `largest_batch(7, 0.1, 25, 127)` is 127: memory is the tighter limit. With the beginning shared, 747 fit, and the answer is 180: now speed is. Sharing the beginning did more than save reading. It moved the bottleneck.

Going from 1 to 180 conversations makes each person's text about 3.5 times slower and the machine's output 51 times larger. That trade is the whole economics of serving models, and the reason why the price per token on a hosted service can be far below what one person alone would cost.

## An engine on one page

The table above assumes that everybody is writing. A real server is also reading new prompts all the time, on the same card, and people arrive when they like. Put both in, add a clock, and you have a simulator that answers most of the questions people ask about serving. It does no language at all; Chapter 1's engine does that part. This one only keeps time.

```python
import heapq
from dataclasses import dataclass, field
from itertools import count

@dataclass
class Ask:
    """One request to the engine, and what happened to it. Times are in milliseconds."""
    arrives: float
    prompt: int                 # tokens that must be read afresh
    answer: int                 # tokens that will be written
    to_read: int = 0
    written: int = 0
    times: list = field(default_factory=list)      # when each token was ready
    restarts: int = 0

def run_engine(asks, slots, budget=2048, memory=None, base=7.0, per_writer=0.1, per_read=0.04, after=None):
    """Continuous batching with prompts read in chunks. Returns the finished requests.

    Each step writes one token for every request that is writing, and spends what is left of
    `budget` tokens on reading prompts, first come first served. budget=None reads whole prompts.
    memory: tokens the cache can hold. When it is full, the newest request is thrown out and
    must read everything again. after(ask, now) may return a new Ask when one finishes.
    """
    if slots < 1:
        raise ValueError("the engine needs at least one slot")
    waiting, running, now, done, ticket = [], [], 0.0, [], count()

    def enter(ask):
        ask.to_read = ask.prompt + ask.written
        heapq.heappush(waiting, (ask.arrives, next(ticket), ask))

    for ask in asks:
        enter(ask)
    held = lambda ask: ask.prompt + ask.written - ask.to_read
    while waiting or running:
        if not running:
            now = max(now, waiting[0][0])
        while waiting and waiting[0][0] <= now and len(running) < slots and (
                memory is None or not running or waiting[0][2].to_read
                + sum(ask.prompt + ask.written for ask in running) <= memory):
            running.append(heapq.heappop(waiting)[2])
        while memory is not None and len(running) > 1 and len(running) + sum(map(held, running)) > memory:
            newest = running.pop()
            newest.restarts += 1
            enter(newest)
        writers, read = [ask for ask in running if not ask.to_read], 0
        room = float("inf") if budget is None else max(1, budget - len(writers))
        for ask in running:
            if ask.to_read and read < room:
                part = min(ask.to_read, room - read)
                ask.to_read, read = ask.to_read - part, read + part
                if not ask.to_read:
                    writers.append(ask)             # the last chunk also gives the next token
        now += base + per_writer * len(writers) + per_read * read
        for ask in writers:
            ask.written += 1
            ask.times.append(now)
            if ask.written >= ask.answer:
                running.remove(ask)
                done.append(ask)
                if after and (follow := after(ask, now)):
                    enter(follow)
    return done
```

Every turn of the outer loop is one step on the card. Requests that have arrived are let in while there is a slot and memory. Every request that is writing gets one token. What is left of the step's `budget` goes to reading prompts, in order of arrival, a piece at a time if they are long. The step takes 7 ms, plus 0.1 ms for each writer, plus 0.04 ms for each token read, which matches the 0.12 seconds for 3,000 tokens worked out earlier. That is the policy vLLM's documentation describes: writers first, then as much reading as the budget allows, with long prompts cut to fit.

Two helpers make traffic and judge the result.

```python
def steady_asks(per_second, seconds, prompt, answer, rng):
    """Requests that arrive at random, `per_second` on average, a number above zero.

    Answers are up to half shorter or longer than `answer`.
    """
    asks, at = [], 0.0
    while (at := at + rng.expovariate(per_second) * 1000) < seconds * 1000:
        asks.append(Ask(at, prompt, rng.randint(answer // 2, answer * 3 // 2)))
    return asks

def felt(done, first_limit=1.0, token_limit=0.05):
    """What people felt, in seconds: 95th percentiles, and the share served within both limits."""
    reports = [stream_report(ask.arrives / 1000, [t / 1000 for t in ask.times]) for ask in done]
    good = sum(r["first"] <= first_limit and r["per_token"] <= token_limit for r in reports)
    return (percentile([r["first"] for r in reports], 0.95),
            percentile([r["per_token"] for r in reports], 0.95), good / len(reports))
```

`felt` counts a request as good only if it met *both* limits: 1 second to the first token, and 50 ms a token. The rate of good requests is called *goodput*. The word comes from networking, and DistServe (Zhong and colleagues, 2024) uses it for the highest rate of requests a machine can serve while a chosen share of them, say 90%, stay within the limits. It is the only capacity figure worth quoting. Tokens a second can go up while everyone's experience gets worse.

### Find the edge, and stay away from it

Send the ferry's easy questions to one card with 180 slots. Each has 208 tokens to read, since the beginning is shared, and an answer of 80 tokens, give or take half. Two minutes of traffic at each rate:

| Requests a second | First token, 95th percentile | Per token, 95th percentile | Within both limits | Tokens written a second |
| --- | --- | --- | --- | --- |
| 10 | 0.03 s | 9 ms | 100% | 816 |
| 30 | 0.05 s | 17 ms | 100% | 2,405 |
| 45 | 0.09 s | 35 ms | 100% | 3,597 |
| 50 | 0.55 s | 44 ms | 100% | 3,989 |
| 52 | 2.48 s | 45 ms | 24% | 4,062 |
| 55 | 8.52 s | 45 ms | 15% | 4,076 |

![Two charts against requests per second. The 95th percentile of the first token stays near zero up to 48 a second, reaches one second at 51 and leaves the scale at 53. Requests served within both limits follow the diagonal up to 50 a second and then fall to a quarter of that](08-load-curve.svg)
<p align="center">Figure 9: Nothing looks wrong until 50 a second; at 52, three in four are too late</p>

This is the most important picture for anyone who runs a model. There is no gentle slope. At 45 requests a second every dashboard is green. A traffic increase of 15% later, nearly everyone is waiting. Past the edge, more arrive each second than can be served, the queue only grows, and the last column goes on rising all the while: at 55 a second the machine is writing more tokens than ever, to people who have mostly given up.

So plan for about 60% of the edge, here 30 requests a second. The gap is what you pay for bursts, for the card that fails, and for the day when answers are a little longer than you measured.

Now take the sharing away, so that every request reads all 3,200 tokens:

| Requests a second | First token, 95th percentile | Per token, 95th percentile | Within both limits |
| --- | --- | --- | --- |
| 3 | 0.39 s | 22 ms | 100% |
| 5 | 0.64 s | 52 ms | 93% |
| 6 | 1.41 s | 92 ms | 53% |
| 7 | 4.43 s | 92 ms | 3% |

The edge has moved from 50 a second to 5. A date written at the wrong end of the prompt would cost nine machines out of ten. The column to notice is the third. At 6 requests a second, people who are *already* reading get a token only every 92 milliseconds, because every newcomer's prompt is read on the same card. With the beginning shared, it was 9 milliseconds at 10 requests a second.

### One long prompt

Sixty people are reading their answers when a customer pastes in a 12,000-token chain of emails.

![Two strips showing the time between tokens for one person already reading. When the newcomer's prompt is read in one step, there is a single block half a second wide with no token. When at most 512 tokens are handled in a step, the gaps grow slightly, to 31 milliseconds, for 0.8 seconds](08-long-prompt.svg)
<p align="center">Figure 10: The same 12,000 tokens, read in one bite and in many</p>

| Tokens a step at most | Longest gap for those already reading | Newcomer's first token |
| --- | --- | --- |
| No limit | 493 ms | 0.50 s |
| 4,096 | 174 ms | 0.53 s |
| 2,048 | 93 ms | 0.58 s |
| 512 | 31 ms | 0.84 s |
| 256 | 21 ms | 1.30 s |

With no limit, all sixty streams stop for half a second. The authors of Sarathi-Serve (Agrawal and colleagues, 2024) call this a *generation stall* and measured some that lasted several seconds. Their cure is the one in the table: read long prompts in chunks, and let every step carry both the chunk and all the writers. The newcomer waits a little longer and nobody else notices. In vLLM the setting is `max_num_batched_tokens`, and its documentation describes the same trade: smaller values for a smoother flow, larger ones for a quicker first token and more throughput.

Large installations go one step further and put reading and writing on different machines, passing the finished cache across. That is what DistServe proposed. It is worth knowing about, because in such a system the first token and the flow of text can be slow or quick independently of each other, and you may see that from outside.

### The same things on a real engine

If you do run vLLM, these are the names under which you will meet what this page has shown. They come from its documentation as it stood in December 2026.

| Name | What it is here | When to touch it |
| --- | --- | --- |
| `max_num_seqs` | `slots` | Lower it when conversations are thrown out for lack of memory |
| `max_num_batched_tokens` | `budget` | About 2,048 for a smooth flow; above 8,192 for throughput |
| `gpu_memory_utilization` | Decides `memory` | Leave it alone, unless something else uses the same card |
| Prefix caching | The 208 in place of 3,200 | Keep it on; give each customer organisation its `cache_salt` |
| Scheduling policy | The order of the queue | Switch from first come, first served to priority when some requests matter more |
| Metrics for first token, time between tokens, queue time, running and waiting requests, cache use | What `felt` returns | Never turn these off |

Change one at a time, at your own busiest hour's traffic, and look at goodput. Most of the defaults are good. The numbers that are yours alone are the first two, since they depend on how long your prompts and answers are, and nobody but you knows that.

If you never run an engine, this page still explains what you see. A provider's tokens slow down at noon because the batch is larger. Your stream stutters because a stranger sent a book. The first token takes three seconds because the card is past its edge. You cannot fix these. You can measure them, by hour, and take the figures with you when you talk to the provider about your contract.

## Guess, then check

Two further tricks make a large model itself faster. The first is to store its weights in fewer bits. At one byte per number instead of two, the ceiling on writing for one person doubles, and memory is freed for more conversations. The cache can be stored in fewer bits as well. Chapter 5 shows what four bits can and cannot hold. Both change the model slightly, so run your own test set on the exact version that you will serve.

The second trick changes nothing in the output, and it is clever enough to be worth following in detail. In *speculative decoding* (Leviathan, Kalman and Matias, 2023; Chen and colleagues, 2023) a small model guesses the next few tokens, and the large model checks all the guesses in one pass, as it would read a prompt. Checking five tokens takes hardly longer than writing one, because reading makes good use of the arithmetic units that writing leaves idle.

```python
def draw(odds, rng):
    """One token, drawn from a dict of token -> probability."""
    return rng.choices(list(odds), list(odds.values()))[0]

def guess_and_check(large, small, text, guesses, rng):
    """One pass of speculative decoding. large and small: functions from a text to odds.

    Returns the tokens gained: the guesses the large model lets stand, and one of its own.
    """
    drafted = []
    for _ in range(guesses):
        drafted.append(draw(small(text + drafted), rng))
    kept = []
    for token in drafted:                           # a real engine scores all of these in one pass
        wanted, offered = large(text + kept), small(text + kept)
        if rng.random() < min(1.0, wanted.get(token, 0.0) / offered[token]):
            kept.append(token)
            continue
        short = {t: max(0.0, p - offered.get(t, 0.0)) for t, p in wanted.items()}
        return kept + [draw(short, rng)]            # what the small model offered too little of
    return kept + [draw(large(text + kept), rng)]

def agreement(p, q):
    """The chance that a guess drawn from q stands when p is the judge: what the two have in common."""
    return sum(min(chance, q.get(token, 0.0)) for token, chance in p.items())

def speculation_gain(acceptance, drafted, batch, base=7.0, per_writer=0.1, per_read=0.04, draft_cost=0.1):
    """Speed with guessing, over speed without, on the toy engine's clock.

    Checking `drafted` guesses means reading that many more tokens per conversation. The small
    model is taken to need `draft_cost` of a plain step for each round of guesses.
    """
    plain = base + per_writer * batch
    guessed = plain + per_read * drafted * batch + drafted * draft_cost * plain
    return tokens_per_pass(acceptance, drafted) * plain / guessed
```

Take one guess in detail. After "tied up at the", the large model gives `pier` 0.7, `dock` 0.2 and `berth` 0.1. The small one gives 0.5, 0.1 and 0.4. The small model offers `berth` far too often, so when it guesses `berth`, the guess is kept with a chance of only $0.1 / 0.4$. A guess of `pier` or `dock` is always kept, because the small model offers those too seldom. When a guess is refused, the replacement is drawn from what is *missing*: `pier` is short by 0.2 and `dock` by 0.1, so they are drawn two to one.

Now add up the ways to get `pier`. It is guessed with chance 0.5 and always kept. The only guess ever refused is `berth`, with chance $0.4 \times 0.75 = 0.3$, and then `pier` is drawn two times in three, which makes 0.2. Together, 0.7: exactly what the large model wanted. The same sum gives 0.2 for `dock` and 0.1 for `berth`. That is why quality is untouched. I also ran 60,000 short texts through `guess_and_check` with two toy models, and every three-token text came out as often as the large model alone would write it, to within a fifth of a percentage point.

The chance that a guess stands, 0.7 here, is what the two models have in common, and `agreement` computes it. From it follows how many tokens each pass of the large model gains.

```python
def tokens_per_pass(acceptance, drafted):
    """Tokens gained, on average, from one pass of the large model when a small
    model drafts `drafted` tokens and each is accepted with chance `acceptance`."""
    if acceptance == 1:
        return drafted + 1
    return (1 - acceptance ** (drafted + 1)) / (1 - acceptance)
```

The first guess survives with chance $a$, the first two with $a^2$, and so on, and the large model always adds one; the sum $1 + a + \dots + a^k$ is the formula in the listing. With 4 guesses each kept 80% of the time, each pass gains 3.36 tokens instead of 1.

### When it makes things slower

The guesses are not free. The large model must read all of them for every conversation in the batch, including those it throws away. For one conversation that is nothing. For 180, it is $180 \times 4 = 720$ tokens of reading in every step. `speculation_gain` puts it on the toy engine's clock:

![Two falling curves of speed against the number of conversations. With four guesses in five standing, the gain falls from 2.4 times for one conversation to 1.3 at 200. With one guess in two standing, it falls from 1.4 and drops below no gain at about 35 conversations](08-guessing.svg)
<p align="center">Figure 11: Guessing helps a quiet machine and can hold back a busy one</p>

With good guesses it always helps, by 2.4 times for one reader and 1.3 for 180. With guesses that stand half the time, it slows the machine down as soon as more than about 35 people are writing. vLLM's documentation says as much in plain words: use it to cut the delay between tokens when traffic is low to medium. If you turn it on, look at the share of guesses accepted on your own traffic, and compare goodput at your busiest hour, not the speed of a single test message.

Some text is easy to guess without a second model. When the answer copies from the prompt, as in "rewrite this notice with the new times", the guesses can be taken from the prompt itself: find the last few words in the input and propose what followed them there. The engine's documents list this as n-gram matching. It costs almost nothing and does well at exactly those jobs in which half of the output is a quotation.

## Text that arrives in pieces

Streaming does not make the answer finish a millisecond sooner. It moves the moment at which the reader can begin from 4.54 seconds to 0.79, and for a chat that is worth more than anything else in this chapter. It costs a day of work, most of it in places where nobody expects trouble.

Most services stream over *server-sent events*, a small format defined in the HTML standard. The response stays open and carries lines of text. A line that starts with `data:` holds a piece, and a blank line ends an event. The last event of a model's answer usually carries the token counts and the finish reason, so a program that hangs up as soon as the text looks complete loses its bill and its warning.

### Between the server and the screen

The ferry's first attempt at streaming worked on every laptop in the office and nowhere else. On the live site the whole answer arrived at once, after four and a half seconds. The cause was a proxy, and it is the usual one: the proxy collects the response before it passes it on. In nginx, `proxy_buffering` is on unless you turn it off, or unless your response carries the header `X-Accel-Buffering: no`. Compression can do the same, because a compressor likes to gather a good-sized block. Test streaming through the real path, from outside the building, and measure the longest gap there.

Silence is the second trouble. If the assistant spends twenty seconds on tools, nothing travels, and something on the path may decide that the connection is dead. nginx gives up after 60 seconds without a byte, by default. The standard's own advice is to send a comment line, one that starts with a colon, every 15 seconds or so.

The third is errors. Once the first byte has gone, the status code has gone with it, and it said 200. If the model fails half way through, the failure can only arrive as an event in the stream. Handle it there: keep the text that was shown, mark it as unfinished, and offer to continue.

### A tunnel on the coast road

Phones lose the signal. By default the answer is then lost, and the customer asks again and is charged again (or you are). Separate the two jobs. One part of your server reads the model's stream and stores the pieces. Another sends them to whoever is listening, starting wherever that reader left off.

```python
class ReplayLog:
    """Keeps the pieces of one answer, so that a reader who lost the signal can catch up."""
    def __init__(self):
        self.pieces, self.finished = [], False

    def add(self, text):
        """Store a piece; its number is the `id` sent with it."""
        self.pieces.append(text)
        return len(self.pieces)

    def after(self, last_id=0):
        """What a reader has missed, as server-sent events. last_id: the last id they received."""
        lines = [f"id: {number}\n" + "".join(f"data: {line}\n" for line in text.split("\n")) + "\n"
                 for number, text in enumerate(self.pieces, start=1) if number > last_id]
        return "".join(lines) + ("event: done\ndata: \n\n" if self.finished else "")
```

Each piece is stored under a number, which is sent as the event's `id`. A browser's `EventSource` reconnects by itself and sends the last number it saw in a header called `Last-Event-ID`, which is in the same standard. If your page reads the stream with `fetch`, as it must when the question goes in the body of a request, your own code has to do the same. The server replies with `after(last_id)` and carries on. A piece with a line break in it needs one `data:` line for each of its lines, which `after` takes care of; forget it, and half a table disappears. In a real service, the log lives in a shared store for a few minutes, so that a reader who comes back to a different server finds it.

### When the reader leaves

People close the page half way through long answers. A program that goes on reading the model's stream pays for tokens nobody will see. Yet the last section has just arranged for the server to go on without a reader. Both are right, with a clock between them: if no reader has come back after, say, 30 seconds, close the connection to the model. vLLM's server watches for a closed connection and stops the work when it sees one. With a hosted service, read what happens and what is charged when you hang up, since it differs, and test it once with a long answer.

### Checking what is already on the screen

A check that needs the whole answer (Chapter 7) and a stream that shows it word by word pull in opposite directions. There are three honest ways out. Hold back the first sentence or two, check those, and check each further sentence before it appears; at 40 tokens a second the reader stays ahead. Or stream only the parts that cannot do harm, and show prices, times and bookings from your own database when the text is done. Or do not stream: for the final message of a rebooking, with an amount of money in it, a spinner that says "checking the 14:10 for you" for three seconds is better than a confident number that is taken back. Chapter 1's `SafeStream` shows how to hold back exactly as much as a check requires.

## The whole request

A rebooking involves more than one call to a model. The ferry works out what the customer wants with a small model (0.25 seconds), fetches the booking (0.30), looks for sailings with space (0.40), finds the fare rules (0.20), and asks the large model to write. Its first words come after 0.35 seconds and the rest after 2.75 more. The first version did these one after another.

A list of steps with their needs is enough to find out what order costs.

```python
def timetable(steps):
    """When each step of a request starts and ends, if it starts as soon as what it needs is ready.

    steps: name -> (seconds, names it needs), in an order where needs come first.
    Returns (name -> (start, end), the chain of steps that sets the finishing time).
    """
    times, cause = {}, {}
    for name, (seconds, needs) in steps.items():
        cause[name] = max(needs, key=lambda n: times[n][1], default=None)
        start = times[cause[name]][1] if needs else 0.0
        times[name] = (start, start + seconds)
    chain = [max(times, key=lambda n: times[n][1])] if times else []
    while chain and cause[chain[0]]:
        chain.insert(0, cause[chain[0]])
    return times, chain
```

Which steps really wait for which? The search for sailings needs the booking, for the vehicle and the date, and the intent, for the direction. The booking needs neither: the customer is signed in. The fare rules need only the booking. Written that way, everything can start as soon as its own needs are met:

![Two time lines of a rebooking request. One after another, the first words come at 1.50 seconds and the answer is done at 4.25. With each step started as soon as possible, booking and intent overlap, rules and sailings overlap, the first words come at 1.05 seconds and the answer is done at 3.80. The dark steps form the chain that sets the time](08-waterfall.svg)
<p align="center">Figure 12: The dark steps set the finishing time; the pale ones could take longer for free</p>

The first words come 0.45 seconds earlier without any step getting faster. `timetable` also returns the *critical path*: booking, sailings, first words, rest. Only work on that chain helps. A colleague who offers to halve the time of the intent model is offering nothing at all, for the intent is ready long before it is needed. An index on the sailings table that saves 0.1 seconds saves 0.1 seconds.

If `needs` contains a name that comes later in the list, `timetable` stops with a `KeyError`. That is deliberate: a request whose steps wait for each other in a ring would never start.

Two more moves come from looking at the picture. **Start before you are asked.** Fetch the booking when the chat window opens, not when the first message arrives, and it leaves the path altogether. The price is a lookup for people who open the window and say nothing. **Say something true, early.** "Let me look at the sailings on Thursday" can be shown at 0.3 seconds, written by a template. It must be true, and it must not be there to hide a slow system: an assistant that always says "Great question" is only longer.

### How many calls are open at once

One more number belongs to the request as a whole, and it is forgotten until the first busy day. A web request that takes 20 milliseconds is gone before the next one comes. A model call stays open for as long as the model writes. By Little's law (*Systems at Scale*, Chapter 2, Rough Numbers), the calls open at once are the arrivals per second times the seconds that each one takes.

In the ferry's ordinary busiest hour, 16,000 requests arrive, 4.4 a second, and each lasts 4.54 seconds: 20 calls are open. In the storm hour it is 22 a second, and 101. If the provider is slow that morning and answers take twice as long, it is 200, with the same number of customers.

Now look at what each open call holds. It may be a connection from a pool that has ten by default. It may be a whole server thread, and then 100 readers block everybody else. It may be a database transaction that somebody opened before the call and will close after it, which will bring down the booking system and not only the chat. Rent nothing while you wait: read from the database, close, call the model, and open again to write. Then set the pool to twice the worst number you have worked out, and make the limit visible, so that a full pool shows up as a number on a chart and not as a mystery in the time to first token.

### Agents

For an agent, the calls themselves are the critical path. Ten steps of two seconds are twenty seconds, however fast each token is written, and none of it can overlap, because each step needs the result of the one before. Three things help. Let the model ask for several tools in one step, when they do not depend on each other, and run them side by side. Give it tools of the right size: `find_sailings_with_space(booking, date)` saves the three steps of an assistant that has to look up the vehicle, then the sailings, then the space on each. And show the person what is happening, since "checking Thursday's sailings" is true, and better than a spinner. Chapter 4 shows when several agents can work side by side, and what they cost.

## Work that can wait

Some work has no reader waiting. Each night, the ferry summarises 40,000 conversations for the harbour office and labels them by subject. It needs to be there by eight in the morning.

Three large providers offer a batch service for this, and in December 2026 their terms were nearly the same: half the usual price, results within 24 hours and often much sooner, and limits that are separate from those of live traffic. In exchange, you give up any promise about *when*. Three habits follow from their documentation. Give each request your own identifier, because the results may come back in any order. Expect some to fail or expire, and send only those again. And decide what happens if the whole batch is late: for the ferry, the office starts the day without yesterday's labels, which is a nuisance and not an incident.

Half price is worth more than most of the other savings here, and it asks for no loss of quality. So look for work that only *seems* urgent. An index of documents, test runs, translations of a notice for next week, the summary of a finished call: each was built as a live call because that was the easiest thing to write. Several providers also sell something in between, a slower tier at a lower price, and a faster one at a higher price for the few requests that deserve it.

If the work runs on your own card, do it at night, when the card would be idle. That costs nothing extra at all, provided it stops before the morning. Chapter 5 of *Systems at Scale*, Work That Can Wait, covers the queue that you need for it.

## Plan for limits

Providers cap how much you can send, and demand comes in bursts. Limits usually come as requests per minute and tokens per minute, with input and output often counted apart. The rules hidden behind those two numbers matter as much as the numbers. From the documentation of two providers, again read in December 2026:

- A limit for a minute may be enforced over shorter spells. Sixty requests a minute can mean one a second, and a burst of sixty in the first second is refused.
- On one provider, input read from the cache does not count towards the input limit for most models. On another, it does.
- On one, a high output limit in the request does no harm, because only tokens actually written are counted. The other warns that a limit set too high can itself lead to refusals, so ask for the 300 you need and not for a careless 4,000.
- A sharp rise in traffic can be refused even when you are below your limit.
- A refused request can itself count.

Look up all five for your own provider before you do any arithmetic with a limit.

### The stormy morning

The storm hour brings 20,000 conversations of four turns. That is 1,333 requests a minute and, at 14,060 input tokens for each conversation, 4.69 million input tokens a minute. The ferry's limit for the large model is 2 million. More than half the requests will be refused at exactly the moment when people most need an answer.

![Four bars of input tokens a minute against a limit of 2 million. As designed, 4.69 million. With questions about cancellations answered from the table, 2.81. With the easy half of the rest sent to the small model, 1.41, under the limit. If cached tokens do not count, 0.28 with no other change](08-storm.svg)
<p align="center">Figure 13: Two decisions made in October bring the storm under the limit</p>

Most of what helps has to be decided in October.

**Answer the storm's own question without a model.** Four conversations in ten that morning ask only whether a sailing is cancelled. Put the list on the first screen, above the chat, and answer that question from the sailings table when it is asked anyway. That leaves 12,000 conversations and 2.81 million tokens.

**Send the easy half elsewhere.** What to bring, where to park, how to claim: the small model can do these, and it has a limit of its own. The large model is left with 1.41 million, which fits.

**Know what counts.** If this provider does not count cached tokens, the design as it stood needs only $20{,}000 \times 830 / 60$, or 0.28 million a minute, and the storm was never a problem. If it does count them, caching saves money and does nothing for the limit. The two answers lead to opposite plans, so find out by reading, and then by sending a test burst.

**Ask early.** A higher limit takes a form, sometimes a deposit and always some days. A sharp rise may be refused as well, so warm up: at the first forecast, begin to send traffic in slowly growing amounts.

### Who goes first

Suppose that all this was not enough, and that for ten minutes requests arrive at 1.4 times the rate the limit allows: 800 a minute, where 569 fit. Three in ten are rebookings, half are general questions, and two in ten are people leaving feedback. Each person waits up to 20 seconds and then gives up. A queue in front of the model has to choose.

```python
def serve_queue(jobs, per_second, patience, ranked):
    """Work through jobs with an allowance of `per_second` tokens, a number above zero.

    Returns name -> list of waits. jobs: (arrival in seconds, rank, name, tokens). With
    ranked=True, a lower rank goes first; otherwise first come, first served. Someone who has
    waited longer than `patience` has left, and their wait is recorded as None.
    """
    order = sorted(range(len(jobs)), key=lambda i: jobs[i][0])
    waiting, now, waits, upcoming = [], 0.0, {}, 0
    while upcoming < len(order) or waiting:
        if not waiting:
            now = max(now, jobs[order[upcoming]][0])
        while upcoming < len(order) and jobs[order[upcoming]][0] <= now:
            i = order[upcoming]
            heapq.heappush(waiting, (jobs[i][1] if ranked else 0, jobs[i][0], i))
            upcoming += 1
        _, arrived, i = heapq.heappop(waiting)
        _, _, name, tokens = jobs[i]
        gone = now - arrived > patience
        waits.setdefault(name, []).append(None if gone else now - arrived)
        now += 0 if gone else tokens / per_second
    return waits
```

| Kind | Served, first come first served | Median wait | Served, most important first | Median wait |
| --- | --- | --- | --- | --- |
| Rebooking | 73% | 19.9 s | 100% | 0.1 s |
| Question | 74% | 19.9 s | 87% | 19.2 s |
| Feedback | 73% | 19.9 s | 1% | 16.7 s |

First come, first served is fair, and it serves everyone badly. All who are served have waited almost twenty seconds, just short of giving up. With ranks, rebookings do not notice that anything is wrong. The feedback is hardly served at all, and that is the right decision to take on purpose: hide the feedback button when the queue is long, thank people, and ask them tomorrow.

The queue drops those who have left before spending anything on them, which is what `patience` does. Without it, the machine writes careful answers to closed windows. And a queue for people should be short. If nobody waits longer than 20 seconds, there is no point in a queue of five minutes; say at once "we are very busy, here is the list of sailings and the telephone number".

### Refused all the same

When a call is refused, look for the `retry-after` header and obey it. Without one, wait a random time that grows with each attempt, and stop after a few. The random part matters, as *Systems at Scale* explains in Chapter 7, When Things Fail: otherwise all the refused clients return in the same instant. Check who else is retrying. If the provider's own library makes three attempts, your wrapper three of those, and the queue three of those, one refusal becomes 27 calls.

A second provider is a good answer to a long outage and a poor one to a storm, unless you practise. Its cache is cold, its limit for a new customer is low, and your prompt was tuned for another model. Send it one request in a hundred all year round, judge the answers as you judge the others, and it will be ready.

## Cap the spending

Limits protect the provider. You also need limits that protect you, because a loop with a bug can use up a month's budget in a night.

```python
class SpendGuard:
    """Caps what each user, and the whole service, may spend on model calls in a day."""

    def __init__(self, per_user, overall):
        self.per_user, self.overall = per_user, overall
        self.spent, self.total = {}, {}

    def try_spend(self, user, day, amount):
        """Record `amount` and return True, or return False if it would pass a cap."""
        mine = self.spent.get((user, day), 0.0)
        everyone = self.total.get(day, 0.0)
        if mine + amount > self.per_user or everyone + amount > self.overall:
            return False
        self.spent[(user, day)] = mine + amount
        self.total[day] = everyone + amount
        return True

    def settle(self, user, day, estimate, actual):
        """Replace an estimate made before a call with what the call really cost."""
        change = actual - estimate
        self.spent[(user, day)] = self.spent.get((user, day), 0.0) + change
        self.total[day] = self.total.get(day, 0.0) + change
```

Before each call, estimate its worst cost from the prompt's tokens and the token limit, and ask `try_spend`. After the call, `settle` replaces the estimate with the real cost, so the caps track real spending. Both caps are checked before anything is recorded, so a refused call leaves the totals unchanged.

Here is the bug that the warning describes. A retry loop with no limit runs in 4 workers, each calling the large model 10 times a second with a 4,000-token prompt: 40 calls a second at £0.0104, about £1,500 an hour. The ferry's month of £10,900 is gone in a little over seven hours, overnight. With a cap of £1 per user per day, a loop stuck on one user's conversation stops after 96 calls. With an overall cap of £600 a day, on a day that has already spent £364, a loop across all users stops after 22,692 calls, in under ten minutes, and the alarm on hitting the cap wakes someone.

In a real service the totals live in a shared store and not in one process's memory, as in *Systems at Scale* (Chapter 8, Fair Use Limits), and old days are cleared away. Two workers that read the same total at the same moment may otherwise both pass. Most providers offer a monthly cap in their console as well. Set it, somewhat above your own. It is the backstop for the day when the code that calls `try_spend` is the code with the bug.

### Before the cap, a slope

A cap that turns the assistant off at four in the afternoon, on the one day everybody needs it, is a second incident. Come down in steps.

```python
def service_level(spent, cap, easing=0.7, saving=0.9):
    """What to offer as a day's budget runs down. Returns the name of the level."""
    if cap <= 0:
        raise ValueError("the cap must be above zero")
    used = spent / cap
    return "full" if used < easing else "short answers" if used < saving else (
        "small model" if used < 1 else "no model")
```

With £600 for a day, everything runs as usual until £420. From there answers are asked to be short. From £540 the small model takes all but rebookings. At £600 only the table, the prepared answers and the telephone number are left. On an ordinary day, at £364, none of this happens. Practise each level on a quiet Tuesday, so that you know what the assistant is like when it runs on the small model alone.

Decide too what a storm does to the cap. Five times the traffic in the morning is not a bug, and on that day the ferry wants to spend. So the person on call can raise the cap for one day, with a reason, and the alarm says which kind of spending it is: many users with normal conversations, or a few with thousands of calls.

### Who spent it

The invoice has one line. To act on it, you need to know which feature, prompt version, customer or kind of question the money went to. All of that comes from the log of token counts:

```python
def bill_by(rows, field):
    """Total cost and share of the bill for each value of `field`, dearest first.

    rows: dicts with "fresh", "cached" and "written" tokens, and any labels you like.
    """
    totals = {}
    for row in rows:
        cost = price(row["fresh"], row["cached"], row["written"])
        totals[row[field]] = totals.get(row[field], 0.0) + cost
    whole = sum(totals.values()) or 1.0
    return [(name, cost, cost / whole) for name, cost in sorted(totals.items(), key=lambda t: -t[1])]
```

At the end of September, the ferry added the feature's name to every row and ran `bill_by(rows, "feature")` for the first time. The assistant was 71% of the bill, as expected. The nightly summaries, which nobody had thought about since spring, were 22%; they were being made with the large model, live, at full price. The remaining 7% came from a test suite that ran in full on every commit. The share is what makes people act. "Tests are 7% of our model bill" got fixed on the same afternoon. (These shares are invented, but the surprise is typical.)

### The monthly bill

With four-turn conversations at the large model's prices, a conversation costs £0.0329 without the cache and £0.0091 with it. At 40,000 conversations a day, that is about £1,317 or £364 a day, or roughly £39,500 or £10,900 a month. In the cheaper version, £5,760 of the month is for writing, £3,175 for reading from the cache and £1,992 for reading afresh. So after the prompt has been put in order, the largest line is the answers, and the next thing to work on is their length.

Give whoever pays the bill two numbers every month: the cost of a conversation, and the cost of a conversation *that ended without a person*. If the second goes up while the first goes down, somebody has saved money in the wrong place.

## A bill on one page

Most of the money in this chapter is decided before a feature exists, in a meeting in which somebody asks "what would that cost?" and somebody else says "it depends". It does, but on about eight numbers, and you can write them down in ten minutes.

The harbour office would like drafts of replies to the emails it gets. This is the whole estimate:

| Line | Value | How sure |
| --- | --- | --- |
| Emails a day | 3,000 | Counted last week |
| Sorting call, small model | 500 cached, 900 fresh, 10 written | Average of 50 emails |
| Drafting call, large model | 3,000 cached, 2,100 fresh, 250 written | Length of the answer is a guess |
| Attachments | 8% have one, about 6,000 tokens | Counted, on 200 emails |
| Calls | £0.0070 an email, £21 a day | |
| Attachments | £2.90 a day | |
| Together | £24 a day, about £720 a month | |
| Twice the answers, and 5,000 emails | About £50 a day | The bad case |

The last line is the important one. Take the two weakest numbers, make them worse by as much as you can imagine, and see whether the decision changes. If it does not, stop estimating.

Then put the other side next to it. Answering an email takes a clerk four minutes, £1.60. With a good draft it takes one and a half, 60 pence, so a good draft saves £1. A bad one costs half a minute of reading, 20 pence. If seven drafts in ten are good, each email saves $0.7 \times 1 - 0.3 \times 0.2$, or 64 pence, and costs less than one penny. For 3,000 emails that is £1,920 a day against £24.

So this is a feature in which the price of the model hardly matters, and the share of good drafts is everything: one more good draft in ten is worth £360 a day, fifteen times the whole model bill. Use the best model you have, and spend the effort on finding the right passages (Chapter 3). There is no point in a router here, or in a card of your own.

For the next feature the same page may say the opposite. A line under every photograph on a site with 40 million of them earns nothing you can count, and then the price of a call is the first line to look at and not the last. The page takes ten minutes, and it tells you which chapter to read.

Keep it. After a month, put the real numbers in a column beside the guesses. The people who do this become good at it, and the ones who do not are asked for "a range" in every meeting for the rest of their lives.

## Hosted or your own

Sooner or later someone divides the price of a rented card by the number of tokens it can write, and finds a price per token far below the provider's. The division is right, and the conclusion usually is not.

```python
def own_cost_per_million(hourly, tokens_per_second, busy_share):
    """What a million tokens costs on hardware rented by the hour, at a given level of use."""
    if not 0 < busy_share <= 1:
        raise ValueError("busy_share must be above 0 and at most 1")
    return hourly / (tokens_per_second * 3600 * busy_share) * 1_000_000
```

The ferry rents its card at £3 an hour. Planned at 30 easy questions a second, safely below the edge, it writes about 2,500 tokens a second. If it did that all day, a million tokens would cost 33 pence. At half that load they cost 67.

Now the real traffic. Half of the ferry's 160,000 requests a day are easy: 80,000 answers of 80 tokens, 6.4 million tokens a day. The card could write 216 million. It would be busy 3% of the time, and its million tokens would cost £11.25. Hosted, the small model charges for reading as well as writing, and still costs only 0.0164 of a penny for each question, £13 a day for all of them. The card costs £72 a day whether anyone asks or not.

Nor is it one card. The number of machines follows from the busiest hour and not from the average, and one machine is not a service.

```python
def machines_needed(peak_per_second, capacity, busy=0.6, spare=1):
    """Machines to rent: enough for the peak at a comfortable load, and `spare` more for a failure."""
    if capacity <= 0 or not 0 < busy <= 1:
        raise ValueError("capacity must be positive and busy between 0 and 1")
    return max(1, ceil(peak_per_second / (capacity * busy) - 1e-9)) + spare
```

![Cost per day against easy questions per day. The hosted price is a straight line from zero. The cost of own machines is a staircase starting at 144 pounds, which crosses the line at about 0.9 million questions; with 300 pounds a day for people the staircase starts at 444 and stays below the line only from about 4.5 million](08-break-even.svg)
<p align="center">Figure 14: The hosted price is a slope, your own is a staircase that does not start at zero</p>

| Easy questions a day | Machines | Machines, a day | Hosted, a day | Own, with people |
| --- | --- | --- | --- | --- |
| 80,000 (the ferry) | 2 | £144 | £13 | £444 |
| 878,000 | 2 | £144 | £144 | £444 |
| 2 million | 3 | £216 | £328 | £516 |
| 5 million | 6 | £432 | £820 | £732 |
| 10 million | 11 | £792 | £1,640 | £1,092 |

The machines break even at eleven times the ferry's traffic. With £300 a day for people, which is about what one engineer costs and nowhere near a rota for nights, it takes over fifty times.

Several things can move the line. A steady load around the clock, such as labelling documents, fills the card in a way that customers never will; one of the cases below turns on that. A small model of your own, trained for one narrow job (Chapter 5), can replace a hosted *large* one, and then the slope is ten times steeper. Between the two there is rented capacity at the provider, sold by the hour: it has the staircase's price and none of its work.

And there are reasons that are not in the table at all. Data that may not leave the building decides the matter by itself. So does a model nobody hosts, or a site with no connection, such as a ship. In the other direction, count what comes with the hosted price: new versions, the spare machine, somebody awake at three in the morning. Chapter 5 lists the work of keeping a model of your own alive under "Rented or your own".

The ferry gave its card back after two months. It does not regret the time, since that is where its team learnt most of what this chapter says about why a provider slows down at noon.

## Testing before the storm

Before the winter, the ferry wants to know whether the design holds. The obvious way is to write a script that starts 200 pretend users, each sending a question, waiting for the answer, and sending the next. This gives comforting results and the wrong answer.

```python
def closed_test(users, seconds, prompt, answer, rng, slots=180, think=0.0):
    """A load test with a fixed number of pretend users, each waiting for an answer before asking again."""
    fresh = lambda at: Ask(at, prompt, rng.randint(answer // 2, answer * 3 // 2))
    again = lambda ask, now: fresh(now + think * 1000) if now + think * 1000 < seconds * 1000 else None
    return run_engine([fresh(0.0) for _ in range(users)], slots, after=again)
```

Real customers do not know how many others are waiting, and they come whether the last one was served or not. That is an *open* load. A script with a fixed number of users is a *closed* one: when the system slows down, so does the script, and the pressure drops just when it should build. Here are both, against the same toy engine:

| Test | Requests a second | First token, 95th percentile | Within both limits |
| --- | --- | --- | --- |
| Closed, 100 users | 45.9 | 0.06 s | 100% |
| Closed, 200 users | 52.1 | 0.55 s | 98% |
| Open, 46 a second | 46 | 0.09 s | 100% |
| Open, 52 a second | 52 | 2.48 s | 24% |
| Open, 60 a second | 60 | 19.7 s | 7% |

Compare the second line and the fourth. Both send 52 requests a second. The closed test reports that 98% of people were served well, the open one 24%. If you increase the users of a closed test, you will never see the cliff, only a gentle rise. vLLM's own benchmark has settings for exactly this: a rate at which requests arrive, how bursty they are, and a cap on how many may run at once. By default it sends everything at once, which measures the greatest output and says nothing about anybody's waiting time.

For a test to say something about the storm:

- **Use real shapes.** Replay the lengths of a real morning's prompts and answers, with the shared beginning and the personal part as they are. A thousand copies of one prompt test the cache and nothing else.
- **Aim for the peak and beyond.** Go to twice the forecast and find where the edge is. A test that passes tells you less than one that breaks.
- **Hold it.** Queues need time to grow. Two minutes at the edge can look fine when twenty do not.
- **Say it first, and pay for it.** Providers see a load test as an attack or as a very good customer. Ask. Then work out the bill: a storm hour of 20,000 conversations is £182 with a warm cache and £658 without.

The ferry's test in October found the limit where the arithmetic had put it. It also found something that nobody had calculated: the sailings database, asked by 1,333 requests a minute, was slower than the model.

## Three organisations, three clocks

The three organisations and all their figures are invented. The prices are the ones used all through the chapter.

### A theatre's telephone line

A theatre has a small box office, and three hundred calls a day that ring while the two clerks are serving someone at the counter. The assistant takes those calls: what is on, are there seats, can I change my evening. It listens with a speech recogniser, thinks with a language model and answers with a synthetic voice.

People on the telephone are the least patient readers of all. After about a second of silence they say "Hello?", and then two people are talking at once. So the target is written as one number: from the end of the caller's sentence to the first sound of the answer, under one second for nineteen calls in twenty.

The first version took half as long again. Nobody could say why until the team wrote the chain down.

| Step | First version | After six weeks | What changed |
| --- | --- | --- | --- |
| Deciding that the caller has finished | 0.50 s | 0.30 s | A shorter pause is enough when the words so far make a full sentence |
| Turning speech into text | 0.15 s | 0.05 s | Done while the caller speaks, so only the last word is left |
| Model's first token | 0.43 s | 0.16 s | The 1,400 fixed tokens come from the cache |
| Enough text to start speaking | 0.30 s | 0.15 s | The first clause is enough: "Yes, there are seats," |
| First sound of the voice | 0.15 s | 0.15 s | |
| Silence for the caller | 1.53 s | 0.81 s | |

The model accounts for little more than a quarter of the first version and a fifth of the second. Most of the gain came from around it, and the largest single step, half a second of waiting to be sure that the caller has finished, was a setting that nobody had known was there.

Three details were peculiar to the telephone.

The cache was cold for the first question of one call in eight, since 25 calls an hour are not enough to keep a five-minute entry alive (`warm_share(25, 5)` is 0.88). So the system sends the fixed part to the model when the phone *rings*. By the time that the greeting has been spoken, the entry is warm. It costs less than a third of a penny when it is needed, and nobody hears a slow first answer.

Callers interrupt. When the caller starts to speak, the voice must stop at once, the model's stream must be closed, and the history must contain only what was *heard*. The first version stored the whole answer. "As I told you, the matinee is sold out," it said to a man who had interrupted before that sentence was spoken.

And the assistant had to learn to write for the ear. "Row F, seats 12–14, £38.50" is fine on a screen. The voice needs "three seats together in row F, thirty-eight pounds fifty each", and it needs that to be the first clause, since the caller is waiting for exactly that.

What does it cost? A call of nine turns, with 25 tokens asked and 45 answered each time, reads 585 tokens afresh and 14,760 from the cache, and writes 405. That is 0.74 of a penny. The speech services and the telephone line cost about 4 pence a call. The team had begun by choosing the cheapest model that would do, and that was the wrong place to save. They moved to a faster, dearer tier for this feature alone. It doubled a cost that nobody could see, and took another tenth of a second off the silence that everybody could hear.

The line went live for the lunch hour only, and for a month a clerk listened to twenty recordings a day, with the callers' permission. The clerks' verdict decided the rest. It now answers "what is on" and "are there seats" alone, and passes changes and complaints to a person, with a note of what has been said. Of the calls it takes, six in ten end without a clerk. Before, those callers had listened to a ringing tone.

### Nine million deeds

A land registry has nine million deeds from 1890 to 1980, scanned and turned into text long ago. A new law requires every restriction on every parcel ("no building within five yards of the brook") to be in the database within two years. Each deed runs to about 1,900 tokens; the instructions and the examples are another 700, the same for all; the answer is a record of about 260 tokens. Nobody is waiting for any single one.

With no reader, speed means something else: nine million in the time allowed. That leaves the choice to money, and the team began with the price of the calls.

| Way of doing it | Calls | Time |
| --- | --- | --- |
| Large model, batch service at half price | £27,090 | Weeks, depending on the batch limits |
| Small model, batch service | £2,709 | The same |
| Small open model on one rented card, day and night | £820 | 11 days |

The last line is the case that hosting cannot match: one job, no peaks, the card full from the first hour to the last. The toy engine's figures give 9.15 deeds a second. Someone proposed to stop looking and rent the card.

Then they tried 3,000 deeds, chosen from every decade and every county, with records made by two clerks to compare against. A check in code refused any record whose parcel number did not exist, whose dates were impossible, or whose quoted restriction could not be found in the deed. What the check refuses, a clerk must do: 90 seconds at £17 an hour. The small model's records were refused 6% of the time, the large one's 2.5%.

| Way of doing it | Calls | Clerks | Together |
| --- | --- | --- | --- |
| Large model, batch | £27,090 | £95,625 | £122,715 |
| Small model, batch | £2,709 | £229,500 | £232,209 |
| Small model, own card | £820 | £229,500 | £230,320 |

The dearest calls make the cheapest project, by £108,000. The own card, which had won the first table by a factor of 33, now saves less than one per cent of anything. It was not a stupid proposal. It answered the question that had been asked.

They went on looking at the largest number. Why did a refused deed take 90 seconds? Because the clerk opened the scan, read it from the top, and typed the whole record. A new screen showed the scan at the right line, with the record filled in and the doubtful field marked. That took 50 seconds. On 225,000 deeds, those 40 seconds are worth £42,500, more than the whole model bill, and the screen took one developer eight days.

The rest is the discipline of long jobs. The deeds went out in slices of 100,000, each with its own identifiers, so that a failed slice could be sent again and nothing was done twice. A slice was released only after the one before it had been sampled: 200 *accepted* records, read by a clerk, because a check in code can only refuse what it knows how to doubt. Slice 31, from one county, came back with 9% refused, and the run stopped by itself. That county's deeds were in two columns, and the old text recognition had read straight across. No model could have repaired that. The county's 60,000 deeds went to be recognised afresh.

### A flat fee at the language school

A language school sells a conversation partner for £6 a month: it chats with learners in Portuguese, corrects them gently and remembers what they talked about. It has 1,900 subscribers and would like 20,000. The customers pay the same whatever they use, and the model does not charge that way.

"What does a user cost?" has no single answer, and the founder's first spreadsheet had one anyway: the average, £1.06. The school asked its log for the whole month, person by person. The figures below come from a made-up population with the same shape:

```python
def flat_fee(people, rng, middle=0.55, spread=1.1):
    """A made-up month of a flat-fee product: what each person's use cost, in pounds, dearest first."""
    return sorted((middle * exp(spread * rng.gauss(0, 1)) for _ in range(people)), reverse=True)
```

![A steep curve of model cost per learner, from the dearest to the cheapest. It starts at 28 pounds, falls below the fee of 6 pounds after 41 learners, below 3 after 134, and half of all learners cost less than 54 pence](08-flat-fee.svg)
<p align="center">Figure 15: Every learner pays the same and costs something different</p>

Half of the learners cost less than 54 pence. The dearest 95, one in twenty, cause 32% of the bill. Forty-one cost more than they pay, and one of them costs £27.96. The month is still healthy: £11,400 comes in, and £2,023 goes to the model. A flat fee is a kind of insurance, in which quiet members pay for busy ones, and that is no scandal. The danger lies in who joins next. A price that attracts the busy and bores the quiet moves the whole curve, and an account shared by a class of thirty does it alone.

The team looked at the 41 before making any rules. They expected abuse. What they found was mostly long evenings. The app kept each learner in one endless conversation, so that a keen learner's hundred-and-twentieth message carried all the earlier ones.

| Conversation | Cost |
| --- | --- |
| 40 turns | £0.0573 |
| 120 turns in one conversation | £0.2777 |
| 120 turns as three conversations of 40 | £0.1718 |
| 400 turns in one | £2.16 |

They were paying for memory that did the learner no good. Now the history is folded after 40 turns into a short note: the topics, the mistakes to come back to, the name of the dog. The next 40 start from the note. The change took a week, most of it spent on the note, and nobody was asked to talk less.

After that, they set limits that a person hardly meets: 400 messages a day, where the keenest learner had once sent 212, and one conversation at a time for each account. An account that hits the limit sees a friendly page with a question on it: are you a teacher? Eleven were. They now have a plan for classes, at a price for classes.

The last change was to the free trial. It had been a week without limits, on the best model. That week cost £1.90 for each person who tried, and one in nine stayed, so every new subscriber cost £17 in model calls before paying the first £6. The trial is now thirty messages. As many people stay as before.

### The three side by side

| | Theatre line | Land registry | Language school |
| --- | --- | --- | --- |
| Who waits | A caller, in silence | Nobody; a law, in two years | A learner, with patience |
| The number that ruled | 1 second to the first sound | £17 an hour for clerks | £6 a month, whatever the use |
| Where the time or money really was | Around the model | After the model | In a few people's long histories |
| Best single change | A shorter pause before answering | A better screen for clerks | Folding the history after 40 turns |
| Model chosen | Fast and dear | Large, in batches | Large, with a small one for corrections |
| The tempting mistake | The cheapest model | The cheapest tokens | A strict limit for everyone |

In none of the three was the first idea about the model's price the right one. In all three, a table with every step or every person in it found the answer in an afternoon.

## Five bad days

These five are invented too, though each is put together from ordinary parts. Each could have been found in minutes by one number that nobody was watching.

### The weekend the cache went cold

On a Thursday at two in the afternoon, the ferry released a small improvement: the prompt now lists the fourteen ports with step-free access, near the top, since it was said to matter. Tests passed. Answers were as good as before. On Monday at ten, somebody in accounts asked why the weekend had been so expensive when it had rained.

![Two rows of bars for eight days. The share of input read from the cache stands at 94 percent on Tuesday and Wednesday, drops on Thursday, is 2 percent from Friday to Sunday and recovers on Monday. The cost of the day is 364 pounds, rises to 761 on Thursday and 1,317 on the three days after](08-cache-lost.svg)
<p align="center">Figure 16: Nothing broke, except the discount</p>

The list of ports was built from a Python `set`. For strings, the order in which a set is read depends on a random value that each process picks when it starts. Python's own documentation describes this as a protection against attackers, and two runs in a row gave me two different orders. The ferry's server started a fresh process for every request, a habit from an older system in which one bad request had once brought down the rest. Fourteen ports can be listed in 87 billion orders. So hardly any two prompts agreed beyond the first few lines, not even two from the same conversation.

It is a treacherous fault, because it depends on how the program is run. On a developer's machine, with one process running all day, the order never changes. With 24 long-lived processes, each would have had a warm entry of its own, and nobody would have noticed for years.

The answers were right, which is why no test failed. The first token was 0.6 seconds later, on a chart that was too coarse to show it. For 92 hours, 153,333 conversations cost 3.29 pence in place of 0.91: £3,651 for a missing `sorted`.

The repair was one word. The lesson went into the release process. One function builds the fixed part, and every request logs a short name for what it produced:

```python
import hashlib

def fingerprint(fixed_part):
    """A short name for the part of the prompt that is meant to be the same for everyone."""
    return hashlib.sha256(fixed_part.encode("utf-8")).hexdigest()[:12]
```

A chart of the number of different fingerprints in an hour should show one, or two during a release. That weekend it would have shown thousands. A test in the build makes the same prompt in two fresh processes and compares the fingerprints, and an alarm on the cache's share of input goes off within fifteen minutes, before accounts can.

### The timeout that paid three times

A council uses a model to draft replies to long complaints, overnight. The drafts are good, and in March the staff asked for more detail. The prompt was changed, and drafts grew from 700 tokens to about 1,000, and for the most tangled third of the complaints to 1,500. From then on, exactly that third came back in the morning marked "service unavailable". The provider's status page was green.

At 40 tokens a second, writing 1,500 tokens takes 37.5 seconds. The program's HTTP client had a timeout of 30 seconds *for the whole response*, set years before for a different service. So it hung up when some 1,150 tokens had been written, called that a network error, and tried again, three times. Each attempt read 6,000 tokens and wrote 1,150, for 2.12 pence. With 2,600 such complaints a night, that is £165 for nothing at all. Letting them finish would have cost £62.

Nobody had looked at the token counts, because failed calls were not logged with any. The provider's own usage page showed the pattern at once: thousands of answers that all stopped at almost the same length, with no finish reason.

They now stream even though no one is reading, with a timeout on the *silence between pieces*, 20 seconds, and a generous one on the whole. A retry after a timeout is no longer automatic: the second attempt goes to the batch service, where nothing is in a hurry. A request that times out is written down as money spent.

### The faster model that was slower

A provider announced a new model: twice the speed, price per token 20% lower, better on every benchmark. A travel site changed one line of configuration on a Friday. Satisfaction fell from 4.4 to 3.1 over the weekend, and the bill went up.

All of that was true. The new model wrote 90 tokens a second, not 40. It also thought before it spoke. For a question about baggage it wrote 900 tokens of hidden reasoning and then 220 of answer, where the old one had simply written 150. The first word appeared after $0.3 + 900 / 90 = 10.3$ seconds, during which the page showed nothing. Writing cost 0.72 of a penny for each answer; it had been 0.12.

The change had been judged by the two numbers in the announcement, speed per token and price per token. Neither is what a customer feels or what the site pays, which are seconds to the first *visible* word and pence per answer. With the effort setting at its lowest, the new model did turn out to be better: 0.6 seconds, 160 tokens, and cheaper than the old one.

The rule they made afterwards is a good one: a new model is a release, like any other. It runs on the test set, then on 1% of the traffic, and it is compared by the four measures at the start of this chapter, taken at the reader's end.

### The night work that met the morning

An energy supplier used one account with one provider for two things: an assistant for customers, and a nightly job that read the day's recorded calls and marked complaints. The job started at two and was done by five. As the firm grew, it was done by six, and by seven. Nobody noticed, because at that hour nobody was there.

One Wednesday the provider was slow, and at half past eight the job was still running, at full strength, and using three quarters of the tokens that the account was allowed in a minute. The customers' requests needed a third. For an hour and a half, one request in four or five was refused.

What made it bad was a difference in manners. The assistant's code backed off politely when it was refused, with pauses that grew. The job's code had been written for a night with nobody else in it: when refused, it tried again after one second, for ever. So the more crowded it got, the more of the allowance went to the job.

Each half of the system had been tested and was fine. The limit belonged to the account, and it was the only thing they shared. Now the job goes to the batch service, whose limits are separate, at half the price. What cannot go there runs under a project of its own with its own small allowance, stops at six whatever it has finished, and writes down where it stopped. The team also drew up a list of everything that uses the account. It had seven entries, and two of them were a surprise.

### More slots, less work

An engineering firm ran its own card for its drawing office, 25 conversations at a time. At busy times people queued for the first token for as long as 47 seconds. Memory showed as half empty. "Twenty-five is a silly limit," somebody said, and set it to 64.

It got better on Monday morning and strange in the afternoon. Answers would start promptly, run for a while, stop dead for five seconds in the middle of a sentence, and go on. The toy engine shows what happened. The setting here is 1,000-token prompts, 1,200-token answers, three requests a second for 150 seconds, and room for 60,000 tokens:

| Slots | Restarts | All done after | Streams that stood still for over a second |
| --- | --- | --- | --- |
| 25 | 0 | 212 s | 0% |
| 30 | 0 | 189 s | 0% |
| 35 | 82 | 178 s | 1% |
| 40 | 381 | 188 s | 11% |
| 64 | 419 | 190 s | 13% |

A conversation needs room for 1,000 tokens when it starts and 2,200 when it ends. Sixty fit at the start, and then they grow. When the memory is full, the engine must throw somebody out: it drops a conversation's cache, puts it back in the queue, and later reads the whole of it again, including what it had already written. This is vLLM's default as well, which its documentation calls preemption by recomputation, and the engine logs a warning when it happens. Past 35 slots, the card spends its time reading things twice.

"Memory half empty" had been measured at eight in the morning. The setting that worked was 32, close to what the arithmetic gives: 60,000 tokens divided by the average size of a conversation in progress, about 1,600, is 37, and a little less is wise, since the sizes vary. The next improvement was to share the beginning of the prompt, which gave them more room than any setting. They put the count of restarts on the wall, where the right number is zero.

## Seven readings

Each of these is a pair of measurements such as you might find on a Monday. All are made up. Decide what you would check next before you read on.

```text
A   hour                      07     08     09     10
    first token, p95, s      0.4    0.9    2.9    2.7
    time per token, ms        25     25     26     25
    provider's own figure    0.3    0.3    0.3    0.3

B                           last month   this month
    requests                   4.8 M        4.8 M
    share from cache            90%          94%
    cost of a request          0.25p        0.36p

C                         small model   large model
    share of requests           72%          28%
    answered well               96%          88%

D   tokens written     median   p95    p99    finish "length"
                          148   290   4,096             1.3%

E   calls to the model per customer message:    1.0 -> 2.0
    time between the two calls, median:         10.1 s

F                              03:00     12:00
    guessing off, tokens/s/reader   137        42
    guessing on,  tokens/s/reader   156        28

G   where measured          first token, p50   longest gap, p50
    our server                     0.21 s             0.03 s
    customer's phone               1.94 s             0.02 s
```

**A. The queue is yours.** The text flows at its usual speed, and the provider says that it started quickly. Two and a half seconds pass between the customer and the call. Look for a pool of workers or connections that is full from nine o'clock. Here it was a library's default of ten connections, used by everybody.

**B. A better ratio and a worse bill.** The cache share went up, and somebody has probably reported that as a success. But the cost of a request rose by almost half with the same number of requests, so the prompts have grown. With 7,900 tokens in place of 3,500, a good share is easily kept: most of the new text is old text, paid for again at a tenth. Look at tokens per request by part of the prompt. Always put a ratio beside its total.

**C. The router works.** At first sight the large model is worse than the small one. It gets the hard questions. The comparison that would tell you something is both models on the *same* requests, the random 1% from the section on routing. The number to worry about would be a small-model share that rises while its success falls.

**D. A few answers never end.** The median is healthy, and one answer in a hundred runs into the limit of 4,096. That is seldom a long, careful answer. It is usually a model repeating itself, or JSON that never closes. Read ten of them. Then lower the limit to 300, which here costs nothing, since even the 95th percentile is under it, and look for the kind of input that causes it (Chapter 1 has a section on loops).

**E. Somebody asks twice.** Exactly two calls for each message, ten seconds apart, is not a customer. It is a client with a ten-second timeout that sends the message again while the first is still being answered. You pay for both, and the customer may see two answers. Raise the timeout, stream, and give each message its own identifier, so that a second copy joins the first call and does not start another.

**F. Guessing at the wrong hour.** Speculation helps a machine with three readers and harms one with 170. These figures are what `speculation_gain` gives for four guesses that stand 41% of the time: 1.14 at night and 0.66 at noon. Turn it off, or on only when few are writing, and find out why the guesses are so poor.

**G. The missing 1.7 seconds are on the way.** On the phone, the text arrives smoothly, so nothing is collecting it. Only the start is late. Suspect what happens before the first byte: a new secure connection for every message, a server on another continent, a redirect, a login check that runs one at a time with everything else. None of this is visible from the server, which is why the stopwatch belongs with the reader.

## Watch it

| Measure | Why | A sign of trouble |
| --- | --- | --- |
| Time to first token, 50th and 95th percentile | What people feel first | The 95th percentile rises at busy hours: queueing |
| Tokens a second per stream | Whether text keeps up with reading | Falls as batches grow |
| Cache share of input tokens | Whether prompt order still works | Drops to near zero after a release |
| Tokens in and out per request, per feature | Where the money goes | Creeps up as history or passages grow |
| Cost per day, and per successful task | The real bill | A sudden doubling |
| Finish reason "length" | Answers cut off | Above a few per cent |
| Refused calls and retries | Limits being hit | Rising before the morning peak |

Most cost and speed failures announce themselves in one of these. The cache share falling to zero overnight usually means that someone added a timestamp or a request number to the top of the prompt. The first-token time rising only at 9 a.m. means the queue, not the model. Cost creeping up week by week, with traffic flat, means that prompts are growing: more history, more passages, longer examples. A sudden doubling is a loop.

If you run the engine yourself, add three: requests waiting, share of cache memory in use, and restarts. The first tells you about now, the second about the next few minutes, and the third that you set something wrong.

### Which of them may wake somebody

A chart is free. An alarm costs a little of somebody's attention each time, and all of it after the fifth false one. The ferry has three that ring at night:

- Money spent in the last fifteen minutes is at three times the usual rate for that hour, *and* the number of people is not. A storm raises both. A loop raises one.
- The 95th percentile of the first token has been over 3 seconds for ten minutes.
- More than 5% of calls have been refused or have failed for five minutes.

Everything else goes into a message in the morning. That includes the cache share, although it cost £3,651 once: a cold cache is expensive and hurts nobody at night. Its alarm therefore rings in working hours, and at a release it holds the release up.

Look at the day's bill *every* day, at the same time, for ten seconds. No threshold is as good as a person who knows that Tuesdays are about £364.

## The first six weeks

If the assistant exists, works, and is slow and dear, this is an order of work that has few regrets in it. It assumes two people, for whom it is not the only task.

| Week | Do | You are done when |
| --- | --- | --- |
| 1 | Log tokens (fresh, cached, written), times and finish reason for every call. Take times on the reader's device too | You can say what a conversation costs and what its 95th percentile feels like, by feature |
| 2 | Put the fixed part first. Build it in one function, log its fingerprint. Set caps, per user and overall | The cache share is above 80%, and a loop on a test account stops by itself |
| 3 | Stream, through the real path. Shorten answers | The first token is on a phone within a second. The number of turns has not risen |
| 4 | Take lookups away from the model. Move work without readers to batches | You know what share of questions needs no model |
| 5 | Work out what a failure costs. Only then compare models, by kind of question | There is a table with the cost per successful task, and somebody outside the team believes it |
| 6 | Read the limits, all five. Do the sums for the worst morning. Test it with an open load | You have seen it break, on purpose, and know at what rate |

For a chat with a long fixed prompt that was not cached, weeks 1 and 2 alone can bring the bill down by more than half, as they would at the ferry. Routing, stored answers for similar questions, a card of your own and speculative decoding are not on the list. They may come later, with a table that asks for them.

## Common mistakes

| Mistake | What you see | Fix |
| --- | --- | --- |
| Varying text at the top of the prompt | Cache share near zero; high cost and slow first tokens | Fixed parts first; timestamps and names last |
| Long answers nobody reads | Slow answers, high output cost | Ask for less; offer more on request |
| Unlimited history | Cost per conversation grows with the square of its length | Cap, summarise, or start afresh |
| Choosing a model by price per token | Cheap calls, expensive tasks | Compare cost per successful task |
| Assuming retries are independent | Retries that fail again | Measure the success rate of retries |
| Reserving cache memory at the maximum length | Few conversations per machine | Hand memory out in blocks |
| No spending caps | A bug spends a month's budget overnight | Caps per user and overall, with alarms |
| Planning for the average day | Refusals on the busiest morning | Plan for the peak; shed and queue work |
| Testing with a fixed number of pretend users | A good report, then a cliff on the day | Send requests at a rate, whatever the answers do |

## A mock interview, with comments

The comments in italics are mine. The candidate is good and not perfect.

**Interviewer:** We send farmers a short forecast every morning, by text message, in plain words, written for their crop. Six hundred thousand farmers. The weather service delivers its data at ten past four, and people leave the house at half past five. A colleague's estimate says that a language model costs £1,800 a day for this, and that it cannot be done in the time. What do you think?

**Candidate:** Before I trust either number, a few questions. How long is a message? Do all farmers get different ones? And what is it worth if a message is late, or wrong?

**Interviewer:** About 60 words. A farmer gets one for his district and his main crop: there are 1,400 districts and twelve crops. Late means after 05:30, and then it is useless. Wrong is worse. Two years ago, a template said "no frost" in one valley and there was frost, and we heard about it for a year.

**Candidate:** Then there are not six hundred thousand different texts. There are at most $1{,}400 \times 12 = 16{,}800$. We write each one once and send it to everyone it fits. That is 36 times less work than the estimate.

*The best move of the interview comes first, and it is not about models at all. She asked what varies. "Do not call the model" does not always mean a stored answer. Here it means one answer for 36 people.*

**Interviewer:** Some of them would like their name in it.

**Candidate:** The name goes in when we send it, by a template. If I put the name in the prompt, I am back to six hundred thousand calls, for one word.

**Interviewer:** So what does it cost now?

**Candidate:** I'll make up prices: £2 a million for input, a tenth of that from the cache, £8 for output. The prompt has the instructions and examples, say 2,100 tokens, the same for all, and then the numbers for the district and the crop, 400. The answer is 220 tokens with some room. So $400 \times 2$ plus $2{,}100 \times 0.2$ plus $220 \times 8$, over a million, that's 0.8 plus 0.42 plus 1.76 thousandths of a pound: about 0.3 pence. Times 16,800 is £50 a day. And your colleague's £1,800 is six hundred thousand times the same 0.3 pence, so we agree about the price of a call.

*She found where the other estimate came from. That does more to convince a room than a new number of her own.*

**Interviewer:** A batch service is half the price. Would you use it?

**Candidate:** It would save £25 a day. As I remember, those services promise results within 24 hours, though they are often faster. Our window is 80 minutes. A saving of £25 against a morning without a forecast: no. I'd use it for something with a day's room. If I want it cheaper, I'd rather look at the 220 tokens.

*Right, and for the right reason. "Often much sooner" is not a promise, and she says what a promise would have to be.*

**Interviewer:** Then does it fit into the time?

**Candidate:** I would aim to be done by ten to five, so that there are forty minutes left for whatever goes wrong. From 04:10, that leaves 40 minutes for writing. 16,800 in 40 minutes is 420 a minute, seven a second. Each takes about six seconds: a bit for reading, and 220 tokens at 40 a second is 5.5. Seven a second for six seconds each, so about 40 running at once. That's a small number. The limit I have to check is tokens per minute: 420 times 2,500 is a bit over a million a minute, if cached tokens count. I would have to look that up for the provider.

**Interviewer:** And if your limit is half a million?

**Candidate:** Then it takes 80 minutes, and that's too long. So, in order: ask for more, since we know the exact hour and the amount. Shorten the 2,100. Or use a second model for half of the crops. I would also order the work. Not every message is equally urgent. Frost, storm, heavy rain first; "dry and mild, like yesterday" last. If we are cut off at 05:20, then it is the dull ones that are missing.

*The order costs nothing and changes what a failure means. Interviewers wait for this kind of thing.*

**Interviewer:** What do people get whose message is missing?

**Candidate:** The template from the old system, filled with the numbers. It isn't pretty and it is right. I'd generate those first, at 04:11, all 16,800 of them. They take a second and cost nothing. Then every message that passes its check *replaces* a template. So at any moment there is something to send.

**Interviewer:** You said "passes its check". What's checked?

**Candidate:** The dangerous error is a number or a warning that doesn't agree with the data. So, in code: every number in the text must be in the input for that district. If the lowest temperature is below two degrees, the word "frost" has to be there, and if it isn't below two degrees, it mustn't. The same for the storm. If the check fails, one retry, with the complaint attached, and then the template stays. And I would show a hundred of them to somebody who knows farming, every week, not just at the start.

**Interviewer:** "No frost tonight" contains the word "frost".

**Candidate:** Yes. My check would refuse that when it's mild, which only costs me a template. And at minus three, it would *accept* "no frost expected", which is exactly your accident. So a word search is wrong. Better: the model returns the text and also the warnings as fields, frost yes or no. The code compares the fields with the data, and the warning line itself, "FROST WARNING, minus 3", isn't written by the model at all. The code puts it in front. The model writes the rest.

*The interviewer found a real hole, and she did not defend it. She also ended with a better design: the sentence that must be right is not generated.*

**Interviewer:** Suppose that the data comes at ten to five instead of ten past four.

**Candidate:** Then I have forty minutes for everything. The templates exist by 04:51. The urgent districts come first, and perhaps a fifth of them have a warning. That's 3,400, eight minutes at my rate. Then as many as I can until 05:20. The rest get templates. I'd practise it once a month, by delaying the data on purpose, on a Sunday.

**Interviewer:** Last one. My boss says: £50 a day is £18,000 a year; is that worth it, for nicer sentences?

**Candidate:** I'd ask what the text messages cost. If one costs even a penny, that is £6,000 every *day*. The model is under one per cent of it. So the question isn't £50. It is whether people act on the message. I would send the model's text to half of the districts and the template to the others for a month, and ask both groups the next day whether they remember what it said. If there's no difference, I would keep the templates. They're good templates.

*She is ready to lose the project on evidence. She could have spoken about languages, which multiply the 16,800, and about what the prompt does with a district where a station has failed. In forty minutes nobody covers everything, and what she covered would work tomorrow.*

## Interview questions

**A user complains that the assistant is slow. How do you find out why?** Split the time: queue and network, time to first token, time per token and the number of tokens written. A slow first token points to queueing or a long prompt; slow tokens point to large batches or an overloaded server; a long total with normal rates means that the answers are too long. Look at percentiles by hour and by feature, not at an average.

**Why does batching raise throughput so much?** Writing a token is limited by reading the weights from memory. In a batch, one read of the weights serves every conversation, so total output grows almost in proportion to the batch, while each person's speed falls only a little. Continuous batching keeps the batch full by letting requests join and leave after every step.

**What limits how many conversations one machine can serve?** Usually the memory for the KV cache, which grows with every token of every open conversation. Grouped-query attention, a smaller cache format, blocks in place of reserving the maximum length, a shared beginning, and shorter conversations all raise the number. Past that, the delay that people will accept limits the batch.

**How would you cut the cost of an assistant by half?** Measure where the tokens go first. Then put fixed text first so that it is cached, trim history and passages, ask for shorter answers, answer the most common lookups without a model, route easy requests to a smaller model if it is nearly as good on those requests, and send work without a deadline to a batch service. Check quality on the test set after each change.

**Hosted model or your own servers?** Compare the cost per million useful tokens at your real level of use. Your own hardware is cheaper only when it is busy most of the time, and you must add the spare machine and the people who run it. Choose your own when volume is steady and high, when data must not leave your network, or when you need a model that nobody hosts.

**Explain prompt caching to a product manager.** The provider remembers the beginning of what we sent, word for word, for some minutes. If the next request begins with exactly the same words, that part costs about a tenth and is read almost at once. One changed letter near the top, and everything after it is charged in full. So we keep the text that is the same for everybody at the top, and I would like to be told before anybody adds a personal greeting there.

**When does a prompt cache cost more than it saves?** When writing to it carries a surcharge and the entry expires unread. At 1.25 times the price for a write, a tenth for a read and five minutes of life, you need about three requests an hour with the same beginning. A mark placed after the part that varies is the other way: you pay for writing and never read.

**Which would you choose for a chat: 80 tokens a second after 3 seconds, or 30 after half a second?** The second, for a reader. People read about five tokens a second, so both are fast enough once they flow, and the wait at the start is all that is felt. For a program that needs the whole answer, compare totals: with 400 tokens, 8 seconds against 13.8, and the first wins.

**What does speculative decoding change in the output?** Nothing, if it is done properly. A guess is kept with a chance that depends on both models' odds, and a refused guess is replaced by a draw from what the small model had offered too little of. Together that gives the large model's own distribution. It costs extra arithmetic, so it helps when a machine has few readers and can hurt when it has many.

**What is goodput, and why not report tokens a second?** The rate of requests that are served within the limits that people accept. Past its edge, a machine writes more tokens than ever while almost everyone waits too long. Tokens a second goes up, goodput collapses, and only the second one tells you to add a machine.

**Your small model is 95% as good at a tenth of the price. Do you switch?** I cannot say yet. I need the cost of a failure. Divide the saving per call by it, and that is the drop in success you can afford. If a failure costs 80 pence and the call saves 0.9 of a penny, you can afford one point. If a failure costs a shrug, you can afford twenty.

**A router or a cascade?** A router decides from the question, a cascade from an answer. The cascade usually spends less for the same quality, if there is a check that catches most of the bad answers, and it makes some people wait for two answers. Without a good check it is worse than either. For live chat, I would route by kind of question. For work in the background with a check in code, I would cascade.

**Traffic goes to five times normal in an hour. What breaks first?** The tokens-per-minute limit, probably, then something of our own that no one thought of, such as the connection pool or the database behind the tools. I would work out tokens per minute at the peak, find out whether cached tokens count, take the lookups away from the model, and rank what is left so that the people who must act today go first.

**How do you stop a bug from spending the month's budget?** Reserve the worst cost before each call and refuse when a cap is passed: one for each user, one for the whole day, and one at the provider in case the other two fail. Settle with the real cost afterwards. An alarm on the rate of spending, compared with the number of users, tells you within minutes and not at the end of the month.

**Your load test passed and the launch failed. How can that be?** The most likely reason is a fixed number of pretend users who waited for each answer. When the system slowed down, so did they. Real people keep coming. Other candidates: every pretend user sent the same prompt, so that all of it came from the cache; answers were shorter than real ones; or the test ended before the queue had grown.

## Try it

1. A prompt has 3,000 fixed tokens and 200 that vary. How would you arrange it, and why?
2. Your answers average 600 tokens, and people read only the first two sentences. What do you change?
3. With the cache shapes in this chapter, how many conversations of 2,000 tokens fit in 60 GB? And with 1 byte per number?
4. A small model succeeds on 90% of a task and the large one on 97%. Calls cost £0.001 and £0.01, and a failure costs £0.50 to fix. Which is cheaper per task?
5. Your provider's limit is 1 million input tokens a minute, and a conversation reads 14,060 input tokens in all, 830 of them not from the cache. At most, how many conversations an hour can you serve? Say what you had to find out first.
6. A question is sent at second 10.0. Five tokens arrive at 10.4, 10.5, 10.6, 12.6 and 12.7. What does `stream_report` return? How long does a reader at 5.3 tokens a second sit without words, and why is it less than the longest gap?
7. A step takes 10 ms plus 0.2 ms per conversation, and people should get a token at least every 30 ms. The cache holds 80 conversations. What batch do you allow? What if you share the beginning of the prompt and the cache holds 160?
8. An internal tool has a fixed prompt of 6,000 tokens and two requests an hour, at random. Writing to a cache costs 1.25 times the input price for five minutes, or 2 times for an hour, and reading a tenth. What do you do?
9. After some text, the large model gives three possible tokens the odds 0.6, 0.3 and 0.1, and the small one gives them 0.4, 0.3 and 0.3. How often does a guess stand? How many tokens does a pass gain with three guesses, if every position is like this one?
10. A request classifies the question (0.2 s), then searches (0.5 s). It also fetches the account (0.6 s), and answers when search and account are both there (first word after 0.4 s). When does the first word come? Someone offers to make the account lookup twice as fast, somebody else the search faster by 0.2 seconds. Whom do you hire?
11. A small model's call costs £0.0015 and it is right 85% of the time. The large one costs £0.015 and is right 96%. A failure costs £0.40. A check catches 80% of the small model's wrong answers and refuses 5% of its right ones. Work out the cost per task for small, large and cascade. (Assume that the large model does as well on refused requests as on others, and say which way that assumption errs.)
12. A card costs £2.40 an hour and writes 3,000 tokens a second. A hosted service charges £0.50 per million written, and reading is free on both. What share of the time must the card be busy to be cheaper?
13. A closed load test has 50 pretend users, who think for 3 seconds between an answer and the next question. The system answers in 2 seconds. How many requests a second arrive? The system slows down until answers take 7 seconds. How many arrive now, and what is wrong with this test?

### Worked answers

1. Fixed part first, in order of how rarely it changes: instructions, then examples, then the day's timetable, then the customer's details and question. Each request then reads only about 200 tokens afresh, and the 3,000 come from the cache: in the chapter's example, 15 times less reading, faster first tokens and cheaper input. Anything that changes per request, such as the time or a request number, goes at the end.
2. Ask for less: say "answer in two or three sentences, then offer more" and set a token limit as a backstop, while checking the finish reason. At 40 tokens a second, going from 600 tokens to 80 saves 13 seconds per answer and over 85% of the output cost. Check with the methods of Chapter 7 that the short answers still contain what people need, and watch whether people ask for more.
3. Each conversation holds $2{,}000 \times 131{,}072$ bytes, about 262 MB, so $60 \times 10^9 / (262.1 \times 10^6)$, rounded down, or 228 fit. At 1 byte per number each token needs half as much, so 457 fit.
4. Small: $0.001 + 0.10 \times 0.50 = £0.051$. Large: $0.01 + 0.03 \times 0.50 = £0.025$. The large model is about half the price per task. The small one would need a failure cost below about £0.13, or a better success rate, to win.
5. One million tokens a minute is 60 million an hour. If all input counts, that is at most $60{,}000{,}000 / 14{,}060 = 4{,}267$ conversations an hour, and fewer if they are not spread evenly. If tokens from the cache do not count, it is $60{,}000{,}000 / 830$, over 72,000. So the first thing to find out is what counts. In the first case, the ferry's storm of 20,000 needs almost five times the limit.
6. First token 0.4 s, total 2.7 s, per token $2.3 / 4 = 0.575$ s, longest gap 2.0 s. The reader waits 1.63 seconds. By 10.6 they have been given three tokens, which last from 10.4 until $10.4 + 3 / 5.3 = 10.97$. The next comes at 12.6. The gap was partly covered by text that was already there.
7. The delay allows $(30 - 10) / 0.2 = 100$. Memory allows 80, so 80. After sharing, memory allows 160 and the delay limits you to 100. More memory would not help any further, only a faster step.
8. In five minutes, a second request comes with a chance of $1 - e^{-1/6} = 0.15$. The price is $0.15 \times 0.1 + 0.85 \times 1.25$, or 1.07 times that of doing nothing: do not. For an hour, the chance is 0.86, and the price $0.86 \times 0.1 + 0.14 \times 2 = 0.36$. Take the hour. The saving on 6,000 tokens at £2 a million is 0.8 of a penny per request, so do it only if it costs you one line.
9. In common they have $0.4 + 0.3 + 0.1 = 0.8$, so four guesses in five stand. A pass gains $1 + 0.8 + 0.64 + 0.512 = 2.95$ tokens.
10. The search is done at 0.7, the account at 0.6, the first word comes at 1.1. The account is not on the critical path, so making it faster changes nothing. The faster search is done at 0.5, but now the account is the later one, at 0.6, and the first word comes at 1.0. You gain 0.1 and not 0.2: the path has moved.
11. Small: $0.0015 + 0.15 \times 0.40 = £0.0615$. Large: $0.015 + 0.04 \times 0.40 = £0.031$. In the cascade, the check refuses $0.85 \times 0.05 + 0.15 \times 0.8 = 16.25\%$, which go to the large model. $0.15 \times 0.2 = 3\%$ are wrong and slip through, and 4% of the 16.25% fail at the large model. That makes $0.0015 + 0.1625 \times 0.015 + (0.03 + 0.0065) \times 0.40 = £0.0185$. The assumption is kind to the cascade, since what the small model gets wrong is often hard for the large one too.
12. Busy all the time, a million tokens cost $2.40 / 10.8 = £0.222$. At a share $b$, they cost $0.222 / b$, which is £0.50 at $b = 0.44$. The card has to be busy more than 44% of all hours, nights and Sundays included, and that is before a spare machine and people.
13. Each user makes a request every $2 + 3 = 5$ seconds, so 10 a second arrive. At 7 seconds, it is $50 / 10 = 5$. The test has halved the load exactly when the system was in trouble. Real customers would have gone on arriving at 10 a second, or at more, since those who get no answer ask again.

## Summary

Speed and cost both come down to tokens. The model reads a prompt in one parallel pass and writes the answer one token at a time, so the first token depends on the prompt and the total mostly on the answer's length: ask for less, and stream what you write. Take the time where the reader is, and look at percentiles.

Put fixed text first, so that its reading can be shared, and log a fingerprint of it, since a lost cache breaks nothing but the bill. Chat history grows the bill with the square of the turns.

Writing is limited by reading the weights from memory, which is why serving many conversations at once raises throughput so much, and why the KV cache decides how many fit. A loaded machine does not slow down gently. It has an edge, and you plan for about 60% of it.

Compare choices by cost per successful task, including the person who fixes failures. That one number decides between models, routers, stored answers and cards of your own. Own hardware only if you can keep it busy.

Finally, plan for the busiest morning, not the average day. Take the common question away from the model, rank what is left, test with a load that does not wait for you, and cap spending so that a bug costs an hour, not a month.
