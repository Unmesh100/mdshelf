# 08. Fast Enough and Affordable

A demo serves one person who is happy to wait. A product serves thousands who are not. The difference is mostly about how tokens are read and written.

## Reading is quick, writing is slow

The model reads the whole prompt at once and writes the answer one token at a time. So there are two delays to think about:

- **Time to first token,** which grows with the length of the prompt.
- **Time per token,** which sets how fast the text flows.

$$\text{total} \approx \text{first token} + \text{tokens written} \times \text{time per token}$$

At 25 milliseconds per token, a 400-token answer takes 10 seconds. Asking for 100 tokens saves more time than most clever tricks. Showing text as it arrives makes the wait feel much shorter, since people begin reading at once.

## Remember what has been read

To write each token, the model looks back at all the earlier ones. It keeps the intermediate results for them, called the KV cache, so they are not worked out again. This takes memory, which grows with every token in every open conversation, and it is often what limits how many people one machine can serve.

If many requests begin with the same long text, the work of reading it can be shared. Put the fixed part first, such as instructions, examples and documents, and the part that varies last. A date at the very top of a prompt can spoil this for everything after it.

## Work in groups

Hardware is most efficient when it handles many requests together. If a group had to start and finish together, short answers would wait for long ones. Servers therefore let requests join and leave the group after each token.

Bigger groups mean more tokens per second overall and slightly slower text for each person. Choose the size by the delay people will accept.

## Do less work

1. **Do not call the model.** A rule or a stored answer may do.
2. **Call a smaller one.** Send easy requests to a small model and hard ones to a large one. Test the split carefully.
3. **Send less.** Trim the history and pass on only the passages that matter.
4. **Ask for less.** Say how long the answer should be.
5. **Do it later.** Work without a deadline can often run in batches at a lower price.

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

## Plan for limits

Providers cap how much you can send, and demand comes in bursts. Queue what can wait, retry with growing pauses, keep a second model ready, and cap the spending of each user. A loop with a bug can use up a month's budget in a night.

## Try it

1. A prompt has 3,000 fixed tokens and 200 that vary. How would you arrange it, and why?
2. Your answers average 600 tokens, and people read only the first two sentences. What do you change?
