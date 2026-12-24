# 03. Answers From Documents

A model knows nothing about your company's holiday rules, and what it learned in training may be out of date. Instead of teaching it, look up the right pages when a question arrives and let it read them. This is known as retrieval-augmented generation.

This chapter builds one such system from end to end: a staff assistant for a regional bus company with 1,400 drivers, engineers and office staff. Its sources are a 400-page staff handbook, thirty depot procedures, the manuals for the ticket machines and buses, and five years of staff notices. Drivers ask it things like "How much leave do I get in my second year?", "What does error E-4417 mean?" and "Can I swap a Sunday shift with someone at another depot?" A wrong answer is worse than none: a driver who believes the wrong leave rule, or resets a machine the wrong way, will act on it.

![Documents are cut and indexed in advance; a question then finds passages and the model answers from them](grounded-answers.svg)
<p align="center">Figure 1: One path runs ahead of time and the other runs for each question</p>

Figure 1 shows the two halves. Ahead of time, documents are cut into passages and indexed. For each question, a search finds the best passages and the model answers from them. Most of the work, and most of the failures, are in the first half and the search.

## Why not put everything in the prompt?

There are three ways to give a model your knowledge, and it is worth being clear why retrieval usually wins for documents like these.

The handbook alone is about 200,000 words, roughly 270,000 tokens. Sending it with every question is possible on some models, but if input costs £1 per million tokens, each question costs about £0.27 before the model writes a word. At 3,000 questions a day that is about £800 a day, every question waits for the whole handbook to be read, and the manuals and notices still do not fit. With retrieval, the prompt holds five passages of about 300 tokens each, plus instructions: around 2,500 tokens, or £0.0025 a question.

| Approach | Good for | Weak at |
| --- | --- | --- |
| Whole documents in the prompt | A few short documents; questions that need the whole text at once | Cost and delay grow with every page; long contexts are used unevenly |
| Fine-tuning on the documents | Teaching a style, a format or a vocabulary (Chapter 5, Teaching a Model Your Way) | Facts are learnt unreliably, cannot be cited, and go stale until the next training run |
| Retrieval | Large, changing collections; answers that must cite a source; per-reader permissions | Only as good as the search; questions that need many documents at once |

Fine-tuning is the option people reach for first and regret most often for this kind of problem. A model trained on the handbook may absorb that leave exists and is measured in days, and still state the wrong number with confidence, because training changes behaviour more reliably than it stores facts. It cannot point to the paragraph it learnt from, and when the leave rule changes next April, the model is wrong until it is retrained. Retrieval keeps the facts outside the model, where they can be updated in minutes and quoted exactly.

## Framing the problem

Before building anything, agree on what success means.

The business goal is fewer calls to the staff office and depot managers about routine rules, without anyone acting on a wrong answer. That translates into two different jobs, and you should measure them separately: *retrieval*, finding the passages that contain the answer, and *generation*, writing a correct answer from them that says where it came from.

| | Offline, before release | Online, in use |
| --- | --- | --- |
| Retrieval | Recall at 5: how often the right passage is in the top five | Share of answers that say "not found" |
| Generation | Correctness and faithfulness on a set of test questions | Thumbs up or down; reports of wrong answers |
| Business | | Calls to the staff office per week; questions passed to a person |

*Faithfulness* means every claim in the answer is supported by the passages it was given, which is different from being correct: an answer can faithfully repeat an out-of-date passage. Both matter, and they have different fixes.

## The documents

Retrieval cannot find what was never indexed properly, so the unglamorous work of reading the sources decides a great deal.

**Sources and formats.** The handbook is a PDF exported from a word processor, the procedures live on a wiki, the manuals are scanned PDFs, and the notices are emails. Each needs its own reader. PDFs are the hardest: text in two columns gets interleaved line by line, page headers and footers ("Staff Handbook, page 212") appear in the middle of sentences, and tables come out as a stream of numbers with no structure. Scanned pages need optical character recognition, which misreads "E-4417" as "E-44I7" often enough to matter. Look at the extracted text of a sample of pages from each source before you build anything on top of it.

