"""Check the Bench's projects: every solution must pass its checks, and no starting file may.

    pip install numpy
    python3 scripts/bench-projects.py            # every project
    python3 scripts/bench-projects.py serving    # those whose name contains "serving"

It reads lib/bench/content/projects/*.md the way the site does. The format is
described in lib/bench/projects.ts.
"""
import contextlib
import io
import os
import pathlib
import re
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent / "lib/bench/content/projects"


def split(text, level):
    mark, out, fenced = "#" * level + " ", [["", ""]], False
    for line in text.split("\n"):
        fenced ^= line.startswith("```")
        if not fenced and line.startswith(mark) and not line.startswith("```"):
            out.append([line[len(mark) :].strip(), ""])
        else:
            out[-1][1] += line + "\n"
    return out


def fence(text):
    return re.search(r"```\w*\n(.*?)```", text, re.S).group(1)


def run(files, code):
    """None if the check holds, or what went wrong."""
    with tempfile.TemporaryDirectory() as home:
        for name, text in files.items():
            pathlib.Path(home, name).write_text(text)
        for name in [m for m, v in sys.modules.items() if getattr(v, "__file__", None) and "tmp" in str(v.__file__) and "site-packages" not in str(v.__file__)]:
            del sys.modules[name]
        before = os.getcwd()
        sys.path.insert(0, home)
        os.chdir(home)
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                exec(compile(code, "check", "exec"), {"__name__": "__main__"})
        except BaseException as e:
            return f"{type(e).__name__}: {e}"
        finally:
            os.chdir(before)
            sys.path.remove(home)
            for name in files:
                sys.modules.pop(name.removesuffix(".py"), None)


sys.dont_write_bytecode = True
bad = 0
for path in sorted(ROOT.glob("[!.]*.md")):
    if not any(a in path.stem for a in sys.argv[1:] or [""]):
        continue
    print(path.stem)
    finished = {}
    for head, text in split(path.read_text().split("\n---\n", 1)[1], 1)[1:]:
        files, solution, tasks, main = {}, {}, [], None
        for name, t in split(text, 2)[1:]:
            what, rest = name.split(" ", 1)
            if what == "Task":
                tasks.append((rest, [(n, fence(c)) for n, c in split(t, 3) if n.startswith("Check ")]))
            elif what == "Solution":
                solution[rest] = finished[rest] = fence(t)
            elif what == "Carry":
                files[rest] = finished[rest]
            else:
                files[rest] = fence(t)
                if what == "Given":
                    finished[rest] = files[rest]
                if what == "Run":
                    main = rest
        done = {**files, **solution}
        for which, given in ("starting", files), ("finished", done):
            t0 = time.time()
            if (e := run(given, given[main])) :
                bad += 1
                print(f"  {head}: the {which} program fails: {e}")
            if which == "finished" and time.time() - t0 > 3:
                print(f"  {head}: the finished program takes {time.time() - t0:.1f} s")
        for task, checks in tasks:
            t0 = time.time()
            wrong = [(n, e) for n, c in checks if (e := run(done, c))]
            passes = not [n for n, c in checks if run(files, c)]
            bad += len(wrong) + passes
            print(f"  {'ok  ' if not wrong and not passes else 'FAIL'} {head.split(':')[0]} / {task} ({time.time() - t0:.1f} s)")
            for n, e in wrong:
                print(f"       solution, {n}: {e}")
            if passes:
                print("       the starting files already pass")
sys.exit(1 if bad else 0)
