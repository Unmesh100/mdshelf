---
title: How Many Bikes at Eight?
order: 3
summary: Forecast the rentals of a city's bikes, hour by hour, for days you have not seen.
teaches: Time, honest splits and errors in proportion
target: rentals
metric: rmsle
medals: 0.85, 0.6, 0.48
holdout: day>15
credit: Bike Sharing by Hadi Fanaee-T, UCI Machine Learning Repository, 2013
source: https://doi.org/10.24432/C5W894
licence: CC BY 4.0
licenceUrl: https://creativecommons.org/licenses/by/4.0/
changed: Only 2012 is used. Temperature, humidity and wind were turned back into ordinary units, and the weather codes became words.
tries: fair-folds, best-question, weak-learners
reads: learning-systems/03-features-without-leaks, learning-systems/08-promising-a-delivery-time
---
Washington's bike scheme noted every rental in 2012. You see the first 21 days of each month. Forecast the remaining days, hour by hour, given the weather.

Write `predict(train, test)` and return one number for each row of `test`.

The score is the **RMSLE**: the typical miss, measured on logarithms. Guessing 20 when it was 10 counts as much as guessing 400 when it was 200. That suits a scheme where 3 in the morning and 8 in the morning differ a hundredfold. A score of 0.48 means that you are typically off by a factor of about 1.6. Lower is better.

| Column | What it is |
| --- | --- |
| `date` | such as `2012-05-14` |
| `hour` | 0 to 23 |
| `holiday` | 1 on a public holiday |
| `workingday` | 1 if it is neither a weekend nor a holiday |
| `weather` | `clear`, `mist`, `light rain or snow`, `heavy rain or snow` |
| `temperature` | in °C |
| `humidity` | in per cent |
| `wind` | in km/h |
| `rentals` | what you predict |

Practice runs learn from days 1 to 15 and are tested on days 16 to 21, because that is what the real task is like. If you mixed the hours at random, every hidden hour would have a neighbour in the training data, and your score would look far better than it is.

## Starter
```python
def predict(train, test):
    # A first guess to beat: the average hour.
    return [train["rentals"].mean()] * len(test)
```

## Hints
- The hour is what matters most. `train.groupby("hour")["rentals"].mean()` and then `test["hour"].map(...)`.
- On working days there is a peak at 8 and one at 17. On other days there is one long hill in the afternoon. Average by hour *and* `workingday`.
- The score works on logarithms, so learn on them too: train on `np.log1p(rentals)` and return `np.expm1(...)`.
- Turn the date into a month and a day of the week with `pd.to_datetime(...).dt`, the weather into a number, and give it all to `HistGradientBoostingRegressor`.

## One way
Two decisions do most of the work here. The first is to learn on `log1p(rentals)`, so that the model minimises just what it is marked on. That alone takes boosted trees from about 0.55 to 0.46.

The second is to describe time in ways that repeat. A date occurs once, so a tree cannot learn anything from it. A month, a day of the week and an hour come round again.

Your practice score will probably look better than the final one, about 0.32 against 0.46. Nearly all of that gap comes from Thanksgiving and the week of Christmas. They fall after the 21st, and nothing in the first three weeks of any month looks like them. No model can learn what the data does not show. You would have to tell it.

```python
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

SKY = {"clear": 0, "mist": 1, "light rain or snow": 2, "heavy rain or snow": 3}


def columns(table):
    day = pd.to_datetime(table["date"]).dt
    return pd.DataFrame({
        "hour": table["hour"],
        "month": day.month,
        "weekday": day.dayofweek,
        "holiday": table["holiday"],
        "workingday": table["workingday"],
        "sky": table["weather"].map(SKY),
        "temperature": table["temperature"],
        "humidity": table["humidity"],
        "wind": table["wind"],
    })


def predict(train, test):
    model = HistGradientBoostingRegressor(random_state=0)
    model.fit(columns(train), np.log1p(train["rentals"]))
    return np.expm1(model.predict(columns(test)))
```
