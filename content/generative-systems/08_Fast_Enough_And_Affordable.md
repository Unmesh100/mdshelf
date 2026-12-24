# 08. Fast Enough and Affordable

A demo serves one person who is happy to wait. A product serves thousands who are not. The difference is mostly about how tokens are read and written.

This chapter follows a ferry company whose assistant answers questions about sailings, bookings and changes. On a normal day it holds about 40,000 conversations of four turns each. On a stormy morning, when sailings are cancelled at six o'clock, five times as many people arrive in the same hour, all wanting to rebook. The assistant must answer them quickly, and the bill must stay sensible. You will see where the time goes, why memory limits how many people one machine can serve, how prompt order and batching change the cost, how to compare the price of different choices, and how to survive the stormy morning.

Prices and hardware figures in this chapter are illustrative, chosen to be roughly realistic; check your own provider's. The examples use a large model at £2 per million input tokens and £8 per million output tokens, with input read from a cache at £0.20, and a small model at a tenth of those prices.

## What fast enough means

"Fast" is several numbers, and each matters for a different reason:

| Measure | What the user feels | Ferry target |
| --- | --- | --- |
| Time to first token | Is anything happening? | Under 1 second for most, under 2 for 95% |
| Time per token | Does the text keep up with my reading? | Under 50 ms, that is, at least 20 tokens a second |
| Total time | When can I act on the answer? | Under 6 seconds for a typical answer |
| Cost per conversation | Nothing; the business feels it | Under 2p on average |

Set targets on percentiles, not averages: a mean of 0.8 seconds can hide one person in twenty waiting five. The book *Systems at Scale* (Chapter 2, Rough Numbers) explains why the slow tail matters.

## Reading is quick, writing is slow

The model reads the whole prompt at once and writes the answer one token at a time. So there are two delays to think about:

- **Time to first token,** which grows with the length of the prompt.
- **Time per token,** which sets how fast the text flows.

$$\text{total} \approx \text{first token} + \text{tokens written} \times \text{time per token}$$

At 25 milliseconds per token, a 400-token answer takes 10 seconds. Asking for 100 tokens saves more time than most clever tricks. Showing text as it arrives makes the wait feel much shorter, since people begin reading at once.

### Python
```python
def answer_times(prompt_tokens, answer_tokens, read_rate, write_rate, overhead=0.0):
    """Seconds until the first token appears, and until the answer is complete.

    read_rate and write_rate are tokens per second; overhead covers the network,
    queueing and anything else that happens before the model starts reading.
    """
    first = overhead + prompt_tokens / read_rate
    return first, first + answer_tokens / write_rate
```

The ferry's prompt has 3,200 tokens. Suppose the hosted model reads 5,000 tokens a second, writes 40 a second, and the network and queue add 0.15 seconds. The first token arrives after $0.15 + 3{,}200 / 5{,}000 = 0.79$ seconds.

| Answer length | First token | Complete |
| --- | --- | --- |
| 100 tokens | 0.79 s | 3.29 s |
| 150 tokens | 0.79 s | 4.54 s |
| 400 tokens | 0.79 s | 10.79 s |

Writing dominates. Going from 400 tokens to 150 saves over six seconds; halving the prompt would save 0.32. A prompt of 12,000 tokens, from pasting in the whole season's timetable, would push the first token to 2.55 seconds, which is when people start to wonder whether anything is happening.

![A time line for one request: 0.15 seconds of network and queue, 0.64 seconds reading the prompt, the first token at 0.79 seconds, then 150 tokens at 25 milliseconds each until 4.54 seconds; a second line shows the same request writing 400 tokens and finishing at 10.79 seconds](08-request-timeline.svg)
<p align="center">Figure 1: Where the seconds go for one answer</p>

Streaming changes what people feel. Adults read about four words a second, roughly five or six tokens, so a model writing 40 tokens a second stays far ahead of its reader. Once the first words appear, the rest of the wait mostly disappears. There are two catches. Structured output such as JSON is useless until it is complete, so stream only text meant for people. And a check on the whole answer, such as the safety checks of Chapter 9, Keeping People Safe, cannot run before the answer exists; check sentence by sentence as the text arrives, or hold back the first sentence until it has been checked.

### Why writing is slow

Writing each token uses every number in the model, and those numbers live in the accelerator's memory. For one conversation, the speed of writing is set mainly by how fast the weights can be read from memory, not by how fast the arithmetic is done. Reading a prompt is different: all its tokens are processed together, so each weight read from memory is used thousands of times, and the arithmetic becomes the limit.

