import type { Interview } from "../../types";

export const interview: Interview = {
  id: "quiet-room-coding",
  title: "Coding: the quiet reading room",
  kind: "coding",
  level: "Mid",
  minutes: 40,
  summary: "A sliding-window problem in four steps on one clock: clarify, plan, code against hidden tests, then answer follow-ups.",
  brief: `You are in a forty-minute coding round. The interviewer has a problem about noise readings in a library and wants to see how you get from a vague question to working, fast code.

The round has four steps, and you can move between them freely:

1. **Clarify.** Read the problem and ask questions. Only the questions you ask get answers, as in a real room.
2. **Plan.** Write the brute force, then a better idea, with the time and space each costs.
3. **Code.** Write it in Python or JavaScript. Run it on the examples, then submit it to the hidden tests. Its growth is measured after an accepted submission.
4. **Follow-ups.** The interviewer changes the problem. Say what you would change.

Hints and the model solution are hidden until the debrief.`,
  chapters: ["problem-patterns/02-sliding-windows"],
  coding: {
    problem: "quiet-stretch",
    clarify: [
      { q: "Can the list of readings be empty?", a: "Yes. Return 0 for an empty list." },
      { q: "Is a reading equal to the limit loud?", a: "No. Only readings strictly greater than the limit are loud." },
      { q: "Can `allowed` be zero?", a: "Yes. Then the answer is the longest run with no loud minute at all." },
      { q: "How long can the list be?", a: "Up to 200,000 readings, so anything quadratic will be too slow." },
      { q: "Do you want the run itself or only its length?", a: "Only the length." },
      { q: "May I change the input list?", a: "You may, but you should not need to." },
    ],
    followUps: [
      "Readings now arrive one at a time from a live sensor, and after each one we want the best length so far. What changes?",
      "The librarians now forgive loud minutes by total noise: the sum of (reading − limit) over loud minutes must stay at most a budget. Does your window still work, and why?",
      "We want the start minute of the longest run, and the earliest one if several tie. What do you add?",
    ],
  },
};
