"""Scores a data lab: gives the learner's predict() rows without answers and marks what comes back."""
import io
import math
import time
import traceback

import numpy as np
import pandas as pd


class Problem(Exception):
    pass


def explain(e):
    if isinstance(e, Problem):
        return str(e)
    if isinstance(e, SyntaxError):
        return f"SyntaxError: {e.msg} (line {e.lineno})"
    lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "model.py"]
    return f"{type(e).__name__}: {e}" + (f" (line {lines[-1]})" if lines else "")


def split(train, holdout):
    """Rows to learn from and rows to practise on. A calendar is cut by day, everything else by chance."""
    if holdout.startswith("day>"):
        day = train["date"].str[-2:].astype(int)
        late = day > int(holdout[4:])
        return train[~late], train[late]
    order = np.random.RandomState(3).permutation(len(train))
    cut = int(len(train) * 0.75)
    return train.iloc[np.sort(order[:cut])], train.iloc[np.sort(order[cut:])]


def check(got, truth, metric):
    if got is None:
        raise Problem("predict returned nothing. Does it end with a return?")
    got = list(got.ravel() if isinstance(got, np.ndarray) else got.values.ravel() if hasattr(got, "values") and not callable(got.values) else got)
    if len(got) != len(truth):
        raise Problem(f"predict returned {len(got)} answers for {len(truth)} rows. It needs one for each row of test, in the same order.")
    if metric == "accuracy":
        if isinstance(truth[0], str):
            return [str(g) for g in got]
        try:
            return [int(g) for g in got]
        except (TypeError, ValueError):
            raise Problem(f"Each answer should be a whole number, but one of them is {got[0]!r}.")
    try:
        got = [float(g) for g in got]
    except (TypeError, ValueError):
        raise Problem(f"Each answer should be a number, but one of them is {got[0]!r}.")
    bad = [i for i, g in enumerate(got) if not math.isfinite(g)]
    if bad:
        raise Problem(f"{len(bad)} answers are not numbers (nan or infinity). The first is for row {bad[0]}. Missing values in a column often cause this.")
    return got


def mark(got, truth, metric):
    if metric == "accuracy":
        return sum(g == t for g, t in zip(got, truth)) / len(truth)
    g, t = np.array(got), np.array(truth, dtype=float)
    if metric == "rmsle":
        g, t = np.log1p(np.maximum(0, g)), np.log1p(t)
    return float(np.sqrt(np.mean((g - t) ** 2)))


def score(code, train_csv, hidden_csv, target, metric, holdout):
    try:
        ns = {"__name__": "model"}
        exec(compile(code, "model.py", "exec"), ns)
        predict = ns.get("predict")
        if not callable(predict):
            raise Problem("No function called predict was found.")
        train = pd.read_csv(io.StringIO(train_csv))
        test = pd.read_csv(io.StringIO(hidden_csv)) if hidden_csv else None
        if test is None:
            train, test = split(train, holdout)
        train, test = train.reset_index(drop=True), test.reset_index(drop=True)
        truth = test[target].tolist()
        rows = test.drop(columns=target)
        start = time.perf_counter()
        got = check(predict(train.copy(), rows.copy()), truth, metric)
        out = {"score": mark(got, truth, metric), "rows": len(truth), "learned": len(train), "seconds": time.perf_counter() - start}
        if not hidden_csv:
            out.update(where(got, truth, rows, metric))
        return out
    except Exception as e:
        return {"error": explain(e)}


def where(got, truth, rows, metric):
    """Where a practice run went wrong: pairs that were mixed up, and the worst single rows."""
    def text(i):
        r = rows.iloc[i]
        if len(r) > 20:
            return {"pixels": [int(v) for v in r]}
        return {"fields": {k: ("" if pd.isna(v) else v.item() if hasattr(v, "item") else v) for k, v in r.items()}}

    if metric == "accuracy":
        wrong = [i for i in range(len(truth)) if got[i] != truth[i]]
        pairs = {}
        for i in wrong:
            pairs[(truth[i], got[i])] = pairs.get((truth[i], got[i]), 0) + 1
        mixed = [{"truth": str(a), "guess": str(b), "times": n} for (a, b), n in sorted(pairs.items(), key=lambda x: -x[1])[:5]]
    else:
        size = lambda i: abs(math.log1p(max(0, got[i])) - math.log1p(truth[i])) if metric == "rmsle" else abs(got[i] - truth[i])
        wrong, mixed = sorted(range(len(truth)), key=lambda i: -size(i)), []
    shown = [{**text(i), "truth": truth[i] if isinstance(truth[i], str) else float(truth[i]), "guess": got[i]} for i in wrong[:4]]
    return {"mixed": mixed, "worst": shown}