### Python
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

Reading 3,000 tokens takes the 8-billion-parameter model about $2 \times 8 \times 10^9 \times 3{,}000 / (10^{15} \times 0.4) = 0.12$ seconds, and the 70-billion one about 1.05 seconds. The `utilisation` of 0.4 admits that real work never keeps the arithmetic units fully busy. These estimates ignore the attention work, which grows with the length of the context and matters for very long prompts. They are rough, but they explain the shape of everything else in this chapter: writing wastes the arithmetic units while waiting for memory, and the fix is to write for many conversations at once.

## Remember what has been read

To write each token, the model looks back at all the earlier ones. It keeps the intermediate results for them, called the KV cache, so they are not worked out again. This takes memory, which grows with every token in every open conversation, and it is often what limits how many people one machine can serve.

The name comes from what is kept: for every token, in every layer, a *key* and a *value* for each attention head. Many current models share one key and value between several heads, a technique called *grouped-query attention*, which shrinks the cache several times over.

### Python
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

On the 80 GB card, the weights take 16 GB; keep 4 GB spare for working space, and 60 GB is left for the cache. That fits 114 conversations of 4,000 tokens. Without grouped heads, with 32 key-value heads, each token would need four times as much, and only 28 would fit.

How the memory is handed out matters as much. A simple server reserves room for the longest conversation it allows, say 8,192 tokens, the moment a conversation starts. Only 55 fit, and since the ferry's conversations average 1,800 tokens, more than three quarters of the reserved space sits empty. Handing memory out in small blocks of 16 tokens as each conversation grows, much as an operating system pages memory, means a conversation of 1,800 tokens holds 1,808, and 253 fit. Same card, same model, more than four times the people.

![An 80 GB bar split into 16 GB of weights, 4 GB spare and 60 GB of cache; below it, the cache reserved at 8,192 tokens per conversation holds 55 conversations, mostly empty space, while blocks of 16 tokens hold 253](08-kv-memory.svg)
<p align="center">Figure 2: The same 60 GB of cache, reserved up front or handed out in blocks</p>

Two consequences follow. Long conversations are expensive in memory, not just in money: one conversation of 100,000 tokens holds about 13 GB, a fifth of the cache. And storing the cache at 1 byte per number, like the weights, doubles the number of conversations, at a small risk to quality that you should measure on your own test set (Chapter 7, Judging Open Answers).

## Share the work of reading

If many requests begin with the same long text, the work of reading it can be shared. Put the fixed part first, such as instructions, examples and documents, and the part that varies last. A date at the very top of a prompt can spoil this for everything after it.

The reason lies in the loop of Chapter 1, One Token at a Time: each token's cache depends on every token before it. So stored work can be reused only for an identical *beginning*. Servers keep the cache in blocks and file each block under the block before it, so a new request reuses blocks from the start until the first difference.

### Python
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

The ferry's prompt has 3,000 fixed tokens of instructions, policies and the day's timetable, and 200 that vary: the customer's booking details and question. Run 1,000 requests through `prefill_work`:

| Layout | Tokens read for the first request | For each later one | Total for 1,000 |
| --- | --- | --- | --- |
| Fixed part first | 3,200 | 208 | 210,992 |
| Customer details first | 3,200 | 3,200 | 3,200,000 |
| The time, to the minute, at the top; 20 requests a minute | 3,200 | 208, or 3,200 each new minute | 357,600 |

With the fixed part first, 187 full blocks, 2,992 tokens, are reused, and each request reads only 208 tokens: 15 times less work than putting the customer's details first. A timestamp at the top lets only requests in the same minute share. A date that changes once a day costs one full read a day, which is harmless; it is anything that changes per request or per minute that does the damage, so put it at the end.

![Two layouts of the same prompt for three requests: with customer details first, every request differs from its first token and all 3,200 tokens are read each time; with the fixed 3,000 tokens first, they are read once and shared, and each later request reads only its own 208 tokens](08-prefix-order.svg)
<p align="center">Figure 3: Only an identical beginning can be shared</p>

Hosted services do this for you and pass on some of the saving. Input read from the cache is often charged at between a half and a tenth of the normal price; some providers charge extra to write to the cache, require a minimum prefix length of a thousand tokens or so, or ask you to mark where the reusable part ends. Entries expire after minutes without use, so a quiet feature may never benefit. You cannot control their cache, but you fully control the order of your prompt, as Chapter 2, Prompts Are Interfaces, already advised.

