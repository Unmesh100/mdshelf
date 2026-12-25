"""Prepare the tables behind the Bench's data labs.

    python3 scripts/bench-data.py <folder with the downloads>

Writes public/bench/data/<lab>.csv (rows to learn from, with the answers) and
<lab>-hidden.csv (rows a submission is scored on). The split is fixed, so
scores stay comparable. Needs only the standard library. Downloads:

  penguins.csv       github.com/allisonhorst/palmerpenguins, inst/extdata
  auto-mpg.data      archive.ics.uci.edu/dataset/9/auto+mpg
  hour.csv           archive.ics.uci.edu/dataset/275/bike+sharing+dataset
  optdigits.tes      archive.ics.uci.edu/dataset/80
  1342.txt, 36.txt, 1661.txt    three novels from gutenberg.org
"""
import csv
import random
import re
import shlex
import sys
from pathlib import Path

RAW = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public/bench/data"


def find(name):
    return next(p for p in RAW.rglob(name) if not p.name.startswith("._"))


def write(lab, columns, rows, hidden):
    """hidden is a share to hold back at random, or a rule that picks the rows."""
    if callable(hidden):
        parts = [r for r in rows if not hidden(r)], [r for r in rows if hidden(r)]
    else:
        rows = rows[:]
        random.Random(7).shuffle(rows)
        cut = round(len(rows) * (1 - hidden))
        parts = rows[:cut], rows[cut:]
    OUT.mkdir(parents=True, exist_ok=True)
    for name, part in zip((lab, f"{lab}-hidden"), parts):
        with open(OUT / f"{name}.csv", "w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(columns)
            w.writerows(part)
    print(f"{lab}: {len(parts[0])} to learn from, {len(parts[1])} hidden")


def penguins():
    rows = list(csv.DictReader(open(find("penguins.csv"))))
    cols = ["bill_length", "bill_depth", "flipper_length", "body_mass", "sex", "species"]
    keys = ["bill_length_mm", "bill_depth_mm", "flipper_length_mm", "body_mass_g", "sex", "species"]
    write("penguins", cols, [["" if r[k] == "NA" else r[k] for k in keys] for r in rows], 0.3)


def cars():
    cols = ["cylinders", "displacement", "horsepower", "weight", "acceleration", "year", "origin", "name", "mpg"]
    origin = {"1": "USA", "2": "Europe", "3": "Japan"}
    rows = []
    for line in open(find("auto-mpg.data")):
        mpg, cyl, disp, hp, weight, acc, year, where, name = shlex.split(line)
        tidy = lambda v: "" if v == "?" else f"{float(v):g}"
        rows.append([cyl, tidy(disp), tidy(hp), tidy(weight), tidy(acc), 1900 + int(year), origin[where], name, tidy(mpg)])
    write("cars", cols, rows, 0.3)


def bikes():
    cols = ["date", "hour", "holiday", "workingday", "weather", "temperature", "humidity", "wind", "rentals"]
    weather = {"1": "clear", "2": "mist", "3": "light rain or snow", "4": "heavy rain or snow"}
    rows = [
        [r["dteday"], r["hr"], r["holiday"], r["workingday"], weather[r["weathersit"]], f"{41 * float(r['temp']):.1f}", round(100 * float(r["hum"])), f"{67 * float(r['windspeed']):.0f}", r["cnt"]]
        for r in csv.DictReader(open(find("hour.csv")))
        if r["yr"] == "1"
    ]
    write("bikes", cols, rows, lambda r: int(r[0][-2:]) > 21)


def digits():
    rows = [line.strip().split(",") for line in open(find("optdigits.tes")) if line.strip()]
    write("digits", [f"p{i}" for i in range(64)] + ["digit"], rows, 0.35)


def authors():
    books = {"1342.txt": ("Austen", "It is a truth universally", "uniting them"), "36.txt": ("Wells", "No one would have believed", "among the dead"), "1661.txt": ("Doyle", "To Sherlock Holmes she is always", "considerable success")}
    texts = {}
    for name, (author, begin, end) in books.items():
        text = open(find(name), encoding="utf-8-sig").read()
        text = text[text.index(begin) : text.rindex(end)]
        text = re.sub(r"\[Illustration.*?\]\]?|\[_Copyright.*?\]", " ", text, flags=re.S)
        text = re.sub(r"\n[A-Z .,’'\[\]IVXLC0-9-]+\n", "\n", text)  # headings
        texts[author] = re.sub(r"\s+", " ", re.sub(r"[_*]", "", text)).replace("’", "'").replace("‘", "'")
    # A word that is never written small is a name.
    small = set(re.findall(r"\b[a-z]+\b", " ".join(texts.values())))
    unfit = re.compile(r"\b(Mr|Mrs|St|Dr)\.$|\d|[\[\]]|negro|savage|gipsy|gypsies|nigger|darkie|jew|suicide", re.I)
    rows = []
    for author, text in texts.items():
        kept = []
        for s in re.split(r"(?<=[.!?])[”\"]?\s+[“\"]?(?=[A-Z])", text):
            s = re.sub(r"[“”\"]", "", s).strip("' ")
            if not 60 <= len(s) <= 220 or unfit.search(s):
                continue
            words = []
            for i, w in enumerate(s.split(" ")):
                core = re.sub(r"'s$", "", w.strip(".,;:!?()'—-"))
                parts = [x for x in re.split(r"[—-]+", core) if x]
                name = any(x[0].isupper() and not re.fullmatch(r"I|I'\w+", x) and (i > 0 or x.lower() not in small) for x in parts)
                title = core.lower() in {"mr", "mrs", "miss", "lady", "sir", "dr", "colonel", "martian", "martians"}
                if name or title:
                    # Names give the book away. A run of them becomes one mark.
                    if not (words and words[-1] == "[name]"):
                        words.append("[name]")
                    end = re.search(r"[.,;:!?]+$", w)
                    if end and not title:
                        words[-1] += end.group()
                else:
                    words.append(w)
            kept.append(" ".join(words))
        random.Random(author).shuffle(kept)
        kept = list(dict.fromkeys(kept))
        rows += [[s, author] for s in kept[:900]]
        print(f"  {author}: {len(kept)} sentences fit, {min(900, len(kept))} kept")
    write("authors", ["sentence", "author"], rows, 0.3)


for job in (penguins, cars, bikes, digits, authors):
    job()
