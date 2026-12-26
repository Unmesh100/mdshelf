/*
 * Runs a learner's Python with Pyodide (CPython compiled to WebAssembly),
 * loaded once from jsDelivr. Pyodide only runs in module workers, so the page
 * starts this file with { type: "module" }. The page terminates this worker
 * when a run takes too long, and starts a fresh one.
 */
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

const HELPERS = String.raw`
import io, json, math, os, sys, time, traceback, contextlib

def _jsonable(o):
    if isinstance(o, (set, frozenset)):
        return sorted(o, key=repr)
    if hasattr(o, "tolist"):  # NumPy arrays and numbers
        return o.tolist()
    if hasattr(o, "__dict__"):
        return o.__dict__
    return repr(o)

def _finite(x):
    """JSON has no NaN or infinity, so they travel as words."""
    if isinstance(x, float) and not math.isfinite(x):
        return "nan" if x != x else "inf" if x > 0 else "-inf"
    if isinstance(x, list):
        return [_finite(v) for v in x]
    if isinstance(x, dict):
        return {k: _finite(v) for k, v in x.items()}
    return x

def _normal(x):
    return _finite(json.loads(json.dumps(x, default=_jsonable)))

def _typed(args, kinds):
    """Turn JSON arguments into the arrays and floats a function expects."""
    if not kinds:
        return args
    import numpy as np
    make = {"array": lambda v: np.array(v, dtype=float), "ints": lambda v: np.array(v, dtype=int), "float": float, "plain": lambda v: v}
    return [v if v is None else make[k](v) for v, k in zip(args, kinds)]

def _canon(x):
    return json.dumps(x, sort_keys=True, separators=(",", ":"), ensure_ascii=False)

def _close(a, b):
    return abs(a - b) <= 1e-6 * max(1, abs(a), abs(b))

def _same(a, b, mode):
    if mode == "float":
        if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool) and not isinstance(b, bool):
            return _close(a, b)
        if isinstance(a, list) and isinstance(b, list):
            return len(a) == len(b) and all(_same(x, y, mode) for x, y in zip(a, b))
        if isinstance(a, dict) and isinstance(b, dict):
            return sorted(a) == sorted(b) and all(_same(a[k], b[k], mode) for k in a)
        return _canon(a) == _canon(b)
    if mode == "unordered" and isinstance(a, list) and isinstance(b, list):
        return sorted(map(_canon, a)) == sorted(map(_canon, b))
    if mode == "unordered-deep" and isinstance(a, list) and isinstance(b, list):
        inner = lambda xs: sorted(_canon(sorted(map(_canon, x))) if isinstance(x, list) else _canon(x) for x in xs)
        return inner(a) == inner(b)
    return _canon(a) == _canon(b)

def _describe(e, files=("solution.py",)):
    frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename in files or f.filename.startswith("/work/")]
    where = ""
    if frames:
        f = frames[-1]
        where = f" (line {f.lineno}" + ("" if f.filename == "solution.py" else f" of {os.path.basename(f.filename)}") + ")"
    if isinstance(e, SyntaxError):
        return f"SyntaxError: {e.msg} (line {e.lineno})"
    text = str(e)
    return f"{type(e).__name__}: {text}{where}" if text else f"{type(e).__name__}{where}"

class _Capture(io.StringIO):
    def lines(self):
        text = self.getvalue()
        if not text:
            return []
        parts = text.split("\n")
        return parts[:-1] if text.endswith("\n") else parts

def _load(code, entry):
    ns = {"__name__": "solution"}
    exec(compile(code, "solution.py", "exec"), ns)
    fn = ns.get(entry)
    if not callable(fn):
        raise NameError(f"No function called {entry} was found.")
    return fn

def judge(code, entry, cases_json, compare, in_place, kinds_json="null"):
    out = _Capture()
    with contextlib.redirect_stdout(out):
        try:
            fn = _load(code, entry)
        except BaseException as e:
            return json.dumps({"ok": False, "error": _describe(e), "stdout": out.lines()})
    results = []
    kinds = json.loads(kinds_json)
    for case in json.loads(cases_json):
        mark = len(out.lines())
        args = _typed(json.loads(json.dumps(case["args"])), kinds)
        t0 = time.perf_counter()
        try:
            with contextlib.redirect_stdout(out):
                got = fn(*args)
            ms = (time.perf_counter() - t0) * 1000
            value = _normal(got if in_place < 0 else args[in_place])
            results.append({"passed": _same(value, _normal(case["expected"]), compare), "got": value, "ms": ms, "stdout": out.lines()[mark:]})
        except BaseException as e:
            results.append({"passed": False, "error": _describe(e), "ms": (time.perf_counter() - t0) * 1000, "stdout": out.lines()[mark:]})
    return json.dumps({"ok": True, "results": results, "stdout": out.lines()}, default=_jsonable)

def timing(code, entry, inputs_json, repeat, report):
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            fn = _load(code, entry)
    except BaseException as e:
        return json.dumps({"ok": False, "error": _describe(e)})
    points = []
    for item in json.loads(inputs_json):
        runs = []
        for _ in range(repeat):
            args = json.loads(json.dumps(item["args"]))
            t0 = time.perf_counter()
            try:
                with contextlib.redirect_stdout(io.StringIO()):
                    fn(*args)
            except BaseException as e:
                return json.dumps({"ok": False, "error": _describe(e), "points": points})
            runs.append((time.perf_counter() - t0) * 1000)
        runs.sort()
        point = {"n": item["n"], "ms": runs[len(runs) // 2]}
        points.append(point)
        report(point["n"], point["ms"])
    return json.dumps({"ok": True, "points": points})

def _write(files):
    os.makedirs("/work", exist_ok=True)
    for name in os.listdir("/work"):
        path = os.path.join("/work", name)
        if os.path.isfile(path):
            os.remove(path)
    for name, text in files.items():
        with open(os.path.join("/work", name), "w") as f:
            f.write(text)
    for name in list(sys.modules):
        mod = sys.modules[name]
        if getattr(mod, "__file__", "") and str(mod.__file__).startswith("/work/"):
            del sys.modules[name]
    if "/work" not in sys.path:
        sys.path.insert(0, "/work")
    os.chdir("/work")

def script(files_json, tests_json):
    tests = json.loads(tests_json)
    results = []
    for t in tests:
        _write(json.loads(files_json))
        out = _Capture()
        try:
            with contextlib.redirect_stdout(out):
                exec(compile(t["code"], "/work/__check__.py", "exec"), {"__name__": "__check__"})
            results.append({"id": t["id"], "passed": True, "stdout": out.lines()})
        except AssertionError as e:
            msg = str(e) or "A check did not hold."
            results.append({"id": t["id"], "passed": False, "error": msg, "stdout": out.lines()})
        except BaseException as e:
            results.append({"id": t["id"], "passed": False, "error": _describe(e, ()), "stdout": out.lines()})
    return json.dumps({"ok": True, "results": results}, default=_jsonable)

def call(code, entry, args_json):
    """Run a helper program of the site's own and return what one of its functions gives back."""
    out = _Capture()
    try:
        with contextlib.redirect_stdout(out):
            value = _load(code, entry)(*json.loads(args_json))
        return json.dumps({"ok": True, "value": _normal(value), "stdout": out.lines()})
    except BaseException as e:
        return json.dumps({"ok": False, "error": _describe(e), "stdout": out.lines()})

class _Obj(dict):
    """An object from the input: its fields read as attributes (node.next) and as keys."""
    def __getattr__(self, name):
        try:
            return self[name]
        except KeyError:
            raise AttributeError(name)
    def __setattr__(self, name, value):
        self[name] = value

class _Enough(Exception):
    pass

def _seen(v, depth=0):
    """A value as the page will draw it, cut down to a size worth drawing."""
    if v is None or isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, float):
        return v if math.isfinite(v) else ("inf" if v > 0 else "-inf" if v < 0 else "nan")
    if depth > 3:
        return {"repr": "…"}
    if isinstance(v, _Obj) and "next" in v:
        # A linked list: follow it, and stop if it loops back on itself.
        chain, seen, node = [], set(), v
        while isinstance(node, _Obj) and id(node) not in seen and len(chain) < 32:
            seen.add(id(node))
            chain.append(_seen(node.get("value"), 4))
            node = node.get("next")
        return {"chain": chain, "loops": isinstance(node, _Obj)}
    if isinstance(v, _Obj) and ("left" in v or "right" in v):
        return {"node": _seen(v.get("value"), 4)}
    if isinstance(v, _Obj):
        return {"obj": {str(k): _seen(x, depth + 1) for k, x in list(v.items())[:12]}}
    if isinstance(v, list):
        return [_seen(x, depth + 1) for x in v[:64]]
    if isinstance(v, tuple):
        return {"tuple": [_seen(x, depth + 1) for x in v[:16]]}
    if isinstance(v, dict):
        return {"map": [[_seen(k, depth + 1), _seen(x, depth + 1)] for k, x in list(v.items())[:40]]}
    if isinstance(v, (set, frozenset)):
        return {"set": [_seen(x, depth + 1) for x in sorted(v, key=repr)[:40]]}
    if hasattr(v, "__dict__") and not callable(v):
        return {"obj": {k: _seen(x, depth + 1) for k, x in list(vars(v).items())[:12]}}
    return {"repr": repr(v)[:60]}

def _yours(text):
    """Line numbers in Python's messages count the wrapper's first line; count the learner's."""
    import re
    return re.sub(r"line (\d+)", lambda m: f"line {int(m.group(1)) - 1}", str(text))

def dry_run(code, params_json, cap):
    """
    Run the learner's code one line at a time and keep what every variable held after
    each line ran. The code becomes the body of a function whose parameters are the
    input's names, so a bare return works and the input is there to use.
    """
    params = json.loads(params_json, object_hook=_Obj)
    names = list(params)
    body = code.split("\n")
    src = "def __yours__(" + ", ".join(names) + "):\n" + "\n".join("    " + l for l in body) + "\n    pass\n"
    try:
        compiled = compile(src, "<yours>", "exec")
    except SyntaxError as e:
        line = max(1, (e.lineno or 2) - 1)
        msg = _yours(e.msg)
        return json.dumps({"ok": False, "error": f"{msg[:1].upper()}{msg[1:]}.", "line": line})
    def _add(s, x):
        if isinstance(s, (set, frozenset)):
            s.add(x)
        else:
            s.append(x)
    ns = {"__name__": "yours", "math": math, "inf": math.inf, "_add": _add}
    exec(compiled, ns)
    steps = []
    waiting = {}
    calls = [0]
    result = {}
    out = _Capture()

    def snap(frame):
        return {k: _seen(v) for k, v in frame.f_locals.items() if not k.startswith("__") and not callable(v) and not isinstance(v, type(math))}

    def note(frame, line):
        steps.append({"line": line - 1, "fn": frame.f_code.co_name, "depth": calls[0], "vars": snap(frame), "out": len(out.lines())})
        if len(steps) >= cap:
            raise _Enough()

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<yours>":
            return None
        key = id(frame)
        if event == "call":
            calls[0] += 1
            if frame.f_code.co_name != "__yours__" and len(steps):
                steps[-1]["calls"] = frame.f_code.co_name
        elif event in ("line", "return", "exception"):
            line = waiting.pop(key, None)
            if line is not None and line > 1:
                note(frame, line)
            if event == "line":
                waiting[key] = frame.f_lineno
            elif event == "return":
                calls[0] -= 1
                if frame.f_code.co_name == "__yours__":
                    result["value"] = _seen(arg)
                elif steps:
                    steps[-1]["returned"] = [frame.f_code.co_name, _seen(arg)]
        return tracer

    error = None
    capped = False
    with contextlib.redirect_stdout(out):
        sys.settrace(tracer)
        try:
            ns["__yours__"](*[params[n] for n in names])
        except _Enough:
            capped = True
        except BaseException as e:
            frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "<yours>"]
            where = frames[-1].lineno - 1 if frames else None
            error = {"message": f"{type(e).__name__}: {_yours(e)}" if str(e) else type(e).__name__, "line": where}
        finally:
            sys.settrace(None)
    reply = {"ok": True, "steps": steps, "stdout": out.lines(), "capped": capped}
    if "value" in result:
        reply["value"] = result["value"]
    if error:
        reply["failed"] = error
    return json.dumps(reply, default=_jsonable)

def run(files_json, main):
    _write(json.loads(files_json))
    out = _Capture()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(open(main).read(), "/work/" + main, "exec"), {"__name__": "__main__"})
        return json.dumps({"ok": True, "stdout": out.lines()})
    except BaseException as e:
        return json.dumps({"ok": False, "error": _describe(e, ()), "stdout": out.lines()})
`;