**Labels.** Store with every passage where it came from (document, title, section heading, page), when it applies (the date it took effect, and the date it was replaced), and who may read it. The heading is not decoration: "It is 25 days" is useless without knowing what *it* is.

**Privacy.** Staff notices sometimes name people: a driver's disciplinary outcome, a manager's sick leave. Those should not be in an index that every driver can search. Decide, document by document, what belongs in the index at all, and remove personal details from what remains (Chapter 9, Keeping People Safe, covers how).

## Cutting documents up

Pages are too long to compare as a whole, so cut them into passages. A passage should make sense alone. Cut at headings and paragraphs, keep tables in one piece, and store the title and section with each passage.

Let neighbours overlap a little, so that a sentence at the edge keeps its context.

### Python
```python
def passages(paragraphs, limit=200, overlap=1):
    """Join paragraphs into passages of about `limit` words, repeating the last few.

    A paragraph longer than the limit is kept whole.
    """
    result, current = [], []
    size = lambda parts: sum(len(part.split()) for part in parts)
    for paragraph in paragraphs:
        if current and size(current) + size([paragraph]) > limit:
            result.append("\n\n".join(current))
            current = current[-overlap:] if overlap else []
            while current and size(current) + size([paragraph]) > limit:
                current.pop(0)
        current.append(paragraph)
    if current:
        result.append("\n\n".join(current))
    return result
```

The function never splits a paragraph; it only decides where to start a new passage. `current` holds the paragraphs of the passage being built. Before adding a paragraph, it checks whether the passage would go over the limit. If so, the passage is finished, and the new one starts with the last `overlap` paragraphs of the old one, so that the context carries across the cut. The `while` loop then drops carried-over paragraphs from the front if even they leave no room for the new paragraph, so that the overlap never pushes a passage over the limit. A single paragraph longer than the limit becomes a passage on its own, because cutting it mid-sentence would do more harm than an oversized passage.

Trace it with six paragraphs of 120, 50, 90, 30, 250 and 40 words, a limit of 200 and an overlap of one paragraph.

| Paragraph | Words | Passage so far | Action |
| --- | --- | --- | --- |
| 1 | 120 | 1 (120) | Start |
| 2 | 50 | 1, 2 (170) | Fits |
| 3 | 90 | 2, 3 (140) | 260 is too many: emit 1, 2; carry 2 over |
| 4 | 30 | 2, 3, 4 (170) | Fits |
| 5 | 250 | 5 (250) | Emit 2, 3, 4; carry 4, but 280 is too many, so drop it |
| 6 | 40 | 6 (40) | Emit 5; carry 5, but 290 is too many, so drop it |
| end | | | Emit 6 |

![Six paragraphs drawn to scale in a row, with four passages bracketed underneath; paragraph 2 belongs to both of the first two passages](03-overlapping-passages.svg)
<p align="center">Figure 2: Four passages from six paragraphs; paragraph 2 is shared</p>

The result is four passages of 170, 170, 250 and 40 words. Paragraph 2 appears in two of them. Paragraphs 5 and 6 have no overlap at all, because paragraph 5 alone is over the limit. That last passage of 40 words is a weakness worth noticing: a short paragraph at the end of a section, perhaps "This does not apply to part-time staff", now stands alone, and a search may find it without the rule it qualifies. Labelling every passage with its section heading softens this.

The labelling happens one level up, where a whole document is turned into records ready for the index.

### Python
```python
def index_document(doc_id, title, sections, limit=200, overlap=1, **labels):
    """Cut each section of a document into passages and label every passage.

    sections: a list of (heading, paragraphs). Extra labels, such as
    effective="2026-04-01" or groups={"drivers"}, are copied onto each one.
    """
    records = []
    for heading, paragraphs in sections:
        for text in passages(paragraphs, limit, overlap):
            records.append({"id": f"{doc_id}#{len(records) + 1}", "doc": doc_id,
                            "title": title, "section": heading, "text": text,
                            "search_text": f"{title} > {heading}\n{text}", **labels})
    return records
```

