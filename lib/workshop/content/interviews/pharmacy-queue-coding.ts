import type { Interview } from "../../types";

export const interview: Interview = {
  id: "pharmacy-queue-coding",
  title: "Coding: the pharmacist's next prescription",
  kind: "coding",
  level: "Mid",
  minutes: 40,
  summary: "A heap and a clock: pin down the tie-breaks, plan, code against hidden tests, then answer follow-ups that add pausing, a second pharmacist and a waiting limit.",
  brief: `You are in a forty-minute coding round. The interviewer has a problem about a village pharmacy where one pharmacist always makes up the quickest waiting prescription next, and wants the order in which she works.

The statement hides several small decisions: what happens at a tie, what counts as waiting, and what she does when nobody is waiting. A good candidate finds them before writing code.

The round has four steps, and you can move between them freely:

1. **Clarify.** Read the problem and ask questions. Only the questions you ask get answers, as in a real room.
2. **Plan.** Start with the plain simulation that looks through every waiting prescription each time, say what it costs, then improve it.
3. **Code.** Write it in Python or JavaScript. Run it on the examples, then submit it to the hidden tests. Its growth is measured after an accepted submission.
4. **Follow-ups.** The interviewer changes the rules. Say what you would change.

Hints and the model solution stay hidden until the debrief.`,
  chapters: ["problem-patterns/08-heaps"],
  coding: {
    problem: "pharmacy-next-prescription",
    clarify: [
      { q: "Is `orders` sorted by hand-in minute?", a: "No. It is in no particular order. A prescription's index is its position in `orders` as given." },
      { q: "If two waiting prescriptions take the same time, which goes first?", a: "The one that comes first in `orders`, so the lower index." },
      { q: "If a prescription is handed in at the very minute she finishes one, can she pick it?", a: "Yes. A prescription handed in at exactly the minute she becomes free counts as waiting." },
      { q: "What does she do when nothing is waiting?", a: "She waits until the next prescription is handed in. If several are handed in at that same minute, she picks among them by the usual rule." },
      { q: "Can she stop halfway when a quicker prescription arrives?", a: "No. She always finishes the one she started before beginning another." },
      { q: "How large can the numbers get?", a: "Up to 100,000 prescriptions. Hand-in minutes go up to 1,000,000,000, and each prescription takes from 1 to 1,000,000,000 minutes, so the clock can reach about 10¹⁴. That is still a whole number JavaScript holds exactly." },
      { q: "What should I return when there are no prescriptions?", a: "An empty list." },
    ],
    followUps: [
      "She may now put a prescription aside when a quicker one is handed in, and come back to it later: she always works on whatever has the fewest minutes *left*. What do you keep in the heap now, and at which moments does the clock have to stop?",
      "A second pharmacist works on Saturdays. Whenever either is free she takes the quickest waiting prescription, and if both are free at once, the one who has been free longer takes it. What do you add to the simulation?",
      "Customers complain that a long prescription can wait all day while quick ones keep jumping ahead. The pharmacy decides that anything waiting more than 60 minutes goes next, oldest first. Why does a single heap keyed by minutes struggle with this, and what would you keep instead?",
    ],
  },
};