### Long conversations

Every turn of a chat sends the whole conversation again. The fixed part is sent every turn, and each earlier question and answer is sent once for every later turn, so the tokens read grow with the square of the number of turns.

### Python
```python
def chat_tokens(fixed, asked, answered, turns, cached=False):
    """Tokens over a whole chat in which every turn sends everything so far again.

    Returns (read afresh, read from the cache, written). With cached=True, whatever
    an earlier request already sent, including the fixed part, comes from the cache,
    and only the previous answer and the new question are read afresh.
    """
    fresh = from_cache = 0
    for turn in range(1, turns + 1):
        prompt = fixed + (turn - 1) * (asked + answered) + asked
        new = asked if turn == 1 else asked + answered
        if cached:
            fresh, from_cache = fresh + new, from_cache + prompt - new
        else:
            fresh += prompt
    return fresh, from_cache, turns * answered
```

At turn $t$ the prompt holds the fixed part, $t-1$ earlier exchanges and the new question. With caching, the previous request's prompt is already stored, so only the previous answer and the new question are new. That is a best case: it assumes the cache has not expired between turns.

With 3,000 fixed tokens, 60-token questions and 150-token answers, at the large model's prices:

| Turns | Read | Written | Cost | Read afresh with cache | Cost with cache |
| --- | --- | --- | --- | --- | --- |
| 1 | 3,060 | 150 | £0.0073 | 60 | £0.0019 |
| 4 | 13,500 | 600 | £0.0318 | 690 | £0.0087 |
| 8 | 30,360 | 1,200 | £0.0703 | 1,530 | £0.0184 |
| 16 | 74,160 | 2,400 | £0.1675 | 3,210 | £0.0398 |
| 30 | 183,150 | 4,500 | £0.4023 | 6,150 | £0.0837 |

Doubling the turns from 8 to 16 more than doubles the reading. Caching cuts the cost about four times, but the growth remains. Cap the history with the budget from Chapter 1, summarise old turns, or start a fresh conversation when the topic changes.

## Work in groups

Hardware is most efficient when it handles many requests together. If a group had to start and finish together, short answers would wait for long ones. Servers therefore let requests join and leave the group after each token.

Writing one token for 64 conversations reads the weights once, the same as for one, so the batch costs little more than a single conversation. The two ways of forming batches differ in what happens when a request finishes.

### Python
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
<p align="center">Figure 4: The same eight requests, batched two ways</p>

### Choosing the group size

Bigger groups mean more tokens per second overall and slightly slower text for each person. Choose the size by the delay people will accept.

A step takes longer as the batch grows, because each conversation adds its own cache to read and its own arithmetic. For the 8-billion-parameter model on one card, suppose a step takes 7 ms plus 0.1 ms per conversation in the batch, an illustrative model that you would replace with measurements:

| Batch | Step | Tokens a second, each person | Tokens a second, in total |
| --- | --- | --- | --- |
| 1 | 7.1 ms | 141 | 141 |
| 16 | 8.6 ms | 116 | 1,860 |
| 64 | 13.4 ms | 75 | 4,776 |
| 128 | 19.8 ms | 51 | 6,465 |
| 180 | 25.0 ms | 40 | 7,200 |
| 253 | 32.3 ms | 31 | 7,833 |

### Python
```python
def largest_batch(base_ms, per_request_ms, slowest_ms, memory_cap):
    """The biggest batch whose step stays within `slowest_ms` and fits in memory,
    if one step takes base_ms + per_request_ms * batch."""
    by_speed = int((slowest_ms - base_ms) / per_request_ms + 1e-9)
    return max(0, min(by_speed, memory_cap))
```

The tiny addition before rounding down stops a result like 1.9999999999999998 from becoming 1. With a limit of 25 ms per token and room in memory for 253 conversations, `largest_batch(7, 0.1, 25, 253)` is 180: speed is the tighter limit. Going from 1 to 180 conversations makes each person's text about 3.5 times slower and the machine's output 51 times larger. That trade is the whole economics of serving models.

One more effect: reading a long prompt takes the arithmetic units away from writing, so when a 12,000-token prompt arrives, every stream in the batch pauses. Servers split long prompts into chunks that share each step with writing, which keeps everyone's text flowing at the cost of a slightly later first token for the newcomer.

