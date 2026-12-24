# 08. Promising a Delivery Time

A bakery app tells customers when their order will arrive. If the guess is too early, people stand at the window. If it is too late, they order elsewhere. This is a small problem with a lot of machine learning in it.

## Agree on what to promise

**Interviewer:** Predict how long a delivery will take.
**Candidate:** What do we show: one time, or a window?
**Interviewer:** A window, such as 12:30 to 12:45.
**Candidate:** Is it worse to be early or late?
**Interviewer:** Late is worse. People complain when the window is missed.
**Candidate:** When is it shown: before the order, or after?
**Interviewer:** Both, and it can be updated on the way.

So the target is not an average. We want a time that most deliveries beat.

## Break it into parts

The total is made of stages with different causes:

$$\text{total} = \text{baking} + \text{waiting for a courier} + \text{riding} + \text{finding the door}$$

Predicting the total directly is simpler and is a good first model. Separate models are easier to investigate and to update when one stage ends. A practical route is to begin with the total and split it later.

## Facts worth having

- **Order:** number of items, anything baked to order.
- **Shop:** orders waiting now, usual speed at this hour.
- **Courier:** how many are free nearby.
- **Trip:** route distance, not a straight line, and the rider's kind of vehicle.
- **Moment:** hour, weekday, rain.
- **Address:** past time from arriving to handing over, steadied for places with few deliveries.

"Orders waiting now" has to be stored as it was *at that moment*. Working it out later from the final data gives a slightly different number, and that is a leak.

## The model

Baseline: the median time for this shop at this hour. Then boosted trees with a quantile loss, trained twice. One gives the middle estimate and one gives a time that 90% of deliveries beat. The window is built from the two.

After a model has been trained, check its promise on recent orders and correct it if needed.

### Python
```python
from math import ceil

def safety_margin(actual, promised, target=0.9):
    """Minutes to add so that the target share of recent orders would have been on time."""
    misses = sorted(a - p for a, p in zip(actual, promised))
    index = min(len(misses), ceil(target * (len(misses) + 1))) - 1
    return misses[index]
```

If the answer is negative, the promises have been too cautious and can be tightened.

## Judge it on what people feel

- Share of orders that arrive within the window. This is the main one.
- Width of the window. Anyone can be right with a window of three hours.
- Both of these for each shop, hour and type of weather.

## What the promise changes

A shorter promise brings in more orders, which makes the kitchen busier, which makes deliveries slower. The prediction affects what it predicts. Test new models by area or by time of day instead of by customer, because customers in one area share the same couriers.

## Try it

1. A new shop has no history. What do you show?
2. The courier stops for ten minutes. How should the app update the window without jumping around?
