import type { Quiz } from "../../types";

export const groundworkQuiz: Quiz = {
  id: "quiz-groundwork",
  kind: "quiz",
  title: "Groundwork, in six questions",
  blurb: "Round trips, busy servers, slow tails, peaks and nines, each in a place you haven’t seen yet.",
  level: "beginner",
  minutes: 4,
  lesson: "availability",
  questions: [
    {
      q: "A museum’s ticket page needs 1.8 seconds on a phone in Lima and 0.2 in the office beside the server. Either way the server spends 90 ms on it. What helps Lima most?",
      options: ["A server with twice the processing speed", "A cache in front of the database", "Fewer round trips, over one kept connection", "A faster line into the data centre"],
      answer: 2,
      why: "Lima pays the distance once for every round trip, and a page makes many. A faster server or a cache can only touch the 90 ms.",
      see: "a-request/6",
    },
    {
      q: "At noon a passport office’s server is 92% busy, and searches are already slow. Next month brings 5% more visitors. What should the clerks expect?",
      options: ["Searches about 5% slower than today", "No change, as long as it stays below 100%", "The same speed, but a few refused searches", "Searches far slower than today"],
      answer: 3,
      why: "At about 97% there is almost no idle time left to clear a clump of arrivals, so the wait more than doubles. The queue forms long before the server is full.",
      see: "latency/3",
    },
    {
      q: "A weather page asks ten stations and waits for all of them. Each station is quick 99% of the time, and you promised the same for the page. Does the promise hold?",
      options: ["Yes, each station already keeps it", "No, one page in ten waits for a slow station", "Yes, slow and quick stations even out", "No, about half of the pages are slow"],
      answer: 1,
      why: "All ten are quick together only about 90% of the time: 0.99 multiplied by itself ten times. The page is as slow as its slowest station, so nothing evens out.",
      see: "latency/6",
    },
    {
      q: "A running app serves 8 million map views a day. A colleague works out 80 a second and orders one server that copes with 100. What did the sum leave out?",
      options: ["The evening peak, several times the average", "The exact day, which has 86,400 seconds", "The writes, which usually outnumber the reads", "The memory each map view takes up"],
      answer: 0,
      why: "80 a second is the average over a whole day, and runners come out after work. At three to five times that you need several servers and one to spare. The exact day moves the result by about 15%, which changes nothing.",
      see: "estimation/4",
    },
    {
      q: "A campsite’s booking page needs its server, a database, a map service and a review service, each up 99.9%. What raises the page’s availability most cheaply?",
      options: ["A 99.99% contract with the map service", "A larger server, which fails less often", "A second review service as a backup", "Carrying on when map or reviews fail"],
      answer: 3,
      why: "Every part the page can’t do without costs about 44 minutes a month, so needing two fewer saves almost an hour and a half. A better contract improves one link in the chain, and the campsite pays for it.",
      see: "availability/4",
    },
    {
      q: "Two name servers, each down 1% of the time, were supposed to be down together for 0.01%. A script pushed the same typo to both, and they stopped for an afternoon. What was wrong with the sum?",
      options: ["It treats the two failures as unrelated", "It should have added the two percentages", "It only works from three servers upwards", "It left out the time a repair takes"],
      answer: 0,
      why: "You may multiply only when one failure says nothing about the other. These two shared a script, and a third server fed by it would have had the same typo.",
      see: "availability/6",
    },
  ],
};
