import type { Interview } from "../../types";

export const interview: Interview = {
  id: "attention-coding",
  title: "Coding: attention from a blank page",
  kind: "coding",
  level: "Mid",
  minutes: 35,
  summary: "Write the heart of a language model in NumPy on one clock: ask about shapes and masks, plan, code against hidden tests, then talk about memory and caches.",
  brief: `You are in a thirty-five-minute coding round for a job on a machine learning team. The interviewer asks you to write scaled dot-product attention with a mask, in Python with NumPy.

The round has four steps, and you can move between them freely:

1. **Clarify.** Read the problem and ask questions. Only the questions you ask get answers, as in a real room.
2. **Plan.** Write down the shape of every array on the way, and where the mask goes. Most mistakes in this round are shape mistakes.
3. **Code.** Run it on the examples, then submit it to the hidden tests.
4. **Follow-ups.** The interviewer makes the model larger. Say what you would change.

The interviewer knows that you have seen the formula. They want to hear why each part is there. Hints and the model solution stay hidden until the debrief.`,
  chapters: ["generative-systems/01-one-token-at-a-time"],
  coding: {
    problem: "who-to-listen-to",
    clarify: [
      { q: "What are the shapes of `Q`, `K` and `V`?", a: "`Q` is `(n, d)`, `K` is `(m, d)` and `V` is `(m, v)`. The number of queries can differ from the number of keys, and `v` can differ from `d`." },
      { q: "What does a 0 in the mask mean?", a: "This query may not look at this key. Its weight must be exactly 0, and the other weights in that row must still add up to 1." },
      { q: "Can a whole row of the mask be 0?", a: "No. Every query may look at one key at least. It is good that you asked: what would happen otherwise?" },
      { q: "Can the scores be very large?", a: "Yes. Do not let `exp` overflow." },
      { q: "Is there a batch, or are there several heads?", a: "Not for now. One head and one sequence." },
      { q: "Do you want the weights back as well?", a: "Yes. Return the output and the weights, in that order." },
      { q: "Should I use a loop?", a: "I would like to see it without one. If you get stuck, write the loop first and then take it out." },
    ],
    followUps: [
      "Why divide by the square root of d? What goes wrong during training if you leave it out?",
      "Now there are eight heads. Which arrays change shape, and do you need a loop over the heads?",
      "The text grows to 100,000 tokens. How much memory do the weights of one head take at 4 bytes each, and how can you avoid keeping them all?",
      "The model writes one token at a time. Which of `Q`, `K` and `V` can you keep from the step before, and what does each new token cost then?",
      "A colleague sets the masked weights to 0 after the softmax instead. Name two things that are now wrong.",
    ],
  },
};
