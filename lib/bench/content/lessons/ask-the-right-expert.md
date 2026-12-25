---
title: Ask the Right Expert
subject: inside
order: 8
summary: A model can be enormous and still cheap to run, if each word wakes up only a small part of it.
tries: send-it-to-the-experts, steady-softmax
reads: generative-systems/08-fast-enough-and-affordable
---
More weights mean more knowledge, and more work for each word. But does the word "the" need everything the model knows about chemistry?

In a **mixture of experts**, the large middle part of a layer is split into several smaller ones, the experts. A little **router** looks at each token and picks one or two of them. The rest stay asleep.

::figure send-to-experts::

### Try this

1. Leave the router fair, and change the number of experts per token. The work goes up in step.
2. Let the router play favourites. The first experts are swamped, and others have nothing to do.
3. Turn it up all the way and count the idle ones. You pay for their memory, and they learn nothing.

### The rich get richer

Lopsidedness feeds itself. An expert that is picked a little more often learns a little faster, gets better, and is picked again. Left alone, a router soon sends everything to a few favourites.

So training adds a push towards balance: a small extra loss when the load is uneven. Another way is to nudge the scores of busy experts down and those of idle ones up, just enough to keep things even.

### Experts in what?

Do not think of a chemist and a lawyer. When people look inside, experts tend to specialise in humbler things: punctuation, numbers, verbs in a certain form. And the choice is made anew for every token and in every layer.

### The bill

Reading a model card, look for two numbers. "400 billion parameters, 20 billion active" means you need memory for 400 and get the speed of about 20. This is a fine deal for a service with many users, which needs the memory anyway. On a laptop, where memory is what you lack, it is less attractive.

## Check yourself

### A layer has 16 experts and each token uses 2. What share of the experts' weights works on one token?
- [ ] 2%
- [x] 12.5%
- [ ] 50%
> 2 out of 16. All sixteen must still be kept in memory.

### Why is balance added to the training?
- [ ] To make every expert know the same
- [ ] To make the router faster
- [x] Favourites would otherwise take over, and the rest would never learn
> An expert that is not picked gets no gradient, so it never becomes worth picking.

### Which cost does a mixture of experts not reduce?
- [x] The memory for the weights
- [ ] The arithmetic for each token
- [ ] The time for each token
> Any expert may be needed for the next token, so all of them have to be at hand.