Sections are cut separately, so no passage straddles two headings. Each record gets an id made from the document id and a running number, so all passages of a document can be found and replaced together when it changes. Two versions of the text are kept: `text` is what the model will read, and `search_text` adds the title and heading in front, so that a search for "parental leave" finds a passage that never repeats those words because the heading already said them.

How big should passages be? There is no single right answer, but the trade-off is clear.

| Passage size | Effect on search | Effect on answers |
| --- | --- | --- |
| Small, about 50 to 100 words | Precise matches; each passage is about one thing | Context is lost; more passages are needed to answer |
| Medium, about 150 to 300 words | A good default for handbooks and manuals | Usually enough context for a rule and its exceptions |
| Large, 500 words or more | Matches are vague, since each passage covers several topics | Fewer passages fit in the prompt; irrelevant text distracts |

Choose by testing: build the index at two or three sizes and measure recall on your test questions, as described later in this chapter.

## Finding the right ones

**By meaning.** An embedding model turns text into a list of numbers so that similar meanings lie close together. "Time off for a new baby" finds "parental leave".

**By words.** Classic search is better at exact things: product codes, names, error numbers.

The two fail in opposite ways, which is why using both works so well.

### By words

The standard keyword ranking is *BM25*. For each word of the question that appears in a passage, it adds a score that grows with how often the word appears in the passage, but with diminishing returns, and that is larger for words that are rare across the whole collection. It also slightly favours shorter passages, since a word that appears once in 50 words says more than once in 500.

$$\text{score} = \sum_{t \in q} \text{idf}(t) \cdot \frac{f_t \,(k_1 + 1)}{f_t + k_1\left(1 - b + b \cdot \frac{|d|}{\text{avg}}\right)}, \qquad \text{idf}(t) = \ln\left(1 + \frac{N - n_t + 0.5}{n_t + 0.5}\right)$$

Here $f_t$ is how often term $t$ appears in the passage, $|d|$ is the passage length, avg is the average length, $N$ is the number of passages and $n_t$ is how many contain $t$. The usual settings are $k_1 = 1.2$, which controls how quickly repeats stop counting, and $b = 0.75$, which controls the length adjustment.

### Python
```python
import re
from collections import Counter
from math import log

def terms(text):
    """Lower-case words and codes; a code such as E-4417 stays one term."""
    return re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*", text.lower())

def bm25_scores(query, texts, k1=1.2, b=0.75):
    """Score each text for the query with BM25, the classic keyword ranking."""
    docs = [terms(text) for text in texts]
    if not docs:
        return []
    average = sum(map(len, docs)) / len(docs) or 1
    holding = Counter(term for doc in docs for term in set(doc))
    scores = []
    for doc in docs:
        counts, score = Counter(doc), 0.0
        for term in set(terms(query)):
            if term in counts:
                rarity = log(1 + (len(docs) - holding[term] + 0.5) / (holding[term] + 0.5))
                tf = counts[term]
                score += rarity * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(doc) / average))
        scores.append(score)
    return scores
```

`terms` decides what counts as a word, and that decision matters more than the formula. Its pattern keeps hyphenated codes together, so "E-4417" is one term, `e-4417`, rather than `e` and `4417`; split up, the code would match every passage that mentions any 4417 or the letter e. `holding` counts how many passages contain each term, once per passage. The `or 1` guards against a collection of empty texts. The loop then applies the formula term by term.

Run it on four short passages with the question "E-4417 reset":

| Passage | Words | Contains |
| --- | --- | --- |
| A: "Error E-4417 means the ticket printer is jammed. Open the printer door and reset the machine." | 16 | e-4417, reset |
| B: "To reset a ticket machine after a power cut, hold the green key for five seconds." | 16 | reset |
| C: "Error E-4410 means the card reader cannot reach the bank. Wait one minute and try again." | 16 | neither |
| D: "Drivers must report every ticket machine fault to the depot before the next trip." | 14 | neither |

