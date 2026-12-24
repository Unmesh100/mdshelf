import type { Quiz } from "../../types";

export const survivingQuiz: Quiz = {
  id: "quiz-surviving",
  kind: "quiz",
  title: "Surviving a bad night",
  blurb: "Six failures that have already started. Pick the move that ends them instead of the one that feels busy.",
  level: "intermediate",
  minutes: 4,
  lesson: "observability",
  questions: [
    {
      q: "A primary freezes, so its standby is promoted. Twenty seconds later the old one wakes up, and a clinic’s appointment is written to it. What should have made that impossible?",
      options: ["A health check that runs every second", "A nightly backup of both machines", "A third copy of the data in another zone", "Cutting off its storage before the promotion"],
      answer: 3,
      why: "A frozen machine doesn’t know that it was replaced, so it has to be shut out first. That is fencing. More frequent checks notice a freeze sooner and raise more false alarms, and the old primary still wakes up.",
      see: "failover/9",
    },
    {
      q: "A broken cable splits six coordinators into three and three. Which side may go on making decisions?",
      options: ["The side that has the old leader", "Neither of the two sides", "Both sides, until the cable is mended", "The side that holds an election first"],
      answer: 1,
      why: "A majority of six is four, and neither side has it. With five servers, one side would have had three and could have carried on, which is why people run odd numbers.",
      see: "consensus/10",
    },
    {
      q: "The app, the gateway and the orders service each make three attempts when a call fails. Now the stock service is overloaded. What do you change first?",
      options: ["Let one layer retry, within a budget", "Give all three layers longer pauses", "Raise it to five attempts in each layer", "Double the timeout in each layer"],
      answer: 0,
      why: "Three layers with three attempts turn one tap into as many as 27 calls to a service that is already drowning. Pauses spread those calls out but don’t make them fewer.",
      see: "retries/6",
    },
    {
      q: "A worker looks for “refund 77” in a table, finds nothing, sends the refund, then writes the row. Two copies of the message arrive together. What closes the gap?",
      options: ["Looking a second time right before refunding", "Waiting a random moment before each refund", "Inserting the row first, under a unique rule", "Sending the refund first and looking afterwards"],
      answer: 2,
      why: "The database lets only one insert through, whatever the timing, and whoever gets the row does the refund. A second look makes the gap narrower and leaves it open.",
      see: "idempotency/6",
    },
    {
      q: "A concert hall’s API falls over when a tour is announced, although every caller stayed within their limit. What was missing?",
      options: ["A stricter limit for each caller, all year", "A cap on all callers together", "A token bucket in place of the fixed window", "A limit per address as well as per account"],
      answer: 1,
      why: "Everybody behaved, and together they were too many. A cap on the total turns the least important calls away first. A stricter limit for each caller would punish ordinary days and could still add up to too much on this one.",
      see: "rate-limiting/11",
    },
    {
      q: "An alert on “CPU above 85%” wakes people three nights a week, and users have never noticed anything. What do you do with it?",
      options: ["Replace it with one on slow or failed requests", "Raise it to 95% and see whether it calms down", "Send it to more people, so that somebody reacts", "Keep it, since a busy CPU comes before an outage"],
      answer: 0,
      why: "Wake people for what users feel. A higher threshold still measures the machine, and a busy machine can wait until morning. Every empty alarm makes the real one easier to sleep through.",
      see: "observability/7",
    },
  ],
};
