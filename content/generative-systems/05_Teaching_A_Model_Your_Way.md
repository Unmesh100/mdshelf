# 05. Teaching a Model Your Way

Fine-tuning means training an existing model a little more on your own examples. It is powerful, and it is suggested far more often than it is needed.

## Try the cheaper things first

| Problem | Try first |
| --- | --- |
| It does not know our facts | Give it documents to read |
| It ignores the format | A clearer prompt, examples, a forced schema |
| It is inconsistent in tone | A few good examples in the prompt |
| It is good but too slow or expensive | Fine-tune a smaller model |
| It needs judgement that is hard to describe | Fine-tune |

Fine-tuning teaches *behaviour* well and *facts* badly. Facts change, and a fact inside a model cannot be looked up, dated or deleted.

## The examples are the work

A few hundred excellent examples usually beat ten thousand careless ones. The model copies everything, including typing mistakes and habits you did not notice.

- Take real inputs, not invented ones.
- Have someone with good judgement write or correct each answer.
- Include cases where the right answer is to refuse or to ask a question.
- Remove private details. Models can repeat what they were trained on.
- Set some aside for testing before you begin.

## Small changes to a big model

Changing all of a model's numbers takes a lot of memory. A popular alternative, LoRA, freezes the model and trains two thin tables next to each large one. If a layer has $d \times d$ numbers and the thin tables have width $r$, you train only $2dr$:

$$W' = W + A B, \quad A \in \mathbb{R}^{d \times r},\; B \in \mathbb{R}^{r \times d}$$

With $d = 4096$ and $r = 16$, that is about 131 thousand numbers instead of 16.8 million, or under 1%. The additions are small files, so you can keep one for each task on top of the same model.

### Python
```python
def adapter_share(d, r):
    """The fraction of a square layer's numbers that a width-r adapter trains."""
    return 2 * d * r / (d * d)
```

## Learning from preferences

Sometimes it is hard to write the best answer and easy to say which of two is better. Collect pairs and train the model to favour the chosen one. Check what the choices reward. If people prefer longer answers, you will get longer answers, whether or not they are better.

## Learning from a larger model

You can have a large model answer many real inputs and train a small one on the results. For a narrow task the small one may come close at a fraction of the cost. Check that the provider's terms allow it, and check the answers, because the small model will also learn the large one's mistakes.

## After training

Compare with the original on your task *and* on general ability, because a model can get better at one and worse at everything else. Then plan for upkeep. When a better base model appears, you will want to train again, so keep your examples and scripts in good order. They last longer than any model.

## Try it

1. A law firm wants a model that knows its past cases. Would you fine-tune? What would you do instead?
2. You have 200 examples and 40 of them are wrong. Should you train on all 200, or on 160?