`e-4417` is in one passage of four, so its idf is $\ln(1 + 3.5 / 1.5) = 1.204$. `reset` is in two, so its idf is $\ln(1 + 2.5 / 2.5) = 0.693$. The rarer term counts for nearly twice as much. Passage A has 16 words against an average of 15.5, so its length factor is $1 - 0.75 + 0.75 \times 16 / 15.5 = 1.024$, and each term found once contributes its idf times $2.2 / (1 + 1.2 \times 1.024) = 0.987$. A scores $1.204 \times 0.987 + 0.693 \times 0.987 = 1.872$, B scores 0.684, and C and D score 0. The code passage wins clearly, and C, about a *different* error code, scores nothing, which is exactly what you want.

### By meaning

Keyword search fails when the question and the passage use different words. A driver asks about "time off for a new baby"; the handbook says "parental leave". No word is shared, so BM25 scores zero.

An *embedding* model reads a piece of text and returns a vector, a list of a few hundred to a few thousand numbers, arranged so that texts with similar meanings get vectors pointing in similar directions. You embed every passage ahead of time and store the vectors. At question time you embed the question and look for the passages whose vectors point most nearly the same way, measured by *cosine similarity*: 1 for the same direction, 0 for unrelated.

### Python
```python
from math import sqrt

def cosine(u, v):
    """How closely two vectors point the same way: 1 same, 0 unrelated."""
    if len(u) != len(v):
        raise ValueError("vectors must have the same length")
    dot = sum(a * b for a, b in zip(u, v))
    norms = sqrt(sum(a * a for a in u)) * sqrt(sum(b * b for b in v))
    return dot / norms if norms else 0.0

def nearest(query_vector, vectors, k):
    """The ids of the k vectors closest in direction to the query, best first."""
    ranked = sorted(vectors, key=lambda key: (-cosine(query_vector, vectors[key]), key))
    return ranked[:k]
```

Real embeddings have hundreds or thousands of dimensions, none of which means anything you can name. To see the arithmetic, pretend there are three: roughly "family and time off", "pay and clothing" and "rotas". The question "time off for a new baby" becomes $(0.8, 0.2, 0.3)$. Three passages have vectors $(0.9, 0.1, 0.2)$ for parental leave, $(0.1, 0.9, 0.3)$ for uniform allowance and $(0.3, 0.2, 0.9)$ for shift swaps.

For parental leave, the dot product is $0.72 + 0.02 + 0.06 = 0.80$. The lengths are $\sqrt{0.77} = 0.877$ and $\sqrt{0.86} = 0.927$, so the cosine is $0.80 / (0.877 \times 0.927) = 0.983$. The same sums give 0.646 for shift swaps and 0.418 for uniform allowance, so `nearest` returns parental leave first, then shift swaps. Not a single word was shared.

Meaning search has the opposite weakness. To an embedding model, "E-4417" and "E-4410" look almost identical: two error codes from the same manual. It will happily return the card reader passage for a printer jam. That is why codes, names and numbers need keyword search.

`nearest` compares the question with every stored vector. For the bus company's 9,000 passages that is about 7 million multiplications with 768-number vectors, a few milliseconds. At 10 million passages it would be nearly 8 billion per question, far too slow. Large collections use an *approximate nearest neighbour* index, which finds most of the true nearest vectors while looking at only a small fraction of them.

| Index | How it works | Trade-off |
| --- | --- | --- |
| Exact scan | Compare with every vector | Perfect, simple; slow beyond about a million vectors |
| Graph (such as HNSW) | Each vector links to near neighbours; the search walks the links | Fast and accurate; uses extra memory; slower to build |
| Clusters (such as IVF) | Vectors are grouped; only the nearest few groups are searched | Less memory; misses vectors near group edges unless more groups are searched |
| Compressed vectors | Store each number in 1 byte or less instead of 4 | Four or more times smaller; slightly less accurate |

Approximate means just that: the index might miss the passage you needed. Measure recall with the index you will run in production, not only with an exact scan.

### Merging the two

Use both and merge the two lists. A simple and sturdy way to merge is to ignore the scores, which are not comparable, and use only the positions:

### Python
```python
def merge_rankings(*rankings, k=60):
    """Reciprocal rank fusion: reward items that appear near the top of any list."""
    points = {}
    for ranking in rankings:
        for place, item in enumerate(ranking, start=1):
            points[item] = points.get(item, 0) + 1 / (k + place)
    return sorted(points, key=lambda item: (-points[item], item))
```

