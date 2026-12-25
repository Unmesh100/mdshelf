---
title: Changing Your Mind by the Right Amount
subject: chance
order: 1
summary: A test comes back positive. How worried should you be? Count people instead of trusting your gut.
tries: after-the-test, two-shelves, spam-or-not
reads: learning-systems/05-measuring-what-matters
---
A test catches 90% of the people who have an illness. Yours comes back positive. Most people, and a good many doctors, will say you are 90% likely to be ill.

That mixes up two different questions. *Of the ill, how many test positive?* is 90%. You want to know: *of those who test positive, how many are ill?* The answer depends on something the test does not tell you, which is how common the illness is.

::figure thousand-people::

### Try this

1. Leave everything as it is. Out of a thousand people, 9 ill ones are caught, and 89 healthy ones are flagged as well. A positive result means about a 9% chance.
2. Make the illness common, at 20%. The same test now means something quite different.
3. Go back to 1% and bring false alarms down to 0. That helps far more than catching the last 10% of the ill.

### The rule

Counting heads is all there is to **Bayes' rule**. With $H$ for "ill" and $E$ for "positive test":

$$P(H \mid E) = \frac{P(E \mid H)\, P(H)}{P(E)}$$

$P(H)$ is what you believed before, called the **prior**. The answer on the left is what you should believe now, the **posterior**. Take a second test and the posterior becomes the new prior. Evidence adds up one piece at a time.

### Where this bites

Fraud, rare defects, security alerts: whenever the thing you look for is rare, most alarms are false, even from a good detector. A model with "99% accuracy" for something that happens once in 10,000 cases will bury you in false alarms. Before you build one, work out how many alarms a day it will raise, and who is going to read them.

## Check yourself

### One in 1,000 payments is fraud. A detector catches all of it and flags 1% of honest payments. About how many flagged payments are fraud?
- [ ] 99%
- [ ] 50%
- [x] 9%
> Of 1,000 payments, 1 is fraud and is flagged, and about 10 honest ones are flagged too. That is 1 in 11.

### What does the prior stand for?
- [x] What you believed before seeing this evidence
- [ ] The accuracy of the test
- [ ] The first result of several tests
> For a test it is how common the illness is among people like you. If you have symptoms, your prior is higher.

### You test positive twice, with two independent tests. What do you do?
- [ ] Average the two answers
- [x] Use the answer after the first test as the prior for the second
- [ ] Ignore the first, since only the last test counts
> Each piece of evidence starts from where the last one left you. The order does not matter.
