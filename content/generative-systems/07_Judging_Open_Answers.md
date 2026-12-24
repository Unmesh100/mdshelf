# 07. Judging Open Answers

There is one correct answer to 17 times 24. There are many good summaries of a report. How do you know whether a change made things better?

## Break "good" into questions

"Rate this from 1 to 10" gives noise. Ask things that can be answered with yes or no:

- Is every claim supported by the source?
- Does it mention the deadline?
- Is it under 80 words?
- Would a new customer understand it?

Some of these can be checked by code, some by a model and some only by a person. Use the cheapest one that is reliable.

| Judge | Good at | Weak at |
| --- | --- | --- |
| Code | Format, length, links, whether tests pass | Meaning |
| A model | Tone, coverage, support from a source | Its own blind spots |
| A person | Usefulness, taste | Speed, cost |

## Using a model as a judge

Give it one question at a time, the source material and examples of a pass and a fail. Ask for the reason first and the verdict second.

Judges have habits. They may favour longer answers, the first of two options, or text that resembles their own. When comparing two answers, ask twice with the order swapped, and count a win only if both agree.

Above all, judge the judge. Take a hundred cases that people have marked, and measure how often the model agrees with them. Kappa, from the book *Learning Systems*, is a fair way to do it. If agreement is poor, improve the question before trusting any score.

## Is the difference real?

Version B wins 28 of 50 comparisons. That sounds like progress. But with two equal versions, how often would chance alone give a result at least this lopsided?

### Python
```python
from math import comb

def chance_of_split(wins, total):
    """How often two equal versions would give a split at least this uneven."""
    extreme = max(wins, total - wins)
    tail = sum(comb(total, k) for k in range(extreme, total + 1)) / 2 ** total
    return min(1.0, 2 * tail)
```

For 28 of 50 the answer is about 48%, so it tells you nothing. For 35 of 50 it is under 1%. Leave ties out, and decide how many comparisons to run before you look.

## Build the test set from real life

Begin with 50 real requests that cover the common cases, the odd ones and the dangerous ones. Whenever something goes wrong in use, add it. After a year this collection is worth more than the prompt.

Keep one part hidden from daily work. If you tune against the same cases for months, you will be good at those cases.

## Watch it in use

Offline tests cannot foresee everything. Useful signals include how often people edit the answer, ask again, copy it, or give up and call. A thumbs-down button helps, but few people press it, and those who do are not typical.

Read a sample of conversations every week. It is slow, and it is where most good ideas come from.

## Try it

1. Write five yes-or-no questions for judging a reply to an angry customer.
2. A judge model prefers version A in 80% of cases, and people prefer B in 60%. What do you do next?