## Do less work

1. **Do not call the model.** A rule or a stored answer may do.
2. **Call a smaller one.** Send easy requests to a small model and hard ones to a large one. Test the split carefully.
3. **Send less.** Trim the history and pass on only the passages that matter.
4. **Ask for less.** Say how long the answer should be.
5. **Do it later.** Work without a deadline can often run in batches at a lower price.

For the ferry, each of these has a concrete form.

**Not calling the model.** "Is the 07:30 from Port Ellis running?" is a lookup in the sailings table, answered by a template, in milliseconds, for nothing. A classifier or a few rules send such questions straight to the table. An answer cache helps with questions asked identically by many people, but the cache key must hold everything the answer depends on: the day's timetable version, and the customer's booking if it is used. Caching by *similar* meaning is riskier: "Can I bring my dog?" and "Can I bring my dog's bed?" are close in meaning and have different answers. If you do it, set the similarity line by testing real pairs of questions, and never share cached answers between customers when they depend on a booking.

**A smaller model.** Questions about luggage rules and cabin types go to the small model; rebooking with a vehicle goes to the large one. Test the split on real questions with the methods of Chapter 7, and measure both models on each kind of question, because the router's mistakes cost twice.

If you run models yourself, two further tricks make the large model itself faster. *Quantisation* stores weights at 8 or 4 bits instead of 16, raising the write ceiling and freeing memory for more conversations; measure the quality on your own test set. *Speculative decoding* lets a small model guess the next few tokens, and the large model checks all the guesses in one pass, as it does when reading a prompt. It keeps the guesses up to the first wrong one and adds one token of its own.

### Python
```python
def tokens_per_pass(acceptance, drafted):
    """Tokens gained, on average, from one pass of the large model when a small
    model drafts `drafted` tokens and each is accepted with chance `acceptance`."""
    if acceptance == 1:
        return drafted + 1
    return (1 - acceptance ** (drafted + 1)) / (1 - acceptance)
```

The first guess survives with chance $a$, the first two with $a^2$, and so on, and the large model always adds one; the sum $1 + a + \dots + a^k$ is the formula. With 4 guesses each accepted 80% of the time, each pass gains 3.36 tokens instead of 1. If each guess costs 5% of a large-model step, the speed-up is about $3.36 / 1.2 = 2.8$ times. With acceptance at 50%, it is 1.6 times. Done properly, the text has exactly the same distribution as the large model alone would produce, so quality is unchanged; only the speed depends on how often the small model guesses right, which is high for predictable text such as code or formulaic replies.

**Sending less.** The fixed part holds only today's sailings; the whole season's timetable would make the prompt four times longer. Anything larger, such as the conditions of carriage, is searched and passed in pieces, as in Chapter 3, Answers From Documents. Tool results are trimmed before they go back to the model (Chapter 4, Models That Use Tools). And history is capped.

**Asking for less.** The instructions say "answer in at most three sentences, then offer more detail", and the token limit is set to 300 as a backstop, not as a target. Check the finish reason on every call (Chapter 1): an answer cut off by the limit must not be shown as complete.

**Doing it later.** Every night, the quality team wants a summary of each conversation that ended in a complaint. Nobody needs those before morning, so they go to the provider's batch service, which often costs about half the normal price and returns results within a day.

## Know your costs

Work out the price per *successful task*, not per call. A cheap model that needs three attempts and a human check may cost more than an expensive one that is right the first time.

### Python
```python
def cost_per_success(prompt_tokens, answer_tokens, price_in, price_out, success_rate, rescue_cost):
    """Prices are per million tokens. A failed task costs `rescue_cost` to put right."""
    call = (prompt_tokens * price_in + answer_tokens * price_out) / 1_000_000
    return call + (1 - success_rate) * rescue_cost
```

Try it with your own numbers. If a person takes 2 minutes to fix a failure, that usually outweighs the price of the call many times over.

At the ferry, a failed rebooking goes to an agent: 2 minutes at £24 an hour, so £0.80. A rebooking request has a 4,000-token prompt and a 300-token answer. On the test set, the large model gets 95% right and the small one 80%:

| Model | Price of the call | Failures | Cost per task |
| --- | --- | --- | --- |
| Large | £0.0104 | 5% × £0.80 = £0.040 | £0.0504 |
| Small | £0.00104 | 20% × £0.80 = £0.160 | £0.1610 |

