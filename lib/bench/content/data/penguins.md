---
title: Three Kinds of Penguin
order: 1
summary: Tell three species apart from a ruler and a pair of scales.
teaches: Missing values, scaling and nearest neighbours
target: species
metric: accuracy
medals: 0.7, 0.9, 0.96
credit: Palmer Penguins by Allison Horst, Alison Hill and Kristen Gorman, from measurements by Kristen Gorman and the Palmer Station Long Term Ecological Research programme
source: https://allisonhorst.github.io/palmerpenguins/
licence: CC0 1.0
licenceUrl: https://creativecommons.org/publicdomain/zero/1.0/
changed: Island and year were left out, and the columns have shorter names.
tries: nearest-neighbours, same-scale, every-distance
reads: learning-systems/03-features-without-leaks, learning-systems/04-from-baseline-to-model
---
On three islands off Antarctica, researchers caught penguins, measured them, and let them go. You have the measurements. Say which species each bird belongs to: `Adelie`, `Chinstrap` or `Gentoo`.

Write `predict(train, test)`. Both are pandas tables. `train` has the answers in its last column, and `test` has the same columns without it. Return one species for each row of `test`, in order.

| Column | What it is |
| --- | --- |
| `bill_length` | length of the bill, in mm |
| `bill_depth` | height of the bill, in mm |
| `flipper_length` | length of a flipper, in mm |
| `body_mass` | weight, in grams |
| `sex` | `female`, `male`, or empty if it was not noted |
| `species` | what you predict |

Two birds have no measurements at all, and several have no sex.

## Starter
```python
def predict(train, test):
    # A first guess to beat: say "the commonest one" every time.
    commonest = train["species"].mode()[0]
    return [commonest] * len(test)
```

## Hints
- Fill the gaps first. The middle value of each column is a fair stand-in: `train[columns].median()`.
- Find the most similar bird in `train` and copy its species. The distance is the square root of the summed squared differences.
- Body mass runs into the thousands and bill depth to about twenty, so mass drowns out everything else. Subtract the mean of each column and divide by its standard deviation.
- One neighbour can be an odd bird. Ask five and let them vote.

## One way
Weight in grams varies by hundreds, and the bill by a few millimetres. A plain distance therefore looks almost only at weight, and it is right about 7 times in 10. Once all four columns are on the same scale, the bill has its say, and the bill is what tells these birds apart.

The means and spreads come from `train` only. If you worked them out from both tables, you would be using rows that you are not supposed to have seen.

```python
import numpy as np

COLUMNS = ["bill_length", "bill_depth", "flipper_length", "body_mass"]


def predict(train, test):
    middle = train[COLUMNS].median()
    a, b = train[COLUMNS].fillna(middle), test[COLUMNS].fillna(middle)
    mean, spread = a.mean(), a.std()
    a, b = ((a - mean) / spread).to_numpy(), ((b - mean) / spread).to_numpy()

    gaps = ((b[:, None, :] - a[None, :, :]) ** 2).sum(axis=2)
    nearest = np.argsort(gaps, axis=1)[:, :5]
    species = train["species"].to_numpy()
    answers = []
    for row in nearest:
        names, votes = np.unique(species[row], return_counts=True)
        answers.append(names[votes.argmax()])
    return answers
```
