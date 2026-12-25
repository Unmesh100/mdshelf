---
title: Picking the Next Word
subject: inside
order: 5
summary: The model gives you chances. What you do with them decides between dull, lively and nonsense.
tries: roll-the-dice-fairly, keep-a-few-stories
reads: generative-systems/01-one-token-at-a-time, generative-systems/02-prompts-are-interfaces
---
At the end of all its work, a model hands you a score for every token in its list. It does not choose. You do, by a rule of your own.

Always take the best, and the text is safe, often repeats itself, and is the same each time. Draw by chance, and now and then you get something silly, because fifty thousand tiny chances add up.

::figure choosing-words::

### Try this

1. Set the temperature to 0. Only the top word is left.
2. Raise it to 3. "Tuesday" becomes a real possibility.
3. Back at 1, set top-k to 3. Whatever the scores are, three words stay in.
4. Set top-k to all and top-p to 80%, and lower the temperature. The surer the model is, the fewer words get in.
5. Press the button to see how often each word would come up.

### What the knobs do

**Temperature** divides the scores before the softmax. Below 1 the leader pulls away, and above 1 the field closes up. The order never changes.

**Top-k** keeps the best $k$ and throws the rest away. It is simple, but the right $k$ differs from word to word. After "The capital of France is" one is enough. After "My favourite food is" fifty would do.

**Top-p** adapts. It walks down the list until the chances add up to $p$ and drops the tail. When the model is sure, that is one or two words. When it is not, it is many.

### Which to choose

For pulling facts out of a document, writing code to a fixed format, or anything you test automatically, stay near 0. For ideas and stories, go to 0.8 or 1 with a top-p of about 0.95. Change one knob at a time, or you will not know which one helped.

Even at temperature 0, a hosted model may give slightly different answers from one call to the next. Sums on a chip depend on the order in which they are done, and that depends on who else is being served.

## Check yourself

### What does a temperature of 0.5 do?
- [ ] Halves every chance
- [x] Makes likely words more likely and unlikely ones less
- [ ] Removes half the words
> Dividing the scores by 0.5 doubles the gaps between them.

### The model is very sure of the next word. How many words does a top-p of 0.9 keep?
- [x] One, or a few
- [ ] 90% of the list
- [ ] Always the same number
> If the first word has a chance of 95%, it alone reaches the 90%.

### You extract dates from letters and want the same result each time. Which setting?
- [ ] Temperature 1, top-p 0.95
- [ ] Temperature 1.5, top-k 50
- [x] Temperature 0
> There is one right answer, so chance can only do harm.