A BM25 score of 1.87 and a cosine of 0.98 are on different scales, so adding them is meaningless. *Reciprocal rank fusion* gives each item $1/(k + \text{place})$ points from every list it appears in. With $k = 60$, first place is worth $1/61 = 0.0164$ and third place $1/63 = 0.0159$: positions matter, but gently, so an item that appears in both lists beats an item that tops only one. Ties are broken by name so the order is stable.

For "E-4417 reset", say keyword search returns the printer-jam passage, the power-cut reset and the E-4410 passage, in that order, and meaning search returns the power-cut reset, the fault-reporting rule and the printer jam.

| Passage | Keyword place | Meaning place | Points |
| --- | --- | --- | --- |
| Reset after a power cut | 2 | 1 | 1/62 + 1/61 = 0.03252 |
| E-4417 printer jam | 1 | 3 | 1/61 + 1/63 = 0.03227 |
| Report faults to the depot | | 2 | 1/62 = 0.01613 |
| E-4410 card reader | 3 | | 1/63 = 0.01587 |

Fusion has done its job, putting both strong candidates at the top, but in the wrong order: the power-cut passage edges ahead. That is what the next step is for.

### Reordering the best

Then let a stronger model reorder the best 50 and keep the top few. More passages are not always better. Irrelevant ones distract the model and cost money.

The searches so far are fast because they never look at the question and a passage together: passages were embedded or indexed ahead of time. A *reranker* reads the question and each candidate passage side by side and scores how well the passage answers the question. It is far more accurate and far too slow to run over 9,000 passages, but over 50 it takes around a tenth of a second. Here it sees that only the printer-jam passage mentions E-4417 and a reset, and moves it to the top.

![A funnel narrows from 9,000 passages, to 7,400 the reader may see, to 50 from each search, to 80 after merging, to 5 after reranking](03-retrieval-funnel.svg)
<p align="center">Figure 3: Each stage is slower and more careful than the last, on fewer passages</p>

One more step comes *before* the search. In a conversation, questions lean on earlier turns: "How much leave do I get?" then "And for part-timers?" The second question alone finds nothing useful. Ask a small, fast model to rewrite each follow-up as a standalone question, "How much annual leave do part-time staff get?", and search with that. Keep the rewritten question in your logs, since a bad rewrite looks like a search failure.

## Building the prompt

The chosen passages go into the prompt numbered, labelled and dated, so the model can cite them and so it can tell old rules from new.

### Python
```python
def build_context(chosen):
    """Number the chosen passages for the prompt. Returns (text, number -> id)."""
    blocks, numbering = [], {}
    for number, record in enumerate(chosen, start=1):
        numbering[number] = record["id"]
        dated = f", in force from {record['effective']}" if record.get("effective") else ""
        blocks.append(f"[{number}] {record['title']} > {record['section']}{dated}\n{record['text']}")
    return "\n\n".join(blocks), numbering
```

The model cites short numbers such as [2], which are easy for it to copy correctly, rather than long passage ids. The `numbering` map turns them back into ids afterwards, for links and for checking. Around the passages, the instructions follow the five parts from Chapter 2, Prompts Are Interfaces:

```text
You answer questions from bus company staff using only the numbered
passages below. Staff act on your answers, so accuracy matters more than
completeness.

Cite the passage numbers you used after each sentence, like [2].
If the passages do not contain the answer, say "I could not find this in
the staff documents" and suggest who to ask. Do not use outside knowledge.
If two passages disagree, prefer the one in force most recently, and say
that the rule changed.

<passages>
(numbered passages go here)
</passages>
```

Order matters a little. Put the strongest passage first or last rather than in the middle, where long prompts are used least reliably, and keep the total modest: five good passages beat fifteen mixed ones.

## Answering honestly

Tell the model to use only the passages, to name the ones it used, and to say when the answer is not there. Show the sources as links. They let readers check, and they let you check automatically that each quoted passage was really supplied.

