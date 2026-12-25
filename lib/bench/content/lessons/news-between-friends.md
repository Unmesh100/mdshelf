---
title: News Between Friends
subject: graphs
order: 1
summary: Let every point in a network average with its neighbours. Do it a few times and each one knows its surroundings.
tries: where-it-settles, who-to-listen-to
reads: learning-systems/10-suggesting-recipes, problem-patterns/11-graphs
---
Some data is not a table or a picture but a web of connections: friends, roads, atoms in a molecule, accounts that send each other money. To judge one account, it helps to know who it deals with, and who *they* deal with.

A **graph neural network** learns from that with a very simple step. Everyone looks at their neighbours, takes an average, and updates their own number. That is one round of **message passing**.

::figure pass-it-on::

### Try this

1. Start with Ada and press **One round**. Only her friends have heard.
2. Press it three more times. Each round carries the news exactly one step further.
3. Now press **Ten rounds** twice. Everyone holds nearly the same number.

### Rounds are reach

After $k$ rounds, a person knows about everyone up to $k$ steps away, and nothing about anyone further. So the number of layers in the network is a choice about distance. Two or three are common.

### Too many rounds

You saw what happens in the end: the numbers blend until nobody can be told apart. This is **over-smoothing**, and it is why graph networks are not made very deep.

The real thing has more to it. Each person holds a whole list of numbers, not just one. Before averaging, the lists pass through a table of learned weights, and afterwards through a bend. The same weights are used for everyone, which is why the network works on a graph it has never seen, with any number of members.

### As a matrix

Put a 1 wherever two people are friends, or where someone meets themselves, and divide each row by its sum. Multiply that table by the list of numbers, and you have done one round. The friends-of-friends pattern after many rounds is the table multiplied by itself, which is the same arithmetic as [hopping between states](/bench/lessons/hopping-between-states/).

## Check yourself

### A graph network has 3 layers. What can a node know about a node 4 steps away?
- [x] Nothing
- [ ] A little, since news fades with distance
- [ ] Everything, once training is done
> Each layer carries news one step. After three, nothing from four steps away can have arrived.

### What is over-smoothing?
- [ ] Training for too long
- [x] After many rounds all nodes look alike
- [ ] Averaging over too few neighbours
> Repeated averaging washes out the differences that you wanted to use.

### Why can a trained graph network be used on a graph of another size?
- [ ] It is retrained for each graph
- [ ] Graphs are first cut to the same size
- [x] The same weights are used at every node
> What is learned is how to combine a node with its neighbours, not anything about particular nodes.
