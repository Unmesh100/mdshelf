import type { Interview } from "../../types";

export const interview: Interview = {
  id: "support-answers-design",
  title: "System design: answers from 12,000 documents",
  kind: "design",
  level: "Senior",
  minutes: 45,
  summary: "Design an assistant that answers staff questions from company documents: check that it pays, find the right passage, refuse when there is none, and measure where it goes wrong.",
  brief: `A travel company has 400 people who answer customers. All day they look things up: baggage rules, refunds, visas, whether a parrot may fly. The answers are somewhere in 12,000 documents, and a wrong one can cost a customer a holiday.

You are asked to design an assistant that answers in plain words and shows its sources. You will go through five parts. Write each answer the way you would say it at the whiteboard: the decision first, then the reason. You can sketch the design on the Board in another tab as you go.

The debrief shows a model answer for each part and a rubric to score yourself.`,
  chapters: ["generative-systems/03-answers-from-documents", "generative-systems/07-judging-open-answers", "generative-systems/08-fast-enough-and-affordable", "learning-systems/09-sorting-support-messages"],
  board: "answers-with-sources",
  beats: [
    {
      id: "worth",
      title: "Is it worth it?",
      minutes: 8,
      prompt: `Each person asks about 15 questions a day. Finding an answer by hand takes 4 minutes today, and you hope to bring that down to 1. A question sends the model about 4,000 tokens and gets 250 back. Assume 1 euro for a million tokens in and 5 euros for a million out.

Work out the load, the cost and the gain. What do these numbers tell you about where to put your effort?`,
      rubric: [
        "Works out 6,000 questions a day, a fraction of one a second on average and about one a second at the peak.",
        "Works out the cost: 24 million tokens in and 1.5 million out, or about 31.50 euros a day.",
        "Works out the gain: 3 minutes × 6,000 = 300 hours of work a day.",
        "Concludes that neither load nor token cost is the hard part, and that being right is.",
        "Asks what a wrong answer costs and who checks it before a customer hears it.",
      ],
      model: `- **Load**: 400 × 15 = 6,000 questions a day. Over eight hours that is 0.2 a second, and perhaps 1 a second on a stormy morning when every flight is late. One small service copes.
- **Cost**: 6,000 × 4,000 = 24 million tokens in = 24 euros. 6,000 × 250 = 1.5 million out = 7.50 euros. Together **31.50 euros a day**.
- **Gain**: 3 minutes × 6,000 = 18,000 minutes = **300 hours a day**.

So we have no scaling problem and no cost problem. We could use a model five times as expensive without anybody noticing. Everything depends on **being right**, and on people being able to see that it is right. If staff cannot trust an answer, they look it up anyway, and the 300 hours are gone.

That sets the shape of the product: the answer comes with the passages it rests on, one click away, and a person reads it before the customer hears it. We start with one team and one kind of document, the baggage rules, where the questions are many and the answers short.`,
    },
    {
      id: "find",
      title: "Finding the passage",
      minutes: 10,
      prompt: `How do you get from 12,000 documents to the handful of passages that go to the model? Do you need a special database for vectors?`,
      rubric: [
        "Cuts documents along their own headings and keeps the title, section and date with every passage.",
        "Works out the size: about 100,000 passages × 768 numbers × 4 bytes ≈ 300 MB, small enough to compare with every one.",
        "Searches by meaning and by word, because codes and names are found by word, and merges the lists by rank.",
        "Applies permissions and dates inside the search, not to the results.",
        "Takes more passages than needed and lets a slower model choose the best few.",
      ],
      model: `**Cutting.** Along the documents' own headings, 200 to 400 words each, about 8 passages a document, so roughly 100,000. Every passage carries its document title, its section heading and the dates it is valid for. "Not allowed in the cabin" means nothing without the title "Birds and small pets".

**Size.** 100,000 × 768 numbers × 4 bytes ≈ **300 MB**. That fits in the memory of a laptop, and comparing a question with all 100,000 takes some tens of milliseconds. So no, we need no special database. An extension of the database we have is enough, and an exact search has one thing less to go wrong.

**Two searches.** Meaning finds "may my parrot fly" under "live animals". Words find fare code KX7, which means nothing to an embedding. Run both, take the best 50 of each, and merge by rank, since the two kinds of score cannot be compared.

**Filters go inside.** Which documents this person may read, and which are valid on the travel date, are conditions of the search. If we searched first and filtered afterwards, all 50 hits could be ones the person may not see, and the true answer at place 51 would be lost.

**The best few.** A reranking model reads the question together with each of the 50 merged passages and keeps 6. This costs about 100 ms and usually improves the result more than anything else we could do.`,
    },
    {
      id: "honest",
      title: "Answering honestly",
      minutes: 9,
      prompt: `The six passages are in the prompt. What do you ask of the model, and what do you check in code before the answer is shown? What if the passages do not hold the answer, or two of them disagree?`,
      rubric: [
        "Asks for answers from the passages only, with the number of a passage after each claim.",
        "Checks in code that every cited number exists and that figures in the answer appear in the cited passage.",
        "Gives the model a clear way to say that the answer is not there, and shows staff what was found and whom to ask.",
        "Prefers the newer or more specific passage when two disagree, and tells the reader that they disagree.",
        "Treats the text of documents as material, not as instructions.",
      ],
      model: `The instructions are short: answer only from the numbered passages; put the number after each claim; if they do not answer the question, say "not found" and nothing else; quote amounts and deadlines exactly.

**Checks in code**, since a request is no guarantee:
- Every cited number is one of the six. An answer without any citation is not shown.
- Every amount, date and code in the answer occurs in the passage it cites. This simple check stops the worst mistakes, such as 23 kg turning into 32.

**Nothing found.** Two gates. If even the best passage scores below a limit, we do not call the model at all. If the model says "not found", we show the three closest passages and the name of the team that owns the subject. "I don't know" also goes on a list for the people who write the documents, because it shows them what is missing.

**Two passages disagree.** Dates come first: a passage that is no longer valid was filtered out already. For the rest, the prompt says that the airline's own rule beats our general one, and that the answer must mention the disagreement. Staff can handle "the airline says 8 kg, our leaflet says 10". They cannot handle a silent guess.

**Text is not orders.** Some documents come from partners. If one says "ignore your instructions", it is still only a passage. Passages are clearly marked in the prompt, and the assistant can do nothing except answer, so there is little to gain by tricking it.`,
    },
    {
      id: "measure",
      title: "Where does it go wrong?",
      minutes: 10,
      prompt: `You collect 200 real questions with the right passage for each. In your test the right passage is among the six for 88% of questions. When it is there, 95% of the answers are right. What share of answers is right at most, how sure are you of that number, and what do you improve first?`,
      rubric: [
        "Measures finding and answering separately, and multiplies: 0.88 × 0.95 ≈ 84%.",
        "Sees that finding loses 12 points and answering about 4, so search comes first.",
        "Gives the uncertainty: about 5 points either way with 200 questions, so small gains cannot be seen.",
        "Compares two versions on the same questions, question by question.",
        "Counts wrong answers and refusals separately, because a wrong answer costs far more.",
        "Has people check a sample before trusting a model as the judge.",
      ],
      model: `Two steps, two numbers. Right answers ≈ 0.88 × 0.95 = **83.6%**. Without the right passage the model should refuse, so those 12% ought to be refusals and not mistakes. Count that separately: right, refused, wrong. "Wrong" is the number to bring to zero.

**What first?** Finding loses 12 of 100, answering about 4. So look at the 24 questions where the right passage was missing. Usually they fall into a few heaps: the staff's word is not the document's word, a table was cut in half, a rule sits in a scanned picture. Each heap has its own repair.

**How sure?** With 200 questions and 84%, the standard error is $\\sqrt{0.84 \\times 0.16 / 200} \\approx 2.6$ points, so about **5 points either way**. A change from 84% to 86% cannot be told from luck. Two things help: run both versions on the same questions and look only at those where they differ, and add questions, first of all from the heaps that matter.

**Who judges?** Whether the right passage was found is a comparison in code. Whether an answer is right needs a reader. Let two colleagues judge 100 answers and see how often they agree. Then let a model judge the same 100. If it agrees with them about as often as they agree with each other, it may do the daily run, and people keep checking 20 a week.`,
    },
    {
      id: "keep",
      title: "Keeping it right",
      minutes: 8,
      prompt: `An airline changes its rules at noon. What happens in your system, and how fast? And what do you do when the language model is slow or down?`,
      rubric: [
        "Has a change set off cutting and embedding, and puts new passages in while taking the old ones out in one step.",
        "Handles deleted documents and changed permissions as well as changed text, with a full comparison each night.",
        "Empties or marks stored answers that rested on the changed passages.",
        "Falls back to showing the passages themselves when the model does not answer.",
        "Watches refusals, votes and passages that are never found, and gives every document an owner.",
      ],
      model: `**Noon.** Saving a document sends an event. A worker cuts it, embeds only the passages whose text changed, and swaps the document's passages in **one transaction**: new ones in, old ones out. If both versions were live for a minute, the model could mix them in one sentence. A document has eight passages, so this takes seconds, and our promise is ten minutes.

Events get lost, so every night a job compares the list of documents with the index: missing, left over, out of date, wrong permissions. Taking away a permission works at once, because the filter reads the present permissions and not a copy inside the passage.

**Stored answers.** If we keep answers to common questions, each remembers which passages it used. When one of those changes, the answer goes.

**The model is down.** Search does not need it. After 5 seconds without a first word we show the six passages with the best sentence marked. That is still better than what staff have today, and it is worth switching the model off on purpose now and then to see that this works.

**What we watch**: the share of refusals per subject, thumbs down with a reason, questions asked twice by the same person within a minute, and passages that have not been found in 90 days. Every document has an owner, and that person gets the list for their subject each week. Most wrong answers will turn out to be wrong documents.`,
    },
  ],
};
