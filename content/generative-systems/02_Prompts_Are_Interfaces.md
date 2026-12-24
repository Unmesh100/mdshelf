# 02. Prompts Are Interfaces

In a product, a prompt is not a clever phrase. It is an interface between your code and a model. It deserves the same care as any other: a clear contract, tests and a history of changes.

## What a good prompt contains

1. **The job,** in a sentence, and who it is for.
2. **The material,** clearly marked off from the instructions.
3. **The rules** that matter, with reasons.
4. **The shape of the answer.**
5. **What to do when it cannot be done.**

Compare "Summarise this review" with:

```text
You help a hotel manager read guest reviews.

Summarise the review below in at most two sentences. Mention any problem
the hotel could fix, because the manager plans repairs from these summaries.
If the text is not a hotel review, answer only: NOT A REVIEW

<review>
...
</review>
```

The second version says why the rule exists. A reason helps the model handle cases you did not think of.

## Show, if telling is not enough

Two or three examples explain a format better than a paragraph. Choose varied ones, including an awkward case. Models copy the surface of examples closely. If all of yours are about beds, expect beds.

## Ask for a shape you can check

If code reads the answer, ask for a fixed structure and check it. Many services can force the output to follow a schema. Use that where you can, and still validate, because a well-formed answer can be wrong.

### Python
```python
import json

def read_order(reply, menu):
    """Check a model's JSON reply. Returns (order, problems)."""
    try:
        data = json.loads(reply)
    except json.JSONDecodeError:
        return None, ["the reply is not JSON"]
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        return None, ["expected an object with a list called items"]
    problems = []
    for item in data["items"]:
        if not isinstance(item, dict):
            problems.append("every item must be an object")
            continue
        name = item.get("name")
        if not isinstance(name, str) or name not in menu:
            problems.append(f"not on the menu: {name}")
        amount = item.get("amount")
        if type(amount) is not int or not 1 <= amount <= 20:
            problems.append(f"bad amount for {name}: {amount}")
    return (None, problems) if problems else (data, [])
```

The list of problems is useful twice. You can log it, and you can send it back to the model once and ask for a corrected answer. Limit this to one or two attempts.

## Leave room to think

For problems with several steps, let the model work before it answers. If you ask for a verdict first and reasons second, the reasons tend to defend the verdict. Ask for the analysis first, and keep it apart from the final answer so your code can find each.

## Test it like code

Collect 30 to 50 real inputs with notes on what a good answer needs. Run them on every change. A small edit that fixes one case often breaks two others, and you will not see it by trying a few by hand.

Keep prompts in version control. Record which version produced each answer.

## Try it

1. Rewrite "make this email more professional" using the five parts above.
2. Your prompt works for English and fails for Bengali. What do you change first: the instructions, the examples or the tests?