The small model's call is ten times cheaper, and the task three times dearer. Even for easy questions, with a 3,200-token prompt, an 80-token answer and success rates of 99% and 98%, the large model costs £0.0150 per task and the small one £0.0167: one extra failure in a hundred, at 80p each, outweighs the whole price difference. Routing pays only where the small model is very nearly as good.

### Retrying

If a check catches failures, as in Chapter 7, you can try again before calling a person.

### Python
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

That result is only as good as its assumption: that each attempt fails independently. Usually it does not. A rebooking the small model got wrong because it misread a vehicle booking will be misread again. Measure it: rerun the failed cases and count how many now succeed. If only 20% of retries succeed rather than 80%, retrying barely helps, and the large model wins again. Chapter 2's rule, repair at most twice, then fall back, applies here too.

### The monthly bill

With four-turn conversations at the large model's prices, a conversation costs £0.0318 without the cache and £0.0087 with it. At 40,000 conversations a day, that is about £1,270 or £350 a day, or roughly £38,000 or £10,500 a month. The prompt's order is worth over £27,000 a month.

### Renting your own hardware

Hosted models charge for each token you use. Your own hardware charges by the hour, whether or not you use it.

### Python
```python
def own_cost_per_million(hourly, tokens_per_second, busy_share):
    """What a million tokens costs on hardware rented by the hour, at a given level of use."""
    if not 0 < busy_share <= 1:
        raise ValueError("busy_share must be above 0 and at most 1")
    return hourly / (tokens_per_second * 3600 * busy_share) * 1_000_000
```

Suppose a card costs £3 an hour and, on the ferry's real mix of prompts, the small model writes 2,500 tokens a second in total while also reading the prompts. At full use a million written tokens cost £0.33; at 30% use, £1.11; at 3% use, £11.11. The hosted small model, for an easy question with a cached prompt, costs $(200 \times 0.2 + 3{,}000 \times 0.02 + 80 \times 0.8) / 80$, about £2.05 per million written tokens. Owning wins above about 16% use.

The ferry's easy questions come to about 80,000 a day of 80 tokens each, 6.4 million tokens. One card could write 216 million a day, so it would be 3% busy, and the hosted model wins easily, before counting the people needed to run servers at night. Self-hosting pays at steady high volume, when data must not leave your network, or when you need a model no one hosts.

## Plan for limits

Providers cap how much you can send, and demand comes in bursts. Queue what can wait, retry with growing pauses, keep a second model ready, and cap the spending of each user. A loop with a bug can use up a month's budget in a night.

Limits usually come in pairs: requests per minute and tokens per minute, sometimes counted separately for input and output. On the stormy morning, 20,000 conversations arrive in the peak hour. Four turns each, at 13,500 input tokens per conversation, is 4.5 million input tokens a minute. If the limit is 2 million, more than half the requests will be refused at exactly the moment people most need answers.

Prepare for that morning in advance. Answer "Is my sailing cancelled?" from the sailings table without a model at all, and put the cancellation list on the first screen. Send the easy questions to the small model, which has its own limit. Move the night's summary work out of the morning. On some providers, input read from the cache counts less against the limit, another reason to keep the prompt in order. Ask for a higher limit before the winter, keep a second model or provider ready, and when you must, shorten answers. Retry refused calls with growing, randomised pauses, as the book *Systems at Scale* (Chapter 7, When Things Fail) describes, so that thousands of clients do not retry in step.

### Cap the spending

Limits protect the provider. You also need limits that protect you.

### Python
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

Here is the bug the warning describes. A retry loop with no limit runs in 4 workers, each calling the large model 10 times a second with a 4,000-token prompt: 40 calls a second at £0.0104, about £1,500 an hour. The ferry's month of £10,500 is gone in seven hours, overnight. With a cap of £1 per user per day, a loop stuck on one user's conversation stops after 96 calls. With an overall cap of £600 a day on a day that has already spent £350, a loop across all users stops after 24,038 calls, about ten minutes, and the alarm on hitting the overall cap wakes someone. In a real service the totals live in a shared store rather than one process's memory, as in *Systems at Scale* (Chapter 8, Fair Use Limits), and old days are cleared away.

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

Most cost and speed failures announce themselves in one of these. The cache share falling to zero overnight usually means someone added a timestamp or a request number to the top of the prompt. The first-token time rising only at 9 a.m. means the queue, not the model. Cost creeping up week by week, with traffic flat, means prompts are growing: more history, more passages, longer examples. A sudden doubling is a loop.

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

