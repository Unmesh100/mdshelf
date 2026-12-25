---
title: Four Shapes of Chance
subject: chance
order: 2
summary: Counting successes, counting arrivals, adding up small causes, and waiting. Each has its own shape.
tries: shake-the-sample, which-button, how-far-apart
reads: learning-systems/08-promising-a-delivery-time, systems-at-scale/02-rough-numbers
---
Chance has patterns. If you can say *how* a number comes about, you can often say which shape it has before you see any data.

- **Binomial:** a fixed number of tries, each of which works or not. Clicks among 1,000 visitors.
- **Poisson:** things that turn up on their own at a steady rate. Requests in a second, typing mistakes on a page.
- **Normal:** many small causes added together. Heights, measuring errors.
- **Exponential:** the wait until the next arrival, when arrivals are Poisson.

::figure four-shapes::

### Try this

1. With **Coin flips**, set 40 flips and a chance of 50%. The bars already look like a bell. Now set the chance to 5%, and they look like **Arrivals** instead.
2. With **Arrivals**, compare a rate of 4 with a rate of 25. The average grew about six times, and the spread only two and a half times.
3. With **Waiting**, note where the tallest part is: at zero. Short waits are the most common, and now and then you wait very long.

### Two numbers for each

The **average** says where the middle of the weight is. The **standard deviation** says how far values usually stray from it. For a bell, 68% lie within one and 95% within two.

Beware of using those percentages for other shapes. Waiting times, incomes and response times have long tails. Their average is pulled up by a few huge values, so *most* people wait less than the average, and a few wait far more. For these, percentiles tell you more than averages do.

### Why the Poisson matters for servers

If 100 requests arrive per second on average, some seconds bring 120 and some bring 80, with nobody doing anything odd. The spread of a Poisson is the square root of its rate, so here it is 10. A server that can handle exactly the average is overloaded about half the time.

## Check yourself

### A site gets 400 orders an hour on average, at random. Which number is an ordinary hour?
- [x] 385
- [ ] 300
- [ ] 500
> The spread is the square root of 400, which is 20. So 385 is well within reach, and 300 is five spreads away.

### Which of these is most likely to look like a bell curve?
- [ ] The time until the next customer walks in
- [x] The total weight of 50 parcels
- [ ] Whether one parcel is late
> A total of many separate parts tends towards a bell. Waiting times have a long tail, and a yes or no has only two values.

### The average response time is 200 ms, with a long tail. What about the typical request?
- [ ] It takes 200 ms
- [ ] It takes longer than 200 ms
- [x] It takes less than 200 ms
> A few very slow requests pull the average above the middle. That is why teams look at the 50th and 99th percentiles.
