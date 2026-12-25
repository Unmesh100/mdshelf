---
title: Keep What You Worked Out
subject: inside
order: 4
summary: Writing one word at a time would mean reading everything again for each word. So nobody throws the notes away.
tries: remember-the-keys, share-the-keys
reads: generative-systems/08-fast-enough-and-affordable
---
A model writes one token, adds it to the text, and starts over for the next. For the tenth token it reads nine, for the hundredth ninety-nine. But the keys and values of the first ninety-eight have not changed since last time, because no word can see the ones after it. Why work them out again?

::figure keep-the-keys::

### Try this

1. With **Throw away**, move the slider up. The orange triangle is wasted work, and it grows with the square of the length.
2. Switch to **Keep**. Every row costs one square.
3. Now look at the price: move the last slider to 128,000 tokens and read the memory.

### Two kinds of work

Because of this **KV cache**, answering has two phases that feel quite different.

**Reading the prompt.** All tokens go through at once. The chip works flat out, and time grows with the length of the prompt. This sets how long you wait for the first word.

**Writing the answer.** One token at a time. There is little to calculate in each step, but all the weights have to be fetched from memory for it. This sets how fast the words appear.

### Memory becomes the limit

The cache grows with every token of every conversation. At some point it takes more memory than the model itself. People attack that from all sides:

- **Share keys.** Let several query heads use one set of keys and values. That can cut the cache to a quarter or less.
- **Store fewer bits** for each number.
- **Reuse beginnings.** If a thousand conversations begin with the same instructions, keep the cache for those once. This is what "prompt caching" on a price list means, and it is why the fixed part of a prompt should come first.

## Check yourself

### Why may keys and values of earlier tokens be reused?
- [ ] They are the same for all tokens
- [x] A token cannot see later ones, so nothing about it changes
- [ ] They change so little that nobody notices
> The answers are exactly the same with and without the cache. It is saved work, not a shortcut.

### You write 1,000 tokens without a cache and an empty prompt. About how many tokens go through the model?
- [ ] 1,000
- [ ] 10,000
- [x] 500,000
> 1 + 2 + … + 1,000 is about half of 1,000 squared.

### Your prompts have a long fixed part and a short changing part. Which should come first?
- [x] The fixed part
- [ ] The changing part
- [ ] It makes no difference
> The cache can be reused only up to the first token that differs.
