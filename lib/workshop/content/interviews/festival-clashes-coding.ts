import type { Interview } from "../../types";

export const interview: Interview = {
  id: "festival-clashes-coding",
  title: "Coding: how many talks clash with each",
  kind: "coding",
  level: "Senior",
  minutes: 45,
  summary: "An intervals problem with a counting twist: settle the edges, find a way past the quadratic check, code it against hidden tests, then answer harder follow-ups.",
  brief: `You are in a forty-five-minute coding round. A festival committee has a programme of talks and wants to know, for each talk, how many others overlap it.

The brute force is obvious and too slow at this size, and the interviewer expects you to say so quickly. At this level they are listening for exact reasoning at the edges: which talks only touch, and why your method can never count a talk twice or count a talk against itself.

The round has four steps, and you can move between them freely:

1. **Clarify.** Read the problem and ask questions. Only the questions you ask get answers, as in a real room.
2. **Plan.** State the brute force and its cost, then your faster idea, with an argument that it counts correctly.
3. **Code.** Write it in Python or JavaScript. Run it on the examples, then submit it to the hidden tests. Its growth is measured after an accepted submission.
4. **Follow-ups.** The committee changes the question. Say what you would change.

Hints and the model solution stay hidden until the debrief.`,
  chapters: ["problem-patterns/05-intervals", "problem-patterns/06-binary-search"],
  coding: {
    problem: "festival-talk-clashes",
    clarify: [
      { q: "Does a talk that ends at minute 120 clash with one that starts at minute 120?", a: "No. A talk runs from `start` up to but not including `end`, so those two only touch." },
      { q: "Can a talk last no time at all?", a: "No. Every talk lasts at least a minute, so `start < end` always." },
      { q: "Does a talk count as clashing with itself?", a: "No. Count only the *other* talks that clash with it." },
      { q: "What about two talks with exactly the same times?", a: "They clash, and each counts the other. Three identical talks give 2 for each." },
      { q: "Is the list sorted by start?", a: "Do not assume any order. Return the counts in the same order as the talks you were given." },
      { q: "How large can it get?", a: "Up to 100,000 talks, with times from 0 to 1,000,000. Testing every pair would be about five billion checks, which is too slow." },
      { q: "What should I return for an empty programme?", a: "An empty list." },
    ],
    followUps: [
      "All times are now whole minutes within one day, from 0 to 1,440. Can you avoid sorting altogether? What does that cost in memory, and at what range of times would it stop being a good trade?",
      "The programme is drafted one talk at a time, and after each new talk the committee wants its clash count straight away. What structure lets you add a talk and answer in O(log n)?",
      "The committee asks a different question: the fewest rooms that can hold the whole programme. How does a sweep over starts and ends answer it, and do two talks that only touch need separate rooms?",
    ],
  },
};
