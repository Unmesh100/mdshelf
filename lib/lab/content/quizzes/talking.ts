import type { Quiz } from "../../types";

export const talkingQuiz: Quiz = {
  id: "quiz-talking",
  kind: "quiz",
  title: "Talking: six conversations",
  blurb: "APIs, queues, logs and open connections. What reaches whom, how often, and what happens when it doesn’t.",
  level: "intermediate",
  minutes: 4,
  lesson: "realtime",
  questions: [
    {
      q: "A public API returns `phone` as one piece of text. Customers may now have several numbers. Which change breaks nobody?",
      options: ["Turn `phone` into a list and announce it a month ahead", "Return a list only when there are two or more numbers", "Keep `phone` and add `phones` beside it", "Rename it to `phones` and say so in the documentation"],
      answer: 2,
      why: "Old clients go on reading the field they know, and new ones read the list. A month’s notice doesn’t help an app that nobody updates, and a field that is sometimes a list breaks on the first customer with two numbers.",
      see: "api-styles/9",
    },
    {
      q: "Workers resize videos, usually in one minute and sometimes in eight. The queue’s visibility timeout is five minutes. What happens to a long video?",
      options: ["A second worker starts on it while the first is busy", "It is stopped after five minutes and marked as failed", "It returns to the queue with its progress saved", "The queue sees that the worker is alive, and waits"],
      answer: 0,
      why: "The queue only knows that no acknowledgement came, so it hands the job out again. Set the timeout well above the slowest job. Many queues also let a worker ask for more time.",
      see: "queues/4",
    },
    {
      q: "Jobs that call a bank are piling up. The bank allows 20 calls a second, and your five workers already make 20. What do ten more workers bring?",
      options: ["A backlog that clears three times as fast", "A shorter wait, but only for the oldest job", "Twice the pace, because the calls overlap", "The same pace, with more calls refused"],
      answer: 3,
      why: "The narrow part is the bank, so extra workers only collect refusals. Ask the bank for a higher limit, or for a way to send several payments in one call.",
      see: "queues/9",
    },
    {
      q: "A topic has four partitions, and a consumer group of four readers can’t keep up. You start four more. What changes?",
      options: ["Each partition is now shared by two readers", "Nothing, the four new readers sit idle", "Every event is now handled twice", "The group reads about twice as fast"],
      answer: 1,
      why: "A group gives each partition to exactly one of its readers, so four partitions keep four readers busy. You need more partitions. Adding them moves some keys, which is why people start with plenty.",
      see: "event-logs/5",
    },
    {
      q: "When a bakery order is paid, the kitchen and the loyalty program must know. A statistics tool joins next month and wants the older orders too. What fits best?",
      options: ["One event log that each of them reads on its own", "One queue that all three take their work from", "A call from the payment service to each of them", "A queue for each, filled by the payment service"],
      answer: 0,
      why: "A paid order is a fact with several readers, and a log lets a new reader start with the older events. With one shared queue, each order would reach only one of the three. With a queue for each, the newcomer starts empty.",
      see: "event-logs/10",
    },
    {
      q: "One of a football app’s four socket servers restarts, and 60,000 phones lose their connection at once. How should the phones behave?",
      options: ["Reconnect at once, before the others do", "Reconnect after exactly ten seconds", "Reconnect after a random wait", "Ask for the score every second instead"],
      answer: 2,
      why: "Random waits turn one blow into a trickle that the other three servers can take. A fixed pause moves the same crowd ten seconds later.",
      see: "realtime/8",
    },
  ],
};