### Python
```python
def check_citations(answer, supplied):
    """Find invented citations and sentences that cite nothing.

    answer cites passages as [2] or [2, 5]. supplied: the numbers in the prompt.
    Returns (cited, invented, uncited_sentences).
    """
    cited, invented, uncited = set(), set(), []
    for sentence in re.split(r"(?<=[.!?])\s+", answer.strip()):
        groups = re.findall(r"\[(\d+(?:\s*,\s*\d+)*)\]", sentence)
        numbers = {int(n) for group in groups for n in group.split(",")}
        if not numbers and sentence:
            uncited.append(sentence)
        cited |= numbers & set(supplied)
        invented |= numbers - set(supplied)
    return cited, invented, uncited
```

The answer is split into sentences after each full stop, question mark or exclamation mark. In each sentence, the pattern finds citations such as `[2]` and `[2, 5]`, and the numbers are compared with those actually supplied. Take the answer "You get 25 days of leave [2]. Part-time staff get a share [2, 5]. Ask your depot manager. Carry-over is 5 days [7]." with passages 1 to 5 supplied. The function reports cited {2, 5}, invented {7} and one uncited sentence, "Ask your depot manager."

What to do with each finding is a product decision. An invented citation is serious: the model claims a source that does not exist, so the carry-over rule is probably made up, and that sentence should be removed or the whole answer regenerated. An uncited sentence may be harmless advice, as here, or an unsupported fact; flag it for review, and count how often it happens. Note what the check cannot do: it confirms that [2] was supplied, not that passage 2 says 25 days. Checking that is the job of Chapter 7, Judging Open Answers.

## Respect who may read what

Filter by the *reader's* permissions during the search, before anything reaches the model. Asking a model to keep a secret it has already been shown is not security.

The depot managers' guide to disciplinary hearings is in the index, labelled for managers only. A driver asks, "What happens at a disciplinary hearing?"

### Python
```python
def visible_to(records, reader_groups):
    """Only the passages this reader may see. Use before searching, never after."""
    allowed = set(reader_groups) | {"everyone"}
    return [record for record in records if set(record.get("groups", ())) & allowed]
```

A passage is visible if it shares at least one group with the reader, and every reader belongs to "everyone". A passage with no `groups` label is visible to *nobody*. That is deliberate, and it is called *failing closed*: if someone forgets to label a document, the cost is a missing answer, which someone will report, rather than a leak, which nobody will. For the driver's question, the managers' guide never enters the search at all; the answer comes from the handbook's own section on disciplinary procedure, which every member of staff may read.

Filtering *after* the search is the common mistake, and it fails in two ways. The obvious one is a leak, if any path skips the filter. The subtler one is empty results: if the top 5 are found first and then filtered, and 4 of them are managers-only, the driver gets one passage and a poor answer, even though good driver-visible passages were ranked 6th to 9th. Most search systems let you apply the filter inside the search so that the top 5 are the top 5 the reader may see; use that.

## Keeping the index fresh

When a policy changes, the assistant must stop quoting the old one, and old text can linger in more places than you expect (the first exercise at the end of this chapter asks you to list them). The cure is to treat the index as a copy that must be kept in step with its sources:

- **Replace whole documents.** When a document changes, delete every passage with its document id and index the new version. Updating passages one by one leaves orphans when the number of passages changes.
- **Record dates.** Store when each rule takes effect. A rule announced today for next April should be found, but labelled as future, and the current rule should still be the answer until then.
- **Re-index on a schedule as well as on change.** A nightly comparison of sources against the index catches the updates that no event announced.
- **Re-embed everything when the embedding model changes.** Vectors from two different models are not comparable, so a half-migrated index returns nonsense. Build the new index alongside the old, test it, then switch.

## Measuring it

To measure the search alone, you need questions whose answers you know. Start with 100 real questions from the staff office's inbox. For each, someone who knows the rules marks the passage or passages that answer it.

