# 01. Is It a Learning Problem?

The best machine learning project is sometimes a rule that takes an afternoon to write. Before collecting any data, find out whether a model is needed, and what it would change if it worked.

## Three tests

**Is there a pattern that is hard to write down?** Nobody can list the rules for telling a cat from a dog. Anyone can write the rule for free delivery on orders over 50.

**Is there enough experience to learn from?** The past has to resemble the future, and somebody has to know what the right answer was.

**Can you live with mistakes?** Every model is wrong some of the time. If one wrong answer is a disaster, a model may suggest, but it should not decide.

## Start from the decision

"Predict which customers will leave" is not yet useful. Ask what happens next. If the shop sends a voucher to those customers, then the real question is who would stay *because* of a voucher. That is a different target and needs different data.

A good way to frame it is one sentence: *When this happens, we predict that, so that someone can do this.*

> When a parcel is booked, we predict its delivery hour, so that the customer can choose to be at home.

If the last part is missing, stop and find it.

## Choose the target with care

What you can measure is rarely what you want. A video app wants people to be satisfied, but it can only see clicks. A model trained on clicks learns to write tempting titles.

| You want | Easy to measure | What goes wrong |
| --- | --- | --- |
| Satisfied viewers | Clicks | Misleading covers win |
| Good hires | Who was hired before | Past habits are repeated |
| Fewer support calls | Shorter calls | Customers call back |

Pick the closest measure you can get, write down how it could mislead you, and watch a second number that would reveal it.

## Three kinds of success

- **For the model:** how often is it right?
- **For the product:** do people do something better because of it?
- **For the business:** is it worth what it costs to run?

A model can improve on the first and do nothing for the other two. Agree on the second before you begin.

## Begin without a model

Launch with a simple rule. It gives you a working product, a flow of real data and a number to beat. Many teams find that the rule is good enough.

## Try it

1. A gym wants to "use AI to improve attendance". Write the one-sentence version.
2. For a dating app, name a target that is easy to measure and describe how it could mislead.
