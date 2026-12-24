import type { Interview } from "../../types";

export const interview: Interview = {
  id: "goods-yard-coding",
  title: "Coding: the dead-end siding",
  kind: "coding",
  level: "Junior",
  minutes: 30,
  summary: "A stack problem in four steps on one clock: find out what the yard allows, plan, code against hidden tests, then handle a shorter siding and a second one.",
  brief: `You are in a thirty-minute coding round. The interviewer describes a small goods yard where every wagon has to pass through a dead-end siding, and asks whether the wagons can leave in a given order.

The round has four steps, and you can move between them freely:

1. **Clarify.** Read the problem and ask questions. Only the questions you ask get answers, as in a real room.
2. **Plan.** Say how you would try every possible sequence of moves, why that is too slow, and what you would do instead, with its time and space.
3. **Code.** Write it in Python or JavaScript. Run it on the examples, then submit it to the hidden tests. Its growth is measured after an accepted submission.
4. **Follow-ups.** The interviewer changes the yard. Say what you would change.

At this level the interviewer wants to see you try your idea by hand on a small example before you type. Hints and the model solution stay hidden until the debrief.`,
  chapters: ["problem-patterns/07-stacks"],
  coding: {
    problem: "dead-end-siding",
    clarify: [
      { q: "Can there be no wagons at all?", a: "Yes. Both lists can be empty, and then the answer is true." },
      { q: "Can two wagons have the same number?", a: "No. Every wagon has a different number, a whole number from 1 to 1,000,000." },
      { q: "Do I need to check that `departures` holds the same wagons as `arrivals`?", a: "No. It is always a rearrangement of `arrivals`: the same wagons, each once." },
      { q: "Can a wagon go straight through without waiting in the siding?", a: "In effect, yes. A wagon pushed in and pulled straight out again has gone straight through, so you do not need a separate move for it." },
      { q: "How many wagons can the siding hold?", a: "As many as needed. There is no limit for now." },
      { q: "Do you want the moves, or only whether it can be done?", a: "Only true or false." },
      { q: "How long can the lists be?", a: "Up to 100,000 wagons, so trying every sequence of moves is out. Aim for a single pass." },
    ],
    followUps: [
      "The siding is shortened and now holds at most `k` wagons. What changes in your code, and why is a check when you push enough?",
      "The yard foreman wants the moves themselves, as a list of steps such as \"in 7\" and \"out 7\" that the crew can follow. What do you return when the order cannot be done?",
      "A second dead-end siding is built beside the first, and each arriving wagon may go into either. Does your argument that every move is forced still hold? What would you try instead?",
    ],
  },
};
