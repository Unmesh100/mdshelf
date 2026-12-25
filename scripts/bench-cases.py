"""Work out the expected answers of the Bench's problems.

Each problem in lib/bench/content/problems is a Markdown file with a reference
solution and a "Cases" block. This runs the solution on every case and writes
lib/bench/content/cases/<id>.json, which the site reads. If the block defines
check(f), it is run first: use it to prove the solution another way, for
example against a slow loop or against numerical gradients.

    pip install numpy
    python3 scripts/bench-cases.py            # every problem
    python3 scripts/bench-cases.py softmax    # those whose name contains "softmax"
"""
import json
import math
import pathlib
import re
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent / "lib/bench/content"
MAKE = {
    "array": lambda v: np.array(v, dtype=float),
    "ints": lambda v: np.array(v, dtype=int),
    "float": float,
    "plain": lambda v: v,
}


def plain(x):
    """What JSON will carry: lists and numbers, with whole floats turned into ints as JavaScript does."""
    if hasattr(x, "tolist"):
        x = x.tolist()
    if isinstance(x, (list, tuple)):
        return [plain(v) for v in x]
    if isinstance(x, dict):
        return {str(k): plain(v) for k, v in x.items()}
    if isinstance(x, float):
        if not math.isfinite(x):
            raise ValueError("an answer is not a finite number")
        x = round(x, 10)
        return int(x) if x == int(x) and abs(x) < 2**53 else x
    return x


def same(a, b):
    if isinstance(a, bool) or isinstance(b, bool) or not isinstance(a, (int, float, list)):
        return a == b
    if isinstance(a, list):
        return isinstance(b, list) and len(a) == len(b) and all(map(same, a, b))
    return isinstance(b, (int, float)) and abs(a - b) <= 1e-6 * max(1, abs(a), abs(b))


def section(body, name):
    m = re.search(rf"^## {name}\n(.*?)(?=^## |\Z)", body, re.M | re.S)
    code = m and re.search(r"```\w*\n(.*?)```", m.group(1), re.S)
    return code.group(1) if code else ""


def build(path):
    text = path.read_text(encoding="utf-8")
    meta = dict(line.split(":", 1) for line in text.split("---\n")[1].strip().split("\n"))
    meta = {k.strip(): v.strip() for k, v in meta.items()}
    kinds = [p.split(":")[1].strip() if ":" in p else "plain" for p in meta["params"].split(",")]
    space = {"__name__": "solution"}
    exec(compile(section(text, "Solution"), str(path), "exec"), space)
    solve = space[meta["entry"]]
    setup = {"np": np, "math": math}
    exec(compile(section(text, "Cases"), str(path), "exec"), setup)
    if "check" in setup:
        setup["check"](solve)

    # The starter must load, define the function and take the same arguments.
    start = {"__name__": "solution"}
    exec(compile(section(text, "Starter"), str(path), "exec"), start)
    if start[meta["entry"]].__code__.co_varnames[: start[meta["entry"]].__code__.co_argcount] != solve.__code__.co_varnames[: solve.__code__.co_argcount]:
        raise ValueError("the starter and the solution take different arguments")
    if len(kinds) != solve.__code__.co_argcount:
        raise ValueError("params does not match the function")

    def run(args):
        args = json.loads(json.dumps(plain(list(args))))
        typed = [v if v is None else MAKE[k](v) for v, k in zip(args, kinds)]
        got = plain(solve(*typed))
        again = plain(solve(*[v if v is None else MAKE[k](v) for v, k in zip(args, kinds)]))
        if not same(got, again):
            raise ValueError("the solution gives different answers for the same input")
        return {"args": args, "expected": got}

    out = {"examples": [run(a) for a in setup["examples"]], "tests": [run(a) for a in setup["tests"]]}
    # A function that ignores its work must not pass.
    try:
        lazy = [plain(start[meta["entry"]](*[v if v is None else MAKE[k](v) for v, k in zip(c["args"], kinds)])) for c in out["tests"]]
        if all(same(c["expected"], x) for c, x in zip(out["tests"], lazy)):
            raise ValueError("the untouched starter passes every test")
    except (TypeError, IndexError, KeyError, AttributeError):
        pass
    target = ROOT / "cases" / (path.stem + ".json")
    data = json.dumps(out, separators=(",", ":"))
    if len(data) > 160_000:
        raise ValueError(f"the cases take {len(data) // 1000} KB; use smaller inputs")
    if not target.exists() or target.read_text() != data:
        target.write_text(data)
    return len(out["examples"]), len(out["tests"]), "check" in setup


def main():
    wanted = sys.argv[1:]
    bad = 0
    files = sorted(p for p in (ROOT / "problems").glob("*.md") if not p.name.startswith("."))
    for path in files:
        if wanted and not any(w in path.stem for w in wanted):
            continue
        try:
            examples, tests, proved = build(path)
            print(f"ok    {path.stem}: {examples} examples, {tests} tests{', proved' if proved else ''}")
        except Exception as e:
            bad += 1
            print(f"FAIL  {path.stem}: {type(e).__name__}: {e}")
    known = {p.stem for p in files}
    for old in (ROOT / "cases").glob("*.json"):
        if old.stem not in known and not old.name.startswith("."):
            old.unlink()
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
