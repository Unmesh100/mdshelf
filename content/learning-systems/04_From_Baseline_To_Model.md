# 04. From Baseline to Model

It is tempting to start with the largest model you have heard of. Start with the smallest thing that works. It tells you how hard the problem is, and gives everything that follows a number to beat.

## A ladder

1. **A constant.** Always predict the average, or the most common answer.
2. **A rule.** Predict that this week will be like the same week last year.
3. **A simple model.** Linear or logistic regression on a few features.
4. **Boosted trees.** Hard to beat on tables of mixed facts.
5. **A neural network.** For images, sound, language and very large data.

Move up only when the step below has clearly run out. Each step costs more to run, explain and repair.

## Match the model to the data

| Data | A sensible first choice |
| --- | --- |
| Rows of numbers and categories | Boosted trees |
| A few hundred rows | A linear model |
| Images or sound | A network that someone else has trained, adapted to your task |
| Text | A pretrained language model, or its embeddings plus a simple model |
| Users and items | Embeddings for both, compared with a dot product |

## Learning or memorising?

Compare the error on training data with the error on unseen data.

- **Both are high.** The model is too simple, or the features do not contain the answer.
- **Training is low and unseen is high.** It has memorised. Use more data, fewer features or stronger limits.
- **Both are low.** Good. Now look for a leak.

If more data would help, you can check before paying for it. Train on a quarter, a half and all of the data. If the error on unseen data is still falling at the end, more will probably help. If it has gone flat, look for better features.

## Choose the loss to match the cost

The loss is what the model tries to make small. Squared error makes one large miss worse than several small ones. Absolute error treats every minute the same. If being late is worse than being early, use a loss that says so. For a target quantile $q$:

$$L = \max\bigl(q\,(y - \hat{y}),\; (q - 1)(y - \hat{y})\bigr)$$

### Python
```python
def quantile_loss(actual, predicted, q):
    """With q = 0.9, guessing too low costs nine times as much as too high."""
    miss = actual - predicted
    return max(q * miss, (q - 1) * miss)

def best_constant(values, q):
    """The single prediction with the lowest total loss."""
    return min(sorted(values), key=lambda guess: sum(quantile_loss(v, guess, q) for v in values))
```

With $q = 0.9$ the best single guess is a value that nine out of ten cases stay under, which is exactly what you want for a promise such as "arrives by".

## Keep a record

For each run, save the data version, features, settings and results. Without that you will repeat experiments and be unable to rebuild last month's winner. A table in a shared file is enough to begin with.

## Try it

1. What is a fair baseline for predicting tomorrow's temperature?
2. Training error is 2% and unseen error is 15%. Name two things to try, and one that would not help.
