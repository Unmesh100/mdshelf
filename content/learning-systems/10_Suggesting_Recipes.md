# 10. Suggesting Recipes

A cooking app has 200,000 recipes and 3 million people. The home screen has room for ten. Which ten?

## What are we hoping for?

Clicks are easy to count, and they favour glossy photos of cake. The app does well when people *cook*. Look for stronger signs: staying on the recipe with the screen on for half an hour, saving it, rating it, coming back to it. Combine them into one score, with weights agreed with the product team, and cooking weighted far above a click.

## Finding candidates

Use several simple sources side by side:

- **People like you.** Recipes liked by people with similar taste.
- **More like this.** Recipes similar to the last few you cooked.
- **In season and nearby.** Popular this week in your region.
- **New.** Recent recipes that have had little chance so far.

For the first, learn a list of numbers for every person and every recipe, so that a high dot product means a good match. The nearest recipes can be found in a few milliseconds with an approximate index.

## Ranking them

A model scores a few hundred candidates using facts about the person, the recipe and the moment. Tuesday at 18:00 calls for something quick. Sunday morning does not. That one fact, the time available, often helps more than another layer in the network.

Some things are rules, not predictions. If someone is allergic to nuts, no score should be able to bring nuts back.

## Ten good items, not one good item ten times

If you take the ten highest scores, you may show ten pasta dishes. Build the list one item at a time. At each step, take the recipe with the best balance between its own score and how different it is from those already chosen.

### Python
```python
def varied_list(scores, similarity, size, balance=0.7):
    """scores: name -> score. similarity(a, b) is from 0 to 1."""
    chosen, left = [], dict(scores)
    while left and len(chosen) < size:
        def value(name):
            closest = max((similarity(name, other) for other in chosen), default=0)
            return balance * left[name] - (1 - balance) * closest
        best = max(sorted(left), key=value)
        chosen.append(best)
        del left[best]
    return chosen
```

With a balance of 1 this is a plain ranking. Lower values give more variety. The right value comes from an experiment, not from an argument.

## Starting from nothing

- **A new person:** ask two quick questions about diet and time, then show popular recipes from varied groups. A few taps teach the system a lot.
- **A new recipe:** use its ingredients, method and photo to place it near similar ones, and give it a small guaranteed number of views.

## Position bias

The first item gets more taps because it is first. If you train on taps alone, the model learns to repeat its own order. Give the position to the model as a feature during training, and set it to a fixed value when serving.

## Is it good for people?

A system that aims for time in the app will find ways to keep people scrolling. Ask in surveys whether people liked what they cooked. Let them say "not this" and see it take effect at once. That button gives better data than a thousand skipped items.

## Try it

1. Someone cooks for a child's birthday once. How do you stop the app from suggesting cake for months?
2. Which parts of this design would you leave out for an app with 500 recipes?
