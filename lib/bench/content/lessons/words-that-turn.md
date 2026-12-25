---
title: Words That Turn
subject: inside
order: 3
summary: Attention does not know the order of the words. Turning each one by its position tells it, in a very neat way.
tries: turn-by-position, where-in-the-line
reads: generative-systems/01-one-token-at-a-time
---
Shuffle the words of a sentence, and plain attention gives the same scores as before. It compares every word with every other and never asks where they stand. But "dog bites man" is not "man bites dog".

The simplest cure is to add a mark for the position to each word. A cleverer one turns the word.

::figure turning-dials::

Take the numbers of a query or key two at a time, and see each pair as the hand of a dial. A word in position 7 has its hands turned 7 steps. The first dial turns fast, the next ones slower and slower, like the hands of a clock.

### Try this

1. Move the first slider. All hands turn together, and the match does not change at all.
2. Now change the gap. The match falls quickly at first, and then goes up and down.
3. Set the gap to 6. The fast dial has gone all the way round and looks nearly the same again. The slow ones can tell the difference.

### Why turning is neat

A dot product compares two arrows by the angle between them. Turn both by the same amount and that angle stays. So the score depends only on *how far apart* the words are, never on where in the text they stand. A phrase means the same on page 1 and on page 90, and the model does not have to learn it twice.

This is called **rotary position embedding**, or RoPE, and most open language models use it. It needs no extra weights, and it touches only queries and keys. The values are left alone.

### Longer than it was trained for

What if the text is longer than any the model has seen? The slow dials reach angles that never came up in training, and quality drops. One remedy is to slow all dials down, so that 32,000 positions fit into the angles of 8,000. With a little more training, that works surprisingly well.

## Check yourself

### Two words move from positions 5 and 8 to positions 105 and 108. What happens to their match?
- [x] Nothing
- [ ] It gets weaker
- [ ] It turns negative
> Both are turned by the same extra amount, so the angle between them stays as it was.

### Why have dials with different speeds?
- [ ] To use up all the numbers
- [x] Fast ones tell neighbours apart, and slow ones tell far from very far
- [ ] So that the model can choose the best one
> A single fast dial comes round again and again. Together with slower ones, each gap gets its own pattern.

### What would attention do without any information on position?
- [ ] Look only at the first word
- [ ] Fail to run
- [x] Treat the sentence as a bag of words
> Every pair is compared in the same way, whatever the order.