const ready = loadPyodide({ indexURL: PYODIDE }).then((py) => {
  py.runPython(HELPERS);
  return py;
});

ready.then(
  () => postMessage({ ready: true }),
  (e) => postMessage({ ready: false, error: `Python could not load: ${e && e.message}` }),
);

const call = (py, name, ...args) => {
  const fn = py.globals.get(name);
  try {
    return JSON.parse(fn(...args));
  } finally {
    fn.destroy();
  }
};

onmessage = async ({ data }) => {
  let reply;
  try {
    const py = await ready;
    const json = (x) => JSON.stringify(x);
    if (data.packages?.length) await py.loadPackage(data.packages, { messageCallback: () => {} });
    if (data.kind === "judge") reply = call(py, "judge", data.code, data.entry, json(data.cases), data.compare || "exact", data.inPlace ?? -1, json(data.kinds ?? null));
    else if (data.kind === "load") reply = { ok: true };
    else if (data.kind === "call") reply = call(py, "call", data.code, data.entry, json(data.args));
    else if (data.kind === "time") reply = call(py, "timing", data.code, data.entry, json(data.inputs), data.repeat || 3, (n, ms) => postMessage({ progress: true, n, ms }));
    else if (data.kind === "script") reply = call(py, "script", json(data.files), json(data.tests));
    else if (data.kind === "run") reply = call(py, "run", json(data.files), data.main);
    else if (data.kind === "trace") reply = call(py, "dry_run", data.code, json(data.input), data.cap || 2000);
    else reply = { ok: false, error: `Unknown request ${data.kind}` };
  } catch (e) {
    reply = { ok: false, error: String((e && e.message) || e).split("\n").filter(Boolean).slice(-1)[0] };
  }
  postMessage({ id: data.id, ...reply });
};
