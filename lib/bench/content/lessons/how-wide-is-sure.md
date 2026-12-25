---
title: How Wide Is "Sure"?
subject: statistics
order: 1
summary: A range says more than a number, as long as you know what the 95% belongs to.
tries: shake-the-sample, which-button
reads: learning-systems/05-measuring-what-matters
---
You ask 25 people for their age and get an average of 52. The whole town has some true average, and it is surely not exactly 52. So you give a range: 52, give or take 4. How do you choose the 4, and what does it promise?

::figure forever-inside::

Each line in the figure is one survey of the same town. The true average is 50, which in real life you would not know.

### Try this

1. Press **Forty more** a few times. Every survey gives a different range, and most of them hold the truth. A few miss, through no fault of anyone.
2. Press **Four thousand more**. The share that catches the truth settles close to 95%.
3. Ask more people. The ranges get narrower, and *still* catch the truth 95% of the time.
4. Ask for 99%. The ranges get wider. More certainty costs precision.

### What the 95% belongs to

It belongs to the *method*, not to your one range. A recipe that catches the truth 95 times out of 100 gave you this range. Your range either holds the truth or it does not, and you cannot see which.

In practice you act as if it does. Just remember that if you do this every week, about two or three of your ranges will be wrong each year.

### When a formula will not do

For an average, the width is $1.96 \times \sigma / \sqrt{n}$. For a median, a ratio, or the accuracy of a model, there may be no neat formula. Then you can **bootstrap**: draw a new sample from your own data, with repeats, work out the number again, and do so a thousand times. The middle 95% of the results is your range.

Do this for the scores of your models. "91.2% against 90.8%" means nothing on 500 test rows, where the range is about 5 points wide.

## Check yourself

### What does a 95% confidence interval promise?
- [ ] 95% of the people lie in it
- [x] The recipe that made it catches the truth 95% of the time
- [ ] A new survey will land in it 95% of the time
> The promise is about the method over many surveys. Single people are spread far wider than the range for the average.

### You collect four times the data. The interval becomes
- [x] half as wide
- [ ] a quarter as wide
- [ ] just as wide, but more likely to hold the truth
> The width goes down with the square root of the count. The 95% stays as it is, because you chose it.

### Model A scores 91.2% on 500 rows, and B scores 90.8%. What can you say?
- [ ] A is better
- [ ] B was unlucky
- [x] Nothing yet
> The gap is 2 rows out of 500. Compare them row by row on the same data, or get more rows.
