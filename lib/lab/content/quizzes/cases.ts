import type { Quiz } from "../../types";

export const casesQuiz: Quiz = {
  id: "quiz-cases",
  kind: "quiz",
  title: "Case studies, in other clothes",
  blurb: "The same five designs, disguised as wedding lists, podcasts, cafés and a gym.",
  level: "advanced",
  minutes: 4,
  lesson: "payments",
  questions: [
    {
      q: "A wedding site expects 2 TB of guest lists in five years, with 40 writes and 900 reads a second. A colleague draws ten shards. What do you draw?",
      options: ["Ten shards, because splitting later is hard", "One database with two more copies", "Four shards now, with room for ten", "A key-value store spread over ten machines"],
      answer: 1,
      why: "One machine handles these numbers with ease, and the copies are there for the day a disk dies. Splitting later is hard, but shards take away joins and simple transactions from the first day, for a load that may never come.",
      see: "url-shortener/9",
    },
    {
      q: "A podcast app adds each new episode to every subscriber’s list. Most shows have 300 subscribers, and one has six million. What do you change?",
      options: ["Add workers until six million writes are quick", "Look up every show when a list is opened", "Deliver the big show first, then the others", "Look up only the big show when a list is opened"],
      answer: 3,
      why: "The big show then costs one extra lookup per opened list instead of six million writes. Looking up every show gives up the ready-made lists for all of them, to solve a problem that one show has.",
      see: "news-feed/7",
    },
    {
      q: "A support chat shows “sent” once a message is in a server’s memory, and saves it to disk a second later. When does that go wrong?",
      options: ["When the server dies within that second", "When the agent is offline at that moment", "When two people write at the same time", "When the customer loses signal afterwards"],
      answer: 0,
      why: "The customer has a tick for a message that no longer exists, and the phone won’t send it again. Save first, then say “sent”. An agent who is offline is no trouble, because the saved message waits.",
      see: "chat/5",
    },
    {
      q: "A phone in a group chat holds messages 40, 41 and 43. What should it do?",
      options: ["Show 43 and wait for 42 to be pushed", "Sort by sending time and carry on", "Ask the server for everything after 41", "Ask the other phones for number 42"],
      answer: 2,
      why: "The numbers reveal the gap, and the saved list on the server is the truth. A push that got lost may never come again, so waiting for it can last for ever.",
      see: "chat/8",
    },
    {
      q: "A café finder searches the user’s own square of the map and the eight around it. Squares are 1 km wide, and users ask for everything within 3 km. What happens?",
      options: ["All is well, nine squares cover any search", "Cafés between 1 and 3 km away can be missed", "Too many cafés come back, so it is slow", "The distance check puts any mistake right"],
      answer: 1,
      why: "If you stand at the edge of your own square, the nine reach only 1 km further on that side. The distance check throws cafés out, and it can’t bring back what was never fetched. Squares should be at least as wide as the search.",
      see: "nearby/6",
    },
    {
      q: "A gym charges a member €30, and the payment provider never answers. You have a second provider, and it is working. What now?",
      options: ["Ask the first again, with the same payment ID", "Send the charge through the second provider", "Mark it as failed and let the member pay again", "Ask the first again, with a fresh payment ID"],
      answer: 0,
      why: "The first provider may have taken the money already, and only there will the ID be recognised and the first answer repeated. To the second provider this payment is new, so asking there risks charging twice.",
      see: "payments/5",
    },
  ],
};
