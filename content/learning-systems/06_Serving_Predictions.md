# 06. Serving Predictions

A trained model is a file. Turning it into something useful means getting the right facts to it, quickly, and doing something sensible when that fails.

## When is the answer needed?

| Way of working | Suits | Watch out for |
| --- | --- | --- |
| Work everything out overnight | A weekly email, a list of leads | Stale answers, and new users with none |
| Work it out on request | Fraud checks, search | Every millisecond counts |
| Mix the two | A home page | Two paths to maintain |

Overnight work is simpler and cheaper. Use it whenever yesterday's answer is still a good one.

## Narrow it down in stages

You cannot run a heavy model over 10 million items for each visit. Use a funnel:

1. **Find** a few hundred candidates with something cheap, such as nearest neighbours of an embedding, recent items or popular ones.
2. **Rank** those with the careful model.
3. **Adjust** the final list with rules: remove what has been seen, mix the sources, respect stock.

The first stage only has to avoid missing good items. The second has to put them in order. Measure them separately, because no ranking can rescue an item that was never found.

## Where the time goes

It is often not the model. Fetching features from several places can take longer than the prediction. Fetch them in parallel, keep the popular ones in memory, and set a limit after which you go on without the missing ones.

## What if it fails?

Decide in advance. If the model does not answer in 50 milliseconds, show the most popular items. If a feature is missing, use the same default as in training. A plain answer on time is better than a perfect one that never arrives.

## Going live in steps

1. **Shadow.** The new model gets real traffic and its answers are only recorded. This finds crashes, slow calls and features that differ from training.
2. **Small share.** Send it 1% of users and watch closely.
3. **Experiment.** Compare it properly with the old one.
4. **Everyone,** with the old model ready to return at the flip of a switch.

A stable way of choosing who is in the small share matters, so that a person does not switch between models at every visit.

### Python
```python
import hashlib

def in_rollout(user_id, experiment, percent):
    """The same user always gets the same answer for one experiment."""
    digest = hashlib.sha256(f"{experiment}:{user_id}".encode()).digest()
    return int.from_bytes(digest[:8], "big") % 10_000 < percent * 100
```

Including the experiment's name keeps experiments independent. Without it, the same unlucky 1% would test everything. Raising the percentage only adds people, so nobody loses a feature they had.

## Save what you served

Log the features, the model version, the score and what the user was shown. You will need it to find out what went wrong, and it becomes the training data for the next version.

## Try it

1. A bank checks card payments in 100 milliseconds. What should happen when the model is down?
2. Which stage of the funnel would you improve if good items never appear at all?