### Python
```python
def recall_at_k(found, relevant, k):
    """Share of the relevant passages that appear in the first k results."""
    if not relevant:
        raise ValueError("a test question needs at least one relevant passage")
    return len(set(found[:k]) & set(relevant)) / len(relevant)

def reciprocal_rank(found, relevant):
    """1 / position of the first relevant result, or 0 if none was found."""
    for place, item in enumerate(found, start=1):
        if item in relevant:
            return 1 / place
    return 0.0
```

*Recall at k* asks whether the answer was within reach: of the passages that answer the question, what share made the top $k$? *Reciprocal rank* asks how high the first useful one came: 1 for first place, 0.5 for second, 0 if it never appeared. Averaged over questions, it is the *mean reciprocal rank*. Here are five test questions:

| Question | Relevant | Places found in top 5 | Recall at 1 | Recall at 3 | Recall at 5 | Reciprocal rank |
| --- | --- | --- | --- | --- | --- | --- |
| Second-year leave | 1 passage | 1st | 1 | 1 | 1 | 1 |
| Error E-4417 | 1 passage | 3rd | 0 | 1 | 1 | 0.333 |
| Leave carry-over | 2 passages | 1st only | 0.5 | 0.5 | 0.5 | 1 |
| Night-shift allowance | 1 passage | not found | 0 | 0 | 0 | 0 |
| Shift swaps between depots | 1 passage | 2nd | 0 | 1 | 1 | 0.5 |
| **Mean** | | | **0.3** | **0.7** | **0.7** | **0.567** |

Read the rows, not just the means. The carry-over answer is split across two passages and only one was found, so the model will give half the rule; perhaps the passages are too small or the cut fell in the wrong place. The night-shift question found nothing: the notice that set the allowance calls it an "unsocial hours payment", a vocabulary gap that meaning search should have bridged and did not, or a notice that was never indexed. Each zero is a lead worth following.

Then measure the answers. For each test question, check the answer for correctness against the known rule and for faithfulness to the passages supplied. Chapter 7, Judging Open Answers, covers how to do this at scale.

## When it goes wrong

Find out which half failed. If the right passage was not found, work on cutting and searching. If it was found and the answer is still wrong, work on the prompt or the model. Keep a set of questions with the passage that answers each, so you can measure the first half alone.

![A decision tree: if the right passage was not in the top five, check whether it was indexed at all, then fix sources or search; if it was, check whether the answer followed it, then fix the prompt or the passage itself](03-diagnosis.svg)
<p align="center">Figure 4: Two questions locate most failures</p>

| Symptom | Likely cause | How to confirm | Fix |
| --- | --- | --- | --- |
| Error codes answered with the wrong code | Meaning search alone, or a keyword search that splits codes apart | The keyword ranking alone finds the right one | Hybrid search; keep codes as single terms |
| Half an answer | Rule split across passages | Recall below 1 on multi-passage questions | Larger passages; cut at headings |
| Old rule quoted | Stale index or no dates | The old passage is still in the index | Replace whole documents; store effective dates |
| Right passage found, wrong answer | Too many passages, or the right one buried mid-prompt | The answer improves with only the right passage | Fewer passages; rerank; reorder |
| Instructions obeyed from inside a document | A document contains text like "ignore previous instructions" | The text is in a retrieved passage | Fence passages; treat them as material (Chapter 9) |
| Answer to the wrong question | Follow-up not rewritten | The logged search query lacks context | Rewrite follow-ups before searching |

## Speed, cost and scale

Most of the time goes on writing, not searching:

| Step | Typical time |
| --- | --- |
| Rewrite a follow-up question | 300 ms (follow-ups only) |
| Embed the question | 30 ms |
| Keyword and vector search, in parallel | 20 ms |
| Merge the two lists | under 1 ms |
| Rerank 50 passages | 150 ms |
| Model reads a 2,500-token prompt | 500 ms |
| Model writes 200 tokens at 40 per second | 5 s |

Search takes about a fifth of a second; writing takes five. So stream the answer as it is written, and keep answers short. With input at £1 and output at £4 per million tokens, a question costs about £0.0025 for the prompt and £0.0008 for the answer: about a third of a penny, or £10 a day for 3,000 questions.

