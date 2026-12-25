---
title: A Random Reader
subject: graphs
order: 2
summary: Which pages matter most? Let someone click links at random for ever, and count where they spend their time.
tries: where-it-settles, strongest-direction
reads: problem-patterns/11-graphs, learning-systems/10-suggesting-recipes
---
Counting links to a page is a poor way to rank it, because anyone can make a thousand empty pages that link to theirs. A link should count for more if it comes from a page that matters. But that is circular: importance depends on importance.

Here is a way out. Send a reader through the web, clicking links at random, for ever. Pages that are easy to reach from other well-visited pages will be visited often. The share of time spent on a page *is* its importance.

::figure wandering-reader::

### Try this

1. Click a few times by hand, then a thousand. The bars settle on the lines.
2. The page called Old has links out and none coming in. Set boredom to 0 and see how often it is visited.
3. Set boredom to 100%. Links no longer matter, and all pages are equal.

### Why the reader must get bored

Without boredom, the reader can get trapped. Two pages that link only to each other would swallow all the visits in the end. So now and then, 15% of the time in the best-known version, the reader opens a page at random. Every page can then be reached from every other, and the shares always settle.

This is **PageRank**, the idea that Google's search began with. It is a [chain that hops between states](/bench/lessons/hopping-between-states/), and the ranking is its steady state. You do not need to simulate anyone: start with equal shares, multiply by the table of links until nothing changes, and you are done.

### Beyond web pages

Start every walk at *you* instead of at a random page, and the shares tell you what is close to you. That suggests friends you may know, or products near the ones you bought. And if you write walks down as if they were sentences, a [word vector model](/bench/papers/word-vectors/) can turn every node into an arrow, with neighbours side by side.

## Check yourself

### Why is counting incoming links a poor ranking?
- [ ] It takes too long to count
- [x] Links from worthless pages count as much as links from good ones
- [ ] Pages may link to themselves
> Anyone can create pages. Weighing each link by the rank of the page it comes from makes that far less useful.

### What does the small chance of a random jump achieve?
- [x] The reader can never be trapped, so the ranking always settles
- [ ] It makes the most popular page win by more
- [ ] It speeds up each click
> It joins every page to every other, however faintly. Without it, a closed group of pages could collect all the visits.

### You want products related to one the customer just viewed. How do you change the walk?
- [ ] Let the reader never get bored
- [ ] Rank by number of links only
- [x] Make every random jump land on the product just viewed
> The walk then stays near its home, and the shares measure closeness to it.
