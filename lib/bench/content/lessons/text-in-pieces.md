---
title: Text in Pieces
subject: inside
order: 1
summary: A model never sees letters or words. It sees numbered pieces, and somebody had to choose which.
tries: glue-the-pairs, where-in-the-line
reads: generative-systems/01-one-token-at-a-time
---
A model works with numbers, so text must first be cut into pieces from a fixed list. Whole words would make the list endless: every name, typing mistake and new word needs a place. Single letters make the list tiny, and every sentence very long.

**Byte-pair encoding** finds a middle way. Start with single letters. Find the pair that occurs most often in a large pile of text, and glue it together into a new piece. Then do it again, tens of thousands of times.

::figure token-pieces::

### Try this

1. Set the slider to 0. Every character stands alone.
2. Raise it step by step. The first pairs are the ones English is full of: "th", then "the" with the space before it.
3. Around 30 pairs, "baker" is one piece. The story it learned from was about a baker, so that word earned its place early.
4. Type a sentence about something else entirely, such as your job. It falls into many small pieces.

### What follows from this

**The space belongs to the word.** " bread" and "bread" are different pieces. This is why a prompt that ends in a space can give odd results.

**Rare words cost more.** Prices and limits count tokens. A language with little text in the training pile is cut finer, so the same message costs more and fills the window sooner.

**Letters are hidden.** Ask how many letters "r" a word has, and the model must recall the spelling of a piece it sees only as a number. That is why such an easy question can go wrong.

**Numbers are cut oddly.** If 1234 may become "123" and "4", adding up is harder than it need be. Many tokenizers now cut numbers into single digits or groups of three.

## Check yourself

### What does byte-pair encoding glue together first?
- [ ] The longest words in the text
- [x] The two neighbouring pieces that occur together most often
- [ ] Letters that are next to each other in the alphabet
> Count all neighbouring pairs, join the commonest, count again.

### Why might the same message cost more in one language than in another?
- [x] The pieces were learned from text with less of that language in it
- [ ] Some languages have more letters
- [ ] Models are slower in some languages
> Few long pieces were learned for it, so the text falls into more tokens.

### A model miscounts the letters in a word. What is the likely reason?
- [ ] It cannot count
- [ ] The word is not in its list
- [x] It sees pieces, not letters
> A piece is only a number to the model. Its spelling is one more fact that has to be learned.
