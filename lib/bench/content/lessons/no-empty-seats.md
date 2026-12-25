---
title: No Empty Seats
subject: inside
order: 11
summary: Serving many people at once is cheap, if nobody has to wait for the slowest at the table.
tries: remember-the-keys, share-the-keys
reads: generative-systems/08-fast-enough-and-affordable, systems-at-scale/02-rough-numbers
---
To write one token, a chip fetches all the weights from memory and then does a little arithmetic. If it is writing for thirty people, it fetches the weights once and does the arithmetic thirty times. That is nearly free. So servers gather requests in **batches**.

But answers differ in length. One person asks for a yes or no, another for an essay.

::figure full-seats::

### Try this

1. With **Wait for the whole group**, look at the gaps. Each group lasts as long as its longest answer.
2. Switch to **Fill the seat at once**. The gaps close up.
3. Set the difference in lengths to 0. Now both ways do equally well. It is the *difference* that costs you.

### Changing guests between courses

A model writes one token per step for everyone in the batch. After each step the server can look around: who has finished? Their place goes to the next in line, and the others notice nothing. This is **continuous batching**, and every serious serving program does it.

Newcomers bring a problem, because their prompt has to be read first, and a long one can hold up everybody else for a moment. Servers cut long prompts into slices and read one slice per step, next to the writing.

### What limits the seats

It is not the arithmetic but the [cache](/bench/lessons/keep-what-you-worked-out/). Every guest needs room for keys and values, and nobody knows in advance how long an answer will be. Reserving the maximum for everyone wastes most of the memory. So the cache is handed out in small blocks as the text grows, like the pages of memory in an operating system.

### Two people to please

A larger batch serves more people per hour, and each of them gets their words a little more slowly. The user cares about the wait for the first word and then a steady flow. Whoever pays cares about the total. Choose a target for the first, such as "the first word within half a second for 95% of requests", and raise the batch until you are about to break it.

## Check yourself

### Why is answering 8 people at once much cheaper than 8 one after another?
- [ ] The answers get shorter
- [x] The weights are fetched once per step for all of them
- [ ] They share one cache
> Fetching weights is the slow part. Each guest still needs a cache of their own.

### All answers have exactly the same length. What does continuous batching gain?
- [ ] Twice the speed
- [ ] Shorter waits for all
- [x] Little or nothing
> Everyone in a group finishes together, so no seat is ever left empty.

### What usually limits how many people a chip can serve at once?
- [x] Memory for the keys and values
- [ ] Arithmetic
- [ ] The length of the vocabulary
> Each conversation needs its own cache, and it grows with every token.
