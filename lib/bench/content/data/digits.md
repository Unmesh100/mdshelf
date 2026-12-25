---
title: Eight by Eight
order: 4
summary: Read handwritten digits from pictures of only 64 points.
teaches: Images as numbers, and how far a simple idea goes
target: digit
metric: accuracy
medals: 0.9, 0.965, 0.985
credit: Optical Recognition of Handwritten Digits by E. Alpaydin and C. Kaynak, UCI Machine Learning Repository, 1998
source: https://doi.org/10.24432/C50P49
licence: CC BY 4.0
licenceUrl: https://creativecommons.org/licenses/by/4.0/
changed: Only the original test file is used, 1,797 pictures by 13 people, shuffled and split.
tries: every-distance, nearest-neighbours, sliding-stamp
reads: learning-systems/04-from-baseline-to-model, learning-systems/09-sorting-support-messages
---
Thirteen people filled in forms by hand. Each digit was scanned and shrunk to 8 by 8 points, and each point has a darkness from 0 to 16. Read them.

Write `predict(train, test)` and return a whole number from 0 to 9 for each row of `test`.

| Column | What it is |
| --- | --- |
| `p0` to `p63` | the darkness of each point, from left to right and from top to bottom |
| `digit` | what you predict |

To see a row as a picture, use `row[:64].to_numpy().reshape(8, 8)`.

## Starter
```python
def predict(train, test):
    # A first guess to beat: say the commonest digit every time.
    return [train["digit"].mode()[0]] * len(test)
```

## Hints
- Average all the pictures of each digit. That gives you ten blurry templates. Pick the nearest one for each new picture.
- An average hides that people write a 7 in two ways. Compare with every single picture instead, and copy the answer of the nearest.
- For all distances at once, use $(a-b)^2 = a^2 - 2ab + b^2$. The middle part is one matrix product.
- Three neighbours with a vote do a little better than one.

## One way
Ten templates reach about 91%. Comparing with every training picture reaches 99%, with no training at all.

That is worth remembering. When pictures are small, centred and all of the same kind, plain distance is hard to beat, and it makes a good yardstick for anything more complicated. It breaks as soon as a digit is shifted by two points, because then nearly every point differs. Convolutions were invented for just that.

```python
import numpy as np


def predict(train, test):
    a = train.drop(columns="digit").to_numpy(float)
    b = test.to_numpy(float)
    digits = train["digit"].to_numpy()
    gaps = (b**2).sum(1)[:, None] - 2 * b @ a.T + (a**2).sum(1)[None, :]
    nearest = np.argsort(gaps, axis=1)[:, :3]
    # Three votes. If all differ, the nearest one decides.
    answers = []
    for row in digits[nearest]:
        votes = np.bincount(row, minlength=10)
        answers.append(votes.argmax() if votes.max() > 1 else row[0])
    return answers
```
