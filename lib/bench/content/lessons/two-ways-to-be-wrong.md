---
title: Two Ways to Be Wrong
subject: statistics
order: 2
summary: You can see something that is not there, or miss something that is. Pushing one down lifts the other.
tries: which-button, four-counts
reads: learning-systems/05-measuring-what-matters
---
You changed a button and compare two groups. The new one did a little better. Real, or luck?

You need a rule: draw a line, and say yes if the result is beyond it. Whatever line you draw, there are two ways to be wrong. A **false alarm** says yes when nothing is going on. A **miss** says no when something is.

::figure two-mistakes::

The orange curve shows what results look like when nothing is going on. The blue one shows them when the difference is real.

### Try this

1. Accept fewer false alarms. The line moves right, and the misses grow. You cannot have both with the same data.
2. Now ask more people. The curves pull apart, and *both* mistakes shrink.
3. Make the real difference tiny, 0.1. See how many people you would need.

### Names you will hear

The share of false alarms you accept is the **significance level**, often 5%. The chance of finding a real difference is the **power**, and people aim for 80%. The size of the test should follow from these two and from *the smallest difference you would care about*. Work it out before you start.

The number of people grows with the *square* of how small the difference is. Half the difference takes four times the people.

### What "not significant" does not mean

It does not mean there is no difference. A small test misses most real effects, so its "no" is worth little. Say what range of differences your data allows, and let the reader judge.

"Significant" does not mean important either. With ten million visitors, a gain of a hundredth of a percent will pass the test. Whether it is worth the code is another matter.

## Check yourself

### You lower the accepted false alarms from 5% to 1%, with the same data. What happens?
- [ ] Both kinds of mistake go down
- [x] You miss more real differences
- [ ] Nothing, unless the data changes
> A stricter line stops more of the good results too. Only more data helps both.

### A test with 20 people per group finds nothing. What is the fair conclusion?
- [x] The test was too small to rule out much
- [ ] The change does not work
- [ ] The change makes things worse
> With so few people, even a sizeable effect would be missed more often than not.

### To detect an effect a third as large, you need about how many times the people?
- [ ] 3
- [ ] 6
- [x] 9
> The number of people goes with the square: 3 × 3.
