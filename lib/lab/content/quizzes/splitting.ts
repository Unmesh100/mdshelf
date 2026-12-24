import type { Quiz } from "../../types";

export const splittingQuiz: Quiz = {
  id: "quiz-splitting",
  kind: "quiz",
  title: "Splitting up, and staying correct",
  blurb: "When one program becomes several: six situations where the network, a crash or a colleague gets in between.",
  level: "advanced",
  minutes: 4,
  lesson: "stream-processing",
  questions: [
    {
      q: "Six people look after one program. Releases are easy and the nights are quiet. A newcomer suggests eight services “so that it can scale”. What do you answer?",
      options: ["Yes, small programs are easier to run", "Yes, one program can’t use several servers", "No, nobody is in anybody’s way yet", "No, services are for very large companies"],
      answer: 2,
      why: "Split when a team or a workload keeps getting in another’s way, because every service needs its own pipeline, data and someone on call. One program can run as many identical copies, so load alone is seldom a reason.",
      see: "services/9",
    },
    {
      q: "The report team reads the booking service’s tables directly, because its API lacks one field. What does that really cost?",
      options: ["Booking can’t change its tables without breaking reports", "Reports run more slowly than they would through the API", "The numbers in the reports are always a little out of date", "Nothing, as long as the reports never write to them"],
      answer: 0,
      why: "The tables have become a promise that nobody wrote down, and the next renamed column breaks the reports. Only reading doesn’t change that. Ask booking to add the field.",
      see: "services/6",
    },
    {
      q: "Pricing takes an address for Stock from the registry, and the connection is refused: that copy has just died. What should Pricing do?",
      options: ["Keep trying it until the registry removes it", "Give up, because the list can’t be trusted", "Send the call through the public gateway", "Try once more at another address on the list"],
      answer: 3,
      why: "The list is always a few seconds old, so the caller has to cope. No connection was made, so no work was done and trying again is safe. The registry may need three missed heartbeats before it notices.",
      see: "service-discovery/6",
    },
    {
      q: "For each trip, a travel agent’s saga reserves a room that can be cancelled, charges the card, and posts a printed voucher. Which order is best?",
      options: ["Voucher, then room, then card", "Room, then card, then voucher", "Card, then voucher, then room", "All three at the same time"],
      answer: 1,
      why: "The voucher can’t be taken back once it is in the post, so it goes after every step that may still say no. Charging before the room is sure means a refund whenever the hotel is full.",
      see: "sagas/4",
    },
    {
      q: "A signup service saves the new member, then sends “member joined”. About once a week a member never gets the welcome pack. What removes the cause?",
      options: ["Sending the message first and saving afterwards", "Trying to send three times before giving up", "Logging each message that could not be sent", "Saving the message in the same transaction"],
      answer: 3,
      why: "A crash between the two writes loses the message, and it ends any retries as well. With an outbox either both are saved or neither is, and a relay sends the message later. Sending first turns the mistake around: messages about members who were never saved.",
      see: "sagas/8",
    },
    {
      q: "Rental bikes report finished rides as soon as they have signal. After each network outage the city’s chart shows a rush that nobody saw on the streets. What is wrong?",
      options: ["Rides are counted by when the report arrived", "The watermark runs too far behind", "Rides are counted twice after a restart", "One counter is handling most of the bikes"],
      answer: 0,
      why: "Reports that waited out the outage arrive together and all count for that minute. Count by event time, when the ride took place. The watermark only decides how long a window stays open for late ones.",
      see: "stream-processing/4",
    },
  ],
};
