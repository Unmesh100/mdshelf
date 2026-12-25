---
title: Hopping Between States
subject: chance
order: 4
summary: If tomorrow depends only on today, the far future forgets where you started.
tries: where-it-settles, strongest-direction
reads: generative-systems/01-one-token-at-a-time
---
Suppose the weather has three states, and tomorrow depends only on today. After a sunny day: 60% sun, 30% cloud, 10% rain. Write such a row for each state and you have a table, the **transition matrix**. The chain of days is a **Markov chain**.

To go one day ahead, multiply the chances you have now by the table. To go ten days ahead, do it ten times.

::figure weather-hops::

### Try this

1. Switch between sun, cloud and rain as today's weather. The lines begin in different places and end at the same ones.
2. Raise the chance that the weather simply stays. The lines take longer to settle, but they still settle in the *same place*.

The place where they settle is the **steady state**. It is the mix that the table leaves alone: multiply it by the table and you get it back. In the language of [directions that stay put](/bench/lessons/directions-that-stay/), it is an eigenvector with eigenvalue 1.

### Forgetting is a feature

Many methods in machine learning rely on it. If you need samples from a complicated distribution, you can build a chain whose steady state is that distribution, let it run, and take samples from late in the run. Early samples still remember the start, so they are thrown away.

It also explains a weakness. A chain that looks only at today cannot know that it has rained for a week. The first text generators were chains over words: each word depended on the one or two before it. Their sentences were fine locally and wandered off within a line. A modern language model still picks one word at a time, but its "today" is the whole text so far.

### When it does not settle

Two things can spoil it. If some states can never be reached from others, the start matters for ever. And if the chain runs in a strict circle, such as Monday, Tuesday, Wednesday, it never comes to rest.

## Check yourself

### Each row of a transition matrix adds up to 1. Why?
- [x] From any state, something must happen next
- [ ] It makes the matrix easier to invert
- [ ] The long-run shares add up to 1
> A row lists the chances of every possible next state, with staying put as one of them.

### You raise the chance of staying in each state, equally for all. What happens to the long run?
- [ ] The state you start in wins
- [ ] All states become equally likely
- [x] It is the same, and takes longer to reach
> Staying slows every hop by the same amount. It changes the speed and not the balance.

### Why do the first samples of such a chain get thrown away?
- [ ] They are less random
- [x] They still depend on where the chain began
- [ ] They take the longest to compute
> The starting point was your choice, not a draw from the distribution you want. Its influence fades with each hop.
