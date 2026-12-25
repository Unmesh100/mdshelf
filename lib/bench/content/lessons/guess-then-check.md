---
title: Guess, Then Check
subject: inside
order: 9
summary: A small model writes ahead, and a large one marks its work. Same text, in less time.
tries: guess-ahead, remember-the-keys
reads: generative-systems/08-fast-enough-and-affordable
---
Here is a curious fact about large models. Writing five tokens takes five runs. *Checking* five tokens that someone else wrote takes one, because a model can look at all places in a text at the same time.

So let a small, quick model write the next few tokens. The large one reads them in a single run and accepts them up to the first one it would not have written. At that point it puts in its own.

::figure draft-and-check::

### Try this

1. Set agreement to 50%, then to 95%. This matters more than anything else.
2. Put agreement back to 80% and raise the number drafted to 12. More drafts are thrown away, and the speed falls again.
3. Make the small model expensive, at 60%. Hardly anything is gained.

### No loss in quality

This is not an approximation. If the large model picks the best token every time, a draft is accepted when it is the same token. If it draws by chance, there is a rule for accepting with just the right odds, and for drawing a replacement from what is left. Over many runs, the text follows exactly the chances of the large model. The problem [Guess Ahead, Then Check](/bench/problems/guess-ahead/) asks you to write that rule.

Even at 0% agreement you get one good token per round. You have only wasted the drafts.

### Why it pays

A chip that writes one token at a time spends most of its time fetching weights. Checking six tokens fetches them once instead of six times. This is **speculative decoding**.

It works best where text is easy to foresee: code, forms, quoting a document. And it helps most when few people are being served. A busy server already uses each fetch for many conversations at once, so there is less idle time to win.

You do not even need a second model. Some guess by finding the last few words earlier in the text and copying what came next. Others add a few small extra outputs to the large model, which guess several tokens ahead.

## Check yourself

### The draft has 5 tokens, and the third is wrong. How many tokens does this round yield?
- [ ] 2
- [x] 3
- [ ] 5
> Two accepted ones, plus the large model's own token in place of the third.

### What happens to the quality of the text?
- [ ] It drops to that of the small model
- [ ] It lies somewhere between the two
- [x] It is that of the large model
> The large model has the last word on each token. The small one only affects the speed.

### When does drafting help least?
- [x] When a busy server already answers many people at once
- [ ] When the text is computer code
- [ ] When the small model agrees most of the time
> The gain comes from using idle capacity, and a full server has little of it.
