---
title: Miles per Gallon
order: 2
summary: Predict how thirsty a car from the 1970s is from its engine and its weight.
teaches: Regression, curved relations and forests
target: mpg
metric: rmse
unit: miles per gallon
medals: 4.5, 3.2, 2.6
credit: Auto MPG, UCI Machine Learning Repository, 1993
source: https://doi.org/10.24432/C5859H
licence: CC BY 4.0
licenceUrl: https://creativecommons.org/licenses/by/4.0/
changed: The country codes became names, the years were written out, and the rows were shuffled and split.
tries: best-fitting-line, best-question, pulling-back
reads: learning-systems/04-from-baseline-to-model, learning-systems/05-measuring-what-matters
---
Between 1970 and 1982, petrol went from cheap to painful, and cars changed with it. Here are 398 of them. Predict how many miles each one drives on a gallon.

Write `predict(train, test)` and return one number for each row of `test`. Your score is the typical size of a miss, as the root of the mean squared error. Lower is better.

| Column | What it is |
| --- | --- |
| `cylinders` | 3 to 8 |
| `displacement` | size of the engine, in cubic inches |
| `horsepower` | power, empty for six cars |
| `weight` | in pounds |
| `acceleration` | seconds to reach 60 miles per hour |
| `year` | year of the model |
| `origin` | `USA`, `Europe` or `Japan` |
| `name` | make and model |
| `mpg` | what you predict |

## Starter
```python
def predict(train, test):
    # A first guess to beat: the average car.
    return [train["mpg"].mean()] * len(test)
```

## Hints
- Weight explains most of it. `np.polyfit(train["weight"], train["mpg"], 1)` gives you a line to start from.
- Use all the number columns at once with `np.linalg.lstsq`. Add a column of ones, and fill the gaps in `horsepower`.
- The relation is a curve: going from 2,000 to 3,000 pounds costs more miles than going from 4,000 to 5,000. Take logarithms of the sizes, and of `mpg` too. Undo it with `np.exp` at the end.
- `from sklearn.ensemble import ExtraTreesRegressor` works here. Trees need no logarithms.

## One way
A straight line through all columns misses by about 3.4. Taking logarithms turns "10% heavier" into the same step everywhere, and brings that below 3 with nothing more than least squares.

A forest gets further, because it can also learn things like "the year matters more for heavy cars" without being told. Three hundred trees each see the data a little differently, and their average is steadier than any of them.

```python
from sklearn.ensemble import ExtraTreesRegressor

COLUMNS = ["cylinders", "displacement", "horsepower", "weight", "acceleration", "year"]


def predict(train, test):
    middle = train[COLUMNS].median()
    forest = ExtraTreesRegressor(300, random_state=0)
    forest.fit(train[COLUMNS].fillna(middle), train["mpg"])
    return forest.predict(test[COLUMNS].fillna(middle))
```