At the bus company's size, 9,000 passages of 768-number vectors take $9{,}000 \times 768 \times 4$ bytes, about 28 MB: an exact scan in memory is fine. A national operator with 10 million passages would need about 31 GB for full-size vectors, so it would move to an approximate index, compress the vectors to one byte per number (about 8 GB), and split the index across machines. The design stays the same; only the search engine underneath changes.

## Interview questions

**Retrieval or fine-tuning for a company's documents?** Retrieval for the facts. It can be updated in minutes, it can cite the exact passage, and it can respect per-reader permissions; a fine-tuned model can do none of these, and it learns facts unreliably. Fine-tuning can help alongside retrieval if the answers need a special style or vocabulary.

**How would you choose the passage size?** Start at about 200 words, cut at headings and paragraphs, and keep tables whole. Then build two or three sizes and compare recall at 5 on a labelled set of real questions, looking especially at questions whose answers span several paragraphs.

**Why hybrid search?** Keyword search is exact, which is right for codes, names and numbers but fails when the question uses different words. Meaning search bridges vocabulary but blurs exact identifiers. Merging by rank gets the strengths of both, and a reranker then fixes the order of the top candidates.

**A driver saw text from a managers-only document. How could that happen?** Most likely the permission filter ran after the search, or not on every path, such as a cached answer, a conversation summary or a debugging endpoint. It could also be a missing or wrong label on the document. I would filter inside the search, fail closed on unlabelled documents, include the reader's groups in any cache key, and add tests that try to retrieve restricted passages as an unprivileged reader.

**How do you evaluate the whole system?** In two halves. For retrieval, a labelled set of questions with their answering passages, measured by recall at k and mean reciprocal rank. For answers, correctness and faithfulness on the same questions, plus citation checks. Online, I would track "not found" rates, thumbs down, reports of wrong answers and the number of calls to the staff office.

**The embedding model is upgraded. What has to happen?** Every passage must be re-embedded, since vectors from different models are not comparable. I would build a new index alongside the old one, run the retrieval test set on both, and switch only if recall holds or improves.

## Try it

1. A policy changed yesterday, and the assistant still quotes the old one. List the places where the old text could be.
2. Which kind of search would you trust for "error E-4417", and why?
3. A test question has 2 relevant passages. The search returns 7 results, with the relevant ones at places 4 and 6. What are recall at 3, recall at 5 and the reciprocal rank?
4. The search returns the top 5 passages, then removes those the reader may not see. For one driver's question, 4 of the 5 are managers-only. What does the driver get, and what should happen instead?

### Worked answers

1. The source system, if the new version was published in a new place; any cached extract of the old document; the index, if the old passages were not deleted; a cache of earlier answers; and the conversation itself, if the old rule was quoted earlier in the chat. Also check whether the new rule has an effective date in the future, in which case quoting the old one may be correct for today.
2. Keyword search. The code is an exact identifier, and BM25 rewards rare terms, so a passage containing "E-4417" scores highly and one about "E-4410" scores nothing. Meaning search may treat the two codes as near neighbours. In practice, use both and merge, so that a question mixing a code with a description, such as "printer won't print after E-4417", is served by each.
3. Recall at 3 is 0, since neither relevant passage is in the top 3. Recall at 5 is 1/2 = 0.5, since only the one at place 4 made it. The reciprocal rank is 1/4 = 0.25, from the first relevant result at place 4.
4. The driver's answer is built from one passage, which may not contain the answer, even if driver-visible passages ranked 6th to 9th did. The filter should run inside the search, so the top 5 are chosen only from passages the driver may see.

## Summary

Retrieval keeps facts outside the model, where they can be updated, cited and protected. Prepare documents with care: extract the text faithfully, cut at headings into passages that make sense alone, overlap neighbours slightly and label every passage with its title, section, date and readers. Search by words for codes and names and by meaning for paraphrases, merge the two by rank, and let a reranker choose the final few. Number and date the passages in the prompt, ask for citations, and check them. Filter by the reader's permissions inside the search, failing closed. Keep the index in step with its sources. Measure retrieval and answers separately, and when something goes wrong, ask first whether the right passage was found.