## Interview questions

**A user complains the assistant is slow. How do you find out why?** Split the time: queue and network, time to first token, time per token and the number of tokens written. A slow first token points to queueing or a long prompt; slow tokens point to large batches or an overloaded server; a long total with normal rates means the answers are too long. Look at percentiles by hour and by feature, not at an average.

**Why does batching raise throughput so much?** Writing a token is limited by reading the weights from memory. In a batch, one read of the weights serves every conversation, so total output grows almost in proportion to the batch, while each person's speed falls only a little. Continuous batching keeps the batch full by letting requests join and leave after every step.

**What limits how many conversations one machine can serve?** Usually the memory for the KV cache, which grows with every token of every open conversation. Grouped-query attention, a smaller cache format, block allocation instead of reserving the maximum length, and shorter conversations all raise the number. Past that, the delay people will accept limits the batch.

**How would you cut the cost of an assistant by half?** Measure where the tokens go first. Then put fixed text first so it is cached, trim history and passages, ask for shorter answers, answer the most common lookups without a model, route easy requests to a smaller model if it is nearly as good on those requests, and send work without a deadline to a batch service. Check quality on the test set after each change.

**Hosted model or your own servers?** Compare cost per million useful tokens at your real level of use. Your own hardware is cheaper only when it is busy most of the time, and you must add the people who run it. Choose your own when volume is steady and high, when data must not leave your network, or when you need a model nobody hosts.

## Try it

1. A prompt has 3,000 fixed tokens and 200 that vary. How would you arrange it, and why?
2. Your answers average 600 tokens, and people read only the first two sentences. What do you change?
3. With the cache shapes in this chapter, how many conversations of 2,000 tokens fit in 60 GB? And with 1 byte per number?
4. A small model succeeds on 90% of a task and the large one on 97%. Calls cost £0.001 and £0.01, and a failure costs £0.50 to fix. Which is cheaper per task?
5. Your provider's limit is 1 million input tokens a minute, and a conversation reads 13,500 input tokens in all. At most, how many conversations an hour can you serve?

### Worked answers

1. Fixed part first, in order of how rarely it changes: instructions, then examples, then the day's timetable, then the customer's details and question. Each request then reads only about 200 tokens afresh, and the 3,000 come from the cache: in the chapter's example, 15 times less reading, faster first tokens and cheaper input. Anything that changes per request, such as the time or a request number, goes at the end.
2. Ask for less: say "answer in two or three sentences, then offer more" and set a token limit as a backstop, while checking the finish reason. At 40 tokens a second, going from 600 tokens to 80 saves 13 seconds per answer and over 85% of the output cost. Check with the methods of Chapter 7 that the short answers still contain what people need, and watch whether people ask for more.
3. Each conversation holds $2{,}000 \times 131{,}072$ bytes, about 262 MB, so $60 \times 10^9 / (262.1 \times 10^6) = 228$ fit. At 1 byte per number each token needs half as much, so 457 fit.
4. Small: $0.001 + 0.10 \times 0.50 = £0.051$. Large: $0.01 + 0.03 \times 0.50 = £0.025$. The large model is about half the price per task. The small one would need a failure cost below about £0.13, or a better success rate, to win.
5. One million tokens a minute is 60 million an hour, so at most $60{,}000{,}000 / 13{,}500 = 4{,}444$ conversations an hour, and fewer if they are not spread evenly. A storm peak of 20,000 needs four or five times that: cache the fixed part where it counts less, answer lookups without a model, move other work and arrange a higher limit before the winter.

## Summary

Speed and cost both come down to tokens. The model reads a prompt in one parallel pass and writes the answer one token at a time, so the first token depends on the prompt and the total mostly on the answer's length: ask for less, and stream what you write. Writing is limited by reading the weights from memory, which is why serving many conversations at once raises throughput so much, and why the KV cache, the memory each conversation holds, decides how many fit; hand that memory out in blocks. Put fixed text first so its reading can be shared, and remember that chat history grows the bill with the square of the turns. Do less work: skip the model for lookups, route only where a smaller model is nearly as good, trim what you send and defer what can wait. Compare choices by cost per successful task, including the person who fixes failures, and own hardware only if you can keep it busy. Finally, plan for the busiest morning, not the average day, and cap spending so that a bug costs an hour, not a month.
