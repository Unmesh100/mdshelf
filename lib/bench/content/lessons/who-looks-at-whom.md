---
title: Who Looks at Whom
subject: inside
order: 2
summary: Each word asks a question, every word offers an answer, and the best matches are mixed in.
tries: who-to-listen-to, several-listeners, one-whole-block
reads: generative-systems/01-one-token-at-a-time
---
"The chef tasted the soup because it was cold." What was cold? You knew at once. "The chef tasted the soup because they were hungry." Now the same spot in the sentence points somewhere else.

To handle this, a word must be able to look back and collect what it needs. That is **attention**.

::figure looking-back::

### Try this

1. With "it" chosen, read the bars. Most of the weight goes to "soup".
2. Change the ending to "they were hungry". Now it goes to "chef".
3. Press "tasted". It looks for someone who tastes. Untick the box, and it also sees the soup that comes after it.
4. Choose **Every word** to see the whole table. The empty corner is the future.

### How it works

Every word makes three lists of numbers from its own meaning:

- a **query**: what am I looking for?
- a **key**: what do I offer?
- a **value**: what will I hand over if you pick me?

Compare the query of one word with the keys of all of them, using a [dot product](/bench/lessons/how-much-they-agree/). A softmax turns the scores into shares that add up to 1. Then mix the values in those shares, and add the mix to the word.

$$\text{attention}(Q, K, V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d}}\right) V$$

The $\sqrt{d}$ keeps the scores from growing with the length of the lists. Without it the softmax would put everything on one word, and learning would stall.

### Why hide the future

A model that writes learns by guessing the next word at every place in a text. If it could see that word, there would be nothing to learn. So the later words get a score of minus infinity, and a share of exactly 0.

### Many at once

One set of lists can look for one kind of thing. Real models run dozens side by side, called **heads**, each with its own. Some have been found to follow grammar, others to copy names from earlier. Many do nothing we can put in words.

## Check yourself

### What is a key compared with?
- [x] The queries of the words that are asking
- [ ] The value of the same word
- [ ] The position of the word
> Query meets key to give a score. The value is what gets passed on, in proportion to it.

### A writing model lets each word see only itself and earlier words. Why?
- [ ] Later words matter less
- [ ] To save memory
- [x] Otherwise it could copy the word it is supposed to predict
> In training, the next word is right there in the text. The mask keeps it out of sight.

### What do the shares in one row add up to?
- [ ] The number of words
- [x] 1
- [ ] It depends on the scores
> A softmax always gives shares of a whole. Looking harder at one word means looking less at the others.
