---
title: Do Not Peek
subject: statistics
order: 3
summary: Checking a test every morning feels careful. It quietly turns a 5% risk into a far larger one.
tries: which-button, has-it-moved
reads: learning-systems/05-measuring-what-matters
---
You plan to test a new button for four weeks. On day three you have a look, and it is winning, with a "95% confidence" sign beside it. Do you stop?

If you would, you have already changed the experiment. Your 5% risk of a false alarm was worked out for *one* look, at the end. Look more often and you give luck more chances to cross the line, and you stop at exactly the moments when it does.

::figure peeking-cost::

Every line is an experiment comparing two *identical* buttons. Any winner is a false one.

### Try this

1. Look once, at the end. About one in twenty crosses the line, as promised.
2. Look 10 times. The share of false winners is near 20%.
3. Look 100 times. It is now more than a third, and all you did was be curious.

Notice that many of the orange lines would have come back inside had they been left alone. Early results swing wildly, because they rest on few people.

### What to do instead

- **Fix the length first**, and look at the result once.
- **Or plan your looks.** Methods for *sequential testing* demand much stronger evidence early on and spend the 5% across all looks. You may then stop early, and honestly.
- **Do look for damage.** Watching for crashes or lost sales is fine. Stop a test that hurts people. What you must not do is stop it because you are winning.

The same trap has other doors. Test twenty measures at once, and one will look significant by chance. Try the data in ten different cuts, and one will please you. Tune a model on its test set a hundred times, and the best score is partly luck. If you look many times, demand more each time.

## Check yourself

### You check a test every day and stop as soon as it is "significant". What is wrong?
- [ ] Nothing, as long as you use 95% confidence
- [x] Each look is another chance for luck to cross the line
- [ ] Checking slows the test down
> The 5% holds for a single look planned in advance. Ten looks bring it close to 20%.

### Which early stop is reasonable?
- [x] Stopping because the new version crashes for some users
- [ ] Stopping because the new version is ahead on day two
- [ ] Stopping because the old version is ahead on day two
> Preventing harm does not depend on proving a winner. An early lead, either way, is mostly noise.

### You compare 20 measures, each at the 5% level, and nothing has really changed. What do you expect?
- [ ] No significant measures
- [ ] All 20 to be close to significant
- [x] About one significant measure
> 20 × 5% = 1. Pick one main measure before you start.
